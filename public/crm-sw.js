const SW_VERSION = 'v1';
const STATIC_CACHE = `crm-static-${SW_VERSION}`;

const PRECACHE_URLS = [
  '/crm-manifest.json',
  '/crm-icons/icon-192.png',
  '/crm-icons/icon-512.png',
];

const STATIC_PATTERNS = [
  /\/_next\/static\//,
  /\/_next\/image\//,
  /\/crm-icons\//,
  /\/fonts\//,
  /\.(?:woff2?|ttf|otf|png|jpg|jpeg|svg|webp|ico)$/,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const results = await Promise.allSettled(
        PRECACHE_URLS.map((url) => cache.add(url))
      );
      const failed = results.filter((r) => r.status === 'rejected');
      if (failed.length > 0) {
        console.warn('[SW] Не удалось закэшировать:', failed);
      }
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('crm-') && key !== STATIC_CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
  self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/mini-app') || url.pathname.startsWith('/public')) {
    return;
  }

  if (url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') return;

  const isStatic = STATIC_PATTERNS.some((re) => re.test(url.pathname));
  if (!isStatic) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      
      return fetch(request).then((response) => {
        if (response.ok && response.status === 200) {
          const clone = response.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
        }
        return response;
      }).catch(() => {
        if (url.pathname.match(/\.(png|jpg|jpeg|svg|webp|ico)$/)) {
          return caches.match('/crm-icons/icon-192.png');
        }
        return new Response('Offline', { status: 503 });
      });
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('crm-')).map((k) => caches.delete(k)))
      )
    );
  }
});