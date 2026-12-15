// Vixan — envíos con transportistas: etiqueta por bulto con código de barras, planilla de entrega,
// carga de guías (a mano o desde un archivo) y seguimiento manual. Se exporta como VG.envios.
(() => {
const { esc, money, datetime, toast } = VG;
const ESTADOS_SEG = ['Despachado', 'En camino', 'En sucursal', 'No se pudo entregar', 'Devuelto al remitente', 'Entregado'];
const TONO_SEG = { Despachado: 'info', 'En camino': 'info', 'En sucursal': 'teal', 'No se pudo entregar': 'err', 'Devuelto al remitente': 'err', Entregado: 'ok' };
const segBadge = (v) => (v ? VG.badge(v, TONO_SEG[v] || '') : '<span class="muted">—</span>');

// ───────────── Código de barras Code 128 ─────────────
const PATRONES = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
// Devuelve las barras como [ancho de módulos...] alternando barra y espacio; modo C si son solo dígitos pares
function code128(texto) {
  const s = String(texto);
  const codigos = [];
  if (/^\d{4,}$/.test(s) && s.length % 2 === 0) {
    codigos.push(105);
    for (let i = 0; i < s.length; i += 2) codigos.push(Number(s.slice(i, i + 2)));
  } else {
    codigos.push(104);
    for (const ch of s) { const c = ch.charCodeAt(0); codigos.push(c >= 32 && c <= 126 ? c - 32 : 0); }
  }
  let suma = codigos[0];
  for (let i = 1; i < codigos.length; i++) suma += codigos[i] * i;
  codigos.push(suma % 103, 106);
  return codigos.map((c) => PATRONES[c]).join('').split('').map(Number);
}
// SVG que ocupa todo el ancho disponible; 10 módulos de margen a cada lado
function barras(texto, alto = '20mm') {
  const anchos = code128(texto);
  let x = 10; let rects = '';
  anchos.forEach((w, i) => { if (i % 2 === 0) rects += `<rect x="${x}" y="0" width="${w}" height="1"/>`; x += w; });
  return `<svg viewBox="0 0 ${x + 10} 1" preserveAspectRatio="none" shape-rendering="crispEdges" style="width:100%;height:${alto};display:block" aria-label="${esc(texto)}">${rects}</svg>`;
}

// ───────────── Datos compartidos ─────────────
const cache = { t: null, hasta: 0 };
async function datos(forzar) {
  if (!forzar && cache.t && Date.now() < cache.hasta) return cache.t;
  const [tr, st] = await Promise.all([VG.get('/api/envios/transportistas'), VG.get('/api/settings').catch(() => ({}))]);
  cache.t = { ...tr, settings: st }; cache.hasta = Date.now() + 60000;
  return cache.t;
}
const remitente = (d) => ({ nombre: d.settings.facturacion?.razon_social || VG.app.tenant?.nombre || 'Vixan', domicilio: d.settings.facturacion?.domicilio || '' });

// Imprime sin ventanas emergentes (funciona aunque pase tiempo desde el clic)
function imprimirHtml(titulo, css, cuerpo) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const doc = f.contentDocument;
  doc.open();
  doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>*{box-sizing:border-box}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:0;color:#000}${css}</style></head><body>${cuerpo}</body></html>`);
  doc.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 250);
}

