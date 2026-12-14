// YugLife OS offline cache - version bump triggers refresh
const CACHE = "yuglifeos-v3.3.16";
const SCOPE = new URL(self.registration.scope).pathname;
const SHELL = ["./", "index.html", "policy.js", "core.js", "i18n.js", "app.js", "yugmind-cloud.js", "panchang.js", "reminders.js", "style.css", "manifest.json", "logo.svg", "logo-256.webp", "favicon-32.png", "favicon-16.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "vault.html",
"tools/empty-diary.html", "tools/worktime-pro.html", "tools/worktimeprox-privacy.html", "tools/yug-calculator.html", "tools/qr-pro.html", "tools/roman-devanagari.html",
"tools/yugkhata/index.html", "tools/yugkhata/assets/app.js", "tools/yugkhata/assets/db.js", "tools/yugkhata/assets/logic.js", "tools/yugkhata/assets/style.css",
"tools/finance/index.html", "tools/finance/assets/app.js", "tools/finance/assets/style.css",
"tools/vendor/chart.js", "tools/vendor/jspdf.umd.min.js", "tools/vendor/jspdf.autotable.min.js", "tools/vendor/diary-fonts.css"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => fetch(new Request(u, { cache: "reload" })).then((r) => { if (!r.ok) throw new Error(u); return c.put(u, r); })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then((res) => {
      if (res && res.ok && url.pathname.indexOf(SCOPE) === 0) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(e.request).then((hit) => hit || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error())))
  );
});
