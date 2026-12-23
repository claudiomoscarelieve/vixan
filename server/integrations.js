// Vixan — integraciones con Mercado Libre y WooCommerce.
// Mercado Libre: OAuth 2.0 + notificaciones (topic orders_v2) → crea el pedido.
// WooCommerce: webhook "Order created" firmado con HMAC; la sincronización por API REST está en woo.js.
const express = require('express');
const crypto = require('crypto');
const store = require('./db');

const ML_AUTH = 'https://auth.mercadolibre.com.ar/authorization';
const ML_API = 'https://api.mercadolibre.com';
const env = (k) => process.env[k] || '';
const baseUrl = () => env('PUBLIC_URL') || 'http://localhost:3000';

function tenantByKey(key) {
  return store.db.prepare('SELECT * FROM tenants WHERE webhook_key=? AND activo=1').get(String(key || ''));
}
function existePedido(t, origen, externalId) {
  return store.porExterno(t, 'pedidos', externalId).some((p) => p.origen === origen);
}
const mapEstadoWoo = (s) => ({ pending: 'pendiente', processing: 'para_armar', 'on-hold': 'pendiente', completed: 'entregado', cancelled: 'cancelado', refunded: 'cancelado', failed: 'cancelado' }[s] || 'pendiente');

function pedidoDesdeWoo(t, o, cuenta, cacheClientes) {
  if (existePedido(t, 'woocommerce', o.id)) return null;
  const b = o.billing || {}; const s = o.shipping || {};
  // Cada pedido crea o vincula su cliente (por email o documento) con el DNI/CUIT del checkout
  const wc = require('./woo-clientes');
  const datos = wc.datosDePedido(o, store.getSettings(t).woo || {});
  const { cliente } = wc.vincularCliente(t, datos, cacheClientes);
  return store.create(t, 'pedidos', {
    cliente_id: cliente.id, doc: datos.doc || '', condicion_iva: datos.condicion_iva || '',
    numero: `WC-${o.number || o.id}`, external_id: o.id, origen: 'woocommerce', cuenta: cuenta || 'WooCommerce',
    fecha: o.date_created_gmt ? o.date_created_gmt + 'Z' : new Date().toISOString(), plataforma: 'WooCommerce',
    tipo_envio: (o.shipping_lines || [])[0]?.method_title || 'Vixan 24 h',
    cliente: `${b.first_name || ''} ${b.last_name || ''}`.trim() || b.email || 'Cliente Woo', email: b.email, telefono: b.phone,
    direccion: [s.address_1 || b.address_1, s.address_2 || b.address_2].filter(Boolean).join(' '), localidad: s.city || b.city, cp: s.postcode || b.postcode, provincia: s.state || b.state || '',
    items: (o.line_items || []).map((i) => ({ sku: i.sku || `WC-${i.product_id}`, nombre: i.name, cantidad: Number(i.quantity), precio: Number(i.price) })),
    total: Number(o.total), costo_envio: Number(o.shipping_total) || 0, comision: 0, impuestos: 0, deposito: 'Central',
    pago: o.date_paid_gmt || ['processing', 'completed'].includes(o.status) ? 'Pagado' : 'Pendiente', metodo_pago: o.payment_method_title || '',
    estado: mapEstadoWoo(o.status),
  });
}

