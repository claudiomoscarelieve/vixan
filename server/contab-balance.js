// Vixan — Balance "foto de hoy": lo que el sistema ya sabe que la empresa tiene y debe, renglón por renglón,
// con de dónde sale cada número. No es el balance contable (ese sale del libro diario).
const store = require('./db');
const logic = require('./logic');
const cat = require('./catalogo');
const gestion = require('./contab-gestion');

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const n0 = (v) => Number(v) || 0;
const dia = (s) => String(s || '').slice(0, 10);
const enRango = (f, desde, hasta) => (!desde || dia(f) >= desde) && (!hasta || dia(f) <= hasta);
const hoyAR = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const esML = (p) => /mercado ?libre/i.test(p.plataforma || '');
const pagado = (p) => /^pagado$/i.test(p.pago || '');
const aRendir = (p) => pagado(p) && p.metodo_pago === 'Efectivo contra entrega' && !p.rendido;
const fmt = (n) => `$ ${Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// marca: '' dato firme · '~' dato con salvedades · '?' sin dato (no suma)
const renglon = (titulo, fuente, explica, monto, { marca = '', detalle = '', ir = '', columna = '' } = {}) => ({ titulo, fuente, explica, monto: monto === null ? null : r2(monto), marca, detalle, ir, columna });

function fotoDeHoy(t) {
  const hoy = hoyAR();
  const activo = [], pasivo = [];

  // Caja y bancos: desde Flujo de caja, si la caja está abierta (un aporte de apertura)
  const movs = store.list(t, 'caja_movimientos').filter((m) => dia(m.fecha) <= hoy);
  const abierta = movs.some((m) => m.tipo === 'Aporte de socio');
  if (abierta) {
    const saldo = movs.reduce((a, m) => a + n0(m.monto), 0);
    activo.push(renglon('Caja y bancos', 'Flujo de caja', 'Saldo de los movimientos de Flujo de caja desde la apertura', saldo, { marca: '~', detalle: 'No suma los cobros de pedidos que no se cargaron como movimiento.', ir: 'cashflow' }));
  } else activo.push(renglon('Caja y bancos', 'Flujo de caja', 'La caja no está abierta: cargá el saldo inicial en Flujo de caja → Movimientos (un "Aporte de socio" de apertura) y desde ahí el sistema la sigue.', null, { marca: '?', ir: 'cashflow' }));
  // Extractos de banco: dato de control
  const porBanco = new Map();
  for (const m of store.list(t, 'banco_movimientos')) if (m.saldo !== null && m.saldo !== undefined && m.saldo !== '') { const x = porBanco.get(m.banco_id); if (!x || dia(m.fecha) >= x.fecha) porBanco.set(m.banco_id, { fecha: dia(m.fecha), saldo: n0(m.saldo), banco: m.banco }); }
  const extractos = [...porBanco.values()];

  activo.push(renglon('Mercado Pago a liberar (ventas de Mercado Libre)', 'Mercado Pago', 'Pagos de Mercado Libre aprobados con fecha de liberación posterior a hoy. Se completa cuando se conecte Mercado Pago.', null, { marca: '?' }));

  const pedidos = store.list(t, 'pedidos').filter((p) => p.estado !== 'cancelado');
  const rend = pedidos.filter(aRendir);
  activo.push(renglon('Cobros a rendir', 'Pedidos', 'Cobros en efectivo contra entrega que tiene el repartidor y todavía no se rindieron', rend.reduce((a, p) => a + n0(p.total), 0), { detalle: `${rend.length} pedido(s)`, ir: 'cuenta-corriente' }));

  const impagos = pedidos.filter((p) => !pagado(p) && !esML(p));
  const vencidos30 = impagos.filter((p) => dia(p.fecha) < new Date(Date.parse(hoy) - 30 * 86400000).toISOString().slice(0, 10));
  activo.push(renglon('Clientes (cuenta corriente)', 'Pedidos', 'Pedidos que el comprador todavía no pagó (sin Mercado Libre, que es prepago, ni lo que está a rendir)', impagos.reduce((a, p) => a + n0(p.total), 0),
    { detalle: `${impagos.length} pedido(s); con más de 30 días ${fmt(vencidos30.reduce((a, p) => a + n0(p.total), 0))}`, ir: 'clientes' }));

  // Mercadería a costo
  const ctx = cat.contexto(t);
  let costo = 0, venta = 0, unidades = 0, sinCostoU = 0; const sinCostoP = new Set();
  for (const p of ctx.productos) {
    if (cat.tipoDe(p) !== 'unidad') continue; // combos, cajas y presentaciones no tienen stock propio
    const st = ctx.stock?.get(String(p.sku));
    const u = n0(st?.enLotes); if (u <= 0) continue;
    unidades += u;
    const c = cat.costoFinal(p, ctx);
    if (c > 0) costo += c * u; else { sinCostoU += u; sinCostoP.add(p.sku); }
    try { venta += n0(cat.precioGeneral(p, ctx)) * u; } catch { /* sin precio */ }
  }
  activo.push(renglon('Mercadería (stock a costo)', 'Inventario', 'Unidades en depósito por su costo de compra', costo,
    { marca: sinCostoU ? '~' : '', detalle: `${unidades.toLocaleString('es-AR')} unidades; a precio de venta ${fmt(venta)}${sinCostoU ? `; ${sinCostoU.toLocaleString('es-AR')} sin costo cargado (${sinCostoP.size} productos)` : ''}`, ir: 'catalogo' }));

  const ch = gestion.chequesResumen(t);
  activo.push(renglon('Valores a depositar (cheques en cartera)', 'Flujo de caja → Cheques', 'Cheques recibidos que todavía no se depositaron, endosaron ni cobraron', ch.kpis.en_cartera.monto,
    { detalle: `${ch.kpis.en_cartera.cantidad} cheque(s)${ch.kpis.cobrar_vencidos.cantidad ? `; con la fecha de pago pasada ${fmt(ch.kpis.cobrar_vencidos.monto)}` : ''}`, ir: 'cheques' }));

  const bi = gestion.bienesResumen(t, {});
  const porFuera = bi.bienes.filter((b) => b.estado === 'vigente' && b.fiscal === 'por fuera');
  if (bi.kpis.vigentes) activo.push(renglon('Bienes de uso (valor residual)', 'Contabilidad → Bienes de uso', 'Valor de origen menos la amortización acumulada', bi.kpis.residual, { detalle: `${bi.kpis.vigentes} bien(es)${porFuera.length ? `, ${porFuera.length} por fuera` : ''}`, ir: 'cont-bienes' }));

  // Pasivo
  const cc = logic.ccResumen(t);
  const deben = (cc.suppliers || []).filter((s) => n0(s.saldo) > 0).sort((a, b) => b.saldo - a.saldo);
  pasivo.push(renglon('Proveedores (cuenta corriente)', 'Compras → CC proveedores', 'Compras y facturas menos pagos', n0(cc.totalPorPagar),
    { detalle: deben.length ? `${deben.length} proveedor(es): ${deben.slice(0, 3).map((s) => `${s.nombre_fantasia} ${fmt(s.saldo)}`).join(', ')}` : '', ir: 'proveedores-cc' }));
  const pr = gestion.prestamosResumen(t);
  if (pr.kpis.vigentes) pasivo.push(renglon('Préstamos', 'Flujo de caja → Préstamos', 'Capital que falta pagar', pr.kpis.deuda.monto, { detalle: `corto plazo ${fmt(pr.kpis.corto.monto)} · largo plazo ${fmt(pr.kpis.largo.monto)}`, ir: 'prestamos' }));
  if (ch.kpis.emitidos.cantidad) pasivo.push(renglon('Cheques emitidos sin debitar', 'Flujo de caja → Cheques', 'Cheques propios que todavía no se debitaron', ch.kpis.emitidos.monto, { detalle: `${ch.kpis.emitidos.cantidad} cheque(s)`, ir: 'cheques' }));

  const suma = (xs) => r2(xs.filter((x) => x.monto !== null).reduce((a, x) => a + x.monto, 0));
  const totA = suma(activo), totP = suma(pasivo);
  const faltan = [
    ...(abierta ? [] : ['Saldo de caja y bancos: se arma abriendo la caja en Flujo de caja.']),
    'Lo que hay en Mercado Pago (a liberar y disponible): se completa cuando se conecte Mercado Pago.',
    'Deudas y saldos a favor en ARCA y SIFERE: sólo se ve la posición de IVA del sistema (Libros de IVA → Posición mensual).',
    ...(bi.kpis.vigentes ? [] : ['Bienes de uso (vehículos, máquinas, muebles): no están cargados.']),
    'Sueldos, cargas sociales y alquileres a pagar: no están cargados como deuda (salvo los que estén en la cuenta corriente de un proveedor).',
  ];
  const tener = ['Proveedores sale de su cuenta corriente: un pago que no se cargó aparece como deuda.', ...(sinCostoU ? [`${sinCostoU.toLocaleString('es-AR')} unidades (${sinCostoP.size} productos) no tienen costo cargado y no suman a la mercadería.`] : [])];
  return { al: hoy, activo, pasivo, total_activo: totA, total_pasivo: totP, patrimonio: r2(totA - totP), caja_abierta: abierta, extractos, para_tener_en_cuenta: tener, falta: faltan };
}

// Resultado del período, en blanco (pedidos con factura con CAE) y por fuera (sin factura), con los gastos de Flujo de caja
function resultadoPeriodo(t, { desde, hasta } = {}) {
  const r = logic.resultados(t, { desde, hasta });
  const conFactura = new Set(store.list(t, 'facturas').filter((f) => f.pedido_id && f.cae && f.estado !== 'anulada' && !/^N[CD] /.test(String(f.tipo))).map((f) => Number(f.pedido_id)));
  const col = () => ({ ventas: 0, costo: 0, comisiones: 0, envio: 0, impuestos: 0, logistica: 0, gastos: 0, resultado: 0, pedidos: 0 });
  const out = { blanco: col(), 'por fuera': col() };
  for (const f of r.filas) {
    const c = out[conFactura.has(Number(f.id)) ? 'blanco' : 'por fuera'];
    c.pedidos++; c.ventas += f.total; c.costo += f.costoProd; c.comisiones += f.comision; c.envio += f.envio; c.impuestos += f.impuestos; c.logistica += f.logistica;
  }
  for (const m of store.list(t, 'caja_movimientos')) {
    if (!enRango(m.fecha, desde, hasta) || m.tipo !== 'Gasto' || /proveedor/i.test(`${m.categoria} ${m.origen}`)) continue;
    out[m.fiscal === 'por fuera' ? 'por fuera' : 'blanco'].gastos += Math.abs(n0(m.monto));
  }
  for (const c of Object.values(out)) { for (const k of Object.keys(c)) c[k] = r2(c[k]); c.resultado = r2(c.ventas - c.costo - c.comisiones - c.envio - c.impuestos - c.logistica - c.gastos); }
  const total = col(); for (const c of Object.values(out)) for (const k of Object.keys(c)) total[k] = r2(total[k] + c[k]);
  return { desde, hasta, ...out, total };
}

module.exports = { fotoDeHoy, resultadoPeriodo };