// ───────────── Etiquetas (una por bulto, 10 × 15 cm) ─────────────
async function etiquetas(pedidos) {
  if (!pedidos.length) return toast('Seleccioná pedidos primero', true);
  const d = await datos(); const rem = remitente(d);
  const css = '@page{size:100mm 150mm;margin:0}.et{width:100mm;height:150mm;padding:5mm;display:flex;flex-direction:column;gap:3mm;page-break-after:always;overflow:hidden}.top{display:flex;justify-content:space-between;align-items:center;background:#000;color:#fff;padding:2.5mm 3mm;border-radius:1.5mm}.top b{font-size:5.2mm;letter-spacing:.2mm}.top span{font-size:3.4mm;text-align:right}.guia{text-align:center;font:700 6.2mm/1 ui-monospace,Consolas,monospace;letter-spacing:.4mm;margin-top:1mm;word-break:break-all}.sin{background:#fde68a;border:.3mm solid #b45309;color:#78350f;text-align:center;font-size:3.2mm;padding:1mm;border-radius:1mm;font-weight:700}.dest small,.rem small{display:block;font-size:2.8mm;letter-spacing:.3mm;color:#444;font-weight:700}.dest .n{font-size:6.2mm;font-weight:800;line-height:1.15}.dest .l{font-size:4.2mm;line-height:1.3}.dest .cp{font-size:5mm;font-weight:800}.box{border:.4mm solid #000;border-radius:1.5mm;padding:2.5mm 3mm}.pie{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;gap:3mm}.rem{font-size:3.2mm;line-height:1.3}.bul{font-size:9mm;font-weight:900;line-height:1;text-align:right}.bul small{font-size:3mm;font-weight:700;display:block}';
  const hojas = [];
  for (const p of pedidos) {
    const n = Math.max(1, Number(p.bultos) || 1);
    const guia = p.tracking && !/^VG\d{8}$/.test(p.tracking) ? p.tracking : '';
    const peso = Number(p.peso_kg) || 0;
    for (let i = 1; i <= n; i++) {
      hojas.push(`<div class="et">
        <div class="top"><b>${esc(p.transportista || p.tipo_envio || 'Envío')}</b><span>${esc(p.servicio_envio || 'A domicilio')}${p.sucursal_destino ? `<br>${esc(p.sucursal_destino)}` : ''}</span></div>
        <div>${barras(guia || p.numero)}<div class="guia">${esc(guia || p.numero)}</div>${guia ? '' : '<div class="sin">SIN GUÍA TODAVÍA — cargala al despachar</div>'}</div>
        <div class="dest box"><small>DESTINATARIO</small><div class="n">${esc(p.cliente)}</div><div class="l">${esc(p.direccion || '')}</div><div class="l">${esc(p.localidad || '')} <span class="cp">CP ${esc(p.cp || '—')}</span></div><div class="l">Tel. ${esc(p.telefono || '—')}</div></div>
        <div class="pie"><div class="rem"><small>REMITENTE</small><b>${esc(rem.nombre)}</b><br>${esc(rem.domicilio)}<br>Pedido ${esc(p.numero)} · ${esc(VG.date(p.fecha))}${peso ? `<br>Peso total ${peso.toLocaleString('es-AR')} kg` : ''}${Number(p.valor_declarado) ? `<br>Valor declarado ${money(p.valor_declarado)}` : ''}</div>
        <div class="bul"><small>BULTO</small>${i}/${n}</div></div></div>`);
    }
  }
  imprimirHtml('Etiquetas de envío', css, hojas.join(''));
}

