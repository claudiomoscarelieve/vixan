// Vixan — diseño editable de la tienda (Ecommerce → Diseño).
// Guarda en settings.tienda_diseno los textos e imágenes que el cliente cambia desde Vixan:
//  · Portada: carrusel de 1 a 3 imágenes que pasan solas, o dos banners juntos.
//  · Banners de los bloques "Ofertas para tu negocio" y "Lo más pedido".
//  · Textos de información de compra de la ficha de producto y de la página Mayoristas.
// Lo que no se cambió sigue saliendo del config.json del diseño (tienda/clientes/<diseño>/).
// Las imágenes se guardan en la base (entran en las copias) y al publicar se copian al hosting.
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./db');

store.db.exec(`
CREATE TABLE IF NOT EXISTS tienda_imagenes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id INTEGER NOT NULL,
  hash TEXT NOT NULL,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  ancho INTEGER, alto INTEGER,
  datos BLOB NOT NULL,
  creado TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS tienda_imagenes_t ON tienda_imagenes (tenant_id);
`);

const MAX_BYTES = 4 * 1024 * 1024;
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const RE_ARCHIVO = /^(\d+)-([a-f0-9]{10})\.(jpg|png|webp)$/;
const PUBLIC_URL = () => (process.env.PUBLIC_URL || 'http://localhost:3000').replace(/\/$/, '');
const CARPETA_DISENOS = path.join(__dirname, '..', 'tienda', 'clientes');
const MAX_HERO = 3;