async function mlToken(t) {
  const cfg = store.getSettings(t).ml || {};
  if (!cfg.access_token) throw new Error('Mercado Libre no está conectado');
  if (cfg.expires_at && Date.now() < cfg.expires_at - 60000) return cfg;
  const r = await fetch(`${ML_API}/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams({ grant_type: 'refresh_token', client_id: env('ML_CLIENT_ID'), client_secret: env('ML_CLIENT_SECRET'), refresh_token: cfg.refresh_token }) });
  const j = await r.json();
  if (!r.ok) {
    // refresh_token inválido (la app se quitó en ML o se revocó): se borra y se pide reconectar
    if (r.status === 400 || r.status === 401) { store.setSetting(t, 'ml', { nickname: cfg.nickname, user_id: cfg.user_id, desconectado: new Date().toISOString() }); store.logEvent(t, null, 'ml.alerta', 'El token fue rechazado: hay que volver a conectar Mercado Libre'); }
    throw new Error('No se pudo renovar el acceso a Mercado Libre. Volvé a conectar la cuenta.');
  }
  const next = { ...cfg, access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + j.expires_in * 1000 };
  store.setSetting(t, 'ml', next);
  return next;
}
async function importarOrdenML(t, orderId) {
  if (existePedido(t, 'mercadolibre', orderId)) return null;
  const cfg = await mlToken(t);
  const r = await fetch(`${ML_API}/orders/${orderId}`, { headers: { Authorization: `Bearer ${cfg.access_token}` } });
  const o = await r.json();
  if (!r.ok) throw new Error('Orden no encontrada en tu cuenta de Mercado Libre');
  // Control de acceso: la orden tiene que ser del vendedor conectado a ESTE cliente
  if (cfg.user_id && Number(o.seller?.id) !== Number(cfg.user_id)) throw new Error('La orden no pertenece a tu cuenta de Mercado Libre');
  let envio = {};
  if (o.shipping?.id) {
    const sr = await fetch(`${ML_API}/shipments/${o.shipping.id}`, { headers: { Authorization: `Bearer ${cfg.access_token}` } });
    if (sr.ok) envio = await sr.json();
  }
  const tipo = envio.logistic_type === 'self_service' ? 'Flex' : envio.logistic_type === 'fulfillment' ? 'Full' : envio.logistic_type === 'cross_docking' ? 'Colecta' : 'Mercado Envíos';
  const dir = envio.receiver_address || {};
  return store.create(t, 'pedidos', {
    numero: `ML-${o.id}`, external_id: o.id, origen: 'mercadolibre', cuenta: cfg.nickname || 'Mercado Libre', fecha: o.date_created, plataforma: 'Mercado Libre', tipo_envio: tipo,
    cliente: o.buyer?.nickname || 'Comprador ML', direccion: [dir.street_name, dir.street_number].filter(Boolean).join(' '), localidad: dir.city?.name || '', cp: dir.zip_code || '', provincia: dir.state?.name || '',
    items: (o.order_items || []).map((i) => ({ sku: i.item?.seller_sku || i.item?.id, nombre: i.item?.title, cantidad: i.quantity, precio: i.unit_price })),
    total: o.total_amount, comision: (o.order_items || []).reduce((a, i) => a + (Number(i.sale_fee) || 0) * i.quantity, 0), costo_envio: 0, impuestos: 0, deposito: 'Central',
    pago: o.status === 'paid' ? 'Pagado' : 'Pendiente', metodo_pago: 'Mercado Pago', estado: o.status === 'cancelled' ? 'cancelado' : 'para_armar', tracking: envio.tracking_number || '',
  });
}

// ───────── Rutas públicas (las llaman ML / Woo) ─────────
const publicRouter = express.Router();

publicRouter.post('/woocommerce/:key', (req, res) => {
  const t = tenantByKey(req.params.key);
  if (!t) return res.status(404).end();
  const secret = (store.getSettings(t.id).woo || {}).webhook_secret;
  if (!secret) return res.status(401).json({ ok: false, error: 'Falta el secreto del webhook: cargalo en Integraciones' });
  {
    const sig = crypto.createHmac('sha256', secret).update(req.rawBody || '').digest('base64');
    const recv = String(req.headers['x-wc-webhook-signature'] || '');
    if (sig.length !== recv.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(recv))) return res.status(401).json({ ok: false, error: 'Firma inválida' });
  }
  if (!req.body || !req.body.id) return res.json({ ok: true, ping: true }); // Woo manda un ping al crear el webhook
  const p = pedidoDesdeWoo(t.id, req.body);
  if (p) require('./woo').programarEnvioStock(t.id);
  store.logEvent(t.id, null, 'woo.webhook', { order: req.body.id, creado: !!p });
  res.json({ ok: true, creado: !!p });
});

// OAuth: el "state" es aleatorio, de un solo uso, vence en 10 min y queda atado al cliente y al usuario que tocó Conectar
// (evita CSRF y no expone claves internas). Con ML_PKCE=1 en el .env también se usa PKCE (S256).
const estadosOAuth = new Map();
const usarPKCE = () => env('ML_PKCE') === '1';
function nuevoEstado(tenantId, userId) {
  for (const [k, v] of estadosOAuth) if (Date.now() - v.t > 10 * 60000) estadosOAuth.delete(k);
  const state = crypto.randomBytes(24).toString('base64url');
  const verifier = crypto.randomBytes(48).toString('base64url');
  estadosOAuth.set(state, { tenantId, userId, verifier, t: Date.now() });
  return { state, challenge: crypto.createHash('sha256').update(verifier).digest('base64url') };
}
publicRouter.get('/ml/callback', async (req, res) => {
  const st = estadosOAuth.get(String(req.query.state || ''));
  estadosOAuth.delete(String(req.query.state || ''));
  try {
    if (!st || Date.now() - st.t > 10 * 60000 || !req.query.code) throw new Error('El enlace venció o no es válido. Volvé a tocar Conectar en Vixan.');
    const t = store.db.prepare('SELECT * FROM tenants WHERE id=? AND activo=1').get(st.tenantId);
    if (!t) throw new Error('Cuenta inexistente o suspendida');
    const cuerpo = { grant_type: 'authorization_code', client_id: env('ML_CLIENT_ID'), client_secret: env('ML_CLIENT_SECRET'), code: String(req.query.code), redirect_uri: `${baseUrl()}/api/hooks/ml/callback` };
    if (usarPKCE()) cuerpo.code_verifier = st.verifier;
    const r = await fetch(`${ML_API}/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams(cuerpo) });
    const j = await r.json();
    if (!r.ok) throw new Error('Mercado Libre rechazó la autorización');
    const me = await (await fetch(`${ML_API}/users/me`, { headers: { Authorization: `Bearer ${j.access_token}` } })).json();
    // Una cuenta de ML solo puede estar conectada a un cliente de Vixan
    const otro = store.db.prepare("SELECT tenant_id FROM settings WHERE key='ml' AND json_extract(value,'$.user_id')=? AND tenant_id<>?").get(Number(j.user_id), t.id);
    if (otro) throw new Error('Esa cuenta de Mercado Libre ya está conectada a otra cuenta de Vixan.');
    store.setSetting(t.id, 'ml', { ...(store.getSettings(t.id).ml || {}), access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + j.expires_in * 1000, user_id: j.user_id, nickname: me.nickname, scope: j.scope || '' });
    store.logEvent(t.id, st.userId, 'ml.conectado', `Cuenta ${me.nickname} (${j.user_id})`);
    res.redirect('/#integraciones');
  } catch (e) { res.status(400).type('text/plain').send(`No se pudo conectar Mercado Libre: ${e.message}`); }
});

