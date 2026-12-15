// Botón «Imprimir» de las páginas que arma el servidor (la CSP no deja scripts en línea)
document.addEventListener('click', (e) => { if (e.target.closest('[data-imprimir]')) window.print(); });
