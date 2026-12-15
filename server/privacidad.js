// Vixan — privacidad de los compradores de la tienda (y del propio panel).
// - Política de privacidad y términos: cada cliente de Vixan los edita en Ecommerce → Privacidad; si no escribe nada se usa una plantilla.
//   Los textos viajan a la tienda con el catálogo (server/tienda.js) y llevan una versión (hash) para dejar constancia de qué se aceptó.
// - Constancia: al registrarse el comprador acepta los términos (obligatorio) y, aparte, puede aceptar novedades (opcional).
//   Se guarda en tienda_cuentas.datos.consent {terminos_fecha, terminos_version, marketing, marketing_fecha} y en el cliente (acepta_marketing).
// - Baja de novedades: enlace firmado (tokenBaja) que abre la tienda; no necesita iniciar sesión.
// - Mis datos: descarga de lo que se guarda del comprador y borrado de la cuenta (se conservan solo los datos que obliga la ley fiscal).
const express = require('express');
const crypto = require('crypto');
const store = require('./db');

const texto = (v, max) => String(v ?? '').replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
const falla = (msg, status = 400) => { const e = new Error(msg); e.status = status; return e; };
const wrap = (fn) => async (req, res) => { try { res.json({ ok: true, data: await fn(req) }); } catch (e) { res.status(e.status || 400).json({ ok: false, error: e.message }); } };
const hoyISO = () => new Date().toISOString();
const MAX_TEXTO = 20000;

// ───────────── Plantillas ─────────────
function nombreDe(t) {
  return (store.getSettings(t).tienda || {}).nombre || store.getSettings(t).facturacion?.razon_social || store.db.prepare('SELECT nombre FROM tenants WHERE id=?').get(t)?.nombre || 'Nuestra empresa';
}
function emailDe(t) {
  const p = store.getSettings(t).privacidad || {};
  const c = require('./correo').config(t);
  return p.email_contacto || c.avisos || c.remitente || c.usuario || '';
}
function plantillaPolitica(nombre, email) {
  const contacto = email ? `por email a ${email}` : 'por los medios de contacto de la tienda';
  return `## Quién es el responsable de tus datos
${nombre} es responsable del tratamiento de los datos personales que nos dejás en esta tienda. Podés comunicarte con nosotros ${contacto}.

## Qué datos guardamos
- Datos de tu comercio: razón social, CUIT, condición frente al IVA y rubro.
- Datos de contacto: nombre, teléfono, email y dirección.
- Tu contraseña, que guardamos cifrada: nunca la vemos.
- Tus pedidos, pagos y envíos.
- Las constancias de lo que aceptaste (términos, novedades) con fecha.

## Para qué los usamos
Para revisar y habilitar tu cuenta, armar y entregar tus pedidos, cobrar, emitir facturas, avisarte el estado de tus compras y atender tus consultas. Solo te enviamos novedades y ofertas si lo aceptaste de forma expresa, y podés darte de baja cuando quieras.

## Por cuánto tiempo
Guardamos tu cuenta mientras esté activa. Los datos de pedidos y facturas los conservamos el tiempo que exige la normativa contable e impositiva. Si pedís borrar tu cuenta, eliminamos o anonimizamos todo lo demás.

## Con quién los compartimos
Solo con quienes hacen falta para cumplir tu compra: el medio de pago que elijas (por ejemplo Mercado Pago), el transportista que entrega tu pedido y los organismos fiscales (ARCA) para la facturación. No vendemos tus datos.

## Cookies
Usamos únicamente lo necesario para que funcione tu sesión y tu pedido. No usamos cookies de publicidad ni de seguimiento.

## Tus derechos
Podés pedir en cualquier momento ver, corregir o borrar tus datos. Desde *Mi cuenta* podés **descargar tus datos**, **borrar tu cuenta** y **activar o desactivar las novedades** sin escribirnos. También podés escribirnos ${contacto}.
La Agencia de Acceso a la Información Pública (AAIP) es el órgano de control de la Ley 25.326 y atiende las denuncias y reclamos de quienes consideran afectados sus derechos.

## Cambios
Si cambiamos esta política, te lo vamos a avisar y vas a poder ver la versión vigente en esta página.`;
}
function plantillaTerminos(nombre, email) {
  const contacto = email ? `Para consultas escribinos a ${email}.` : '';
  return `## Quiénes pueden comprar
La tienda de ${nombre} es de venta a comercios. Para comprar necesitás crear una cuenta con los datos reales de tu negocio; la cuenta queda pendiente hasta que la aprobemos.

## Precios y stock
Los precios que ves dependen de tu lista y pueden cambiar sin aviso. Los precios y el stock se confirman al finalizar el pedido. Si algún producto no está disponible, te avisamos.

## Pedidos y pagos
Al finalizar el pedido aceptás el total informado. Los medios de pago son los que se muestran en el checkout. El pedido se prepara cuando el pago está acreditado o acordado con nosotros.

## Envíos y retiro
Los plazos y costos de envío se informan al armar el pedido y pueden depender del transportista. Los envíos a coordinar se confirman con vos antes de despacharlos.

## Cambios y devoluciones
Si recibís un producto con fallas o distinto al pedido, avisanos dentro de los 10 días de la entrega con fotos y el número de pedido, y lo resolvemos con un cambio o una nota de crédito.

## Tu cuenta
Sos responsable de mantener tu contraseña en reserva y de que tus datos estén actualizados. Podés pedir el cierre de tu cuenta cuando quieras desde *Mi cuenta*.

## Privacidad
El uso de tus datos se explica en la Política de privacidad, que forma parte de estos términos.

${contacto}`.trim();
}