// Idempotencia: ML puede repetir la misma notificación; se procesa una vez por recurso y momento de envío
const notifVistas = new Map();
function yaVista(clave) {
  const ahora = Date.now();
  if (notifVistas.size > 5000) for (const [k, t] of notifVistas) if (ahora - t > 3600000) notifVistas.delete(k);
  if (notifVistas.has(clave)) return true;
  notifVistas.set(clave, ahora); return false;
}
// ML manda TODAS las notificaciones de la app a una única URL: se busca el cliente por user_id
publicRouter.post('/mercadolibre', async (req, res) => {
  res.status(200).end(); // ML exige respuesta rápida
  const { topic, resource, user_id, application_id, sent } = req.body || {};
  // Solo notificaciones de NUESTRA app; el contenido no se usa: se vuelve a consultar el recurso a la API oficial
  if (!env('ML_CLIENT_ID') || String(application_id) !== env('ML_CLIENT_ID')) return;
  if (!['orders_v2', 'orders'].includes(topic) || !/^\/orders\/\d+$/.test(String(resource || ''))) return;
  if (yaVista(`${user_id}|${resource}|${sent || ''}`)) return;
  const row = store.db.prepare("SELECT tenant_id FROM settings WHERE key='ml' AND json_extract(value,'$.user_id')=?").get(Number(user_id));
  if (!row) return;
  try { await importarOrdenML(row.tenant_id, String(resource).split('/').pop()); } catch (e) { store.logEvent(row.tenant_id, null, 'ml.error', e.message); }
});

