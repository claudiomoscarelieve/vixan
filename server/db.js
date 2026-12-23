// Vixan — capa de datos (SQLite nativo de Node, sin dependencias externas)
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const DB_PATH = process.env.VIXAN_DB || path.join(__dirname, '..', 'data', 'vixan.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;');

db.exec(`
CREATE TABLE IF NOT EXISTS tenants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  plan TEXT DEFAULT 'estandar',
  activo INTEGER DEFAULT 1,
  webhook_key TEXT UNIQUE,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id INTEGER REFERENCES tenants(id),
  email TEXT UNIQUE NOT NULL,
  nombre TEXT,
  rol TEXT DEFAULT 'operador',          -- superadmin | admin | operador
  pass_hash TEXT NOT NULL,
  activo INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  tenant_id INTEGER,
  expires_at INTEGER
);
CREATE TABLE IF NOT EXISTS records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  entity TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_records_te ON records(tenant_id, entity);
CREATE INDEX IF NOT EXISTS idx_records_ext ON records(tenant_id, entity, json_extract(data, '$.external_id'));
CREATE TABLE IF NOT EXISTS settings (
  tenant_id INTEGER NOT NULL,
  key TEXT NOT NULL,
  value TEXT,
  PRIMARY KEY (tenant_id, key)
);
CREATE TABLE IF NOT EXISTS api_keys (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id INTEGER NOT NULL,
  nombre TEXT,
  key_hash TEXT NOT NULL,
  prefijo TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS event_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id INTEGER,
  user_id INTEGER,
  tipo TEXT,
  detalle TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
`);

// Alcance de las claves de API: "completa" (toda la API del cliente) o "tienda" (solo leer el catálogo para Vixan Tienda)
if (!db.prepare('PRAGMA table_info(api_keys)').all().some((c) => c.name === 'alcance')) {
  db.exec("ALTER TABLE api_keys ADD COLUMN alcance TEXT DEFAULT 'completa'");
}

// Verificación en dos pasos (TOTP) y bloqueo de cuenta por intentos fallidos
for (const [col, tipo] of [['totp_secret', 'TEXT'], ['totp_activo', 'INTEGER DEFAULT 0'], ['totp_recuperacion', 'TEXT'], ['totp_ultimo', 'INTEGER DEFAULT 0'], ['ultimo_login_ip', 'TEXT'], ['ultimo_login_pais', 'TEXT']]) {
  if (!db.prepare('PRAGMA table_info(users)').all().some((c) => c.name === col)) db.exec(`ALTER TABLE users ADD COLUMN ${col} ${tipo}`);
}

