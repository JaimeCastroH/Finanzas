const CACHE = 'finanzas-v2';
const BASE = ['./', 'manifest.json', 'icono.png', 'icono-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const pagina = /\/(index\.html)?$/.test(url.pathname);
  const clave = pagina ? './' : req;

  const deRed = () => fetch(req).then((res) => {
    if (res && res.ok && (!pagina || (res.headers.get('content-type') || '').includes('text/html'))) {
      const copia = res.clone();
      return caches.open(CACHE).then((c) => c.put(clave, copia)).then(() => res, () => res);
    }
    return res;
  });

  if (req.mode === 'navigate') {
    e.respondWith(
      caches.match(clave, { ignoreSearch: true }).then((guardada) => {
        const red = deRed();
        if (guardada) { e.waitUntil(red.catch(() => {})); return guardada; }
        return red.catch(() => caches.match('./'));
      })
    );
    return;
  }

  e.respondWith(deRed().catch(() => caches.match(clave, { ignoreSearch: true }).then((r) => r || (pagina ? caches.match('./') : Response.error()))));
});
