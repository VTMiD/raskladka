// pwa/sw.js
const CACHE_NAME = 'raskladka-pwa-v1';
const ASSETS_API = '/api/pwa-assets';

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/pwa/manifest.json',
  '/pwa/install.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    let assets = CORE_ASSETS;

    try {
      const res = await fetch(ASSETS_API, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.assets) && data.assets.length) {
          assets = data.assets;
        }
      }
    } catch (e) {
      console.warn('[SW] /api/pwa-assets недоступен, кэшируем базовый набор:', e);
    }

    await Promise.all(assets.map(async (url) => {
      try { await cache.add(url); }
      catch (e) { console.warn('[SW] cache.add failed:', url, e); }
    }));

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.pathname.startsWith('/api/') && url.pathname !== ASSETS_API) {
    return; // API пропускаем напрямую
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) {
      event.waitUntil(fetch(req).then(res => {
        if (res && res.ok) cache.put(req, res.clone());
      }).catch(() => {}));
      return cached;
    }

    try {
      const res = await fetch(req);
      if (res && res.ok && url.origin === self.location.origin) {
        cache.put(req, res.clone());
      }
      return res;
    } catch (e) {
      if (req.mode === 'navigate') {
        const fallback = await cache.match('/index.html');
        if (fallback) return fallback;
      }
      return new Response('Офлайн', { status: 503, statusText: 'Offline' });
    }
  })());
});