// ───────── Rutas privadas (panel) ─────────
const privateRouter = express.Router();
privateRouter.get('/estado', (req, res) => {
  const s = store.getSettings(req.tenantId);
  const t = store.db.prepare('SELECT webhook_key FROM tenants WHERE id=?').get(req.tenantId);
  res.json({ ok: true, data: {
    ml: { conectado: !!s.ml?.access_token, nickname: s.ml?.nickname || null, appConfigurada: !!env('ML_CLIENT_ID') },
    woo: { conectado: !!s.woo?.url, url: s.woo?.url || null, webhookUrl: `${baseUrl()}/api/hooks/woocommerce/${t?.webhook_key}` },
    mlNotificaciones: `${baseUrl()}/api/hooks/mercadolibre`,
  } });
});
privateRouter.post('/ml/conectar', (req, res) => {
  if (!env('ML_CLIENT_ID')) return res.status(400).json({ ok: false, error: 'Falta configurar ML_CLIENT_ID y ML_CLIENT_SECRET en el servidor (ver README).' });
  if (!['superadmin', 'admin'].includes(req.user?.rol)) return res.status(403).json({ ok: false, error: 'Solo un administrador puede conectar Mercado Libre' });
  const { state, challenge } = nuevoEstado(req.tenantId, req.user.id);
  const p = new URLSearchParams({ response_type: 'code', client_id: env('ML_CLIENT_ID'), redirect_uri: `${baseUrl()}/api/hooks/ml/callback`, state });
  if (usarPKCE()) { p.set('code_challenge', challenge); p.set('code_challenge_method', 'S256'); }
  res.json({ ok: true, data: { url: `${ML_AUTH}?${p}` } });
});
// Desconectar: borra los tokens guardados (para cortar el acceso también hay que quitar la app en la cuenta de ML)
privateRouter.post('/ml/desconectar', (req, res) => {
  if (!['superadmin', 'admin'].includes(req.user?.rol)) return res.status(403).json({ ok: false, error: 'Solo un administrador' });
  const ml = store.getSettings(req.tenantId).ml || {};
  store.setSetting(req.tenantId, 'ml', {});
  store.logEvent(req.tenantId, req.user.id, 'ml.desconectado', ml.nickname || '');
  res.json({ ok: true, data: true });
});
privateRouter.post('/ml/importar', async (req, res) => {
  if (!/^\d{6,20}$/.test(String(req.body?.orderId || ''))) return res.status(400).json({ ok: false, error: 'Número de orden inválido' });
  try { res.json({ ok: true, data: await importarOrdenML(req.tenantId, String(req.body.orderId)) }); } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
});
privateRouter.post('/woo/config', (req, res) => {
  const woo = require('./woo');
  const prev = woo.cfgDe(req.tenantId);
  const b = req.body || {};
  const keep = (k) => (b[k] ? String(b[k]).trim() : prev[k]); // vacío = conservar la clave guardada
  const url = String(b.url ?? prev.url ?? '').trim().replace(/\/$/, '');
  if (url && !/^https?:\/\//.test(url)) return res.status(400).json({ ok: false, error: 'La URL tiene que empezar con https://' });
  store.setSetting(req.tenantId, 'woo', { ...prev, url, consumer_key: keep('consumer_key'), consumer_secret: keep('consumer_secret'), webhook_secret: keep('webhook_secret'), auto: !!b.auto, enviar_stock: !!b.enviar_stock });
  res.json({ ok: true, data: true });
});
privateRouter.get('/woo/estado', (req, res) => {
  const c = require('./woo').cfgDe(req.tenantId);
  const vinculados = store.list(req.tenantId, 'productos').filter((p) => p.woo_id).length;
  res.json({ ok: true, data: { url: c.url || '', tieneClaves: !!(c.consumer_key && c.consumer_secret), tieneSecretoWebhook: !!c.webhook_secret, auto: !!c.auto, enviar_stock: !!c.enviar_stock, ultima_sync_pedidos: c.ultima_sync_pedidos || null, ultimo_envio_stock: c.ultimo_envio_stock || null, ultima_import_productos: c.ultima_import_productos || null, ultimo_error: c.ultimo_error || null, ultimo_error_stock: c.ultimo_error_stock || null, ultima_import_clientes: c.ultima_import_clientes || null, campo_doc: c.campo_doc || '', campo_cond: c.campo_cond || '', clientesWoo: store.list(req.tenantId, 'clientes').filter((x) => x.origen === 'WooCommerce' || x.woo_customer_id).length, vinculados, minutos: Number(process.env.WOO_SYNC_MINUTOS) || 5 } });
});
const wooAccion = (fn) => async (req, res) => {
  try { res.json({ ok: true, data: await fn(req) }); } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
};
privateRouter.post('/woo/importar-productos', wooAccion((req) => require('./woo').exclusivo(req.tenantId, () => require('./woo').importarProductos(req.tenantId, { stockInicial: req.body?.stockInicial !== false }))));
privateRouter.post('/woo/sincronizar', wooAccion((req) => require('./woo').exclusivo(req.tenantId, () => require('./woo').sincronizarPedidos(req.tenantId))));
privateRouter.get('/woo/campos', wooAccion((req) => require('./woo').detectarCamposCheckout(req.tenantId)));
privateRouter.post('/woo/importar-clientes', wooAccion((req) => require('./woo').exclusivo(req.tenantId, () => require('./woo').importarClientes(req.tenantId))));
privateRouter.post('/woo/campos', (req, res) => {
  const woo = require('./woo');
  store.setSetting(req.tenantId, 'woo', { ...woo.cfgDe(req.tenantId), campo_doc: String(req.body.campo_doc || '').trim(), campo_cond: String(req.body.campo_cond || '').trim() });
  res.json({ ok: true, data: true });
});
privateRouter.post('/woo/enviar-stock', wooAccion((req) => require('./woo').enviarStock(req.tenantId, { forzar: true })));

// ───────────── Resumen de integraciones (pantalla Integraciones) ─────────────
// Un canal puede tener cuentas; cada cuenta muestra su actividad y qué sincroniza (stock, precio, lista y recargo).
const CANALES = [
  { id: 'mercadolibre', nombre: 'Mercado Libre', descripcion: 'Ventas, stock y precios de tu cuenta de Mercado Libre.' },
  { id: 'woocommerce', nombre: 'WooCommerce', descripcion: 'Pedidos, clientes, stock y precios de tu tienda WooCommerce.' },
  { id: 'ecommerce', nombre: 'Ecommerce', descripcion: 'Tu tienda online de Vixan: catálogo, precios y stock publicados.' },
  { id: 'tiendanube', nombre: 'Tienda Nube', descripcion: 'Ventas, stock y precios de tu tienda en Tienda Nube.' },
  { id: 'shopify', nombre: 'Shopify', descripcion: 'Ventas, stock y precios de tu tienda en Shopify.' },
  { id: 'vtex', nombre: 'VTEX', descripcion: 'Ventas, stock y precios de tu tienda en VTEX.' },
];
const hace7 = () => Date.now() - 7 * 86400000;
const hostDe = (u) => { try { return new URL(/^https?:/.test(u) ? u : `https://${u}`).host.replace(/^www\./, ''); } catch { return u || ''; } };

function resumen(t) {
  const s = store.getSettings(t);
  const pedidos = store.list(t, 'pedidos');
  const ventas7 = (plats) => pedidos.filter((p) => plats.includes(p.plataforma) && p.estado !== 'cancelado' && new Date(p.fecha).getTime() >= hace7()).length;
  const ctx = require('./catalogo').contexto(t, { stock: false });
  const listas = [{ id: 'general', nombre: 'Precio general' }, ...ctx.listas.filter((l) => !l.archivada).map((l) => ({ id: String(l.id), nombre: l.nombre }))];
  const nombreLista = (id) => listas.find((l) => String(l.id) === String(id || 'general'))?.nombre || 'Precio general';
  const cuentas = {};

  // Mercado Libre (una cuenta)
  if (s.ml?.access_token) {
    const pubs = store.list(t, 'publicaciones').filter((p) => /mercado/i.test(p.canal || 'Mercado Libre'));
    const ult = pedidos.filter((p) => p.plataforma === 'Mercado Libre').map((p) => p.fecha).sort().pop() || null;
    const sinSync = pubs.filter((p) => p.sync === false).length;
    cuentas.mercadolibre = [{
      id: 'ml', nombre: s.ml.nickname || 'Mercado Libre', detalle: s.ml.user_id ? `ML ${s.ml.user_id}` : '', principal: true,
      publicaciones: pubs.length, pausadas: pubs.filter((p) => p.estado === 'Pausada').length, ventas7d: ventas7(['Mercado Libre']),
      sync: ult, errores: sinSync, errorTexto: sinSync ? `${sinSync} publicaciones sin sincronizar` : '',
      estado: 'Conectada',
      stock: { on: !!s.ml.enviar_stock, editable: false }, precio: { on: !!s.ml.enviar_precio, editable: false },
      lista: s.ml.lista || 'general', listaNombre: nombreLista(s.ml.lista), recargo: Number(s.ml.recargo) || 0, listaEditable: true,
      nota: 'El envío de stock y precio a Mercado Libre se activa cuando se complete la integración. La lista y el recargo ya quedan guardados.',
    }];
  }
  // WooCommerce (una cuenta)
  const w = s.woo || {};
  if (w.url && w.consumer_key && w.consumer_secret) {
    const vinc = store.list(t, 'productos').filter((p) => p.woo_id).length;
    const errores = [w.ultimo_error, w.ultimo_error_stock, w.ultimo_error_precio].filter(Boolean);
    cuentas.woocommerce = [{
      id: 'woo', nombre: hostDe(w.url), detalle: w.url, principal: true,
      publicaciones: vinc, ventas7d: ventas7(['WooCommerce']),
      sync: [w.ultima_sync_pedidos, w.ultimo_envio_stock, w.ultimo_envio_precio].filter(Boolean).sort().pop() || null,
      errores: errores.length, errorTexto: errores.join(' · '),
      estado: w.ultimo_error ? 'Para revisar' : 'Conectada',
      stock: { on: !!w.enviar_stock, editable: true }, precio: { on: !!w.enviar_precio, editable: true },
      lista: w.lista || 'general', listaNombre: nombreLista(w.lista), recargo: Number(w.recargo) || 0, listaEditable: true,
    }];
  }
  // Ecommerce (la tienda de Vixan)
  const ti = s.tienda || {}; const pub = s.tienda_publicacion || {}; const ftp = s.tienda_ftp || {};
  if (ti.dominio || ftp.activo) {
    let publicados = 0; try { publicados = require('./tienda').catalogoParaTienda(t).productos.length; } catch { /* sin catálogo */ }
    cuentas.ecommerce = [{
      id: 'tienda', nombre: hostDe(ti.dominio) || ti.nombre || 'Tu tienda', detalle: ti.nombre || '', principal: true,
      publicaciones: publicados, ventas7d: ventas7(['Ecommerce', 'Vixan Market']),
      sync: pub.ultima || null, errores: pub.ok === false ? 1 : 0, errorTexto: pub.ok === false ? pub.mensaje || 'La última publicación falló' : !pub.ultima ? 'La tienda todavía no se publicó desde Vixan: cargá los datos de FTP en Ecommerce → Mi tienda.' : '',
      estado: pub.ok === false ? 'Para revisar' : pub.ultima ? 'Conectada' : 'Sin publicar',
      stock: { on: true, editable: false }, precio: { on: true, editable: false },
      lista: ti.lista || 'general', listaNombre: nombreLista(ti.lista), recargo: 0, listaEditable: true, sinRecargo: true,
      nota: 'La tienda siempre muestra el stock y el precio de Vixan. La publicación y los cobros se configuran en Ecommerce → Mi tienda; cada comprador con cuenta ve su propia lista.',
    }];
  }
  const canales = CANALES.map((c) => ({
    ...c,
    disponible: ['mercadolibre', 'woocommerce', 'ecommerce'].includes(c.id),
    cuentas: cuentas[c.id] || [],
    puedeConectar: c.id === 'mercadolibre' ? !!env('ML_CLIENT_ID') : ['woocommerce', 'ecommerce'].includes(c.id),
    maxCuentas: 1,
  }));
  return { canales, listas, mlNotificaciones: `${baseUrl()}/api/hooks/mercadolibre`, mlAppConfigurada: !!env('ML_CLIENT_ID') };
}

privateRouter.get('/resumen', (req, res) => {
  try { res.json({ ok: true, data: resumen(req.tenantId) }); } catch (e) { console.error('[integraciones]', e); res.status(500).json({ ok: false, error: 'No se pudo armar el resumen' }); }
});

// Guarda qué sincroniza una cuenta: stock, precio, lista y recargo
privateRouter.put('/cuenta/:canal', async (req, res) => {
  if (!['superadmin', 'admin'].includes(req.user?.rol)) return res.status(403).json({ ok: false, error: 'Solo un administrador puede cambiar las integraciones' });
  const t = req.tenantId; const b = req.body || {}; const s = store.getSettings(t);
  const lista = b.lista === undefined ? undefined : String(b.lista || 'general');
  const recargo = b.recargo === undefined ? undefined : Math.max(-90, Math.min(500, Number(String(b.recargo).replace(',', '.')) || 0));
  const limpio = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
  try {
    if (req.params.canal === 'woocommerce') {
      if (!s.woo?.url) throw new Error('WooCommerce no está conectado');
      const antes = s.woo;
      store.setSetting(t, 'woo', { ...antes, ...limpio({ enviar_stock: b.stock === undefined ? undefined : !!b.stock, enviar_precio: b.precio === undefined ? undefined : !!b.precio, lista, recargo }) });
      const ahora = store.getSettings(t).woo;
      // Si cambió algo del precio, se manda ahora (solo lo que cambió)
      if (ahora.enviar_precio && (!antes.enviar_precio || antes.lista !== ahora.lista || Number(antes.recargo || 0) !== Number(ahora.recargo || 0))) {
        const woo = require('./woo');
        woo.exclusivo(t, () => woo.enviarPrecios(t)).catch((e) => console.error('[woo precios]', e.message));
      }
      if (ahora.enviar_stock && !antes.enviar_stock) require('./woo').programarEnvioStock(t);
    } else if (req.params.canal === 'mercadolibre') {
      if (!s.ml?.access_token) throw new Error('Mercado Libre no está conectado');
      store.setSetting(t, 'ml', { ...s.ml, ...limpio({ lista, recargo }) });
    } else if (req.params.canal === 'ecommerce') {
      if (lista !== undefined) store.setSetting(t, 'tienda', { ...(s.tienda || {}), lista });
    } else throw new Error('Canal desconocido');
    store.logEvent(t, req.user.id, 'integracion', `Integración ${req.params.canal}: ${JSON.stringify(limpio({ stock: b.stock, precio: b.precio, lista, recargo }))}`);
    res.json({ ok: true, data: resumen(t) });
  } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
});

module.exports = { integrar: { publicRouter, privateRouter }, pedidoDesdeWoo };
