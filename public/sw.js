// Vixan — service worker de la app instalable.
// Pantallas (HTML, JS, CSS): primero la red, revalidando con el servidor, así una actualización se ve
// sin Ctrl + F5; si no hay conexión, la última copia guardada. Los datos (/api) nunca se guardan:
// sin conexión la app avisa en vez de mostrar información vieja.
const CACHE = 'vixan-app-v1';
const BASE = ['/', '/styles.css', '/core.js', '/catalogo.js', '/facturacion.js', '/contabilidad.js', '/modules.js', '/app.js', '/offline.html', '/brand/vixan-logo.png', '/brand/vixan-logo-blanco.png', '/pwa/icono-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return; // datos siempre en vivo
  const pantalla = req.mode === 'navigate';
  e.respondWith((async () => {
    try {
      const resp = await fetch(pantalla ? new Request('/', { cache: 'no-cache' }) : new Request(req, { cache: 'no-cache' }));
      if (resp.ok && resp.type === 'basic') {
        const copia = resp.clone();
        caches.open(CACHE).then((c) => c.put(pantalla ? '/' : req, copia));
      }
      return resp;
    } catch {
      const guardada = await caches.match(pantalla ? '/' : req, { ignoreSearch: true });
      if (guardada) return guardada;
      if (pantalla) return caches.match('/offline.html');
      return Response.error();
    }
  })());
});
