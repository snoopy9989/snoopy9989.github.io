// Store service worker (scope: whole site).
// Bump VERSION whenever you change store files so installed copies refresh.
const VERSION = 'v2';
const CACHE = 'store-' + VERSION;
const SHELL = ['./', './index.html', './style.css', './app.js', './apps.json', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('store-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Stale-while-revalidate for same-origin GET requests
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});

// "Save offline" button: cache every file of one app
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type !== 'cache-app') return;
  e.waitUntil((async () => {
    let ok = true;
    try {
      const cache = await caches.open(CACHE);
      const urls = d.files.map(f => new URL(f, self.registration.scope).href);
      await Promise.all(urls.map(async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); await cache.put(u, r); }));
    } catch (err) { ok = false; }
    const clients = await self.clients.matchAll();
    clients.forEach(c => c.postMessage({ type: 'cached', id: d.id, ok }));
  })());
});
