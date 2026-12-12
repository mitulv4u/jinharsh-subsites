/* General Tools Service Worker — Cache-first for static UI/images, Network-first for HTML */
const CACHE_NAME = 'gt-static-v12';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.min.css?v=20261208a',
  './css/irt215-3d.css?v=20261207f',
  './script.min.js?v=20261208a',
  './js/irt215-3d.js?v=20261207f',
  './js/cart-modal.min.js?v=20261208a',
  './js/home-featured-data.js',
  './js/catalog-loader.js',
  './images/gt-logo.svg',
  './images/irt215-3d-480.webp',
  './images/irt215-3d-768.webp',
  './favicon.ico',
  './favicon.svg',
  './favicon-32x32.png',
  './favicon-16x16.png',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './site.webmanifest',
  './og-image.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Skip large multi-megabyte PDFs and optional full catalog bundles from SW cache on low-RAM devices
  if (url.pathname.endsWith('.pdf') || /miranda-data\.js$/.test(url.pathname)) return;

  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || /\.(css|js)$/i.test(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && /\.(webp|jpg|jpeg|png|svg|avif)$/i.test(url.pathname)) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