// ───────────── Planilla de entrega al transportista ─────────────
async function planilla(pedidos) {
  const lista = pedidos.filter((p) => p.transportista || p.tracking);
  if (!lista.length) return toast('Ningún pedido seleccionado tiene transportista asignado', true);
  const d = await datos(); const rem = remitente(d);
  const por = {};
  for (const p of lista) (por[p.transportista || 'Sin transportista'] ||= []).push(p);
  const css = '@page{size:A4;margin:12mm}.h{page-break-after:always;padding:2mm}.h:last-child{page-break-after:auto}h1{font-size:20px;margin:0}table{width:100%;border-collapse:collapse;margin-top:12px;font-size:12px}th,td{border:1px solid #333;padding:5px 6px;text-align:left}th{background:#eee}td.n,th.n{text-align:right}.firmas{display:flex;gap:30px;margin-top:60px}.firmas div{flex:1;border-top:1px solid #000;text-align:center;padding-top:4px;font-size:12px}.meta{display:flex;justify-content:space-between;margin-top:6px;font-size:13px}';
  const hoy = new Date().toLocaleDateString('es-AR');
  const cuerpo = Object.entries(por).map(([tr, ps]) => {
    const bultos = ps.reduce((a, p) => a + (Number(p.bultos) || 1), 0);
    const kg = ps.reduce((a, p) => a + (Number(p.peso_kg) || 0), 0);
    return `<div class="h"><h1>Planilla de entrega a ${esc(tr)}</h1><div class="meta"><span><b>${esc(rem.nombre)}</b> · ${esc(rem.domicilio)}</span><span>Fecha ${hoy}</span></div>
      <table><thead><tr><th>#</th><th>Pedido</th><th>Guía</th><th>Destinatario</th><th>Localidad</th><th>CP</th><th class="n">Bultos</th><th class="n">Kg</th></tr></thead><tbody>
      ${ps.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.numero)}</td><td>${esc(p.tracking && !/^VG\d{8}$/.test(p.tracking) ? p.tracking : '—')}</td><td>${esc(p.cliente)}</td><td>${esc(p.localidad || '')}</td><td>${esc(p.cp || '')}</td><td class="n">${Number(p.bultos) || 1}</td><td class="n">${(Number(p.peso_kg) || 0).toLocaleString('es-AR')}</td></tr>`).join('')}
      </tbody><tfoot><tr><th colspan="6" class="n">Total: ${ps.length} envío(s)</th><th class="n">${bultos}</th><th class="n">${kg.toLocaleString('es-AR')}</th></tr></tfoot></table>
      <div class="firmas"><div>Entregó (${esc(rem.nombre)})</div><div>Recibió transportista: nombre y DNI</div><div>Hora</div></div></div>`;
  }).join('');
  imprimirHtml('Planilla de entrega', css, cuerpo);
}

// ───────────── Despachar: transportista, guía, bultos ─────────────
async function despachar(pedidos, alTerminar) {
  if (!pedidos.length) return toast('Seleccioná pedidos primero', true);
  const cancelados = pedidos.filter((p) => p.estado === 'cancelado');
  if (cancelados.length) return toast(`El pedido ${cancelados[0].numero} está cancelado`, true);
  const d = await datos(true);
  const uno = pedidos.length === 1;
  const nombres = d.transportistas.map((x) => x.nombre);
  const sugerido = (p) => nombres.find((n) => n.toLowerCase() === String(p.transportista || p.tipo_envio || '').toLowerCase()) || '';
  const opts = (sel) => `<option value="">Elegí…</option>${nombres.map((n) => `<option${n === sel ? ' selected' : ''}>${esc(n)}</option>`).join('')}`;
  const falta = pedidos.filter((p) => ['pendiente'].includes(p.estado)).length;
  const body = VG.h(`<div>
    ${falta ? `<div class="note warn small">${falta === 1 ? 'Hay un pedido pendiente (sin confirmar el pago)' : `Hay ${falta} pedidos pendientes (sin confirmar el pago)`}: si lo marcás como enviado, se descuenta el stock igual.</div>` : ''}
    <div class="form env-form" style="margin-bottom:10px">
      <label>Transportista<select data-tr>${opts(pedidos.every((p) => sugerido(p) === sugerido(pedidos[0])) ? sugerido(pedidos[0]) : '')}</select></label>
      <label>Servicio<select data-sv>${d.servicios.map((s) => `<option${s === (pedidos[0].servicio_envio || d.servicios[0]) ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
      ${uno ? `<label data-suc-box>Sucursal de destino<input data-suc maxlength="120" value="${esc(pedidos[0].sucursal_destino || '')}" placeholder="Si es a sucursal"></label>
      <label>Costo del envío ($)<input data-costo type="number" min="0" step="0.01" value="${Number(pedidos[0].costo_envio) || ''}"></label>
      <label>Valor declarado ($)<input data-valor type="number" min="0" step="0.01" value="${Number(pedidos[0].valor_declarado) || ''}"></label>` : ''}
    </div>
    ${uno ? `<div class="form env-form" data-fila="0"><label style="grid-column:1/-1">Guía del transportista<input data-guia value="${esc(pedidos[0].tracking && !/^VG\d{8}$/.test(pedidos[0].tracking) ? pedidos[0].tracking : '')}" placeholder="Opcional" maxlength="60" autocomplete="off"></label>
      <label>Bultos<input data-bultos type="number" min="1" max="50" value="${Number(pedidos[0].bultos) || 1}"></label>
      <label>Peso total (kg)<input data-peso type="number" min="0" step="0.1" value="${Number(pedidos[0].peso_kg) || ''}"></label></div>` : `<div class="table-wrap"><table class="t"><thead><tr><th>Pedido</th><th>Destinatario</th><th>Guía del transportista</th><th class="num">Bultos</th><th class="num">Peso (kg)</th></tr></thead><tbody>
      ${pedidos.map((p, i) => `<tr data-fila="${i}"><td><b>${esc(p.numero)}</b></td><td>${esc(p.cliente)}<div class="small muted">${esc(p.localidad || '')} ${p.cp ? 'CP ' + esc(p.cp) : ''}</div></td>
        <td><input data-guia value="${esc(p.tracking && !/^VG\d{8}$/.test(p.tracking) ? p.tracking : '')}" placeholder="Opcional" maxlength="60" autocomplete="off" style="width:100%;min-width:140px"></td>
        <td class="num"><input data-bultos type="number" min="1" max="50" value="${Number(p.bultos) || 1}" style="width:64px"></td>
        <td class="num"><input data-peso type="number" min="0" step="0.1" value="${Number(p.peso_kg) || ''}" style="width:80px"></td></tr>`).join('')}
    </tbody></table></div>`}
    <div class="small muted" style="margin:6px 0">Sin guía igual podés imprimir la etiqueta (sale con el número de pedido) y cargarla después. Para pegar muchas guías de una vez, usá <b>Cargar guías desde un archivo</b>.</div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" data-env checked><span>Marcar como <b>Enviado</b> (descuenta el stock y avisa al comprador de la tienda)</span></label>
    <label style="display:flex;gap:8px;align-items:center;margin-top:6px"><input type="checkbox" data-imp checked><span>Imprimir las etiquetas al guardar</span></label>
  </div>`);
  const suc = body.querySelector('[data-suc-box]');
  const sv = body.querySelector('[data-sv]');
  const ver = () => { if (suc) suc.style.display = sv.value === 'A sucursal' ? '' : 'none'; };
  sv.onchange = ver; ver();
  VG.modal({
    title: uno ? `Despachar pedido ${pedidos[0].numero}` : `Despachar ${pedidos.length} pedidos`, body, wide: true, saveLabel: 'Guardar',
    onSave: async () => {
      const transportista = body.querySelector('[data-tr]').value;
      if (!transportista) throw new Error('Elegí el transportista');
      const filas = [...body.querySelectorAll('[data-fila]')].map((tr) => {
        const p = pedidos[Number(tr.dataset.fila)];
        return { id: p.id, transportista, servicio: sv.value, guia: tr.querySelector('[data-guia]').value.trim(), bultos: tr.querySelector('[data-bultos]').value, peso: tr.querySelector('[data-peso]').value,
          ...(uno ? { sucursal: body.querySelector('[data-suc]').value, costo: body.querySelector('[data-costo]').value, valor: body.querySelector('[data-valor]').value } : {}) };
      });
      const r = await VG.post('/api/envios/despachar', { pedidos: filas, marcarEnviado: body.querySelector('[data-env]').checked });
      toast(`${r.pedidos.length === 1 ? 'Pedido' : r.pedidos.length + ' pedidos'} despachado${r.pedidos.length === 1 ? '' : 's'}`);
      if (body.querySelector('[data-imp]').checked) {
        const frescos = await Promise.all(r.pedidos.map((x) => VG.get(`/api/r/pedidos/${x.id}`).catch(() => null)));
        await etiquetas(frescos.filter(Boolean));
      }
      alTerminar?.();
    },
  });
}

// ───────────── Seguimiento manual ─────────────
function cambiarSeguimiento(pedidos, alTerminar) {
  if (!pedidos.length) return toast('Seleccioná pedidos primero', true);
  const body = VG.h(`<div><div class="form"><label>Nuevo estado<select data-e>${ESTADOS_SEG.map((e) => `<option>${esc(e)}</option>`).join('')}</select></label>
    <label class="full">Nota (opcional)<input data-n maxlength="300" placeholder="Ej: lo dejó el transportista en la sucursal de Córdoba"></label></div>
    <div class="small muted" style="margin-top:8px"><b>Entregado</b> también pasa el pedido a Entregado. Cualquier otro estado solo queda en el historial.</div></div>`);
  VG.modal({ title: `Seguimiento de ${pedidos.length} pedido${pedidos.length === 1 ? '' : 's'}`, body, saveLabel: 'Actualizar',
    onSave: async () => { await VG.post('/api/envios/seguimiento', { ids: pedidos.map((p) => p.id), estado: body.querySelector('[data-e]').value, nota: body.querySelector('[data-n]').value }); toast('Seguimiento actualizado'); alTerminar?.(); } });
}

// Guía con enlace al sitio del transportista (y copia el número)
function guiaHtml(p, trs) {
  if (!p.tracking || /^VG\d{8}$/.test(p.tracking)) return '<span class="muted">sin guía</span>';
  const tr = (trs || cache.t?.transportistas || []).find((x) => x.nombre.toLowerCase() === String(p.transportista || '').toLowerCase());
  const url = tr ? (tr.seguimiento ? tr.seguimiento.replace('{guia}', encodeURIComponent(p.tracking)) : tr.sitio) : '';
  return `<code class="k">${esc(p.tracking)}</code> <button class="icon-btn" data-copiar="${esc(p.tracking)}" title="Copiar guía" aria-label="Copiar guía">📋</button>${url ? ` <a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="small seg-link">${tr.seguimiento ? 'Seguir' : 'Sitio del correo'}</a>` : ''}`;
}
document.addEventListener('click', (e) => {
  if (e.target.closest?.('.seg-link')) { e.stopPropagation(); return; }
  const b = e.target.closest?.('[data-copiar]');
  if (!b) return;
  e.stopPropagation();
  navigator.clipboard?.writeText(b.dataset.copiar).then(() => toast('Guía copiada'), () => toast('No se pudo copiar', true));
}, true);

function historialHtml(p) {
  const h = [...(p.seguimiento_historial || [])].reverse();
  if (!h.length) return '<div class="small muted">Todavía no hay movimientos de envío.</div>';
  return `<ul class="seg-hist">${h.map((x) => `<li><b>${esc(x.estado)}</b> <span class="muted small">${esc(datetime(x.fecha))}${x.usuario ? ' · ' + esc(x.usuario) : ''}</span>${x.nota ? `<div class="small">${esc(x.nota)}</div>` : ''}</li>`).join('')}</ul>`;
}

// ───────────── Cargar guías desde un archivo ─────────────
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
function parsear(textoCsv) {
  const lineas = String(textoCsv).replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lineas.length) return [];
  const cuenta = (c) => (lineas[0].match(new RegExp(c === '\t' ? '\t' : `\\${c}`, 'g')) || []).length;
  const sep = [';', '\t', ','].sort((a, b) => cuenta(b) - cuenta(a))[0];
  const celdas = (l) => { const out = []; let cur = ''; let q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()); };
  const filas = lineas.map(celdas);
  const cab = filas[0].map(norm);
  const idx = (re) => cab.findIndex((c) => re.test(c));
  let iG = idx(/guia|tracking|seguimiento|codigo de envio|n de envio|nro de envio|numero de envio/);
  let iP = cab.findIndex((c, i) => i !== iG && /^(pedido|numero|nro|n|orden|id|referencia|n de pedido|nro de pedido|numero de pedido)$/.test(c));
  let iT = idx(/transportista|correo|empresa|servicio de envio/);
  let datos = filas.slice(1);
  if (iG < 0 || iP < 0) { iP = 0; iG = 1; iT = filas[0].length > 2 ? 2 : -1; datos = filas; } // sin encabezado: pedido, guía, transportista
  return datos.map((c) => ({ pedido: c[iP] || '', guia: c[iG] || '', transportista: iT >= 0 ? c[iT] || '' : '' }));
}
async function importarGuias(alTerminar) {
  const d = await datos(true);
  const body = VG.h(`<div>
    <p class="small muted" style="margin-top:0">Pegá o subí un archivo <b>CSV</b> con una fila por pedido: el <b>número de pedido</b> y la <b>guía</b> (y, si querés, el transportista). Si tu planilla está en Excel, guardala como CSV.</p>
    <div class="form"><label>Transportista (si el archivo no lo trae)<select data-tr><option value="">Elegí…</option>${d.transportistas.map((x) => `<option>${esc(x.nombre)}</option>`).join('')}</select></label>
    <label>Archivo CSV<input type="file" data-f accept=".csv,.txt,text/csv,text/plain"></label>
    <label class="full">…o pegá las filas<textarea data-txt rows="5" placeholder="pedido;guia&#10;VG-1105;AR123456789&#10;WC-5306;AR123456790"></textarea></label></div>
    <div class="toolbar" style="margin-top:8px"><button class="btn" data-rev>Revisar</button><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-env checked><span>Marcar como Enviado</span></label></div>
    <div data-res style="margin-top:8px"></div></div>`);
  let revisado = null;
  const leer = () => parsear(body.querySelector('[data-txt]').value);
  body.querySelector('[data-f]').onchange = async (e) => { const f = e.target.files[0]; if (f) { body.querySelector('[data-txt]').value = await f.text(); revisado = null; } };
  body.querySelector('[data-txt]').oninput = () => { revisado = null; };
  const pedir = (probar) => VG.post('/api/envios/importar-guias', { filas: leer(), transportista: body.querySelector('[data-tr]').value, marcarEnviado: body.querySelector('[data-env]').checked, probar });
  body.querySelector('[data-rev]').onclick = async () => {
    try {
      const r = await pedir(true); revisado = r;
      body.querySelector('[data-res]').innerHTML = `<div class="note ${r.conError ? 'warn' : ''}"><b>${r.validas}</b> fila(s) para cargar${r.conError ? `, <b>${r.conError}</b> con error (esas no se cargan)` : ''}.</div>
        <div class="table-wrap" style="max-height:260px;overflow:auto"><table class="t"><thead><tr><th>#</th><th>Pedido</th><th>Guía</th><th>Transportista</th><th>Resultado</th></tr></thead><tbody>${r.filas.map((f) => `<tr><td>${f.fila}</td><td>${esc(f.pedido)}</td><td>${esc(f.guia)}</td><td>${esc(f.transportista)}</td><td>${f.error ? `<span class="warn-txt">${esc(f.error)}</span>` : `<span class="ok-txt">OK · ${esc(f.cliente || '')}</span>`}</td></tr>`).join('')}</tbody></table></div>`;
    } catch (e) { toast(e.message, true); }
  };
  VG.modal({ title: 'Cargar guías desde un archivo', body, wide: true, saveLabel: 'Cargar guías',
    onSave: async () => {
      if (!revisado) throw new Error('Primero tocá Revisar para ver qué se va a cargar');
      if (!revisado.validas) throw new Error('No hay filas válidas para cargar');
      const r = await pedir(false);
      toast(`${r.validas} guía(s) cargada(s)${r.conError ? `, ${r.conError} omitida(s)` : ''}`);
      alTerminar?.();
    } });
}

