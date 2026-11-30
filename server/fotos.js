// Vixan — fotos de productos.
// Se guardan dentro de la base (así entran en las copias de seguridad). El navegador las achica antes de subirlas.
// La tienda las recibe como direcciones públicas y, al publicarse por FTP, se copian al hosting del cliente.
const express = require('express');
const crypto = require('crypto');
const store = require('./db');

store.db.exec(`
CREATE TABLE IF NOT EXISTS fotos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id INTEGER NOT NULL,
  producto_id INTEGER NOT NULL,
  hash TEXT NOT NULL,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  ancho INTEGER, alto INTEGER,
  orden INTEGER DEFAULT 0,
  datos BLOB NOT NULL,
  creado TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS fotos_producto ON fotos (tenant_id, producto_id, orden);
`);

const MAX_BYTES = 3 * 1024 * 1024;
const MAX_POR_PRODUCTO = 12;
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const PUBLIC_URL = () => (process.env.PUBLIC_URL || 'http://localhost:3000').replace(/\/$/, '');

function tipoReal(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
const archivo = (f) => `${f.id}-${f.hash}.${EXT[f.mime] || 'jpg'}`;
const listar = (t, productoId) => store.db.prepare('SELECT id, hash, mime, bytes, ancho, alto, orden FROM fotos WHERE tenant_id=? AND producto_id=? ORDER BY orden, id').all(t, productoId);

// Fotos de todos los productos de una cuenta (para armar el catálogo de la tienda sin una consulta por producto)
function porProducto(t) {
  const m = new Map();
  for (const f of store.db.prepare('SELECT id, producto_id, hash, mime FROM fotos WHERE tenant_id=? ORDER BY orden, id').all(t)) {
    if (!m.has(f.producto_id)) m.set(f.producto_id, []);
    m.get(f.producto_id).push(f);
  }
  return m;
}
// Dirección pública de una foto para la tienda
const urlPublica = (idPublico, f) => `${PUBLIC_URL()}/api/v1/tienda/publico/${encodeURIComponent(idPublico)}/fotos/${archivo(f)}`;

// Bytes de una foto por su nombre de archivo (lo usa el publicador al copiar las fotos al hosting)
function leer(t, nombre) {
  const m = /^(\d+)-([a-f0-9]{10})\.(jpg|png|webp)$/.exec(String(nombre));
  if (!m) return null;
  const f = store.db.prepare('SELECT datos, hash FROM fotos WHERE id=? AND tenant_id=?').get(Number(m[1]), t);
  return f && f.hash === m[2] ? Buffer.from(f.datos) : null;
}

// ───────────── Panel (Catálogo → Fotos) ─────────────
const panel = express.Router();
const wrap = (fn) => (req, res) => { try { res.json({ ok: true, data: fn(req) }); } catch (e) { res.status(e.status || 400).json({ ok: false, error: e.message }); } };
const producto = (req) => {
  const p = store.get(req.tenantId, 'productos', Number(req.params.id));
  if (!p) throw Object.assign(new Error('Producto no encontrado'), { status: 404 });
  return p;
};
const tocar = (req, p) => store.update(req.tenantId, 'productos', p.id, { fotos_n: listar(req.tenantId, p.id).length }); // marca el producto como cambiado

panel.get('/productos/:id/fotos', wrap((req) => listar(req.tenantId, producto(req).id)));
panel.post('/productos/:id/fotos', wrap((req) => {
  const p = producto(req);
  const buf = Buffer.from(String(req.body?.datos || '').replace(/^data:[^,]+,/, ''), 'base64');
  if (!buf.length) throw new Error('La foto está vacía');
  if (buf.length > MAX_BYTES) throw new Error('La foto es muy grande (máximo 3 MB)');
  const mime = tipoReal(buf);
  if (!mime) throw new Error('El archivo no es una foto JPG, PNG o WebP');
  const hay = listar(req.tenantId, p.id);
  if (hay.length >= MAX_POR_PRODUCTO) throw new Error(`Cada producto puede tener hasta ${MAX_POR_PRODUCTO} fotos`);
  const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);
  if (hay.some((f) => f.hash === hash)) throw new Error('Esa foto ya está cargada');
  store.db.prepare('INSERT INTO fotos (tenant_id, producto_id, hash, mime, bytes, ancho, alto, orden, datos) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(req.tenantId, p.id, hash, mime, buf.length, Number(req.body?.ancho) || null, Number(req.body?.alto) || null, hay.length, buf);
  tocar(req, p);
  return listar(req.tenantId, p.id);
}));
panel.post('/productos/:id/fotos/orden', wrap((req) => {
  const p = producto(req);
  const ids = (req.body?.ids || []).map(Number);
  const upd = store.db.prepare('UPDATE fotos SET orden=? WHERE id=? AND tenant_id=? AND producto_id=?');
  store.enTransaccion(() => ids.forEach((id, i) => upd.run(i, id, req.tenantId, p.id)));
  tocar(req, p);
  return listar(req.tenantId, p.id);
}));
panel.delete('/productos/:id/fotos/:foto', wrap((req) => {
  const p = producto(req);
  store.db.prepare('DELETE FROM fotos WHERE id=? AND tenant_id=? AND producto_id=?').run(Number(req.params.foto), req.tenantId, p.id);
  tocar(req, p);
  return listar(req.tenantId, p.id);
}));
// La foto en sí, para verla en el panel
panel.get('/fotos/:foto', (req, res) => {
  const f = store.db.prepare('SELECT mime, datos FROM fotos WHERE id=? AND tenant_id=?').get(Number(req.params.foto), req.tenantId);
  if (!f) return res.sendStatus(404);
  res.set({ 'Content-Type': f.mime, 'Cache-Control': 'private, max-age=86400' }).send(Buffer.from(f.datos));
});

// ───────────── Público (tienda): solo fotos de productos publicados ─────────────
const publico = express.Router();
publico.get('/:tid/fotos/:archivo', (req, res) => {
  const t = req.tenantId;
  const m = /^(\d+)-([a-f0-9]{10})\.(jpg|png|webp)$/.exec(req.params.archivo);
  if (!t || !m) return res.sendStatus(404);
  const f = store.db.prepare('SELECT producto_id, hash, mime, datos FROM fotos WHERE id=? AND tenant_id=?').get(Number(m[1]), t);
  if (!f || f.hash !== m[2]) return res.sendStatus(404);
  const p = store.get(t, 'productos', f.producto_id);
  if (!p || !p.market || p.activo === false) return res.sendStatus(404);
  res.set({ 'Content-Type': f.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*' }).send(Buffer.from(f.datos));
});

module.exports = { panel, publico, porProducto, urlPublica, leer, archivo };
