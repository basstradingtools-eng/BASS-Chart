/* BASS Chart service worker: cache cepat untuk cangkang aplikasi, pustaka grafik, ikon & logo.
   - index.html / manifest / ikon: tampil dari cache dulu, versi baru diunduh di latar belakang (stale-while-revalidate)
   - pustaka grafik & bootstrap-icons (berversi): cache-first
   - logo ticker / bendera / koin: cache per minggu (seperti sebelumnya) */
var VER = 'v11';
var APP_CACHE = 'app-' + VER, LIB_CACHE = 'lib-' + VER;

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.map(function (k) {
        if ((k.indexOf('app-') === 0 && k !== APP_CACHE) || (k.indexOf('lib-') === 0 && k !== LIB_CACHE)) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

var LOGO_RE = /^https:\/\/(financialmodelingprep\.com\/image-stock\/|flagcdn\.com\/|assets\.coincap\.io\/|cdn\.jsdelivr\.net\/gh\/spothq\/|assets\.stockbit\.com\/logos\/)/;
var LIB_RE = /^https:\/\/(cdnjs\.cloudflare\.com\/ajax\/libs\/lightweight-charts\/|cdn\.jsdelivr\.net\/npm\/(bootstrap-icons|lightweight-charts)@)/;
var LOGO_CACHE = 'logo-v3-' + Math.floor(Date.now() / 6048e5);
var logoCleaned = false;
function cleanOldLogoCaches() {
  if (logoCleaned) return; logoCleaned = true;
  caches.keys().then(function (ks) {
    ks.forEach(function (k) { if (k.indexOf('logo-') === 0 && k !== LOGO_CACHE) caches.delete(k); });
  });
}

function cacheFirst(e, name) {
  var r = e.request;
  e.respondWith(
    caches.open(name).then(function (c) {
      return c.match(r).then(function (hit) {
        if (hit) return hit;
        return fetch(r).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) { try { c.put(r, res.clone()); } catch (err) {} }
          return res;
        });
      });
    }).catch(function () { return fetch(r); })
  );
}

function sameVersion(a, b) {
  if (!a || !b) return true;
  var ea = a.headers.get('etag'), eb = b.headers.get('etag');
  if (ea && eb) return ea === eb;
  var la = a.headers.get('last-modified'), lb = b.headers.get('last-modified');
  if (la && lb) return la === lb;
  var ca = a.headers.get('content-length'), cb = b.headers.get('content-length');
  if (ca && cb) return ca === cb;
  return true;
}

function swr(e, keyUrl, notify) {
  var r = e.request;
  e.respondWith(
    caches.open(APP_CACHE).then(function (c) {
      return c.match(keyUrl).then(function (hit) {
        var net = fetch(r).then(function (res) {
          if (res && res.ok && res.type === 'basic') {
            var copy = res.clone(), oldCopy = hit ? hit.clone() : null, newCopy = (notify && hit) ? res.clone() : null;
            c.put(keyUrl, copy).then(function () {
              if (notify && oldCopy && newCopy) {
                Promise.all([oldCopy.text(), newCopy.text()]).then(function (t) {
                  if (t[0] !== t[1]) self.clients.matchAll({ type: 'window' }).then(function (cs) { cs.forEach(function (cl) { cl.postMessage({ type: 'app-updated' }); }); });
                }).catch(function () {});
              }
            });
          }
          return res;
        }).catch(function () { return hit; });
        if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
        return net;
      });
    }).catch(function () { return fetch(r); })
  );
}

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var url = r.url;

  if (r.destination === 'image' && LOGO_RE.test(url)) {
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
    return;
  }

  if (LIB_RE.test(url)) { cacheFirst(e, LIB_CACHE); return; }

  var u;
  try { u = new URL(url); } catch (err) { return; }
  if (u.origin !== self.location.origin) return;
  var path = u.pathname;
  if (/\/sw\.js$/.test(path)) return;

  if (r.mode === 'navigate') {                       // halaman utama: ?t=...&tf=... memakai salinan yang sama
    swr(e, u.origin + path, true);
    return;
  }
  if (/\.(png|ico|svg|json)$/.test(path)) { swr(e, url, false); }
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ('focus' in cs[i]) return cs[i].focus(); }
    if (self.clients.openWindow) return self.clients.openWindow('./index.html');
  }));
});
