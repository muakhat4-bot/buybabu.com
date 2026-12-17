const STATIC_CACHE_NAME = 'buybabu-static-v1';

const isCacheableStaticAsset = (pathname) => {
  if (pathname.startsWith('/_next/static/')) return true;
  if (pathname === '/favicon.ico' || pathname === '/apple-touch-icon.png') return true;
  if (/^\/icon-.*\.png$/.test(pathname)) return true;
  if (/^\/buybabu-logo.*\.png$/.test(pathname)) return true;
  return false;
};

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Bypass navigation/document requests, non-GET requests, and only-if-cached non-same-origin requests
  if (
    request.mode === 'navigate' ||
    request.destination === 'document' ||
    request.method !== 'GET' ||
    (request.cache === 'only-if-cached' && request.mode !== 'same-origin')
  ) {
    return;
  }

  const url = new URL(request.url);

  // Strictly bypass cross-origin requests and /api/* routes (network-only, zero stale data)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  // Cache-First strategy strictly for immutable/static brand & Next.js build assets
  if (isCacheableStaticAsset(url.pathname)) {
    event.respondWith(
      caches.open(STATIC_CACHE_NAME).then((cache) =>
        cache.match(request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          return fetch(request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.ok) {
                cache.put(request, networkResponse.clone());
              }
              return networkResponse;
            })
            .catch(() => Response.error());
        })
      )
    );
    return;
  }
});