function tipoReal(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
const archivo = (f) => `${f.id}-${f.hash}.${EXT[f.mime] || 'jpg'}`;
const urlPublica = (idPublico, nombre) => `${PUBLIC_URL()}/api/v1/tienda/publico/${encodeURIComponent(idPublico)}/imagenes/${nombre}`;

function buscar(t, nombre) {
  const m = RE_ARCHIVO.exec(String(nombre || ''));
  if (!m) return null;
  const f = store.db.prepare('SELECT id, hash, mime, datos FROM tienda_imagenes WHERE id=? AND tenant_id=?').get(Number(m[1]), t);
  return f && f.hash === m[2] ? f : null;
}
// Bytes de una imagen por su nombre de archivo (lo usa el publicador al copiarlas al hosting)
const leer = (t, nombre) => { const f = buscar(t, nombre); return f ? Buffer.from(f.datos) : null; };

// ───────────── Valores ─────────────
const CAMPOS_FICHA = ['modalidad', 'modalidadDetalle', 'disponibilidad', 'pagos', 'textoEnlacePagos', 'envios', 'despacho', 'devolucion', 'textoEnlaceTerminos', 'infoPagos', 'textoTerminos'];
const FICHA_GENERICA = {
  modalidad: 'Venta mayorista', modalidadDetalle: 'Venta exclusiva a comercios y revendedores mayoristas', disponibilidad: 'Disponibilidad mayorista inmediata',
  pagos: 'Pago con Mercado Pago o transferencia', textoEnlacePagos: 'Ver información de pago',
  envios: 'Envíos a todo el país', despacho: 'Despachamos al acreditarse el pago; el costo del envío se coordina con la tienda.',
  devolucion: 'Garantía de devolución de 30 días', textoEnlaceTerminos: 'Términos y condiciones', infoPagos: '', textoTerminos: '',
};
const banner = (b = {}) => ({ titulo: b.titulo || '', texto: b.texto || '', enlace: b.enlace || '', imagen: b.imagen || '' });

// Lo que trae el config.json del diseño elegido en Mi tienda (o valores genéricos)
function original(t) {
  let cfg = {};
  const nombre = (store.getSettings(t).tienda_ftp || {}).diseno;
  if (/^[a-z0-9][a-z0-9_-]{0,60}$/i.test(nombre || '')) {
    try { cfg = JSON.parse(fs.readFileSync(path.join(CARPETA_DISENOS, nombre, 'config.json'), 'utf8')); } catch { cfg = {}; }
  }
  const banners = (cfg.banners || [{ titulo: 'Novedades', texto: 'Mirá lo último que llegó', enlace: '/novedades' }, { titulo: 'Ofertas', texto: 'Precios especiales por tiempo limitado', enlace: '/ofertas' }]).map(banner);
  const bloques = (cfg.bloquesOfertas?.length ? cfg.bloquesOfertas : [
    { titulo: 'Ofertas para tu negocio', texto: 'Precios especiales por tiempo limitado.', banner: { titulo: 'Para tu local', texto: 'Todo para equipar tu negocio', enlace: '/catalogo' } },
    { titulo: 'Lo más pedido', texto: 'Los productos que más reponen nuestros clientes.', banner: { titulo: 'Novedades', texto: 'Mirá lo último que llegó', enlace: '/novedades' } },
  ]).slice(0, 2).map((b) => ({ titulo: b.titulo || '', texto: b.texto || '', banner: banner(b.banner) }));
  const ficha = Object.fromEntries(CAMPOS_FICHA.map((k) => [k, cfg.compra?.[k] ?? FICHA_GENERICA[k]]));
  return {
    hero: { modo: cfg.hero?.modo === 'carrusel' ? 'carrusel' : 'doble', segundos: Number(cfg.hero?.segundos) || 6, banners },
    bloques, ficha, paginaMayoristas: cfg.paginas?.mayoristas || '',
  };
}

const texto = (v, max = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const enlace = (v) => { const s = texto(v, 300); return !s || /^(\/|https?:\/\/|#|mailto:|tel:)/i.test(s) ? s : `/${s.replace(/^\/+/, '')}`; };
function limpiarBanner(t, b = {}) {
  const img = String(b.imagen || '').trim();
  let imagen = '';
  if (RE_ARCHIVO.test(img)) { if (!buscar(t, img)) throw new Error('Una de las imágenes ya no existe: volvé a subirla'); imagen = img; }
  else if (/^https:\/\/\S+$/i.test(img)) imagen = img.slice(0, 500);
  else if (img) throw new Error('La imagen tiene que ser una subida a Vixan o una dirección https://');
  return { titulo: texto(b.titulo, 80), texto: texto(b.texto, 160), enlace: enlace(b.enlace), imagen };
}
function limpiar(t, d = {}) {
  const modo = d.hero?.modo === 'carrusel' ? 'carrusel' : 'doble';
  const banners = (Array.isArray(d.hero?.banners) ? d.hero.banners : []).slice(0, modo === 'carrusel' ? MAX_HERO : 2).map((b) => limpiarBanner(t, b))
    .filter((b) => b.titulo || b.texto || b.imagen);
  if (!banners.length) throw new Error('La portada necesita al menos una imagen o un título');
  const base = original(t);
  return {
    hero: { modo, segundos: Math.min(15, Math.max(3, Math.round(Number(d.hero?.segundos) || 6))), banners },
    bloques: base.bloques.map((b0, i) => { const b = d.bloques?.[i] || {}; return { titulo: texto(b.titulo, 80) || b0.titulo, texto: texto(b.texto, 160), banner: limpiarBanner(t, b.banner) }; }),
    ficha: Object.fromEntries(CAMPOS_FICHA.map((k) => [k, texto(d.ficha?.[k], ['infoPagos', 'textoTerminos', 'despacho'].includes(k) ? 1500 : 160)])),
    paginaMayoristas: texto(d.paginaMayoristas, 2000),
  };
}
const usadas = (d) => new Set([...(d?.hero?.banners || []), ...(d?.bloques || []).map((b) => b.banner)].map((b) => b?.imagen).filter((x) => RE_ARCHIVO.test(x || '')));

// Para el catálogo que recibe la tienda: el diseño guardado con las imágenes como direcciones públicas (null = usar config.json)
function paraTienda(t, idPublico) {
  const d = store.getSettings(t).tienda_diseno;
  if (!d) return null;
  const url = (b) => ({ ...b, imagen: RE_ARCHIVO.test(b.imagen || '') ? urlPublica(idPublico, b.imagen) : b.imagen || '' });
  return { ...d, hero: { ...d.hero, banners: d.hero.banners.map(url) }, bloques: d.bloques.map((b) => ({ ...b, banner: url(b.banner) })) };
}

// Enlaces sugeridos para los banners
function enlaces(t) {
  const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const fijos = [['/catalogo', 'Catálogo completo'], ['/ofertas', 'Ofertas'], ['/mas-pedidos', 'Lo más pedido'], ['/novedades', 'Novedades'], ['/mayoristas', 'Mayoristas'], ['/cuenta', 'Ingresar / crear cuenta']];
  let cats = [];
  try { cats = [...new Set(require('./tienda').catalogoParaTienda(t).productos.map((p) => p.categoria).filter(Boolean))].sort(); } catch { /* sin catálogo */ }
  return [...fijos, ...cats.map((c) => [`/c/${slug(c)}`, `Categoría: ${c}`])];
}

// ───────────── Panel (Ecommerce → Diseño) ─────────────
const panel = express.Router();
const soloAdmin = (req, res, next) => (['superadmin', 'admin'].includes(req.user?.rol) ? next() : res.status(403).json({ ok: false, error: 'Solo un administrador puede cambiar el diseño de la tienda' }));
const wrap = (fn) => (req, res) => { try { res.json({ ok: true, data: fn(req) }); } catch (e) { res.status(e.status || 400).json({ ok: false, error: e.message }); } };

panel.get('/', wrap((req) => {
  const guardado = store.getSettings(req.tenantId).tienda_diseno || null;
  return { diseno: guardado || original(req.tenantId), personalizado: !!guardado, enlaces: enlaces(req.tenantId), maxHero: MAX_HERO };
}));
panel.put('/', soloAdmin, wrap((req) => {
  const t = req.tenantId;
  const d = limpiar(t, req.body || {});
  store.setSetting(t, 'tienda_diseno', d);
  // Borra las imágenes que ya no usa ningún banner
  const enUso = usadas(d);
  for (const f of store.db.prepare('SELECT id, hash, mime FROM tienda_imagenes WHERE tenant_id=?').all(t)) {
    if (!enUso.has(archivo(f))) store.db.prepare('DELETE FROM tienda_imagenes WHERE id=?').run(f.id);
  }
  store.logEvent(t, req.user.id, 'tienda_diseno', 'Diseño de la tienda actualizado');
  return { diseno: d, personalizado: true };
}));
panel.delete('/', soloAdmin, wrap((req) => {
  store.setSetting(req.tenantId, 'tienda_diseno', null);
  store.db.prepare('DELETE FROM tienda_imagenes WHERE tenant_id=?').run(req.tenantId);
  store.logEvent(req.tenantId, req.user.id, 'tienda_diseno', 'Diseño de la tienda vuelto al original');
  return { diseno: original(req.tenantId), personalizado: false };
}));
panel.post('/imagen', soloAdmin, wrap((req) => {
  const buf = Buffer.from(String(req.body?.datos || '').replace(/^data:[^,]+,/, ''), 'base64');
  if (!buf.length) throw new Error('La imagen está vacía');
  if (buf.length > MAX_BYTES) throw new Error('La imagen es muy grande (máximo 4 MB)');
  const mime = tipoReal(buf);
  if (!mime) throw new Error('El archivo no es una imagen JPG, PNG o WebP');
  const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);
  const hay = store.db.prepare('SELECT id, hash, mime FROM tienda_imagenes WHERE tenant_id=? AND hash=?').get(req.tenantId, hash);
  if (hay) return { archivo: archivo(hay) };
  const r = store.db.prepare('INSERT INTO tienda_imagenes (tenant_id, hash, mime, bytes, ancho, alto, datos) VALUES (?,?,?,?,?,?,?)')
    .run(req.tenantId, hash, mime, buf.length, Number(req.body?.ancho) || null, Number(req.body?.alto) || null, buf);
  return { archivo: archivo({ id: Number(r.lastInsertRowid), hash, mime }) };
}));
// La imagen en sí, para verla en el panel
panel.get('/imagen/:archivo', (req, res) => {
  const f = buscar(req.tenantId, req.params.archivo);
  if (!f) return res.sendStatus(404);
  res.set({ 'Content-Type': f.mime, 'Cache-Control': 'private, max-age=86400' }).send(Buffer.from(f.datos));
});

// ───────────── Público (tienda) ─────────────
const publico = express.Router();
publico.get('/:tid/imagenes/:archivo', (req, res) => {
  const f = req.tenantId && buscar(req.tenantId, req.params.archivo);
  if (!f) return res.sendStatus(404);
  res.set({ 'Content-Type': f.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*' }).send(Buffer.from(f.datos));
});

module.exports = { panel, publico, paraTienda, leer, original };
