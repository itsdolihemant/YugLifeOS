/* YugKhata SW — app-shell only, kabhi user data / decrypted backup cache nahi */
var C = 'yugkhata-v1';
var SHELL = ['./', 'index.html', 'manifest.json', 'assets/style.css', 'assets/logic.js', 'assets/db.js', 'assets/app.js', 'assets/icon-192.png', 'assets/icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(C).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== C; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; // external ko intercept nahi
  e.respondWith(caches.match(e.request).then(function (hit) { return hit || fetch(e.request).then(function (net) { var cp = net.clone(); caches.open(C).then(function (c) { c.put(e.request, cp); }); return net; }).catch(function () { return caches.match('index.html'); }); }));
});
