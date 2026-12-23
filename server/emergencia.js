// Vixan — medidas de emergencia ante un incidente de seguridad (se corre en el servidor, ver docs/seguridad-incidentes.md)
//   node --env-file=/opt/vixan/.env server/emergencia.js sesiones   → cierra todas las sesiones del panel
//   node --env-file=/opt/vixan/.env server/emergencia.js tokens     → borra los tokens de Mercado Libre y Mercado Pago de todos los clientes
//   node --env-file=/opt/vixan/.env server/emergencia.js api        → revoca todas las claves de API (incluidas las de Vixan Tienda)
//   node --env-file=/opt/vixan/.env server/emergencia.js todo       → las tres cosas
const store = require('./db');
const que = process.argv[2];
if (!['sesiones', 'tokens', 'api', 'todo'].includes(que)) { console.log('Uso: emergencia.js sesiones | tokens | api | todo'); process.exit(1); }
const hecho = [];
if (que === 'sesiones' || que === 'todo') hecho.push(`${store.db.prepare('DELETE FROM sessions').run().changes} sesiones cerradas`);
if (que === 'tokens' || que === 'todo') {
  let n = 0;
  for (const r of store.db.prepare("SELECT tenant_id, key FROM settings WHERE key IN ('ml','mercadopago')").all()) {
    const v = store.getSettings(r.tenant_id)[r.key] || {};
    store.setSetting(r.tenant_id, r.key, r.key === 'ml' ? { nickname: v.nickname, user_id: v.user_id, desconectado: new Date().toISOString() } : {});
    store.logEvent(r.tenant_id, null, 'seguridad.revocacion', `Tokens de ${r.key === 'ml' ? 'Mercado Libre' : 'Mercado Pago'} borrados por emergencia`);
    n++;
  }
  hecho.push(`${n} conexiones de Mercado Libre / Mercado Pago borradas (hay que volver a conectarlas)`);
}
if (que === 'api' || que === 'todo') hecho.push(`${store.db.prepare('DELETE FROM api_keys').run().changes} claves de API revocadas`);
store.logEvent(null, null, 'seguridad.emergencia', `${que}: ${hecho.join('; ')}`);
console.log(hecho.join('\n'));
