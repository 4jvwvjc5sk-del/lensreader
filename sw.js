const CACHE = 'lensreader-v5';
const ASSETS = ['/', '/index.html', '/manifest.json', '/icon.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable-192.png', '/icon-maskable-512.png'];
const NETWORK_ONLY = ['api.elevenlabs.io'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  let url;
  try { url = new URL(request.url); } catch { return; }

  if (NETWORK_ONLY.some(host => url.hostname === host)) return;
  if (!url.protocol.startsWith('http')) return;
  if (request.headers.has('range')) return;

  event.respondWith((async () => {
    try {
      if (request.mode === 'navigate') {
        try {
          const res = await fetch(request);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const cache = await caches.open(CACHE);
          cache.put(request, res.clone());
          return res;
        } catch {
          return await caches.match('/index.html') || Response.error();
        }
      }

      const cached = await caches.match(request);
      if (cached) return cached;

      const res = await fetch(request);

      if (res.ok && request.method === 'GET') {
        try {
          const cache = await caches.open(CACHE);
          cache.put(request, res.clone());
        } catch (e) {
          console.warn('SW cache.put failed:', e);
        }
      }

      return res;
    } catch (err) {
      console.error('SW fetch failed:', err);
      return Response.error();
    }
  })());
});
