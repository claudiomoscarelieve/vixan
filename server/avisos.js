// Vixan — avisos por email al comprador cuando cambia el estado de su pedido de la tienda.
// Cada minuto compara el estado de cada pedido de la tienda con el último avisado (campo aviso_estado).
// Así se avisa sin importar desde dónde se cambió el estado (pedido, despacho, acciones masivas).
const store = require('./db');
const correo = require('./correo');

const pesos = (n) => '$' + Number(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const esRetiro = (p) => /retiro/i.test(p.tipo_envio || '');
// El seguimiento que Vixan inventa al despachar sin número (VG00000123) no le sirve al comprador
const seguimientoReal = (p) => (p.tracking && !/^VG\d{8}$/.test(p.tracking) ? p.tracking : '');

function mensaje(t, p) {
  const tienda = store.getSettings(t).tienda || {};
  const hola = `Hola ${p.contacto || ''},`.replace(' ,', ',');
  switch (p.estado) {
    case 'para_armar':
      return { asunto: `Estamos preparando tu pedido ${p.numero}`, titulo: 'Tu pedido está en preparación', parrafos: [`${hola} ya estamos preparando tu pedido ${p.numero}.`, esRetiro(p) ? 'Te avisamos cuando esté listo para retirar.' : 'Te avisamos cuando salga el envío.'] };
    case 'para_despachar':
      if (!esRetiro(p)) return null; // con envío se avisa al despachar
      return { asunto: `Tu pedido ${p.numero} está listo para retirar`, titulo: 'Listo para retirar', parrafos: [`${hola} tu pedido ${p.numero} ya está listo.`, ...[tienda.retiro_direccion && `Dirección: ${tienda.retiro_direccion}`, tienda.retiro_horario && `Horario: ${tienda.retiro_horario}`].filter(Boolean), ...(p.pago !== 'Pagado' ? [`Recordá que el pedido todavía figura sin pagar (${pesos(p.total)}).`] : [])] };
    case 'enviado': {
      if (esRetiro(p)) return null;
      const seg = seguimientoReal(p);
      const transporte = p.transporte || p.empresa_envio || p.transportista || '';
      return { asunto: `Tu pedido ${p.numero} está en camino`, titulo: 'Tu pedido salió', parrafos: [`${hola} tu pedido ${p.numero} ya fue despachado.`, ...(transporte ? [`Transporte: ${transporte}`] : []), ...(seg ? [`Número de seguimiento: ${seg}`] : []), ...(seg && require('./envios').urlSeguimiento(t, p) ? [`Seguí tu envío en: ${require('./envios').urlSeguimiento(t, p)}`] : [])] };
    }
    case 'entregado':
      return { asunto: `Tu pedido ${p.numero} fue entregado`, titulo: '¡Pedido entregado!', parrafos: [`${hola} tu pedido ${p.numero} figura como entregado.`, '¡Gracias por tu compra! Si algo no llegó bien, respondé este email.'] };
    case 'cancelado': {
      const auto = /Cancelado automáticamente/.test(p.notas_pago || '');
      return { asunto: `Tu pedido ${p.numero} fue cancelado`, titulo: 'Pedido cancelado', parrafos: [`${hola} tu pedido ${p.numero} fue cancelado.`, auto ? 'Se canceló porque no se acreditó el pago con Mercado Pago a tiempo. Si querés, podés volver a hacerlo desde la tienda.' : 'Si tenés dudas, respondé este email.'] };
    }
    default: return null;
  }
}

function revisar() {
  for (const { id: t } of store.db.prepare('SELECT id FROM tenants WHERE activo=1').all()) {
    const tienda = store.getSettings(t).tienda || {};
    const activos = tienda.avisos_estado !== false && correo.configurado(t);
    for (const p of store.list(t, 'pedidos')) {
      if (p.origen !== 'tienda' || p.aviso_estado === p.estado) continue;
      // Pedidos anteriores a esta función: se toma el estado actual sin avisar
      if (p.aviso_estado === undefined || !activos || !p.email) { store.update(t, 'pedidos', p.id, { aviso_estado: p.estado }); continue; }
      const m = mensaje(t, p);
      store.update(t, 'pedidos', p.id, { aviso_estado: p.estado });
      if (!m) continue;
      const dom = tienda.dominio ? (/^https?:\/\//.test(tienda.dominio) ? tienda.dominio : `https://${tienda.dominio}`).replace(/\/$/, '') : '';
      const url = dom ? `${dom}/cuenta/pedido/?n=${encodeURIComponent(p.numero)}` : '';
      correo.enviarSinEsperar(t, {
        para: p.email, asunto: m.asunto,
        texto: [...m.parrafos, ...(url ? [`Detalle: ${url}`] : [])].join('\n'),
        html: correo.plantilla({ titulo: m.titulo, parrafos: m.parrafos, boton: url ? { texto: 'Ver mi pedido', url } : null, pie: tienda.nombre || '' }),
      });
      store.logEvent(t, null, 'tienda_aviso', `Aviso al comprador: ${m.asunto}`);
    }
  }
}
setInterval(() => { try { revisar(); } catch (e) { console.error('[avisos]', e.message); } }, (Number(process.env.VIXAN_AVISOS_SEGUNDOS) || 60) * 1000).unref();

module.exports = { revisar, mensaje };
