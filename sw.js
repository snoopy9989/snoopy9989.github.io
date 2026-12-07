// Store service worker (scope: whole site).
// Bump VERSION whenever you change store files so installed copies refresh.
const VERSION = 'v3';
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
  const u = new URL(req.url);
  // Same-origin files, plus three.js from cdnjs so the game can run offline.
  if (req.method !== 'GET' || req.headers.has('range')) return;
  if (u.origin !== location.origin && u.hostname !== 'cdnjs.cloudflare.com') return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => { if (res.status === 200 || res.type === 'opaque') cache.put(req, res.clone()); return res; }).catch(() => hit || Response.error());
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
