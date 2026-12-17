self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept navigation/document requests, non-GET requests, or
  // only-if-cached non-same-origin requests (prevents Chrome ERR_FAILED).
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

  event.respondWith(
    fetch(request).catch(() => Response.error())
  );
});
