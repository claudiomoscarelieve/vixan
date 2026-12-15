// Vixan — transportistas, guías y seguimiento de envíos (Pedidos y Transporte).
// Sin conexión con los correos: la guía se carga a mano (o desde un CSV), Vixan imprime la etiqueta con
// código de barras, la planilla de entrega al transportista y lleva el historial de seguimiento.
// Datos en el pedido: transportista, tracking (guía), servicio_envio, sucursal_destino, bultos (cantidad),
// peso_kg, costo_envio, valor_declarado, seguimiento_estado y seguimiento_historial [{fecha, estado, nota, usuario}].
const express = require('express');
const store = require('./db');
const logic = require('./logic');

const ESTADOS_SEGUIMIENTO = ['Despachado', 'En camino', 'En sucursal', 'No se pudo entregar', 'Devuelto al remitente', 'Entregado'];
const SERVICIOS = ['A domicilio', 'A sucursal'];
// Las direcciones de seguimiento son las páginas de cada correo; si el correo permite un enlace directo,
// se completa en Transporte → Transportistas con {guia} donde va el número.
const POR_DEFECTO = [
  { nombre: 'Correo Argentino', tipo: 'correo', sitio: 'https://www.correoargentino.com.ar/', seguimiento: '' },
  { nombre: 'Andreani', tipo: 'correo', sitio: 'https://www.andreani.com/', seguimiento: '' },
  { nombre: 'OCA', tipo: 'correo', sitio: 'https://www.oca.com.ar/', seguimiento: '' },
  { nombre: 'Vixan (flota propia)', tipo: 'flete', sitio: '', seguimiento: '' },
];