// ───────────── Textos vigentes ─────────────
function config(t) {
  const p = store.getSettings(t).privacidad || {};
  const nombre = nombreDe(t); const email = emailDe(t);
  const plantillas = { politica: plantillaPolitica(nombre, email), terminos: plantillaTerminos(nombre, email) };
  return { politica: p.politica || '', terminos: p.terminos || '', email_contacto: p.email_contacto || '', plantillas, usa_plantilla: { politica: !p.politica, terminos: !p.terminos } };
}
// Lo que se muestra en la tienda. Los términos que ya estaban escritos en Ecommerce → Diseño se respetan si no hay otros nuevos.
function paraTienda(t) {
  const c = config(t);
  let terminos = c.terminos;
  if (!terminos) { try { const d = require('./diseno').paraTienda(t, require('./cuentas').idPublico(t)); terminos = texto(d?.ficha?.textoTerminos, MAX_TEXTO); } catch { terminos = ''; } }
  const politica = c.politica || c.plantillas.politica;
  terminos = terminos || c.plantillas.terminos;
  const version = crypto.createHash('sha256').update(`${politica}\n--\n${terminos}`).digest('hex').slice(0, 10);
  return { politica, terminos, version, email: emailDe(t), nombre: nombreDe(t), actualizado: (store.getSettings(t).privacidad || {}).actualizado || '' };
}