// ── Cifrado de secretos guardados (AES-256-GCM) ──
// Tokens de Mercado Libre y Mercado Pago, claves de Woo, SMTP, FTP y la clave privada de ARCA se guardan cifrados.
// La llave sale de VIXAN_CLAVE_CIFRADO (64 hex, en el .env) o, si falta, de un archivo creado junto a la base (permisos 600).
function llaveCifrado() {
  const env = String(process.env.VIXAN_CLAVE_CIFRADO || '').trim();
  if (/^[0-9a-fA-F]{64}$/.test(env)) return Buffer.from(env, 'hex');
  const archivo = path.join(path.dirname(DB_PATH), 'clave-cifrado.key');
  if (!fs.existsSync(archivo)) fs.writeFileSync(archivo, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  return Buffer.from(fs.readFileSync(archivo, 'utf8').trim(), 'hex');
}
const LLAVE = llaveCifrado();
const PREFIJO = 'enc:v1:';
function cifrar(texto) {
  if (texto == null || texto === '' || (typeof texto === 'string' && texto.startsWith(PREFIJO))) return texto;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', LLAVE, iv);
  const ct = Buffer.concat([c.update(String(texto), 'utf8'), c.final()]);
  return PREFIJO + [iv, c.getAuthTag(), ct].map((b) => b.toString('base64')).join(':');
}
function descifrar(v) {
  if (typeof v !== 'string' || !v.startsWith(PREFIJO)) return v;
  try {
    const [iv, tag, ct] = v.slice(PREFIJO.length).split(':').map((x) => Buffer.from(x, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', LLAVE, iv); d.setAuthTag(tag);
    return Buffer.concat([d.update(ct), d.final()]).toString('utf8');
  } catch { return ''; } // llave cambiada o dato dañado: se trata como vacío (hay que volver a cargar la clave)
}
// Campos secretos por setting; el resto del objeto queda legible para poder consultarlo (ej. woo.auto)
const CAMPOS_SECRETOS = {
  ml: ['access_token', 'refresh_token'], woo: ['consumer_key', 'consumer_secret', 'webhook_secret'], mercadopago: ['access_token'],
  correo: ['clave'], tienda_ftp: ['clave'], arca_secret_homologacion: ['private_key'], arca_secret_produccion: ['private_key'], arca_secret: ['private_key'],
};
function mapearSecretos(key, value, fn) {
  const campos = CAMPOS_SECRETOS[key];
  if (!campos || !value || typeof value !== 'object' || Array.isArray(value)) return value;
  const out = { ...value };
  for (const c of campos) if (typeof out[c] === 'string' && out[c]) out[c] = fn(out[c]);
  return out;
}

// ── Contraseñas: scrypt con sal ──
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `${salt}:${h}`;
}
function checkPassword(pw, stored) {
  const [salt, h] = String(stored || '').split(':');
  if (!salt || !h) return false;
  const calc = crypto.scryptSync(pw, salt, 64);
  const buf = Buffer.from(h, 'hex');
  return buf.length === calc.length && crypto.timingSafeEqual(buf, calc);
}
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// ── Registros genéricos por entidad ──
function parse(row) {
  if (!row) return null;
  return { id: row.id, ...JSON.parse(row.data), _created: row.created_at, _updated: row.updated_at };
}
function list(tenantId, entity) {
  return db.prepare('SELECT * FROM records WHERE tenant_id=? AND entity=? ORDER BY id DESC').all(tenantId, entity).map(parse);
}
function get(tenantId, entity, id) {
  return parse(db.prepare('SELECT * FROM records WHERE tenant_id=? AND entity=? AND id=?').get(tenantId, entity, Number(id)));
}
function clean(data) {
  const d = { ...data };
  delete d.id; delete d._created; delete d._updated;
  return d;
}
function create(tenantId, entity, data) {
  const r = db.prepare('INSERT INTO records (tenant_id, entity, data) VALUES (?,?,?)').run(tenantId, entity, JSON.stringify(clean(data)));
  return get(tenantId, entity, r.lastInsertRowid);
}
// Busca un registro por su id en la plataforma de origen (pedido de Woo o ML) sin leer toda la tabla
function porExterno(tenantId, entity, externalId) {
  const n = Number(externalId);
  return db.prepare("SELECT * FROM records WHERE tenant_id=? AND entity=? AND json_extract(data, '$.external_id') IN (?, ?)")
    .all(tenantId, entity, String(externalId), Number.isFinite(n) ? n : String(externalId)).map(parse);
}
// Agrupa muchas escrituras en una sola transacción (mucho más rápido en el servidor)
function enTransaccion(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
function update(tenantId, entity, id, patch) {
  const cur = get(tenantId, entity, id);
  if (!cur) return null;
  const next = { ...clean(cur), ...clean(patch) };
  db.prepare("UPDATE records SET data=?, updated_at=datetime('now') WHERE tenant_id=? AND entity=? AND id=?")
    .run(JSON.stringify(next), tenantId, entity, Number(id));
  return get(tenantId, entity, id);
}
function remove(tenantId, entity, id) {
  return db.prepare('DELETE FROM records WHERE tenant_id=? AND entity=? AND id=?').run(tenantId, entity, Number(id)).changes > 0;
}
function count(tenantId, entity) {
  return db.prepare('SELECT COUNT(*) c FROM records WHERE tenant_id=? AND entity=?').get(tenantId, entity).c;
}

function getSettings(tenantId) {
  const out = {};
  for (const r of db.prepare('SELECT key, value FROM settings WHERE tenant_id=?').all(tenantId)) {
    try { out[r.key] = mapearSecretos(r.key, JSON.parse(r.value), descifrar); } catch { out[r.key] = r.value; }
  }
  return out;
}
function setSetting(tenantId, key, value) {
  db.prepare('INSERT INTO settings (tenant_id, key, value) VALUES (?,?,?) ON CONFLICT(tenant_id,key) DO UPDATE SET value=excluded.value')
    .run(tenantId, key, JSON.stringify(mapearSecretos(key, value, cifrar)));
}
// Al arrancar: cifra los secretos que hayan quedado guardados en texto plano (bases anteriores a 1.22)
function cifrarSecretosViejos() {
  let n = 0;
  for (const r of db.prepare(`SELECT tenant_id, key, value FROM settings WHERE key IN (${Object.keys(CAMPOS_SECRETOS).map(() => '?').join(',')})`).all(...Object.keys(CAMPOS_SECRETOS))) {
    let v; try { v = JSON.parse(r.value); } catch { continue; }
    const c = mapearSecretos(r.key, v, cifrar);
    if (JSON.stringify(c) !== r.value) { db.prepare('UPDATE settings SET value=? WHERE tenant_id=? AND key=?').run(JSON.stringify(c), r.tenant_id, r.key); n++; }
  }
  return n;
}
cifrarSecretosViejos();
// Los registros de eventos no guardan tokens ni claves: se enmascaran por las dudas
const enmascararSecretos = (txt) => String(txt)
  .replace(/\b(APP_USR|TEST)-[\w-]{10,}/g, '$1-***').replace(/\b(Bearer)\s+[\w.~+\/-]{8,}/gi, '$1 ***')
  .replace(/\b(c[ks]_)[0-9a-f]{12,}/gi, '$1***').replace(/-----BEGIN [A-Z ]+-----[\s\S]*?-----END [A-Z ]+-----/g, '[clave omitida]')
  .replace(/("?(?:access_token|refresh_token|password|clave|secret|client_secret)"?\s*[:=]\s*"?)[^",\s}]+/gi, '$1***');
function logEvent(tenantId, userId, tipo, detalle) {
  db.prepare('INSERT INTO event_log (tenant_id, user_id, tipo, detalle) VALUES (?,?,?,?)').run(tenantId, userId || null, tipo, enmascararSecretos(typeof detalle === 'string' ? detalle : JSON.stringify(detalle)));
}

module.exports = { db, cifrar, descifrar, enmascararSecretos, hashPassword, checkPassword, sha256, list, get, create, update, remove, count, getSettings, setSetting, logEvent , porExterno, enTransaccion };
