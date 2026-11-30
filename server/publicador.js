// Vixan — publicación automática de Vixan Tienda en el hosting del cliente (FTP).
// Cada pocos minutos arma una "firma" del catálogo publicado, la configuración de la tienda y el diseño.
// Si cambió desde la última publicación, exporta la tienda y sube por FTP solo los archivos que cambiaron.
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./db');

const RAIZ_TIENDA = path.join(__dirname, '..', 'tienda');
const CARPETA_DISENOS = path.join(RAIZ_TIENDA, 'clientes');
const CADA_MINUTOS = Number(process.env.VIXAN_PUBLICAR_MINUTOS) || 3;
const REINTENTO_MINUTOS = 15;
const PUBLIC_URL = () => (process.env.PUBLIC_URL || 'http://localhost:3000').replace(/\/$/, '');
const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');
const enCurso = new Set();

// ───────────── Configuración ─────────────
// settings.tienda_ftp (privado): { activo, host, puerto, usuario, clave, carpeta, seguro, diseno }
// settings.tienda_publicacion: estado de la última publicación (se muestra en Mi tienda)
const ftpDe = (t) => store.getSettings(t).tienda_ftp || {};
const estadoDe = (t) => store.getSettings(t).tienda_publicacion || {};
const guardarEstado = (t, cambios) => store.setSetting(t, 'tienda_publicacion', { ...estadoDe(t), ...cambios });

function disenos() {
  try {
    return fs.readdirSync(CARPETA_DISENOS, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(CARPETA_DISENOS, d.name, 'config.json')))
      .map((d) => d.name).sort();
  } catch { return []; }
}
const disenoValido = (n) => /^[a-z0-9][a-z0-9_-]{0,60}$/i.test(n || '') && disenos().includes(n);