// ───────────── Constancias y marketing ─────────────
const limpiarEmail = (s) => String(s || '').trim().toLowerCase();
function consentimientoDeRegistro(t, b) {
  const aceptaTerminos = b.acepta_terminos === true || b.acepta_terminos === 'true' || b.acepta_terminos === 'on';
  if (!aceptaTerminos) throw falla('Para crear tu cuenta tenés que aceptar los términos y la política de privacidad');
  const marketing = b.acepta_marketing === true || b.acepta_marketing === 'true' || b.acepta_marketing === 'on';
  const ahora = hoyISO();
  return { terminos_fecha: ahora, terminos_version: paraTienda(t).version, marketing, marketing_fecha: ahora };
}
function claveFirma(t) { return store.db.prepare('SELECT webhook_key FROM tenants WHERE id=?').get(t)?.webhook_key || `vixan-${t}`; }
function firmar(t, id) { return crypto.createHmac('sha256', claveFirma(t)).update(`baja:${id}`).digest('hex').slice(0, 24); }
const tokenBaja = (t, clienteId) => Buffer.from(`${clienteId}.${firmar(t, clienteId)}`).toString('base64url');
function clienteDeToken(t, token) {
  const [id, firma] = Buffer.from(String(token || ''), 'base64url').toString().split('.');
  if (!id || !firma || !/^\d+$/.test(id)) return null;
  const esperado = firmar(t, id);
  if (firma.length !== esperado.length || !crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperado))) return null;
  return store.get(t, 'clientes', Number(id));
}
// URL de la tienda para darse de baja (la usa cualquier envío de novedades)
function urlBaja(t, clienteId) {
  const dom = (store.getSettings(t).tienda || {}).dominio;
  const base = dom ? (/^https?:\/\//.test(dom) ? dom : `https://${dom}`).replace(/\/$/, '') : '';
  return base ? `${base}/baja?t=${tokenBaja(t, clienteId)}` : '';
}
function fijarMarketing(t, clienteId, acepta, origen) {
  const cli = store.get(t, 'clientes', clienteId);
  if (cli) store.update(t, 'clientes', cli.id, { acepta_marketing: !!acepta, marketing_fecha: hoyISO(), marketing_origen: origen });
  const cuenta = store.db.prepare('SELECT * FROM tienda_cuentas WHERE tenant_id=? AND cliente_id=?').get(t, clienteId);
  if (cuenta) {
    const datos = JSON.parse(cuenta.datos || '{}');
    datos.consent = { ...(datos.consent || {}), marketing: !!acepta, marketing_fecha: hoyISO() };
    store.db.prepare('UPDATE tienda_cuentas SET datos=? WHERE id=?').run(JSON.stringify(datos), cuenta.id);
  }
  store.logEvent(t, null, acepta ? 'privacidad.alta_novedades' : 'privacidad.baja_novedades', { cliente_id: clienteId, origen });
}
// Solo los clientes que aceptaron recibir novedades (y no se dieron de baja)
function destinatariosMarketing(t) {
  return store.list(t, 'clientes').filter((c) => c.acepta_marketing === true && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email || '')).map((c) => ({ id: c.id, nombre: c.nombre, email: c.email, baja: urlBaja(t, c.id) }));
}

// ───────────── Mis datos: descargar y borrar ─────────────
const pedidosDe = (t, cuenta) => store.list(t, 'pedidos').filter((p) => (cuenta.cliente_id && Number(p.cliente_id) === Number(cuenta.cliente_id)));
function misDatos(t, cuenta) {
  const datos = JSON.parse(cuenta.datos || '{}');
  const cli = cuenta.cliente_id ? store.get(t, 'clientes', cuenta.cliente_id) : null;
  const { consent, ...extra } = datos;
  return {
    generado: hoyISO(), tienda: nombreDe(t),
    cuenta: { email: cuenta.email, nombre: cuenta.nombre, razon_social: cuenta.razon_social, cuit: cuenta.cuit, telefono: cuenta.telefono, estado: cuenta.estado, creada: cuenta.creado, ultimo_ingreso: cuenta.ultimo_ingreso, ...extra },
    consentimientos: consent || {},
    ficha_de_cliente: cli ? Object.fromEntries(['nombre', 'razon_social', 'cuit', 'condicion_iva', 'email', 'telefono', 'direccion', 'localidad', 'provincia', 'cp', 'acepta_marketing', 'marketing_fecha'].map((k) => [k, cli[k] ?? ''])) : null,
    pedidos: pedidosDe(t, cuenta).map((p) => ({ numero: p.numero, fecha: p.fecha, estado: p.estado, pago: p.pago, metodo_pago: p.metodo_pago, total: p.total, tipo_envio: p.tipo_envio, direccion: p.direccion, localidad: p.localidad, cp: p.cp, tracking: p.tracking, items: p.items })),
  };
}
function borrarCuenta(t, cuenta) {
  const pedidos = pedidosDe(t, cuenta);
  const enCurso = pedidos.filter((p) => !['entregado', 'cancelado'].includes(p.estado));
  if (enCurso.length) throw falla(`Tenés ${enCurso.length === 1 ? 'un pedido' : enCurso.length + ' pedidos'} en curso (${enCurso.slice(0, 3).map((p) => p.numero).join(', ')}). Podés borrar tu cuenta cuando se entreguen.`);
  const deuda = cuenta.cliente_id ? require('./cobranzas').deudas(t).find((g) => Number(g.cliente_id) === Number(cuenta.cliente_id)) : null;
  if (deuda) throw falla('Tenés pagos pendientes con esta tienda. Cuando los regularices vas a poder borrar tu cuenta.');
  const facturas = store.list(t, 'facturas').filter((f) => pedidos.some((p) => String(p.numero) === String(f.pedido)));
  const fecha = hoyISO();
  store.enTransaccion(() => {
    for (const p of pedidos) store.update(t, 'pedidos', p.id, { email: '', telefono: '', contacto: '', direccion: '', privacidad: 'datos de contacto borrados a pedido del cliente' });
    if (cuenta.cliente_id) {
      const cli = store.get(t, 'clientes', cuenta.cliente_id);
      if (cli) {
        if (!pedidos.length && !facturas.length) store.remove(t, 'clientes', cli.id);
        // Se conserva lo que obliga la ley fiscal (nombre o razón social y CUIT); lo demás se borra
        else store.update(t, 'clientes', cli.id, { email: '', telefono: '', direccion: '', localidad: '', provincia: '', cp: '', contacto: '', etiquetas: [], acepta_marketing: false, marketing_fecha: fecha, privacidad_baja: fecha });
      }
    }
    store.db.prepare('DELETE FROM tienda_sesiones WHERE cuenta_id=?').run(cuenta.id);
    store.db.prepare('DELETE FROM tienda_restablecer WHERE cuenta_id=?').run(cuenta.id);
    store.db.prepare('DELETE FROM tienda_cuentas WHERE id=?').run(cuenta.id);
  });
  store.logEvent(t, null, 'privacidad.cuenta_borrada', { email_borrado: true, pedidos: pedidos.length });
  return { borrada: true, conservado: pedidos.length || facturas.length ? 'Se conservan tus pedidos y facturas con tu nombre o razón social y CUIT, como exige la normativa fiscal. Se borraron tus datos de contacto.' : '' };
}