// ───────────── Pantallas de Transporte ─────────────
function tabTransportistas(el) {
  el.innerHTML = '<div class="muted">Cargando…</div>';
  datos(true).then((d) => {
    let lista = JSON.parse(JSON.stringify(d.transportistas));
    const pintar = () => {
      el.innerHTML = `<div class="note">Los transportistas que cargues acá aparecen al despachar. Si el correo permite abrir el seguimiento con la guía, pegá su dirección en <b>Enlace de seguimiento</b> con <code>{guia}</code> donde va el número; si no, se abre su sitio y la guía se copia con el botón 📋. Ese enlace también viaja en el aviso por email al comprador de tu tienda.</div>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Nombre</th><th>Tipo</th><th>Sitio web</th><th>Enlace de seguimiento</th><th></th></tr></thead><tbody>
      ${lista.map((x, i) => `<tr data-i="${i}"><td><input data-k="nombre" value="${esc(x.nombre)}" maxlength="60"></td>
        <td><select data-k="tipo"><option value="correo"${x.tipo === 'correo' ? ' selected' : ''}>Correo / courier</option><option value="flete"${x.tipo === 'flete' ? ' selected' : ''}>Flete o reparto propio</option></select></td>
        <td><input data-k="sitio" value="${esc(x.sitio)}" placeholder="https://…" style="min-width:200px"></td>
        <td><input data-k="seguimiento" value="${esc(x.seguimiento)}" placeholder="https://…/seguimiento?codigo={guia}" style="min-width:260px"></td>
        <td><button class="btn small" data-del="${i}">Quitar</button></td></tr>`).join('')}</tbody></table></div>
      <div class="toolbar" style="margin-top:10px"><button class="btn" data-add>+ Agregar transportista</button><button class="btn primary" data-save style="margin-left:auto">Guardar</button></div></div>`;
      el.querySelectorAll('tr[data-i]').forEach((tr) => tr.querySelectorAll('[data-k]').forEach((inp) => inp.oninput = () => { lista[Number(tr.dataset.i)][inp.dataset.k] = inp.value; }));
      el.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { lista.splice(Number(b.dataset.del), 1); pintar(); });
      el.querySelector('[data-add]').onclick = () => { lista.push({ nombre: '', tipo: 'correo', sitio: '', seguimiento: '' }); pintar(); };
      el.querySelector('[data-save]').onclick = async () => {
        try { const r = await VG.put('/api/envios/transportistas', { transportistas: lista.filter((x) => x.nombre.trim()) }); lista = r.transportistas; cache.hasta = 0; toast('Transportistas guardados'); pintar(); } catch (e) { toast(e.message, true); }
      };
    };
    pintar();
  }).catch((e) => { el.innerHTML = `<div class="note warn">${esc(e.message)}</div>`; });
}

