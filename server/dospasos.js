// Vixan — verificación en dos pasos (TOTP, RFC 6238) para el ingreso al panel.
// Funciona con Google Authenticator, Microsoft Authenticator, Authy, 1Password, etc. Sin dependencias externas.
const crypto = require('crypto');
const store = require('./db');

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32(buf) {
  let bits = 0, val = 0, out = '';
  for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function desdeBase32(txt) {
  let bits = 0, val = 0; const out = [];
  for (const ch of String(txt).toUpperCase().replace(/[^A-Z2-7]/g, '')) {
    val = (val << 5) | B32.indexOf(ch); bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
function codigoEn(secreto, paso) {
  const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(paso));
  const h = crypto.createHmac('sha1', desdeBase32(secreto)).update(b).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
// Devuelve el paso de 30 s que coincide (±1 por relojes desfasados) o 0 si no coincide
function verificar(secreto, codigo, ahora = Date.now()) {
  const c = String(codigo || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(c) || !secreto) return 0;
  const paso = Math.floor(ahora / 30000);
  for (const d of [0, -1, 1]) {
    const esperado = codigoEn(secreto, paso + d);
    if (crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(c))) return paso + d;
  }
  return 0;
}

const usuario = (id) => store.db.prepare('SELECT * FROM users WHERE id=?').get(id);
const recuperacion = (u) => { try { return JSON.parse(store.descifrar(u.totp_recuperacion) || '[]'); } catch { return []; } };

// Valida el código del ingreso: TOTP (sin reutilizar el mismo paso) o un código de recuperación de un solo uso
function validarIngreso(u, codigo) {
  const secreto = store.descifrar(u.totp_secret);
  const paso = verificar(secreto, codigo);
  if (paso) {
    if (paso <= Number(u.totp_ultimo || 0)) return { ok: false, error: 'Ese código ya se usó. Esperá el próximo.' };
    store.db.prepare('UPDATE users SET totp_ultimo=? WHERE id=?').run(paso, u.id);
    return { ok: true };
  }
  const limpio = String(codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const lista = recuperacion(u);
  const i = lista.indexOf(store.sha256(limpio));
  if (limpio.length === 10 && i >= 0) {
    lista.splice(i, 1);
    store.db.prepare('UPDATE users SET totp_recuperacion=? WHERE id=?').run(store.cifrar(JSON.stringify(lista)), u.id);
    store.logEvent(u.tenant_id, u.id, 'dos_pasos_recuperacion', `Ingreso con código de recuperación (quedan ${lista.length})`);
    return { ok: true, recuperacion: true, quedan: lista.length };
  }
  return { ok: false, error: 'Código incorrecto' };
}

// Paso 1 de la activación: genera el secreto (todavía inactivo) y el QR para escanear
async function iniciar(userId) {
  const u = usuario(userId);
  if (u.totp_activo) throw Object.assign(new Error('La verificación en dos pasos ya está activa'), { status: 400 });
  const secreto = base32(crypto.randomBytes(20));
  store.db.prepare('UPDATE users SET totp_secret=? WHERE id=?').run(store.cifrar(secreto), u.id);
  const uri = `otpauth://totp/${encodeURIComponent('Vixan:' + u.email)}?secret=${secreto}&issuer=Vixan&algorithm=SHA1&digits=6&period=30`;
  const qr = await require('qrcode').toDataURL(uri, { margin: 1, width: 220 });
  return { secreto: secreto.match(/.{1,4}/g).join(' '), qr };
}
// Paso 2: confirma con un código de la app, activa y entrega 8 códigos de recuperación (se muestran una sola vez)
function confirmar(userId, codigo, tenantId) {
  const u = usuario(userId);
  const secreto = store.descifrar(u.totp_secret);
  const paso = verificar(secreto, codigo);
  if (!paso) throw Object.assign(new Error('El código no coincide. Revisá la hora del celular y probá con el siguiente.'), { status: 400 });
  const codigos = Array.from({ length: 8 }, () => crypto.randomBytes(5).toString('hex').toUpperCase());
  store.db.prepare('UPDATE users SET totp_activo=1, totp_ultimo=?, totp_recuperacion=? WHERE id=?')
    .run(paso, store.cifrar(JSON.stringify(codigos.map((c) => store.sha256(c)))), u.id);
  store.logEvent(tenantId, u.id, 'dos_pasos_activada', u.email);
  return { codigos: codigos.map((c) => c.slice(0, 5) + '-' + c.slice(5)) };
}
function desactivar(userId, tenantId, porAdmin) {
  store.db.prepare('UPDATE users SET totp_activo=0, totp_secret=NULL, totp_recuperacion=NULL, totp_ultimo=0 WHERE id=?').run(userId);
  store.logEvent(tenantId, porAdmin || userId, 'dos_pasos_desactivada', porAdmin ? `Un administrador la desactivó (usuario ${userId})` : 'El usuario la desactivó');
}
// ¿La cuenta exige verificación en dos pasos? (setting del cliente; el superadmin siempre)
function exigida(u) {
  if (u.rol === 'superadmin') return process.env.VIXAN_2FA_SUPERADMIN !== '0';
  return !!(u.tenant_id && store.getSettings(u.tenant_id).seguridad?.exigir_2fa);
}

module.exports = { verificar, codigoEn, base32, validarIngreso, iniciar, confirmar, desactivar, exigida, recuperacion };