// ───────────── Términos de Vixan para quienes entran al panel ─────────────
// El responsable del servicio puede cambiar estos textos en el código; al cambiarlos cambia la versión y se vuelve a pedir la aceptación.
try { store.db.exec('ALTER TABLE users ADD COLUMN terminos_version TEXT'); } catch { /* ya existe */ }
try { store.db.exec('ALTER TABLE users ADD COLUMN terminos_fecha TEXT'); } catch { /* ya existe */ }
const CONTACTO_VIXAN = process.env.VIXAN_CONTACTO || '';
const LEGAL_VIXAN = {
  terminos: `## El servicio
Vixan es una herramienta de gestión para tu negocio: pedidos, stock, envíos, facturación y tienda online. El acceso es personal: no compartas tu usuario ni tu contraseña.

## Tu información y la de tus clientes
Los datos que cargás en Vixan (productos, clientes, pedidos, facturas) son tuyos. Vixan los guarda para que puedas usarlos y no los usa para otros fines ni los vende. Vos sos responsable de cargar datos de tus clientes de manera lícita y de informarles cómo los usás (por ejemplo, con la política de privacidad de tu tienda).

## Cuidado de tu cuenta
Elegí una contraseña segura y no la compartas. Avisanos si creés que alguien accedió sin permiso. Las claves y certificados que cargues (correo, ARCA, Mercado Pago) se guardan protegidos.

## Disponibilidad y copias
Hacemos copias de seguridad de la base de datos, pero te recomendamos exportar periódicamente la información que sea crítica para tu negocio.

## Cambios
Podemos actualizar estos términos. Si cambian, te vamos a pedir que los aceptes de nuevo para seguir usando Vixan.
${CONTACTO_VIXAN ? `\nContacto: ${CONTACTO_VIXAN}` : ''}`,
  politica: `## Qué datos guardamos de quienes usan Vixan
Tu nombre, email y contraseña (guardada cifrada), el comercio al que pertenecés, tu rol y un registro de tus acciones en el sistema (quién cambió qué y cuándo), para seguridad y auditoría.

## Para qué los usamos
Para que puedas ingresar, para que tu empresa vea qué hizo cada usuario y para cuidar el servicio. No usamos tus datos para publicidad ni los vendemos.

## Datos de tus clientes
La información de tus clientes y compradores que cargás en Vixan es de tu empresa. Vixan la procesa por tu cuenta y solo para darte el servicio. Si un cliente te pide ver, corregir o borrar sus datos, podés hacerlo desde Vixan; los compradores de tu tienda online también pueden hacerlo desde *Mi cuenta*.

## Cuánto tiempo
Guardamos los datos mientras tu cuenta esté activa. Si la cerrás, los eliminamos, salvo lo que debamos conservar por obligación legal.

## Cookies
Usamos una cookie de sesión para mantenerte conectado. No usamos cookies de publicidad ni de seguimiento.

## Tus derechos
Podés pedir ver, corregir o borrar tus datos personales escribiéndonos${CONTACTO_VIXAN ? ` a ${CONTACTO_VIXAN}` : ' por los medios de contacto del servicio'}. La Agencia de Acceso a la Información Pública (AAIP) es el órgano de control de la Ley 25.326.`,
};
const versionVixan = () => crypto.createHash('sha256').update(`${LEGAL_VIXAN.politica}\n--\n${LEGAL_VIXAN.terminos}`).digest('hex').slice(0, 10);
const legalVixan = () => ({ ...LEGAL_VIXAN, version: versionVixan() });
function estadoLegalUsuario(userId) {
  const u = store.db.prepare('SELECT terminos_version, terminos_fecha FROM users WHERE id=?').get(userId) || {};
  return { version: versionVixan(), aceptada: u.terminos_version === versionVixan(), fecha: u.terminos_fecha || '' };
}
function aceptarLegalUsuario(t, userId) {
  store.db.prepare('UPDATE users SET terminos_version=?, terminos_fecha=? WHERE id=?').run(versionVixan(), hoyISO(), userId);
  store.logEvent(t, userId, 'privacidad.terminos_vixan', { version: versionVixan() });
  return estadoLegalUsuario(userId);
}

