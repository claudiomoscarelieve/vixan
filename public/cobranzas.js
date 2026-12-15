// Vixan — Cobranzas: deudores por antigüedad, recibos de cobro y recordatorios por email. Se exporta como VG.cobranzas.
(() => {
const { esc, badge, toast } = VG;
const m2 = (n) => '$' + Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fe = (f) => String(f || '').slice(0, 10).split('-').reverse().join('/');
const hoy = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const claveDe = (g) => (g.cliente_id ? `c${g.cliente_id}` : `n:${g.cliente.toLowerCase()}`);
const kpi = (label, value, sub = '', tone = '') => `<div class="card kpi ${tone}"><div class="l">${esc(label)}</div><div class="v">${value}</div><div class="s">${sub}</div></div>`;
const TONO = { al_dia: 'ok', d1_30: 'warn', d31_60: 'warn', d61_90: 'err', d90: 'err' };

// Imprime en un iframe oculto (sin ventanas emergentes)
function imprimirHtml(titulo, css, cuerpo) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument; d.open();
  d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>*{box-sizing:border-box}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:0;color:#000}${css}</style></head><body>${cuerpo}</body></html>`);
  d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 250);
}

async function imprimirRecibo(r) {
  const st = await VG.get('/api/settings').catch(() => ({}));
  const emisor = st.facturacion?.razon_social || VG.app.tenant?.nombre || 'Vixan';
  const css = '@page{size:A4;margin:14mm}.r{max-width:182mm;margin:0 auto;border:1px solid #333;padding:10mm}.h{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #000;padding-bottom:6mm}h1{margin:0;font-size:22px}.n{text-align:right;font-size:15px}.n b{font-size:20px;display:block}table{width:100%;border-collapse:collapse;margin:8mm 0;font-size:13px}th,td{border:1px solid #333;padding:5px 7px;text-align:left}th{background:#eee}.num{text-align:right}.tot{font-size:18px;font-weight:800;text-align:right}.f{display:flex;gap:20mm;margin-top:28mm}.f div{flex:1;border-top:1px solid #000;text-align:center;font-size:12px;padding-top:3px}.nota{margin-top:8mm;font-size:11px;color:#444}.an{color:#b91c1c;font-weight:800;font-size:18px;margin-top:4mm}';
  imprimirHtml(`Recibo ${r.numero}`, css, `<div class="r"><div class="h"><div><h1>${esc(emisor)}</h1>${st.facturacion?.domicilio ? `<div>${esc(st.facturacion.domicilio)}</div>` : ''}${st.facturacion?.cuit ? `<div>CUIT ${esc(st.facturacion.cuit)}</div>` : ''}</div><div class="n">RECIBO DE COBRO<b>${esc(r.numero)}</b>Fecha ${fe(r.fecha)}</div></div>
    ${r.anulado ? '<div class="an">RECIBO ANULADO</div>' : ''}
    <p style="font-size:15px;margin:8mm 0 2mm">Recibimos de <b>${esc(r.cliente)}</b> la suma de <b>${m2(r.importe)}</b> en concepto de pago de los siguientes comprobantes:</p>
    <table><thead><tr><th>Pedido</th><th class="num">Debía</th><th class="num">Se aplica</th><th class="num">Queda</th></tr></thead><tbody>
    ${(r.aplicaciones || []).map((a) => `<tr><td>${esc(a.numero)}</td><td class="num">${m2(a.saldo_antes)}</td><td class="num">${m2(a.importe)}</td><td class="num">${m2(Math.max(0, a.saldo_antes - a.importe))}</td></tr>`).join('')}</tbody></table>
    <div class="tot">Total cobrado: ${m2(r.importe)}</div>
    <p style="font-size:13px">Forma de pago: <b>${esc(r.metodo)}</b>${r.referencia ? ` · Referencia: ${esc(r.referencia)}` : ''}${r.notas ? `<br>${esc(r.notas)}` : ''}</p>
    <div class="f"><div>Firma y aclaración de quien recibe</div><div>Firma del cliente (opcional)</div></div>
    <div class="nota">Documento no válido como factura.</div></div>`);
}