const texto = (v, max = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const num = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

function transportistas(t) {
  const g = store.getSettings(t).transportistas;
  return Array.isArray(g) && g.length ? g : POR_DEFECTO;
}
const soloAdmin = (req) => { if (!['superadmin', 'admin'].includes(req.user?.rol)) { const e = new Error('Solo un administrador puede cambiar los transportistas'); e.status = 403; throw e; } };
function limpiarTransportistas(lista) {
  const vistos = new Set();
  const out = [];
  for (const x of Array.isArray(lista) ? lista : []) {
    const nombre = texto(x.nombre, 60);
    if (!nombre || vistos.has(nombre.toLowerCase())) continue;
    vistos.add(nombre.toLowerCase());
    const sitio = texto(x.sitio, 300), seguimiento = texto(x.seguimiento, 400);
    for (const u of [sitio, seguimiento]) if (u && !/^https?:\/\/\S+$/i.test(u)) throw new Error(`"${u}" no es una dirección web válida (tiene que empezar con https://)`);
    if (seguimiento && !seguimiento.includes('{guia}')) throw new Error('El enlace de seguimiento tiene que llevar {guia} donde va el número');
    out.push({ nombre, tipo: x.tipo === 'flete' ? 'flete' : 'correo', sitio, seguimiento });
  }
  if (!out.length) throw new Error('Cargá al menos un transportista');
  return out;
}

// Dirección donde el comprador ve el estado de su envío (null si el transportista no la tiene)
function urlSeguimiento(t, p) {
  const guia = String(p.tracking || '');
  if (!guia || /^VG\d{8}$/.test(guia)) return null;
  const tr = transportistas(t).find((x) => x.nombre.toLowerCase() === String(p.transportista || '').toLowerCase());
  if (!tr) return null;
  if (tr.seguimiento) return tr.seguimiento.replace('{guia}', encodeURIComponent(guia));
  return tr.sitio || null;
}

const ahora = () => new Date().toISOString();
function anotar(p, estado, nota, usuario) {
  const h = Array.isArray(p.seguimiento_historial) ? p.seguimiento_historial.slice(-49) : [];
  h.push({ fecha: ahora(), estado, nota: texto(nota, 300), usuario: usuario || '' });
  return h;
}
const nombreUsuario = (req) => req.user?.nombre || req.user?.email || '';

// Carga la guía y los datos del envío en un pedido. Si corresponde lo pasa a "Enviado" (descuenta el stock).
function despachar(t, req, d) {
  const p = store.get(t, 'pedidos', d.id);
  if (!p) throw new Error(`No existe el pedido ${d.id}`);
  if (p.estado === 'cancelado') throw new Error(`El pedido ${p.numero} está cancelado`);
  const transportista = texto(d.transportista ?? p.transportista, 60);
  if (!transportista) throw new Error(`Elegí el transportista del pedido ${p.numero}`);
  const guia = texto(d.guia ?? p.tracking, 60).replace(/\s/g, '');
  if (guia && !/^[A-Za-z0-9._\/-]{3,60}$/.test(guia)) throw new Error(`La guía "${guia}" tiene caracteres que no se admiten (solo letras, números, punto, guion y barra)`);
  if (guia && !/^VG\d{8}$/.test(guia)) {
    const repetido = store.list(t, 'pedidos').find((o) => o.id !== p.id && o.estado !== 'cancelado' && o.tracking === guia && String(o.transportista || '').toLowerCase() === transportista.toLowerCase());
    if (repetido) throw new Error(`La guía ${guia} ya está cargada en el pedido ${repetido.numero}`);
  }
  const patch = {
    transportista, tracking: guia || p.tracking || '',
    servicio_envio: SERVICIOS.includes(d.servicio) ? d.servicio : (p.servicio_envio || SERVICIOS[0]),
    sucursal_destino: texto(d.sucursal ?? p.sucursal_destino, 120),
    bultos: Math.min(50, Math.max(1, Math.round(num(d.bultos ?? p.bultos)) || 1)),
    peso_kg: Math.max(0, num(d.peso ?? p.peso_kg)),
    costo_envio: Math.max(0, num(d.costo ?? p.costo_envio)),
    valor_declarado: Math.max(0, num(d.valor ?? p.valor_declarado)),
  };
  const nota = guia ? `Guía ${guia} (${transportista}), ${patch.bultos} bulto(s)` : `Asignado a ${transportista}, ${patch.bultos} bulto(s) — sin guía todavía`;
  patch.seguimiento_estado = p.seguimiento_estado || 'Despachado';
  patch.seguimiento_historial = anotar(p, patch.seguimiento_estado, nota, nombreUsuario(req));
  store.update(t, 'pedidos', p.id, patch);
  // La guía va antes que el cambio de estado: así no se inventa un número VG00000000
  if (d.marcarEnviado && ['pendiente', 'para_armar', 'para_despachar'].includes(p.estado)) logic.cambiarEstadoPedido(t, p.id, 'enviado', req.user?.id);
  store.logEvent(t, req.user?.id, 'envio', `Pedido ${p.numero}: ${nota}`);
  return store.get(t, 'pedidos', p.id);
}

const panel = express.Router();
const wrap = (fn) => (req, res) => { try { res.json({ ok: true, data: fn(req) }); } catch (e) { res.status(e.status || 400).json({ ok: false, error: e.message }); } };

panel.get('/transportistas', wrap((req) => ({ transportistas: transportistas(req.tenantId), estados: ESTADOS_SEGUIMIENTO, servicios: SERVICIOS })));
panel.put('/transportistas', wrap((req) => {
  soloAdmin(req);
  const lista = limpiarTransportistas(req.body?.transportistas);
  store.setSetting(req.tenantId, 'transportistas', lista);
  store.logEvent(req.tenantId, req.user.id, 'transportistas', 'Transportistas actualizados');
  return { transportistas: lista };
}));

// Un pedido o varios: [{id, transportista, guia, bultos, peso, servicio, sucursal, costo, valor}] + marcarEnviado
panel.post('/despachar', wrap((req) => {
  const t = req.tenantId;
  const filas = Array.isArray(req.body?.pedidos) ? req.body.pedidos : [];
  if (!filas.length) throw new Error('No hay pedidos para despachar');
  if (filas.length > 200) throw new Error('Máximo 200 pedidos por vez');
  // Se valida todo antes de tocar nada
  const vistas = new Map();
  for (const f of filas) {
    const g = texto(f.guia, 60);
    if (!g) continue;
    const k = `${String(f.transportista || '').toLowerCase()}|${g}`;
    if (vistas.has(k)) throw new Error(`La guía ${g} está repetida en la lista`);
    vistas.set(k, true);
  }
  const hechos = [];
  for (const f of filas) hechos.push(despachar(t, req, { ...f, marcarEnviado: !!req.body.marcarEnviado }));
  return { pedidos: hechos.map((p) => ({ id: p.id, numero: p.numero, estado: p.estado, tracking: p.tracking })) };
}));

// Cambia el estado de seguimiento de varios pedidos; "Entregado" cierra el pedido
panel.post('/seguimiento', wrap((req) => {
  const t = req.tenantId;
  const { ids, estado, nota } = req.body || {};
  if (!ESTADOS_SEGUIMIENTO.includes(estado)) throw new Error('Estado de seguimiento inválido');
  if (!Array.isArray(ids) || !ids.length) throw new Error('No hay pedidos seleccionados');
  let n = 0;
  for (const id of ids.slice(0, 500)) {
    const p = store.get(t, 'pedidos', id);
    if (!p || p.estado === 'cancelado') continue;
    store.update(t, 'pedidos', p.id, { seguimiento_estado: estado, seguimiento_historial: anotar(p, estado, nota, nombreUsuario(req)) });
    if (estado === 'Entregado' && p.estado !== 'entregado') logic.cambiarEstadoPedido(t, p.id, 'entregado', req.user?.id);
    if (estado !== 'Entregado' && p.estado === 'para_despachar') logic.cambiarEstadoPedido(t, p.id, 'enviado', req.user?.id);
    n++;
  }
  store.logEvent(t, req.user?.id, 'envio', `Seguimiento: ${n} pedido(s) → ${estado}`);
  return { actualizados: n };
}));

// Carga de guías en lote. filas: [{pedido, guia, transportista?}]. Con probar:true solo revisa.
panel.post('/importar-guias', wrap((req) => {
  const t = req.tenantId;
  const { filas, probar, marcarEnviado } = req.body || {};
  const porDefecto = texto(req.body?.transportista, 60);
  if (!Array.isArray(filas) || !filas.length) throw new Error('El archivo no tiene filas');
  if (filas.length > 1000) throw new Error('Máximo 1000 filas por vez');
  const pedidos = store.list(t, 'pedidos');
  const porNumero = new Map(pedidos.map((p) => [String(p.numero).trim().toUpperCase(), p]));
  const guiasUsadas = new Map();
  for (const p of pedidos) if (p.tracking && p.estado !== 'cancelado' && !/^VG\d{8}$/.test(p.tracking)) guiasUsadas.set(`${String(p.transportista || '').toLowerCase()}|${p.tracking}`, p.id);
  const nombres = new Set(transportistas(t).map((x) => x.nombre.toLowerCase()));
  const res = []; const aplicar = []; const vistas = new Set();
  filas.forEach((f, i) => {
    const numero = texto(f.pedido, 40).toUpperCase();
    const guia = texto(f.guia, 60).replace(/\s/g, '');
    const transportista = texto(f.transportista, 60) || porDefecto;
    const fila = { fila: i + 1, pedido: numero, guia, transportista };
    const p = porNumero.get(numero);
    if (!numero || !guia) fila.error = 'Falta el pedido o la guía';
    else if (!p) fila.error = 'No existe ese pedido';
    else if (p.estado === 'cancelado') fila.error = 'El pedido está cancelado';
    else if (!transportista) fila.error = 'Falta el transportista';
    else if (!nombres.has(transportista.toLowerCase())) fila.error = `"${transportista}" no está en la lista de transportistas`;
    else if (!/^[A-Za-z0-9._\/-]{3,60}$/.test(guia)) fila.error = 'La guía tiene caracteres que no se admiten';
    else {
      const k = `${transportista.toLowerCase()}|${guia}`;
      if (vistas.has(k) || (guiasUsadas.has(k) && guiasUsadas.get(k) !== p.id)) fila.error = 'Esa guía ya está cargada en otro pedido';
      else if (vistas.has(`p|${p.id}`)) fila.error = 'El pedido está repetido en el archivo';
      else { vistas.add(k); vistas.add(`p|${p.id}`); fila.cliente = p.cliente; fila.estado = p.estado; aplicar.push({ id: p.id, transportista, guia }); }
    }
    res.push(fila);
  });
  if (!probar) for (const a of aplicar) despachar(t, req, { ...a, marcarEnviado: !!marcarEnviado });
  return { filas: res, validas: aplicar.length, conError: res.length - aplicar.length, aplicado: !probar };
}));

module.exports = { panel, urlSeguimiento, transportistas, ESTADOS_SEGUIMIENTO };
