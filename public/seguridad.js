// Vixan — seguridad de la cuenta: verificación en dos pasos (activar, desactivar, obligatoria) y actividad de seguridad
(() => {
const esc = VG.esc;
const toast = (m, e) => VG.toast(m, e);

// Arma el contenido para activar: QR, clave manual, código y, al final, los códigos de recuperación
async function flujoActivar(cont, alTerminar) {
  cont.innerHTML = '<p class="muted">Preparando…</p>';
  const d = await VG.post('/api/dos-pasos/iniciar', {});
  cont.innerHTML = `<ol class="dp-pasos">
      <li>Instalá en el celular una app de códigos: <b>Google Authenticator</b>, <b>Microsoft Authenticator</b> o <b>Authy</b>.</li>
      <li>En la app tocá <i>Agregar</i> y escaneá este código QR:<div class="dp-qr"><img alt="Código QR para la app de verificación" src="${esc(d.qr)}"></div>
        <span class="small muted">¿No podés escanear? Cargá esta clave a mano: <code class="dp-clave">${esc(d.secreto)}</code></span></li>
      <li>Escribí el código de 6 números que muestra la app:
        <div class="dp-fila"><input data-cod inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000"><button class="btn primary" data-ok>Activar</button></div></li>
    </ol>`;
  const inp = cont.querySelector('[data-cod]');
  inp.focus();
  const enviar = async () => {
    try {
      const r = await VG.post('/api/dos-pasos/confirmar', { codigo: inp.value });
      cont.innerHTML = `<div class="note ok">✅ Verificación en dos pasos activada.</div>
        <p><b>Guardá estos códigos de recuperación</b> en un lugar seguro (impresos o en tu gestor de contraseñas). Cada uno sirve <b>una sola vez</b> para entrar si perdés el celular. No se vuelven a mostrar.</p>
        <div class="dp-codigos">${r.codigos.map((c) => `<code>${esc(c)}</code>`).join('')}</div>
        <div class="toolbar"><button class="btn" data-copiar>📋 Copiar</button><button class="btn primary" data-listo>Ya los guardé</button></div>`;
      cont.querySelector('[data-copiar]').onclick = () => navigator.clipboard?.writeText(r.codigos.join('\n')).then(() => toast('Códigos copiados'), () => toast('No se pudo copiar: anotalos a mano', true));
      cont.querySelector('[data-listo]').onclick = () => alTerminar();
      if (VG.app.user) VG.app.user.dos_pasos = true;
    } catch (e) { toast(e.message, true); inp.select(); }
  };
  cont.querySelector('[data-ok]').onclick = enviar;
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') enviar(); });
}

// Pantalla obligatoria cuando la cuenta exige dos pasos y el usuario todavía no la activó
function exigirDosPasos() {
  return new Promise((fin) => {
    const d = document.createElement('div');
    d.className = 'legal-gate';
    d.innerHTML = `<div class="legal-caja"><h2>🔐 Activá la verificación en dos pasos</h2>
      <p class="muted">Tu cuenta la exige. Además de la contraseña, al entrar vas a escribir un código que cambia cada 30 segundos en tu celular. Así, aunque alguien consiga tu contraseña, no puede entrar.</p>
      <div data-c></div><div class="toolbar"><button class="btn" data-sal>Salir</button></div></div>`;
    document.body.appendChild(d);
    flujoActivar(d.querySelector('[data-c]'), () => { d.remove(); fin(); }).catch((e) => toast(e.message, true));
    d.querySelector('[data-sal]').onclick = async () => { try { await VG.post('/api/auth/logout'); } catch { /* igual sale */ } location.hash = ''; location.reload(); };
  });
}

// "Verificación en dos pasos" del menú: activar o desactivar la propia
function miCuenta() {
  const activa = !!VG.app.user?.dos_pasos;
  const body = VG.h('<div style="max-width:440px"></div>');
  if (!activa) {
    body.innerHTML = `<p>Con la verificación en dos pasos, para entrar a Vixan además de la contraseña te pedimos un código de tu celular. Es la mejor protección si alguien adivina o roba tu contraseña.</p>
      <div class="toolbar"><button class="btn primary" data-act>Activar</button></div><div data-c></div>`;
    const m = VG.modal({ title: 'Verificación en dos pasos', body, footer: false });
    body.querySelector('[data-act]').onclick = (e) => { e.target.parentElement.remove(); flujoActivar(body.querySelector('[data-c]'), () => m.close()).catch((x) => toast(x.message, true)); };
    return;
  }
  body.innerHTML = `<div class="note ok">✅ Está activa en tu usuario.</div>
    <p class="small muted">Para desactivarla confirmá tu contraseña y un código de la app (o uno de recuperación). Si la cuenta la exige, no se puede desactivar.</p>
    <div class="form" style="grid-template-columns:1fr"><label>Contraseña<input type="password" name="password" autocomplete="current-password"></label>
    <label>Código<input name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="11"></label></div>`;
  VG.modal({ title: 'Verificación en dos pasos', body, saveLabel: 'Desactivar', onSave: async (b) => {
    await VG.post('/api/dos-pasos/desactivar', { password: b.querySelector('[name=password]').value, codigo: b.querySelector('[name=codigo]').value });
    VG.app.user.dos_pasos = false; toast('Verificación en dos pasos desactivada');
  } });
}

const TIPOS = {
  login: 'Ingreso', login_otro_pais: '⚠️ Ingreso desde otro país', cuenta_bloqueada: '⛔ Cuenta bloqueada por intentos', cambio_clave: 'Cambio de contraseña',
  secreto_visto: 'Se mostró una clave guardada', dos_pasos_activada: 'Dos pasos activada', dos_pasos_desactivada: 'Dos pasos desactivada',
  dos_pasos_recuperacion: 'Ingreso con código de recuperación', 'ml.conectado': 'Mercado Libre conectado', 'ml.desconectado': 'Mercado Libre desconectado', 'ml.alerta': '⚠️ Mercado Libre',
};
// Configuración → Seguridad (administradores): exigir dos pasos, estado por usuario y actividad
async function tabSeguridad(el) {
  const [s, users, act] = await Promise.all([VG.get('/api/settings'), VG.get('/api/users'), VG.get('/api/seguridad/actividad')]);
  const seg = s.seguridad || {};
  const c = VG.h(`<div><div class="card">
    <h3 style="margin-top:0">Verificación en dos pasos</h3>
    <label class="check" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-exigir ${seg.exigir_2fa ? 'checked' : ''}>
      <span><b>Exigirla a todos los usuarios de esta cuenta</b><br><span class="small muted">Quien no la tenga activa va a tener que activarla en su próximo ingreso. Recomendado.</span></span></label>
    <div class="table-wrap" style="margin-top:12px"><table class="t"><thead><tr><th>Usuario</th><th>Rol</th><th>Dos pasos</th><th></th></tr></thead><tbody>
      ${users.map((u) => `<tr><td>${esc(u.nombre || '')}<div class="small muted">${esc(u.email)}</div></td><td>${esc(u.rol)}</td><td>${u.dos_pasos ? '<span class="badge ok">Activa</span>' : '<span class="badge warn">No</span>'}</td>
        <td>${u.dos_pasos && u.id !== VG.app.user.id ? `<button class="btn small" data-reset="${u.id}" data-email="${esc(u.email)}">Resetear</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="small muted">"Resetear" sirve si alguien perdió el celular: se le borra la verificación, se cierran sus sesiones y la vuelve a activar al entrar.</p>
  </div>
  <div class="card" style="margin-top:14px"><h3 style="margin-top:0">Actividad de seguridad</h3>
    <div class="table-wrap"><table class="t"><thead><tr><th>Fecha</th><th>Evento</th><th>Usuario</th><th>Detalle</th></tr></thead><tbody>
      ${act.length ? act.map((a) => `<tr><td class="nowrap">${esc(VG.datetime(a.created_at.replace(' ', 'T') + 'Z'))}</td><td>${esc(TIPOS[a.tipo] || a.tipo)}</td><td>${esc(a.email || '—')}</td><td class="small">${esc(a.detalle || '')}</td></tr>`).join('') : '<tr><td colspan="4" class="muted">Sin eventos todavía.</td></tr>'}
    </tbody></table></div></div></div>`);
  c.querySelector('[data-exigir]').onchange = async (e) => {
    try { await VG.put('/api/settings', { seguridad: { ...seg, exigir_2fa: e.target.checked } }); seg.exigir_2fa = e.target.checked; toast(e.target.checked ? 'Ahora es obligatoria para todos' : 'Ya no es obligatoria'); } catch (x) { toast(x.message, true); e.target.checked = !e.target.checked; }
  };
  c.querySelectorAll('[data-reset]').forEach((b) => { b.onclick = async () => {
    if (!VG.confirm(`¿Resetear la verificación en dos pasos de ${b.dataset.email}? Se cierran sus sesiones.`)) return;
    try { await VG.post(`/api/users/${b.dataset.reset}/reset-dos-pasos`, {}); toast('Reseteada'); el.innerHTML = ''; tabSeguridad(el); } catch (x) { toast(x.message, true); }
  }; });
  el.appendChild(c);
}

VG.seguridad = { exigirDosPasos, miCuenta, tabSeguridad };
})();