// ───────────── Cobrar ─────────────
async function cobrar(g, alTerminar, metodos) {
  const bancos = await VG.get('/api/r/bancos').catch(() => []);
  const total = g.pedidos.reduce((a, p) => a + p.saldo, 0);
  const body = VG.h(`<div>
    <div class="note" style="margin-bottom:10px"><b>${esc(g.cliente)}</b> debe <b>${m2(g.deuda)}</b>${g.vencido ? ` (vencido ${m2(g.vencido)})` : ''}.</div>
    <div class="form env-form">
      <label>Fecha del cobro<input type="date" data-f value="${hoy()}" max="${hoy()}"></label>
      <label>Forma de pago<select data-m>${metodos.map((x) => `<option${x === 'Transferencia' ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <label data-bbox>Cuenta donde entró<select data-b><option value="">—</option>${bancos.map((b) => `<option value="${b.id}">${esc(b.nombre)}</option>`).join('')}</select></label>
      <label>Referencia (nº de transferencia, cheque…)<input data-r maxlength="80" autocomplete="off"></label>
      <label style="grid-column:1/-1">Importe cobrado ($)<input data-i type="number" min="0" step="0.01" value="${total}"></label>
    </div>
    <div class="small muted" style="margin:6px 0">Se aplica primero a los pedidos más viejos. Podés cambiar cuánto va a cada uno.</div>
    <div class="cobro-lista">${g.pedidos.map((p, i) => `<div class="cobro-fila" data-p="${i}"><div class="cobro-info"><b>${esc(p.numero)}</b> <span class="small muted">${fe(p.fecha)}</span><div class="small">Debe ${m2(p.saldo)} ${p.dias > 0 ? `<span class="warn-txt">· ${p.dias} día${p.dias === 1 ? '' : 's'} de atraso</span>` : `<span class="muted">· vence ${fe(p.vence)}</span>`}</div></div><input type="number" min="0" max="${p.saldo}" step="0.01" data-a value="${p.saldo}" aria-label="Aplicar a ${esc(p.numero)}"></div>`).join('')}</div>
    <div class="small" data-dif style="margin-top:8px"></div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" data-imp checked><span>Imprimir el recibo al guardar</span></label>
    <label class="form" style="display:block;margin-top:8px"><span class="small muted">Notas (opcional)</span><input data-n maxlength="300" style="width:100%"></label></div>`);
  const q = (s) => body.querySelector(s);
  const filas = () => [...body.querySelectorAll('[data-a]')];
  const suma = () => Math.round(filas().reduce((a, i) => a + (Number(i.value) || 0), 0) * 100) / 100;
  const estado = () => { const s = suma(); q('[data-dif]').innerHTML = `Aplicado: <b>${m2(s)}</b>${Math.abs(s - (Number(q('[data-i]').value) || 0)) < 0.005 ? '' : ' <span class="warn-txt">· no coincide con el importe cobrado</span>'}`; };
  const repartir = () => { let resto = Number(q('[data-i]').value) || 0; g.pedidos.forEach((p, i) => { const a = Math.max(0, Math.min(p.saldo, Math.round(resto * 100) / 100)); filas()[i].value = a || ''; resto = Math.round((resto - a) * 100) / 100; }); estado(); };
  q('[data-i]').oninput = repartir;
  filas().forEach((i) => { i.oninput = () => { q('[data-i]').value = suma(); estado(); }; });
  const bb = () => { q('[data-bbox]').style.display = ['Efectivo', 'Cheque'].includes(q('[data-m]').value) ? 'none' : ''; };
  q('[data-m]').onchange = bb; bb(); estado();
  VG.modal({ title: `Cobrar a ${g.cliente}`, body, wide: true, saveLabel: 'Registrar cobro',
    onSave: async () => {
      const aplicaciones = g.pedidos.map((p, i) => ({ pedido_id: p.id, importe: Number(filas()[i].value) || 0 })).filter((a) => a.importe > 0);
      const r = await VG.post('/api/cobranzas/recibos', { fecha: q('[data-f]').value, metodo: q('[data-m]').value, banco_id: q('[data-b]').value || null, referencia: q('[data-r]').value, importe: Number(q('[data-i]').value), notas: q('[data-n]').value, aplicaciones });
      toast(`Cobro registrado: ${r.numero}`);
      if (q('[data-imp]').checked) imprimirRecibo(r);
      alTerminar?.();
    } });
}

// ───────────── Recordatorios ─────────────
async function recordar(grupos, d, alTerminar) {
  if (!grupos.length) return toast('Elegí al menos un cliente', true);
  const conMail = grupos.filter((g) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(g.email || ''));
  const vista = conMail.length ? await VG.get(`/api/cobranzas/recordatorio-vista/${encodeURIComponent(claveDe(conMail[0]))}`).catch(() => null) : null;
  const body = VG.h(`<div>
    ${d.smtp ? '' : '<div class="note warn" style="margin-bottom:10px">Todavía no configuraste el correo. Hacelo en <b>Configuración → Correo</b> para poder enviar.</div>'}
    <p style="margin-top:0"><b>${conMail.length}</b> de ${grupos.length} cliente(s) tienen email${grupos.length - conMail.length ? `. Sin email (no se les envía): ${grupos.filter((g) => !conMail.includes(g)).map((g) => esc(g.cliente)).join(', ')}` : ''}.</p>
    ${vista ? `<div class="small muted">Así queda el mensaje (ejemplo con ${esc(conMail[0].cliente)}):</div><div class="card" style="padding:12px;margin:6px 0;white-space:pre-wrap;font-size:13.5px"><b>${esc(vista.asunto)}</b>\n\n${vista.parrafos.map(esc).join('\n')}</div>` : ''}
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" data-fz><span>Enviar aunque ya se le haya avisado hace menos de 3 días</span></label>
    <div class="small muted" style="margin-top:6px">Podés cambiar el texto adicional y los datos de pago en la pestaña Configuración.</div></div>`);
  VG.modal({ title: `Recordatorio de pago a ${grupos.length} cliente${grupos.length === 1 ? '' : 's'}`, body, wide: true, saveLabel: 'Enviar',
    onSave: async () => {
      if (!d.smtp) throw new Error('Primero configurá el correo');
      if (!conMail.length) throw new Error('Ninguno de los clientes tiene email');
      const r = await VG.post('/api/cobranzas/recordatorios', { clientes: grupos.map(claveDe), forzar: body.querySelector('[data-fz]').checked });
      const no = r.resultados.filter((x) => x.estado !== 'enviado');
      toast(`${r.enviados} recordatorio(s) enviado(s)${no.length ? `, ${no.length} no se enviaron` : ''}`, !r.enviados && no.length > 0);
      if (no.length) VG.modal({ title: 'No se enviaron', body: VG.h(`<ul style="margin:0;padding-left:18px">${no.map((x) => `<li><b>${esc(x.cliente || x.clave)}</b>: ${esc(x.detalle)}</li>`).join('')}</ul>`), footer: false });
      alTerminar?.();
    } });
}

// ───────────── Pestañas ─────────────
function tabDeudores(el) {
  let filtro = ''; let busca = ''; const sel = new Set(); let d = null;
  const pintar = () => {
    const lista = d.deudores.filter((g) => (!filtro || (filtro === 'vencidos' ? g.vencido > 0 : g.pedidos.some((p) => p.tramo === filtro))) && (!busca || g.cliente.toLowerCase().includes(busca)));
    const k = d.kpis;
    el.innerHTML = `<div class="grid g4" style="margin-bottom:12px">${kpi('Total a cobrar', m2(k.total), `${k.deudores} cliente(s)`)}${kpi('Vencido', m2(k.vencido), `${k.vencidos} cliente(s) con atraso`, k.vencido ? 'err' : 'ok')}${kpi('Todavía en plazo', m2(k.al_dia), '', 'info')}${kpi('Cobrado este mes', m2(k.cobrado_mes), 'según recibos', 'ok')}</div>
      <div class="chips" style="margin-bottom:10px"><button class="chip ${filtro === '' ? 'active' : ''}" data-ch="">Todos ${d.deudores.length}</button><button class="chip ${filtro === 'vencidos' ? 'active' : ''}" data-ch="vencidos">⚠️ Vencidos ${k.vencidos}</button>${d.tramos.map((t) => `<button class="chip ${filtro === t.k ? 'active' : ''}" data-ch="${t.k}">${esc(t.etiqueta)} · ${m2(t.monto)}</button>`).join('')}</div>
      <div class="toolbar" style="margin-bottom:10px"><input type="search" data-q placeholder="Buscar cliente…" value="${esc(busca)}"><button class="btn primary" data-rec>✉️ Enviar recordatorio${sel.size ? ` (${sel.size})` : ''}</button><button class="btn" data-todos>${sel.size === lista.length && lista.length ? 'Quitar selección' : 'Elegir todos los de la lista'}</button></div>
      <div data-lista>${lista.length ? lista.map((g) => `<div class="card deudor" data-k="${esc(claveDe(g))}"><div class="deudor-cab"><label class="deudor-sel"><input type="checkbox" data-sel="${esc(claveDe(g))}" ${sel.has(claveDe(g)) ? 'checked' : ''} aria-label="Elegir ${esc(g.cliente)}"></label>
        <div class="deudor-nom"><b>${esc(g.cliente)}</b><div class="small muted">${g.pedidos.length} pedido(s)${g.email ? '' : ' · sin email'}${g.ultimo_aviso ? ` · último aviso ${fe(g.ultimo_aviso)}` : ''}</div></div>
        <div class="deudor-monto"><b>${m2(g.deuda)}</b>${g.vencido ? `<div class="small warn-txt">${m2(g.vencido)} vencido · ${g.max_dias} día${g.max_dias === 1 ? '' : 's'}</div>` : '<div class="small ok-txt">En plazo</div>'}</div>
        <div class="deudor-acc"><button class="btn small primary" data-cob="${esc(claveDe(g))}">Cobrar</button><button class="btn small" data-det="${esc(claveDe(g))}">Detalle</button></div></div>
        <div class="deudor-det" hidden>${g.pedidos.map((p) => `<div class="deudor-ped"><span><b>${esc(p.numero)}</b> · ${fe(p.fecha)}</span><span class="small muted">vence ${fe(p.vence)}</span><span>${p.dias > 0 ? badge(`${p.dias} d de atraso`, TONO[p.tramo]) : badge('En plazo', 'ok')}</span><b>${m2(p.saldo)}</b>${p.cobrado ? `<span class="small muted">(cobrado ${m2(p.cobrado)} de ${m2(p.total)})</span>` : ''}</div>`).join('')}</div></div>`).join('') : '<div class="note">No hay deudas para mostrar. 🎉</div>'}</div>
      <p class="small muted">Se consideran deuda los pedidos sin pagar que no son de Mercado Libre, Mercado Pago ni contra entrega. Vencen según el plazo de pago del cliente o el general (Configuración).</p>`;
    el.querySelectorAll('[data-ch]').forEach((b) => b.onclick = () => { filtro = b.dataset.ch; pintar(); });
    el.querySelector('[data-q]').oninput = (e) => { busca = e.target.value.toLowerCase(); const pos = e.target.selectionStart; pintar(); const q = el.querySelector('[data-q]'); q.focus(); q.setSelectionRange(pos, pos); };
    el.querySelectorAll('[data-sel]').forEach((c) => c.onchange = () => { c.checked ? sel.add(c.dataset.sel) : sel.delete(c.dataset.sel); el.querySelector('[data-rec]').textContent = `✉️ Enviar recordatorio${sel.size ? ` (${sel.size})` : ''}`; });
    el.querySelector('[data-todos]').onclick = () => { if (sel.size === lista.length) sel.clear(); else lista.forEach((g) => sel.add(claveDe(g))); pintar(); };
    el.querySelectorAll('[data-det]').forEach((b) => b.onclick = () => { const x = b.closest('.deudor').querySelector('.deudor-det'); x.hidden = !x.hidden; b.textContent = x.hidden ? 'Detalle' : 'Ocultar'; });
    el.querySelectorAll('[data-cob]').forEach((b) => b.onclick = () => cobrar(d.deudores.find((g) => claveDe(g) === b.dataset.cob), cargar, d.metodos));
    el.querySelector('[data-rec]').onclick = () => recordar(sel.size ? d.deudores.filter((g) => sel.has(claveDe(g))) : lista.filter((g) => g.vencido > 0), d, () => { sel.clear(); cargar(); });
  };
  const cargar = async () => { try { d = await VG.get('/api/cobranzas/resumen'); pintar(); } catch (e) { el.innerHTML = `<div class="note warn">${esc(e.message)}</div>`; } };
  el.innerHTML = '<div class="muted">Cargando…</div>'; cargar();
}

function tabRecibos(el) {
  let q = '';
  const cargar = async () => {
    const lista = await VG.get(`/api/cobranzas/recibos?q=${encodeURIComponent(q)}`);
    el.innerHTML = `<div class="toolbar" style="margin-bottom:10px"><input type="search" data-q placeholder="Buscar por número, cliente o referencia…" value="${esc(q)}"></div>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Recibo</th><th>Fecha</th><th>Cliente</th><th>Forma de pago</th><th class="num">Importe</th><th>Pedidos</th><th></th></tr></thead><tbody>
      ${lista.length ? lista.map((r) => `<tr${r.anulado ? ' style="opacity:.55"' : ''}><td><b>${esc(r.numero)}</b>${r.anulado ? ' ' + badge('Anulado', 'err') : ''}</td><td>${fe(r.fecha)}</td><td>${esc(r.cliente)}</td><td>${esc(r.metodo)}${r.referencia ? `<div class="small muted">${esc(r.referencia)}</div>` : ''}</td><td class="num"><b>${m2(r.importe)}</b></td><td class="small">${(r.aplicaciones || []).map((a) => esc(a.numero)).join(', ')}</td>
        <td style="white-space:nowrap"><button class="btn small" data-imp="${r.id}">Imprimir</button> ${r.anulado ? '' : `<button class="btn small" data-anu="${r.id}">Anular</button>`}</td></tr>`).join('') : '<tr><td colspan="7" class="muted" style="text-align:center;padding:18px">Todavía no registraste cobros. Usá el botón Cobrar en la pestaña Deudores.</td></tr>'}</tbody></table></div></div>`;
    el.querySelector('[data-q]').oninput = (e) => { q = e.target.value; clearTimeout(cargar.t); cargar.t = setTimeout(async () => { const pos = e.target.selectionStart; await cargar(); const i = el.querySelector('[data-q]'); i.focus(); i.setSelectionRange(pos, pos); }, 300); };
    el.querySelectorAll('[data-imp]').forEach((b) => b.onclick = () => imprimirRecibo(lista.find((r) => String(r.id) === b.dataset.imp)));
    el.querySelectorAll('[data-anu]').forEach((b) => b.onclick = () => {
      const r = lista.find((x) => String(x.id) === b.dataset.anu);
      const body = VG.h(`<div><p style="margin-top:0">Se anula el recibo <b>${esc(r.numero)}</b> por <b>${m2(r.importe)}</b> y los pedidos vuelven a figurar con deuda. No se puede deshacer.</p><label class="form" style="display:block"><span class="small muted">Motivo</span><input data-m maxlength="200" style="width:100%" placeholder="Ej: se cargó dos veces"></label></div>`);
      VG.modal({ title: 'Anular recibo', body, saveLabel: 'Anular recibo', onSave: async () => { await VG.post(`/api/cobranzas/recibos/${r.id}/anular`, { motivo: body.querySelector('[data-m]').value }); toast('Recibo anulado'); cargar(); } });
    });
  };
  el.innerHTML = '<div class="muted">Cargando…</div>'; cargar().catch((e) => { el.innerHTML = `<div class="note warn">${esc(e.message)}</div>`; });
}

function tabConfig(el) {
  el.innerHTML = '<div class="muted">Cargando…</div>';
  VG.get('/api/cobranzas/resumen').then((d) => {
    const c = d.config;
    el.innerHTML = `<div class="card" style="max-width:720px"><div class="form env-form">
      <label>Plazo de pago general (días)<input data-p type="number" min="0" max="365" value="${c.plazo_dias}"></label>
      <label style="grid-column:1/-1">Datos para pagar (se incluyen en el recordatorio)<textarea data-d rows="3" maxlength="600" placeholder="Ej: Transferí al alias INSUMOS.DEMO.GALICIA y mandanos el comprobante.">${esc(c.datos_pago)}</textarea></label>
      <label style="grid-column:1/-1">Texto adicional del recordatorio (opcional)<textarea data-m rows="3" maxlength="600">${esc(c.mensaje)}</textarea></label></div>
      <p class="small muted">El plazo individual de cada cliente se carga en <b>Clientes → Datos de clientes → Plazo de pago (días)</b>; si está vacío se usa el general.</p>
      <div class="toolbar"><button class="btn primary" data-g>Guardar</button></div></div>`;
    el.querySelector('[data-g]').onclick = async () => { try { await VG.put('/api/cobranzas/config', { plazo_dias: el.querySelector('[data-p]').value, datos_pago: el.querySelector('[data-d]').value, mensaje: el.querySelector('[data-m]').value }); toast('Guardado'); } catch (e) { toast(e.message, true); } };
  }).catch((e) => { el.innerHTML = `<div class="note warn">${esc(e.message)}</div>`; });
}

VG.cobranzas = { tabDeudores, tabRecibos, tabConfig, imprimirRecibo };
})();
