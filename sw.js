// sw.js — в корне сайта (рядом с index.html)
const CACHE_NAME = 'raskladka-pwa-v4';
const ASSETS_API = './api/pwa-assets';

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './pwa/install.js',
  './pwa/icons/icon-48.png',
  './pwa/icons/icon-192.png',
  './pwa/icons/icon-512.png',
  './pwa/icons/icon-maskable-512.png',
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
          // /api/pwa-assets отдаёт абсолютные пути — переводим в относительные
          assets = data.assets.map(u => './' + String(u).replace(/^\/+/, ''));
        }
      }
    } catch (_) {
      // GitHub Pages: /api/pwa-assets нет — берём CORE_ASSETS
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

  // API-запросы (кроме pwa-assets) пропускаем напрямую — раскладка/сохранение/остатки
  if (url.pathname.includes('/api/') && !url.pathname.endsWith('/api/pwa-assets')) {
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req, { ignoreSearch: true });

    if (cached) {
      // Фоновое обновление кэша
      event.waitUntil(
        fetch(req).then(res => {
          if (res && res.ok) cache.put(req, res.clone());
        }).catch(() => {})
      );
      return cached;
    }

    try {
      const res = await fetch(req);
      if (res && res.ok && url.origin === self.location.origin) {
        cache.put(req, res.clone());
      }
      return res;
    } catch (_) {
      if (req.mode === 'navigate') {
        const fallback = await cache.match('./index.html');
        if (fallback) return fallback;
      }
      return new Response('Офлайн', { status: 503, statusText: 'Offline' });
    }
  })());
});