self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

/* Cache logo ticker / bendera / koin: sekali termuat, tampil instan di kunjungan berikutnya (HP & laptop).
   Cache diganti tiap minggu agar logo yang tadinya tidak ada bisa dicoba lagi. */
var LOGO_RE = /^https:\/\/(financialmodelingprep\.com\/image-stock\/|flagcdn\.com\/|assets\.coincap\.io\/|cdn\.jsdelivr\.net\/gh\/spothq\/)/;
var LOGO_CACHE = 'logo-' + Math.floor(Date.now() / 6048e5);
var logoCleaned = false;
function cleanOldLogoCaches() {
  if (logoCleaned) return; logoCleaned = true;
  caches.keys().then(function (ks) {
    ks.forEach(function (k) { if (k.indexOf('logo-') === 0 && k !== LOGO_CACHE) caches.delete(k); });
  });
}
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || r.destination !== 'image' || !LOGO_RE.test(r.url)) return;
  cleanOldLogoCaches();
  e.respondWith(
    caches.open(LOGO_CACHE).then(function (c) {
      return c.match(r).then(function (hit) {
        if (hit) return hit;
        return fetch(r).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) { try { c.put(r, res.clone()); } catch (err) {} }
          return res;
        });
      });
    }).catch(function () { return fetch(r); })
  );
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ('focus' in cs[i]) return cs[i].focus(); }
    if (self.clients.openWindow) return self.clients.openWindow('./index.html');
  }));
});
