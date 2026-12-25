// Copia de la web en el navegador: las siguientes visitas se abren sin esperar a la red.
// build-site.mjs añade arriba VERSION y FILES. Con cada publicación cambia la versión, el navegador
// descarga la copia nueva entera y la usa a partir de la visita siguiente.
const CACHE = `web-${VERSION}`;
const urls = FILES.map((f) => new URL(f, self.registration.scope).href);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const found = await Promise.all(urls.map((u) => fetch(u, { cache: 'reload' })));
    // Si la publicación está a medias, la página aún es la anterior: se reintenta en otra visita.
    if (found.some((r) => !r.ok) || !(await found[0].clone().text()).includes(`data-version="${VERSION}"`)) throw new Error('publicación incompleta');
    const cache = await caches.open(CACHE);
    await Promise.all(urls.map((u, i) => cache.put(u, found[i])));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('web-') && k !== CACHE).map((k) => caches.delete(k)))));
});

self.addEventListener('fetch', (e) => {
  // Solo los archivos de esta web: GitHub y otras páginas del mismo dominio van directos a la red.
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== 'GET' || !urls.includes(url)) return;
  e.respondWith(caches.match(url, { cacheName: CACHE }).then((hit) => hit || fetch(e.request)));
});
