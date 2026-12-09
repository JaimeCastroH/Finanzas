// Copia de la app para que abra sin señal. No toca las llamadas a la hoja (Apps Script): esas pasan directo.
// .78: al abrir el ícono, la página sale de la copia del teléfono al instante y la red la actualiza por detrás
// (antes esperaba a GitHub primero y, con señal débil, la app se quedaba en blanco).
const CACHE = 'finanzas-v2'; // se mantiene el nombre para no borrar la copia que ya tiene el teléfono
const BASE = ['./', 'manifest.json', 'icono.png', 'icono-192.png']; // la página se guarda como './'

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

  // La página se guarda sin parámetros (?api=, ?nocache=) para no repetir copias ni guardar la clave.
  const pagina = /\/(index\.html)?$/.test(url.pathname);
  const clave = pagina ? './' : req;

  // Baja de la red y guarda la copia. La respuesta se entrega cuando la copia ya quedó guardada:
  // así, al recargar después de una versión nueva, la página que sale de la copia ya es la nueva.
  const deRed = () => fetch(req).then((res) => {
    if (res && res.ok && (!pagina || (res.headers.get('content-type') || '').includes('text/html'))) {
      const copia = res.clone();
      return caches.open(CACHE).then((c) => c.put(clave, copia)).then(() => res, () => res);
    }
    return res;
  });

  // Abrir la app (navegación): primero la copia; la red solo actualiza la copia para la próxima vez.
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

  // Lo demás (revisar versión, íconos): primero la red; sin señal, la copia. Solo la página cae en la copia de la app;
  // un ícono o el manifest que falten no reciben la página en su lugar.
  e.respondWith(deRed().catch(() => caches.match(clave, { ignoreSearch: true }).then((r) => r || (pagina ? caches.match('./') : Response.error()))));
});
