/* Cardly service worker — minimal offline shell + runtime caching.
   Scope: served from the site root (cardly.briefnepal.com). */
const CACHE = 'toolzy-cardly-v5';
const PRECACHE = [
  '/',
  '/about',
  '/assets/images/cardly-icon.png',
  '/assets/images/pwa/icon-192.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(PRECACHE).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                 // never cache POST (API writes)
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;  // let cross-origin pass through
  if (url.pathname.startsWith('/api/')) return;     // always hit the network for the API

  // Navigations: network-first, fall back to cached shell when offline.
  // Never cache private/authenticated pages or no-store responses.
  if (req.mode === 'navigate') {
    const isPrivateRoute = /^\/(dashboard|contacts|login|signup|logout|forgot|reset|verify|new)\b|\/(edit|contact)\/?$/.test(url.pathname);
    if (isPrivateRoute) return;
    e.respondWith(
      fetch(req)
        .then((res) => {
          const cc = (res.headers.get('Cache-Control') || '').toLowerCase();
          if (res.ok && !cc.includes('private') && !cc.includes('no-store')) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('/')))
    );
    return;
  }

  // Static assets: cache-first, then network (and cache it).
  e.respondWith(
    caches.match(req).then((cached) =>
      cached ||
      fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached)
    )
  );
});