// Pedidos con envío en curso: guía, estado y días en camino
const diasEnCamino = (p) => {
  const desde = (p.seguimiento_historial || []).find((h) => h.estado === 'Despachado')?.fecha || p.fecha;
  return Math.max(0, Math.floor((Date.now() - new Date(desde).getTime()) / 86400000));
};
const guiasCrud = {
  entity: 'pedidos', canCreate: false, canEdit: false, canDelete: false, selectable: true,
  sort: (a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')),
  load: async () => { await datos(); return (await VG.get('/api/r/pedidos')).filter((p) => ['para_despachar', 'enviado', 'entregado'].includes(p.estado) && (p.transportista || p.tracking || p.estado !== 'entregado')).slice(0, 400); },
  chips: { k: 'seg', options: [['sin_guia', '⚠️ Sin guía'], ['camino', 'En camino'], ['sucursal', 'En sucursal'], ['problema', 'Con problemas'], ['demora', 'Más de 5 días'], ['entregado', 'Entregados']],
    match: (r, v) => {
      const e = r.seguimiento_estado || '';
      const sinGuia = !r.tracking || /^VG\d{8}$/.test(r.tracking);
      if (v === 'sin_guia') return r.estado !== 'entregado' && sinGuia;
      if (v === 'camino') return r.estado === 'enviado' && ['', 'Despachado', 'En camino'].includes(e);
      if (v === 'sucursal') return e === 'En sucursal' && r.estado !== 'entregado';
      if (v === 'problema') return ['No se pudo entregar', 'Devuelto al remitente'].includes(e);
      if (v === 'demora') return r.estado === 'enviado' && diasEnCamino(r) > 5;
      if (v === 'entregado') return r.estado === 'entregado';
      return true;
    } },
  filters: [{ k: 'transportista', label: 'Transportista' }],
  columns: [
    { k: 'numero', label: 'Pedido', fmt: (v) => `<b>${esc(v)}</b>` },
    { k: 'fecha', label: 'Fecha', fmt: datetime },
    { k: 'cliente', label: 'Cliente', fmt: (v, r) => `${esc(v)}<div class="small muted">${esc(r.localidad || '')} ${r.cp ? 'CP ' + esc(r.cp) : ''}</div>` },
    { k: 'transportista', label: 'Transportista', fmt: (v, r) => esc(v || r.tipo_envio || '—') },
    { k: 'tracking', label: 'Guía', fmt: (v, r) => guiaHtml(r) },
    { k: 'bultos', label: 'Bultos', num: true, get: (r) => Number(r.bultos) || 1 },
    { k: 'seguimiento_estado', label: 'Seguimiento', fmt: (v, r) => (r.estado === 'entregado' ? segBadge('Entregado') : segBadge(v)) },
    { k: 'dias', label: 'Días', num: true, get: (r) => (r.estado === 'enviado' ? diasEnCamino(r) : ''), fmt: (v) => (v === '' ? '—' : v > 5 ? `<span class="warn-txt">${v}</span>` : v) },
  ],
  onRow: (r, ctx) => verEnvio(r, ctx),
  toolbar: (ctx) => {
    const sel = () => ctx.rows.filter((r) => ctx.sel.has(r.id));
    const recargar = () => { ctx.sel.clear(); ctx.reload(); };
    return [
      { label: '🚚 Despachar…', primary: true, onClick: () => despachar(sel(), recargar) },
      { label: '🏷 Etiquetas', onClick: () => etiquetas(sel()) },
      { label: '📋 Planilla de entrega', onClick: () => planilla(sel()) },
      { label: '📥 Cargar guías desde un archivo', onClick: () => importarGuias(recargar) },
      { label: '📡 Cambiar seguimiento…', onClick: () => cambiarSeguimiento(sel(), recargar) },
    ];
  },
};
function verEnvio(p, ctx) {
  const body = VG.h(`<div><div class="grid g3" style="margin-bottom:12px">
    <div><div class="muted small">Destinatario</div><b>${esc(p.cliente)}</b><div class="small">${esc(p.direccion || '')} ${esc(p.localidad || '')} ${p.cp ? 'CP ' + esc(p.cp) : ''}</div><div class="small">${esc(p.telefono || '')}</div></div>
    <div><div class="muted small">Envío</div><b>${esc(p.transportista || p.tipo_envio || '—')}</b><div class="small">${esc(p.servicio_envio || '')} ${esc(p.sucursal_destino || '')}</div><div class="small">${Number(p.bultos) || 1} bulto(s)${Number(p.peso_kg) ? ' · ' + Number(p.peso_kg) + ' kg' : ''}${Number(p.costo_envio) ? ' · costo ' + money(p.costo_envio) : ''}</div></div>
    <div><div class="muted small">Guía</div>${guiaHtml(p)}<div style="margin-top:4px">${segBadge(p.estado === 'entregado' ? 'Entregado' : p.seguimiento_estado)}</div></div></div>
    <h3 style="margin:12px 0 6px">Historial</h3>${historialHtml(p)}</div>`);
  const m = VG.modal({ title: `Envío del pedido ${p.numero}`, body, wide: true, footer: false });
  const barra = VG.h('<div class="toolbar" style="margin-top:12px"></div>');
  for (const [l, fn] of [['🚚 Cargar o cambiar guía', () => { m.close(); despachar([p], ctx.reload); }], ['🏷 Etiqueta', () => etiquetas([p])], ['📡 Cambiar seguimiento', () => { m.close(); cambiarSeguimiento([p], ctx.reload); }]]) {
    const b = VG.h(`<button class="btn small">${l}</button>`); b.onclick = fn; barra.appendChild(b);
  }
  body.appendChild(barra);
}

VG.envios = { etiquetas, planilla, despachar, cambiarSeguimiento, importarGuias, guiaHtml, historialHtml, segBadge, tabTransportistas, guiasCrud, datos, barras };
})();
