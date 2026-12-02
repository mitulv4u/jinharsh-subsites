/* Kill-switch service worker.
   The previous site registered a caching service worker at this exact path. Returning visitors
   still have it installed, so this file replaces it, wipes every cache it created, unregisters
   itself and reloads the open tabs so they get the live site. Do not delete this file. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) { return Promise.all(keys.map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.registration.unregister(); })
      .then(function () { return self.clients.matchAll({ type: 'window' }); })
      .then(function (clients) { clients.forEach(function (c) { c.navigate(c.url); }); })
  );
});
