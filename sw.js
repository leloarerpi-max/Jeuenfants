/* Tomidou hors connexion : on prend la version en ligne si possible, sinon la copie gardée sur l'appareil */
const CACHE = "tomidou-v2";
const FILES = ["./", "manifest.json", "icone-180.png", "icone-192.png", "icone-512.png"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("tomidou-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  // La voix : gros fichier qui ne change pas, on prend d'abord la copie de l'appareil
  if (e.request.url.endsWith("/voix.mp3")) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE), hit = await c.match("voix.mp3"), range = /^bytes=(\d+)-(\d+)$/.exec(e.request.headers.get("range") || "");
      if (hit && range) return new Response((await hit.blob()).slice(+range[1], +range[2] + 1), { status: 206 });
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.status === 200) c.put("voix.mp3", r.clone()).catch(() => {});
      return r;
    })());
    return;
  }
  const key = e.request.mode === "navigate" ? "./" : e.request;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await fetch(e.request, { signal: AbortSignal.timeout(5000) });
      if (r.ok) c.put(key, r.clone()).catch(() => {});
      return r;
    } catch (err) { return (await c.match(key)) || Response.error(); }
  })());
});
