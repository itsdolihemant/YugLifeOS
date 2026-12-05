/* YugPDF service worker: app shell only. PDF content is never cached or fetched. */
const CACHE = "yugpdf-v4";
const SHELL = [
  "./",
  "index.html",
  "logo.svg",
  "manifest.json",
  "assets/style.css",
  "assets/i18n.js",
  "assets/pdf-engine.js",
  "assets/tools.js",
  "assets/app.js",
  "assets/vendor/pdf-lib.min.js",
  "assets/vendor/pdf.min.js",
  "assets/vendor/pdf.worker.min.js",
  "assets/vendor/fflate.min.js",
  "assets/vendor/regenerator-runtime.js",
  "assets/vendor/fontkit.min.js",
  "assets/fonts/NotoSansDevanagari-Regular.ttf"
];
self.addEventListener("install", (e)=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()).catch(()=>{}));
});
self.addEventListener("activate", (e)=>{
  // delete every cache that is not the current one, so old versions can never be served
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch", (e)=>{
  if(e.request.method!=="GET") return;
  const url = new URL(e.request.url);
  if(url.origin!==location.origin) return;
  // network-first: new deployments reach returning users; cache is the offline fallback (current cache only)
  e.respondWith(
    fetch(e.request).then(res=>{
      if(res && res.ok){
        const copy=res.clone();
        caches.open(CACHE).then(c=>c.put(e.request,copy)).catch(()=>{});
      }
      return res;
    }).catch(()=>
      caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(hit=>{
        if(hit) return hit;
        if(e.request.mode==="navigate") return caches.open(CACHE).then(c=>c.match("index.html"));
        return Response.error();
      })
    )
  );
});
