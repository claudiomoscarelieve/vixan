// Vixan — Privacidad de la tienda: política y términos editables, constancias de aceptación y lista de novedades autorizadas.
// Se exporta como VG.privacidad.
(() => {
const { esc, badge, toast } = VG;
const fe = (iso) => (iso ? new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const kpi = (label, value, sub = '', tone = '') => `<div class="card kpi ${tone}"><div class="l">${esc(label)}</div><div class="v">${value}</div><div class="s">${sub}</div></div>`;

function tabPrivacidad(el) {
  el.innerHTML = '<div class="muted">Cargando…</div>';
  const cargar = async () => {
    const [c, k] = await Promise.all([VG.get('/api/privacidad/config'), VG.get('/api/privacidad/constancias')]);
    const m = k.marketing;
    el.innerHTML = `<div class="note" style="margin-bottom:12px">Estos textos se publican en tu tienda (<b>/privacidad</b> y <b>/terminos</b>) y se enlazan desde el registro, donde el comprador tiene que aceptarlos. Son <b>plantillas orientativas</b>: leelas, adaptalas a tu negocio y, si podés, que las revise un profesional. Cada vez que los cambies se publican solos y cambian de versión.</div>
      <div class="grid g4" style="margin-bottom:12px">${kpi('Versión vigente', `<code>${esc(c.version)}</code>`, c.actualizado ? `cambiada el ${fe(c.actualizado)}` : 'usando las plantillas')}${kpi('Aceptan novedades', m.acepta, 'pueden recibir mails de marketing', 'ok')}${kpi('Se dieron de baja', m.baja, 'no se les envía marketing', m.baja ? 'warn' : '')}${kpi('Sin respuesta', m.sin_dato, 'clientes sin consentimiento: no se les envía', 'info')}</div>
      <div class="card" style="margin-bottom:14px"><div class="form env-form">
        <label style="grid-column:1/-1">Email de contacto para temas de privacidad<input data-em type="email" maxlength="120" value="${esc(c.email_contacto)}" placeholder="Si lo dejás vacío se usa el email de tu correo configurado"></label>
        <label style="grid-column:1/-1"><span>Política de privacidad ${c.usa_plantilla.politica ? badge('plantilla', 'info') : badge('personalizada', 'ok')}</span><textarea data-pol rows="14" style="font-family:inherit">${esc(c.politica || c.plantillas.politica)}</textarea></label>
        <label style="grid-column:1/-1"><span>Términos y condiciones ${c.usa_plantilla.terminos ? badge('plantilla', 'info') : badge('personalizados', 'ok')}</span><textarea data-ter rows="12" style="font-family:inherit">${esc(c.terminos || c.plantillas.terminos)}</textarea></label></div>
        <p class="small muted">Formato: <code>## Título</code> para un título, <code>- </code> para una lista, <code>**negrita**</code>. Una línea en blanco separa párrafos.</p>
        <div class="toolbar"><button class="btn primary" data-g>Guardar y publicar</button><button class="btn" data-pl>Volver a las plantillas</button></div></div>
      <h3 style="margin:18px 0 8px">Quién aceptó y cuándo</h3>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Comercio</th><th>Email</th><th>Aceptó términos</th><th>Versión</th><th>Novedades</th></tr></thead><tbody>
      ${k.filas.length ? k.filas.map((f) => `<tr><td>${esc(f.razon_social)}</td><td>${esc(f.email)}</td><td>${f.terminos_fecha ? fe(f.terminos_fecha) : '<span class="muted">sin constancia</span>'}</td><td>${f.terminos_version ? `<code>${esc(f.terminos_version)}</code>${f.terminos_version !== k.version ? ' <span class="small muted">(anterior)</span>' : ''}` : '—'}</td><td>${f.marketing ? badge('Acepta', 'ok') : badge('No')}</td></tr>`).join('') : '<tr><td colspan="5" class="muted" style="text-align:center;padding:16px">Todavía no se registró ningún comprador.</td></tr>'}</tbody></table></div></div>
      <p class="small muted">"Sin constancia" son cuentas creadas antes de esta función: la primera vez que ingresan a Mi cuenta se les pide aceptar los términos.</p>`;
    el.querySelector('[data-pl]').onclick = () => { el.querySelector('[data-pol]').value = c.plantillas.politica; el.querySelector('[data-ter]').value = c.plantillas.terminos; toast('Plantillas cargadas: tocá Guardar para publicarlas'); };
    el.querySelector('[data-g]').onclick = async () => {
      try {
        await VG.put('/api/privacidad/config', { email_contacto: el.querySelector('[data-em]').value, politica: el.querySelector('[data-pol]').value, terminos: el.querySelector('[data-ter]').value });
        toast('Guardado. La tienda lo publica en unos minutos.'); cargar();
      } catch (e) { toast(e.message, true); }
    };
  };
  cargar().catch((e) => { el.innerHTML = `<div class="note warn">${esc(e.message)}</div>`; });
}

// Mails masivos: solo se escribe a quien aceptó; cada uno con su enlace de baja
function tabNovedades(el) {
  el.innerHTML = '<div class="muted">Cargando…</div>';
  VG.get('/api/privacidad/novedades').then((r) => {
    const l = r.destinatarios;
    el.innerHTML = `<div class="note" style="margin-bottom:12px">Estas son las personas que <b>aceptaron recibir novedades</b> (casilla opcional del registro de la tienda o <i>Mi cuenta</i>). A los demás no se les puede enviar marketing. Cada persona tiene su <b>enlace de baja</b>: tiene que ir en todos los mails que le mandes. Los avisos de pedidos no son marketing y se envían igual.</div>
      <div class="toolbar" style="margin-bottom:10px"><b>${l.length}</b> persona(s) autorizada(s)<button class="btn" data-csv style="margin-left:auto" ${l.length ? '' : 'disabled'}>Descargar lista (CSV)</button></div>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Nombre</th><th>Email</th><th>Enlace de baja</th></tr></thead><tbody>
      ${l.length ? l.map((x) => `<tr><td>${esc(x.nombre)}</td><td>${esc(x.email)}</td><td class="small">${x.baja ? `<a href="${esc(x.baja)}" target="_blank" rel="noopener noreferrer">abrir</a>` : '<span class="muted">cargá el dominio de tu tienda en Mi tienda</span>'}</td></tr>`).join('') : '<tr><td colspan="3" class="muted" style="text-align:center;padding:16px">Todavía nadie aceptó recibir novedades.</td></tr>'}</tbody></table></div></div>`;
    const csv = el.querySelector('[data-csv]');
    if (csv) csv.onclick = () => {
      const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
      VG.download('novedades-autorizadas.csv', '﻿nombre;email;enlace_de_baja\n' + l.map((x) => [x.nombre, x.email, x.baja].map(q).join(';')).join('\n'), 'text/csv;charset=utf-8');
    };
  }).catch((e) => { el.innerHTML = `<div class="note warn">${esc(e.message)}</div>`; });
}

// Mismo formato de los textos que la tienda: "## Título", "- viñeta", **negrita**, *cursiva*
function legalHtml(s) {
  const inline = (x) => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
  return String(s || '').split(/\n{2,}/).map((bloque) => {
    const ls = bloque.split('\n').map((l) => l.trimEnd()).filter(Boolean);
    return ls.map((l, i) => {
      if (/^##\s/.test(l)) return `<h3 style="margin:16px 0 6px">${inline(l.replace(/^##\s+/, ''))}</h3>`;
      if (/^-\s/.test(l)) return `${ls[i - 1] && /^-\s/.test(ls[i - 1]) ? '' : '<ul>'}<li>${inline(l.replace(/^-\s+/, ''))}</li>${ls[i + 1] && /^-\s/.test(ls[i + 1]) ? '' : '</ul>'}`;
      return `<p style="margin:0 0 8px">${inline(l)}</p>`;
    }).join('');
  }).join('');
}
// Términos y privacidad de Vixan: lectura (desde el ingreso) y aceptación obligatoria en el primer ingreso o si cambian
async function verLegal(que) {
  const l = await VG.get('/api/legal');
  VG.modal({ title: que === 'politica' ? 'Política de privacidad' : 'Términos y condiciones', body: VG.h(`<div class="legal-vixan">${legalHtml(que === 'politica' ? l.politica : l.terminos)}<p class="small muted">Versión ${esc(l.version)}</p></div>`), wide: true, footer: false });
}
async function exigirAceptacion(estado) {
  if (!estado || estado.aceptada) return;
  const l = await VG.get('/api/legal');
  await new Promise((fin) => {
    const d = document.createElement('div');
    d.className = 'legal-gate';
    d.innerHTML = `<div class="legal-caja"><h2>Antes de seguir</h2><p class="muted">Para usar Vixan tenés que aceptar los términos y la política de privacidad.</p>
      <div class="legal-texto"><h2>Términos y condiciones</h2>${legalHtml(l.terminos)}<h2>Política de privacidad</h2>${legalHtml(l.politica)}</div>
      <label class="legal-ok"><input type="checkbox" data-ok> <span>Leí y acepto los términos y la política de privacidad (versión ${esc(l.version)}).</span></label>
      <div class="toolbar"><button class="btn primary" data-ac disabled>Aceptar y continuar</button><button class="btn" data-sal>Salir</button></div></div>`;
    document.body.appendChild(d);
    const ok = d.querySelector('[data-ok]'); const ac = d.querySelector('[data-ac]');
    ok.onchange = () => { ac.disabled = !ok.checked; };
    ac.onclick = async () => { try { await VG.post('/api/auth/aceptar-terminos', {}); d.remove(); fin(); } catch (e) { toast(e.message, true); } };
    d.querySelector('[data-sal]').onclick = async () => { try { await VG.post('/api/auth/logout'); } catch { /* igual sale */ } location.hash = ''; location.reload(); };
  });
}

VG.privacidad = { tabPrivacidad, tabNovedades, verLegal, exigirAceptacion };
})();