// ───────────── Rutas del panel ─────────────
const panel = express.Router();
const soloAdmin = (req) => { if (!['superadmin', 'admin'].includes(req.user?.rol)) throw falla('Solo un administrador puede cambiar esto', 403); };
panel.get('/config', wrap((req) => ({ ...config(req.tenantId), version: paraTienda(req.tenantId).version, actualizado: (store.getSettings(req.tenantId).privacidad || {}).actualizado || '' })));
panel.put('/config', wrap((req) => {
  soloAdmin(req);
  const b = req.body || {}; const t = req.tenantId;
  const mail = texto(b.email_contacto, 120);
  if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) throw falla('Revisá el email de contacto');
  const plantillas = config(t).plantillas;
  // Un texto igual a la plantilla se guarda como "usar la plantilla" para que siga las novedades de Vixan
  const pol = texto(b.politica, MAX_TEXTO); const ter = texto(b.terminos, MAX_TEXTO);
  const actual = store.getSettings(t).privacidad || {};
  store.setSetting(t, 'privacidad', { politica: pol === plantillas.politica ? '' : pol, terminos: ter === plantillas.terminos ? '' : ter, email_contacto: mail, actualizado: hoyISO() });
  store.logEvent(t, req.user.id, 'privacidad.textos', 'Textos de privacidad actualizados');
  return { ...config(t), version: paraTienda(t).version, cambio: actual.politica !== pol || actual.terminos !== ter };
}));
// Quién aceptó qué y cuándo
panel.get('/constancias', wrap((req) => {
  const t = req.tenantId;
  const filas = store.db.prepare('SELECT id, cliente_id, email, razon_social, estado, creado, datos FROM tienda_cuentas WHERE tenant_id=? ORDER BY id DESC LIMIT 1000').all(t).map((c) => {
    const k = JSON.parse(c.datos || '{}').consent || {};
    return { id: c.id, email: c.email, razon_social: c.razon_social, estado: c.estado, creada: c.creado, terminos_fecha: k.terminos_fecha || '', terminos_version: k.terminos_version || '', marketing: k.marketing === true, marketing_fecha: k.marketing_fecha || '' };
  });
  const clientes = store.list(t, 'clientes');
  return { version: paraTienda(t).version, filas, marketing: { acepta: clientes.filter((c) => c.acepta_marketing === true).length, baja: clientes.filter((c) => c.acepta_marketing === false).length, sin_dato: clientes.filter((c) => c.acepta_marketing === undefined).length } };
}));
panel.get('/novedades', wrap((req) => ({ destinatarios: destinatariosMarketing(req.tenantId) })));

module.exports = { legalVixan, estadoLegalUsuario, aceptarLegalUsuario, panel, config, paraTienda, consentimientoDeRegistro, fijarMarketing, tokenBaja, clienteDeToken, urlBaja, destinatariosMarketing, misDatos, borrarCuenta, plantillaPolitica, plantillaTerminos };
