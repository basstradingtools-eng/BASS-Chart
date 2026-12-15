/* BASS Chart service worker: cache cepat untuk cangkang aplikasi, pustaka grafik, ikon & logo.
   - index.html: selalu ambil versi terbaru dari server (network-first); salinan cache hanya dipakai bila offline / jaringan lambat
   - manifest / ikon: server dulu (maks. 2,5 detik), lalu cache; ikon tidak lagi tampil usang dan tidak hilang bila jaringan gagal
   - pustaka grafik & bootstrap-icons (berversi): cache-first
   - logo ticker / bendera / koin: cache per minggu (seperti sebelumnya) */
var VER = 'v26';
var APP_CACHE = 'app-' + VER, LIB_CACHE = 'lib-' + VER;

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      // perangkat yang masih memakai versi sebelum ada pembaruan otomatis (cache app-v13 ke bawah)
      var lama = ks.some(function (k) { var m = /^app-v(\d+)$/.exec(k); return !!m && Number(m[1]) < 14; });
      return Promise.all(ks.map(function (k) {
        if ((k.indexOf('app-') === 0 && k !== APP_CACHE) || (k.indexOf('lib-') === 0 && k !== LIB_CACHE)) return caches.delete(k);
      })).then(function () { return self.clients.claim(); }).then(function () {
        if (!lama) return;
        // Sekali saja: muat ulang jendela yang masih terbuka dengan kode lama. Sengaja tidak ditunggu (navigasi menunggu aktivasi selesai).
        self.clients.matchAll({ type: 'window' }).then(function (cs) {
          cs.forEach(function (c) { if (c.navigate) c.navigate(c.url).catch(function () {}); });
        });
      });
    })
  );
});

var LOGO_RE = /^https:\/\/(financialmodelingprep\.com\/image-stock\/|flagcdn\.com\/|assets\.coincap\.io\/|cdn\.jsdelivr\.net\/npm\/cryptocurrency-icons@|assets\.stockbit\.com\/logos\/)/;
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
          if (res && res.ok) { try { c.put(r, res.clone()); } catch (err) {} }
          return res;
        });
      });
    }).catch(function () { return fetch(r); })
  );
}

function swr(e, keyUrl) {
  var r = e.request;
  e.respondWith(
    caches.open(APP_CACHE).then(function (c) {
      return c.match(keyUrl).then(function (hit) {
        var net = fetch(r).then(function (res) {
          if (res && res.ok && res.type === 'basic') c.put(keyUrl, res.clone());
          return res;
        }).catch(function () { return hit; });
        if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
        return net;
      });
    }).catch(function () { return fetch(r); })
  );
}

/* Ikon & manifest: ambil dari server dulu agar ikon baru langsung tampil; bila lambat (> 2,5 dtk) / gagal pakai cache; bila cache kosong dan jaringan gagal, biarkan browser mencoba sendiri. */
function assetFirst(e, keyUrl) {
  var r = e.request;
  e.respondWith(
    caches.open(APP_CACHE).then(function (c) {
      return c.match(keyUrl).then(function (hit) {
        var net = fetch(r, { cache: 'no-cache' }).then(function (res) {
          if (res && res.ok && res.type === 'basic') { try { c.put(keyUrl, res.clone()); } catch (err) {} }
          return res;
        });
        if (!hit) return net.catch(function () { return fetch(r); });
        e.waitUntil(net.catch(function () {}));
        return new Promise(function (done) {
          var t = setTimeout(function () { done(hit); }, 2500);
          net.then(function (res) { clearTimeout(t); done(res && res.ok ? res : hit); }, function () { clearTimeout(t); done(hit); });
        });
      });
    }).catch(function () { return fetch(r); })
  );
}

/* Halaman utama: server dulu (no-cache = selalu dicek ulang, 304 bila tidak berubah). Lebih dari 3,5 detik / offline: pakai salinan cache. */
function networkFirst(e, keyUrl) {
  var r = e.request;
  var lama;
  var net = fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
    if (res.redirected) return fetch(r);
    if (res.ok && res.type === 'basic') {
      var copy = res.clone();
      e.waitUntil(caches.open(APP_CACHE).then(function (c) { return lama.then(function () { return c.put(keyUrl, copy); }); }).catch(function () {}));
    }
    return res;
  });
  var cached = caches.open(APP_CACHE).then(function (c) { return c.match(keyUrl); }).catch(function () {});
  lama = cached.then(function (hit) { return hit ? hit.clone().text() : null; });   // isi salinan lama, dibaca sebelum ditimpa
  var pakaiCache = false, selesai;
  var dijawab = new Promise(function (ok) { selesai = ok; });
  /* Bila yang tampil salinan cache lalu server ternyata punya versi lain: beri tahu halaman ("app-updated"). */
  e.waitUntil(Promise.all([net.then(function (res) { return res.ok && res.type === 'basic' ? res.clone().text() : null; }), lama, dijawab]).then(function (a) {
    if (!pakaiCache || a[0] === null || a[0] === a[1]) return;
    return (e.resultingClientId ? self.clients.get(e.resultingClientId) : Promise.resolve()).then(function (cl) {
      if (cl) cl.postMessage({ type: 'app-updated' });
    });
  }).catch(function () {}));
  e.respondWith(
    cached.then(function (hit) {
      if (!hit) { selesai(); return net; }
      return new Promise(function (done) {
        var sudah = false;
        function jawab(res) { if (sudah) return; sudah = true; clearTimeout(t); pakaiCache = res === hit; done(res); selesai(); }
        var t = setTimeout(function () { jawab(hit); }, 3500);
        net.then(function (res) { jawab(res.ok ? res : hit); }, function () { jawab(hit); });
      });
    })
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
  if (/\/(lightweight-charts\.js|bootstrap-icons\.(css|woff2?))$/.test(path)) { cacheFirst(e, LIB_CACHE); return; }

  if (r.mode === 'navigate') {                       // halaman utama: ?t=...&tf=... memakai salinan yang sama
    networkFirst(e, u.origin + path);
    return;
  }
  if (/\.(png|ico|svg|json)$/.test(path)) { assetFirst(e, url); }
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ('focus' in cs[i]) return cs[i].focus(); }
    if (self.clients.openWindow) return self.clients.openWindow('./index.html');
  }));
});
