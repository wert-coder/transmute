/* Transmute service worker — runtime caching, no file data ever cached. */
const VERSION = 'transmute-__TRANSMUTE_VERSION__';
/* The build replaces this marker with the hashed entry JavaScript and CSS from
   index.html. Precache them during install so the app still boots offline when
   the browser's ordinary HTTP cache has been evicted or cleared. */
const ASSETS = __TRANSMUTE_ASSETS__;
const SHELL = [
  './',
  './index.html',
  './theme-init.js',
  './manifest.webmanifest',
  './icon.svg',
  './icon-maskable.svg',
  ...ASSETS,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      await Promise.allSettled(SHELL.map((path) => cache.add(new Request(path, { cache: 'reload' }))));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.startsWith('transmute-') && key !== VERSION).map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.headers.has('range')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok && response.type === 'basic') {
            const cache = await caches.open(VERSION);
            event.waitUntil(
              cache
                .put(new URL('./index.html', self.registration.scope), response.clone())
                .catch(() => {}),
            );
          }
          return response;
        } catch {
          const cache = await caches.open(VERSION);
          const cached =
            (await cache.match(new URL('./index.html', self.registration.scope))) ||
            (await cache.match(new URL('./', self.registration.scope)));
          return cached || Response.error();
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok && response.status === 200 && response.type === 'basic') {
          event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
        }
        return response;
      } catch {
        return cached || Response.error();
      }
    })(),
  );
});