// Arma la configuración completa de la tienda: diseño del repositorio + datos de Vixan + FTP de Mi tienda
function armarConfig(t) {
  const ftp = ftpDe(t);
  if (!disenoValido(ftp.diseno)) throw new Error('Elegí el diseño de la tienda');
  const { cargarConfig } = require('../tienda/src/config');
  const cfg = cargarConfig(path.join(CARPETA_DISENOS, ftp.diseno, 'config.json'));
  const tienda = store.getSettings(t).tienda || {};
  const dominio = tienda.dominio ? (/^https?:\/\//.test(tienda.dominio) ? tienda.dominio : `https://${tienda.dominio}`).replace(/\/$/, '') : cfg.tienda?.url;
  cfg.fuente = 'vixan';
  cfg.vixan = { url: PUBLIC_URL(), tienda: require('./cuentas').idPublico(t) };
  cfg.tienda = { ...cfg.tienda, url: dominio, ...(tienda.nombre ? { nombre: tienda.nombre } : {}) };
  cfg.ftp = { host: ftp.host, puerto: Number(ftp.puerto) || 21, usuario: ftp.usuario, carpeta: ftp.carpeta || '/public_html', seguro: ftp.seguro !== false, ignorarCertificado: !!ftp.ignorarCertificado };
  return cfg;
}

// Firma de todo lo que se ve en la tienda: si no cambia, no hay nada que publicar
function firma(t) {
  const ftp = ftpDe(t);
  const cat = require('./tienda').catalogoParaTienda(t);
  delete cat.generado;
  const dir = path.join(CARPETA_DISENOS, ftp.diseno || '');
  const archivosDiseno = (() => { try { return require('../tienda/src/config').archivosDe(dir).map(([rel, abs]) => `${rel}:${fs.statSync(abs).size}:${fs.statSync(abs).mtimeMs}`); } catch { return []; } })();
  const codigo = ['public/tienda.css', 'public/tienda.js', 'src/vistas.js', 'src/datos.js', 'package.json'].map((f) => { try { return fs.statSync(path.join(RAIZ_TIENDA, f)).mtimeMs; } catch { return 0; } });
  const tienda = { ...(store.getSettings(t).tienda || {}) };
  return sha1(JSON.stringify({ cat, tienda, ftp: { ...ftp, clave: undefined }, archivosDiseno, codigo, url: PUBLIC_URL() }));
}

// ───────────── Publicar ─────────────
async function publicar(t, { forzar = false, motivo = 'automática' } = {}) {
  if (enCurso.has(t)) throw new Error('Ya hay una publicación en curso');
  enCurso.add(t);
  const inicio = Date.now();
  const f = (() => { try { return firma(t); } catch { return ''; } })();
  guardarEstado(t, { enCurso: true, desde: new Date().toISOString() });
  try {
    const cfg = armarConfig(t);
    cfg._datos = require('./tienda').catalogoParaTienda(t);
    cfg._leerFoto = (nombre) => (nombre.startsWith('d') ? require('./diseno').leer(t, nombre.slice(1)) : require('./fotos').leer(t, nombre));
    const { publicar: subir } = require('../tienda/publicar');
    const lineas = [];
    const r = await subir({ cfg, clave: ftpDe(t).clave, forzar, log: (m) => lineas.push(String(m)) });
    const estado = { enCurso: false, ultima: new Date().toISOString(), ok: true, mensaje: '', subidos: r.subidos, borrados: r.borrados, productos: r.productos, segundos: Math.round((Date.now() - inicio) / 1000), firma: f, motivo };
    guardarEstado(t, estado);
    if (r.subidos || r.borrados || motivo !== 'automática') store.logEvent(t, null, 'tienda_publicada', `Tienda publicada (${motivo}): ${r.subidos} archivo(s) subido(s), ${r.borrados} borrado(s), ${r.productos} productos`);
    return estado;
  } catch (e) {
    const mensaje = String(e.message || e).split('\n').join(' ');
    guardarEstado(t, { enCurso: false, ultimoIntento: new Date().toISOString(), ok: false, mensaje, firmaError: f, motivo });
    store.logEvent(t, null, 'tienda_publicada', `No se pudo publicar la tienda: ${mensaje}`);
    throw new Error(mensaje);
  } finally {
    enCurso.delete(t);
  }
}

// Revisa todas las cuentas con publicación automática activa
async function revisar() {
  for (const { id: t } of store.db.prepare('SELECT id FROM tenants WHERE activo=1').all()) {
    const ftp = ftpDe(t);
    if (!ftp.activo || !ftp.host || !ftp.clave || !disenoValido(ftp.diseno) || enCurso.has(t)) continue;
    let f;
    try { f = firma(t); } catch (e) { console.error('[publicador] firma', e.message); continue; }
    const est = estadoDe(t);
    if (est.ok && est.firma === f) continue; // nada cambió
    // Después de un error, se reintenta si cambió algo o cada 15 minutos
    if (est.ok === false && est.firmaError === f && Date.now() - new Date(est.ultimoIntento || 0).getTime() < REINTENTO_MINUTOS * 60000) continue;
    try { await publicar(t, { motivo: 'automática' }); } catch (e) { console.error(`[publicador] cuenta ${t}: ${e.message}`); }
  }
}
let revisando = false;
const tick = () => { if (revisando) return; revisando = true; revisar().catch((e) => console.error('[publicador]', e.message)).finally(() => { revisando = false; }); };
setTimeout(tick, 30000).unref();
setInterval(tick, CADA_MINUTOS * 60000).unref();
// Una publicación que quedó "en curso" por un reinicio del servidor se marca como terminada
for (const { id: t } of store.db.prepare('SELECT id FROM tenants').all()) { if (estadoDe(t).enCurso) guardarEstado(t, { enCurso: false }); }

// ───────────── Panel (Mi tienda → Publicación automática) ─────────────
const panel = express.Router();
const wrap = (fn) => async (req, res) => { try { res.json({ ok: true, data: await fn(req) }); } catch (e) { res.status(400).json({ ok: false, error: e.message }); } };
const soloAdmin = (req, res, next) => (['superadmin', 'admin'].includes(req.user.rol) ? next() : res.status(403).json({ ok: false, error: 'Sin permiso' }));

panel.get('/', wrap((req) => {
  const t = req.tenantId; const ftp = ftpDe(t);
  let pendiente = null;
  try { const est = estadoDe(t); pendiente = ftp.activo && est.ok ? est.firma !== firma(t) : null; } catch { /* sin diseño */ }
  return {
    ftp: { ...ftp, clave: ftp.clave ? '••••••••' : '' },
    estado: { ...estadoDe(t), enCurso: enCurso.has(t), firma: undefined, firmaError: undefined },
    pendiente, disenos: disenos(), cadaMinutos: CADA_MINUTOS,
  };
}));
panel.put('/', soloAdmin, wrap((req) => {
  const t = req.tenantId; const b = req.body || {}; const ant = ftpDe(t);
  const diseno = String(b.diseno || '');
  if (diseno && !disenoValido(diseno)) throw new Error('Ese diseño no existe');
  const nuevo = {
    activo: !!b.activo, host: String(b.host || '').trim().replace(/^ftps?:\/\//, '').replace(/\/.*$/, ''), puerto: Number(b.puerto) || 21,
    usuario: String(b.usuario || '').trim(), carpeta: String(b.carpeta || '/public_html').trim() || '/public_html', seguro: b.seguro !== false, diseno,
    clave: b.clave && b.clave !== '••••••••' ? String(b.clave) : ant.clave || '', ignorarCertificado: !!ant.ignorarCertificado,
  };
  if (nuevo.activo && (!nuevo.host || !nuevo.usuario || !nuevo.clave || !nuevo.diseno)) throw new Error('Para activar la publicación automática completá servidor, usuario, contraseña y diseño');
  store.setSetting(t, 'tienda_ftp', nuevo);
  return true;
}));
panel.post('/probar', soloAdmin, wrap(async (req) => {
  const t = req.tenantId; const ftp = ftpDe(t);
  const cfg = { ftp: { host: ftp.host, puerto: ftp.puerto, usuario: ftp.usuario, carpeta: ftp.carpeta, seguro: ftp.seguro !== false, ignorarCertificado: !!ftp.ignorarCertificado } };
  return require('../tienda/publicar').probarConexion({ cfg, clave: ftp.clave });
}));
panel.post('/publicar', soloAdmin, wrap((req) => publicar(req.tenantId, { forzar: !!req.body?.forzar, motivo: 'manual' })));

module.exports = { panel, publicar, revisar, firma, disenos };
