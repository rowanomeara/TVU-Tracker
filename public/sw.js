/*
 * Connection Tracker service worker.
 * Strategy: network-first with cache fallback, so an online device always gets
 * the newest build and an offline device gets the last one it saw.
 * BUILD_ID and PRECACHE are stamped by the Vite build (see vite.config.ts).
 */
const BUILD_ID = '__BUILD_ID__';
const PRECACHE = ['__PRECACHE__'];
const CACHE_PREFIX = 'connection-tracker-';
const CACHE = `${CACHE_PREFIX}${BUILD_ID}`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Individual failures must not abort install; the runtime handler fills gaps.
      await Promise.all(
        PRECACHE.filter((url) => !url.startsWith('__')).map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE)
          .map((name) => caches.delete(name)),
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

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response && response.ok && response.type === 'basic') {
          cache.put(request, response.clone()).catch(() => undefined);
        }
        return response;
      } catch (error) {
        // ignoreVary: static servers often send `Vary: Origin`, and module
        // scripts are fetched with an Origin header the precache request lacked.
        const cached = await cache.match(request, { ignoreVary: true, ignoreSearch: request.mode === 'navigate' });
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const shell =
            (await cache.match('./', { ignoreVary: true })) || (await cache.match('./index.html', { ignoreVary: true }));
          if (shell) return shell;
        }
        throw error;
      }
    })(),
  );
});
