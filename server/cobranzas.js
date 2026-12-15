// Vixan — cobranzas: lo que te deben los clientes, recibos de cobro y recordatorios por email.
// Qué es una deuda: un pedido no cancelado que todavía no está pagado, que no es de Mercado Libre ni de Mercado Pago
// (ahí cobra la plataforma) ni contra entrega (eso lo rinde el repartidor). Vence a los N días de la fecha del pedido:
// N sale del cliente (plazo_pago_dias) o, si no lo tiene, de Cobranzas → Plazo de pago general (por defecto 7).
// Un recibo reparte un cobro entre uno o varios pedidos del mismo cliente. El pedido guarda `cobrado` (suma de recibos);
// cuando el cobro lo completa pasa a Pagado (con fecha_pago).
const express = require('express');
const store = require('./db');
const correo = require('./correo');

const METODOS = ['Efectivo', 'Transferencia', 'Mercado Pago', 'Cheque', 'Tarjeta', 'Otro'];
const TRAMOS = [['al_dia', 'Al día'], ['d1_30', '1 a 30 días'], ['d31_60', '31 a 60 días'], ['d61_90', '61 a 90 días'], ['d90', 'Más de 90 días']];
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const n0 = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const dia = (v) => String(v || '').slice(0, 10);
const hoyAR = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const diasEntre = (a, b) => Math.round((Date.parse(`${dia(b)}T00:00:00Z`) - Date.parse(`${dia(a)}T00:00:00Z`)) / 86400000);
const sumarDias = (f, n) => new Date(Date.parse(`${dia(f)}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const esML = (p) => /mercado ?libre/i.test(p.plataforma || '');
const falla = (msg, status = 400) => { const e = new Error(msg); e.status = status; return e; };
const wrap = (fn) => async (req, res) => { try { res.json({ ok: true, data: await fn(req) }); } catch (e) { res.status(e.status || 400).json({ ok: false, error: e.message }); } };

function config(t) {
  const c = store.getSettings(t).cobranzas || {};
  const plazo = Math.round(n0(c.plazo_dias));
  return { plazo_dias: c.plazo_dias === undefined || c.plazo_dias === '' ? 7 : Math.min(365, Math.max(0, plazo)), mensaje: String(c.mensaje || '').slice(0, 600), datos_pago: String(c.datos_pago || '').slice(0, 600) };
}
const saldoDe = (p) => (/^pagado$/i.test(p.pago || '') ? 0 : Math.max(0, r2(n0(p.total) - n0(p.cobrado))));
// ¿Este pedido es una deuda de un cliente? (se cobra a mano, no lo cobra una plataforma)
const esCobrable = (p) => p.estado !== 'cancelado' && !esML(p) && !['Efectivo contra entrega', 'Mercado Pago'].includes(p.metodo_pago) && n0(p.total) > 0;
const tramoDe = (dias) => (dias <= 0 ? 'al_dia' : dias <= 30 ? 'd1_30' : dias <= 60 ? 'd31_60' : dias <= 90 ? 'd61_90' : 'd90');

function deudas(t, hoy = hoyAR()) {
  const cfg = config(t);
  const clientes = new Map(store.list(t, 'clientes').map((c) => [Number(c.id), c]));
  const porNombre = new Map([...clientes.values()].map((c) => [String(c.nombre || '').trim().toLowerCase(), c]));
  const grupos = new Map();
  for (const p of store.list(t, 'pedidos')) {
    if (!esCobrable(p)) continue;
    const saldo = saldoDe(p);
    if (saldo <= 0.005) continue;
    const c = clientes.get(Number(p.cliente_id)) || porNombre.get(String(p.cliente || '').trim().toLowerCase()) || null;
    const plazo = c && c.plazo_pago_dias !== undefined && c.plazo_pago_dias !== '' ? Math.max(0, Math.round(n0(c.plazo_pago_dias))) : cfg.plazo_dias;
    const vence = sumarDias(p.fecha, plazo);
    const dias = diasEntre(vence, hoy); // positivo = días de atraso
    const clave = c ? `c${c.id}` : `n:${String(p.cliente || '').toLowerCase()}`;
    if (!grupos.has(clave)) grupos.set(clave, { cliente_id: c ? c.id : null, cliente: c?.nombre || p.cliente || 'Sin nombre', email: c?.email || p.email || '', telefono: c?.telefono || p.telefono || '', ultimo_aviso: c?.ultimo_aviso_cobranza || '', deuda: 0, vencido: 0, max_dias: 0, pedidos: [] });
    const g = grupos.get(clave);
    g.deuda = r2(g.deuda + saldo);
    if (dias > 0) { g.vencido = r2(g.vencido + saldo); g.max_dias = Math.max(g.max_dias, dias); }
    g.pedidos.push({ id: p.id, numero: p.numero, fecha: dia(p.fecha), vence, dias, total: r2(n0(p.total)), cobrado: r2(Math.min(n0(p.cobrado), n0(p.total))), saldo, tramo: tramoDe(dias), metodo_pago: p.metodo_pago || '' });
  }
  const lista = [...grupos.values()].map((g) => ({ ...g, pedidos: g.pedidos.sort((a, b) => a.fecha.localeCompare(b.fecha)) })).sort((a, b) => b.vencido - a.vencido || b.deuda - a.deuda);
  return lista;
}

function resumen(t) {
  const lista = deudas(t);
  const tramos = Object.fromEntries(TRAMOS.map(([k]) => [k, { monto: 0, cantidad: 0 }]));
  for (const g of lista) for (const p of g.pedidos) { tramos[p.tramo].monto = r2(tramos[p.tramo].monto + p.saldo); tramos[p.tramo].cantidad++; }
  const total = r2(lista.reduce((a, g) => a + g.deuda, 0));
  const vencido = r2(lista.reduce((a, g) => a + g.vencido, 0));
  const recibos = store.list(t, 'recibos').filter((r) => !r.anulado);
  const mes = hoyAR().slice(0, 7);
  return {
    config: config(t), metodos: METODOS, tramos: TRAMOS.map(([k, etiqueta]) => ({ k, etiqueta, ...tramos[k] })),
    kpis: { total, vencido, al_dia: r2(total - vencido), deudores: lista.length, vencidos: lista.filter((g) => g.vencido > 0).length, cobrado_mes: r2(recibos.filter((r) => dia(r.fecha).startsWith(mes)).reduce((a, r) => a + n0(r.importe), 0)) },
    deudores: lista, smtp: correo.configurado(t),
  };
}

// ───────────── Recibos ─────────────
function siguienteNumero(t) {
  const max = store.list(t, 'recibos').reduce((m, r) => Math.max(m, Number(String(r.numero || '').replace(/\D/g, '').slice(-8)) || 0), 0);
  return `RC-${String(max + 1).padStart(8, '0')}`;
}
function crearRecibo(t, user, b) {
  const metodo = METODOS.includes(b.metodo) ? b.metodo : '';
  if (!metodo) throw falla('Elegí cómo te pagaron');
  const importe = r2(n0(b.importe));
  if (importe <= 0) throw falla('El importe tiene que ser mayor a cero');
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(b.fecha || '')) ? b.fecha : hoyAR();
  if (fecha > hoyAR()) throw falla('La fecha del cobro no puede ser futura');
  const aplic = Array.isArray(b.aplicaciones) ? b.aplicaciones.filter((a) => n0(a.importe) > 0) : [];
  if (!aplic.length) throw falla('Elegí a qué pedidos se aplica el cobro');
  if (new Set(aplic.map((a) => String(a.pedido_id))).size !== aplic.length) throw falla('Hay un pedido repetido en el cobro');
  const total = r2(aplic.reduce((a, x) => a + n0(x.importe), 0));
  if (Math.abs(total - importe) > 0.005) throw falla(`El importe ($${importe}) no coincide con lo aplicado a los pedidos ($${total})`);
  if (b.banco_id && !store.get(t, 'bancos', b.banco_id)) throw falla('La cuenta elegida no existe');
  let cliente = null; const filas = [];
  for (const a of aplic) {
    const p = store.get(t, 'pedidos', a.pedido_id);
    if (!p) throw falla('Un pedido ya no existe');
    if (p.estado === 'cancelado') throw falla(`El pedido ${p.numero} está cancelado`);
    const saldo = saldoDe(p);
    const imp = r2(n0(a.importe));
    if (imp - saldo > 0.005) throw falla(`El pedido ${p.numero} debe $${saldo} y le querés aplicar $${imp}`);
    const quien = String(p.cliente_id || p.cliente || '').toLowerCase();
    if (cliente === null) cliente = { clave: quien, nombre: p.cliente, id: p.cliente_id || null, email: p.email || '' };
    else if (cliente.clave !== quien) throw falla('Todos los pedidos de un recibo tienen que ser del mismo cliente');
    filas.push({ p, imp, saldo });
  }
  let rec;
  store.enTransaccion(() => {
    rec = store.create(t, 'recibos', { numero: siguienteNumero(t), fecha, cliente_id: cliente.id, cliente: cliente.nombre, metodo, banco_id: b.banco_id ? Number(b.banco_id) : null, referencia: String(b.referencia || '').slice(0, 80), importe, notas: String(b.notas || '').slice(0, 300), usuario: user?.nombre || user?.email || '', anulado: false, aplicaciones: filas.map((f) => ({ pedido_id: f.p.id, numero: f.p.numero, importe: f.imp, saldo_antes: f.saldo })) });
    for (const f of filas) {
      const cobrado = r2(n0(f.p.cobrado) + f.imp);
      const completo = cobrado >= r2(n0(f.p.total)) - 0.005;
      store.update(t, 'pedidos', f.p.id, { cobrado, ...(completo ? { pago: 'Pagado', fecha_pago: fecha, pagado_en: new Date().toISOString(), metodo_pago: f.p.metodo_pago || metodo } : {}) });
    }
  });
  store.logEvent(t, user?.id, 'cobranza.recibo', { numero: rec.numero, importe, cliente: cliente.nombre });
  return rec;
}
function anularRecibo(t, user, id, motivo) {
  const r = store.get(t, 'recibos', id);
  if (!r) throw falla('No existe el recibo', 404);
  if (r.anulado) throw falla('El recibo ya está anulado');
  const conc = store.list(t, 'banco_movimientos').find((m) => m.estado === 'conciliado' && m.match?.tipo === 'recibo' && String(m.match.id) === String(r.id));
  if (conc) throw falla(`Este cobro está conciliado con un movimiento del banco (${conc.fecha}). Primero deshacé esa conciliación en Bancos.`);
  store.enTransaccion(() => {
    for (const a of r.aplicaciones || []) {
      const p = store.get(t, 'pedidos', a.pedido_id);
      if (!p) continue;
      const cobrado = Math.max(0, r2(n0(p.cobrado) - n0(a.importe)));
      store.update(t, 'pedidos', p.id, { cobrado, ...(cobrado < r2(n0(p.total)) - 0.005 && /^pagado$/i.test(p.pago || '') ? { pago: 'Pendiente', fecha_pago: '', pagado_en: '' } : {}) });
    }
    store.update(t, 'recibos', r.id, { anulado: true, anulado_motivo: String(motivo || '').slice(0, 200), anulado_en: new Date().toISOString() });
  });
  store.logEvent(t, user?.id, 'cobranza.anular', { numero: r.numero });
  return { ok: true };
}

// ───────────── Recordatorios por email ─────────────
const pesos = (n) => '$' + Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fechaAR = (f) => dia(f).split('-').reverse().join('/');
function mensajeRecordatorio(t, g) {
  const cfg = config(t);
  const vencidos = g.pedidos.filter((p) => p.dias > 0);
  const lista = (vencidos.length ? vencidos : g.pedidos);
  const nombre = store.getSettings(t).facturacion?.razon_social || store.getSettings(t).tienda?.nombre || store.db.prepare('SELECT nombre FROM tenants WHERE id=?').get(t)?.nombre || '';
  const parrafos = [
    `Hola ${g.cliente},`,
    vencidos.length ? `Te escribimos porque figuran pagos pendientes de ${vencidos.length === 1 ? 'un pedido vencido' : `${vencidos.length} pedidos vencidos`}:` : 'Te recordamos que tenés pagos pendientes:',
    ...lista.map((p) => `• ${p.numero} (${fechaAR(p.fecha)}): ${pesos(p.saldo)}${p.dias > 0 ? ` — vencido hace ${p.dias} día${p.dias === 1 ? '' : 's'}` : ` — vence el ${fechaAR(p.vence)}`}`),
    `Total ${vencidos.length ? 'vencido' : 'a pagar'}: ${pesos(lista.reduce((a, p) => a + p.saldo, 0))}.`,
    ...(cfg.datos_pago ? [cfg.datos_pago] : []),
    ...(cfg.mensaje ? [cfg.mensaje] : []),
    'Si ya realizaste el pago, avisanos y desestimá este mensaje. ¡Gracias!',
  ];
  return { asunto: `Pagos pendientes${nombre ? ' con ' + nombre : ''}`, parrafos, titulo: 'Recordatorio de pago', pie: nombre };
}
async function recordatorios(t, user, { clientes = [], forzar = false, probar = false }) {
  if (!Array.isArray(clientes) || !clientes.length) throw falla('Elegí al menos un cliente');
  if (clientes.length > 200) throw falla('Son demasiados clientes de una vez (máximo 200)');
  if (!probar && !correo.configurado(t)) throw falla('Primero configurá el correo en Configuración → Correo');
  const mapa = new Map(deudas(t).map((g) => [g.cliente_id ? `c${g.cliente_id}` : `n:${g.cliente.toLowerCase()}`, g]));
  const res = []; const hoy = hoyAR();
  for (const k of clientes) {
    const g = mapa.get(String(k));
    if (!g) { res.push({ clave: k, estado: 'error', detalle: 'Ya no tiene deuda' }); continue; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(g.email || '')) { res.push({ clave: k, cliente: g.cliente, estado: 'sin_email', detalle: 'No tiene email cargado' }); continue; }
    if (!forzar && g.ultimo_aviso && diasEntre(g.ultimo_aviso, hoy) < 3) { res.push({ clave: k, cliente: g.cliente, estado: 'reciente', detalle: `Ya se le avisó el ${fechaAR(g.ultimo_aviso)}` }); continue; }
    if (probar) { res.push({ clave: k, cliente: g.cliente, estado: 'ok', detalle: g.email }); continue; }
    const m = mensajeRecordatorio(t, g);
    try {
      await correo.enviar(t, { para: g.email, asunto: m.asunto, texto: m.parrafos.join('\n'), html: correo.plantilla({ titulo: m.titulo, parrafos: m.parrafos, pie: m.pie }) });
      if (g.cliente_id) store.update(t, 'clientes', g.cliente_id, { ultimo_aviso_cobranza: hoy });
      store.logEvent(t, user?.id, 'cobranza.recordatorio', { cliente: g.cliente, email: g.email, monto: g.deuda });
      res.push({ clave: k, cliente: g.cliente, estado: 'enviado', detalle: g.email });
    } catch (e) { res.push({ clave: k, cliente: g.cliente, estado: 'error', detalle: e.message }); }
  }
  return { resultados: res, enviados: res.filter((x) => x.estado === 'enviado').length };
}

// ───────────── Rutas ─────────────
const panel = express.Router();
const soloAdmin = (req) => { if (!['superadmin', 'admin'].includes(req.user?.rol)) throw falla('Solo un administrador puede hacer esto', 403); };
panel.get('/resumen', wrap((req) => resumen(req.tenantId)));
panel.put('/config', wrap((req) => {
  soloAdmin(req);
  const b = req.body || {};
  const plazo = b.plazo_dias === '' || b.plazo_dias === undefined ? 7 : Math.round(n0(b.plazo_dias));
  if (plazo < 0 || plazo > 365) throw falla('El plazo tiene que estar entre 0 y 365 días');
  store.setSetting(req.tenantId, 'cobranzas', { plazo_dias: plazo, mensaje: String(b.mensaje || '').slice(0, 600), datos_pago: String(b.datos_pago || '').slice(0, 600) });
  return config(req.tenantId);
}));
panel.get('/recibos', wrap((req) => {
  const q = String(req.query.q || '').toLowerCase();
  return store.list(req.tenantId, 'recibos').filter((r) => !q || `${r.numero} ${r.cliente} ${r.referencia}`.toLowerCase().includes(q)).sort((a, b) => dia(b.fecha).localeCompare(dia(a.fecha)) || b.id - a.id).slice(0, 500);
}));
panel.get('/recibos/:id', wrap((req) => { const r = store.get(req.tenantId, 'recibos', req.params.id); if (!r) throw falla('No existe el recibo', 404); return r; }));
panel.post('/recibos', wrap((req) => crearRecibo(req.tenantId, req.user, req.body || {})));
panel.post('/recibos/:id/anular', wrap((req) => anularRecibo(req.tenantId, req.user, req.params.id, req.body?.motivo)));
panel.post('/recordatorios', wrap((req) => recordatorios(req.tenantId, req.user, req.body || {})));
panel.get('/recordatorio-vista/:clave', wrap((req) => {
  const g = deudas(req.tenantId).find((x) => (x.cliente_id ? `c${x.cliente_id}` : `n:${x.cliente.toLowerCase()}`) === req.params.clave);
  if (!g) throw falla('Ya no tiene deuda', 404);
  return mensajeRecordatorio(req.tenantId, g);
}));

module.exports = { panel, deudas, saldoDe, esCobrable, METODOS };
