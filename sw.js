/* LET'S FLOW service worker · v0.9.2
   The program page: network first (a new upload on GitHub reaches users at once), the cached copy when offline or slow.
   Google Fonts: cached copy first, refreshed in the background. Map tiles, DEM and other APIs are not touched. */
const CACHE = "letsflow-v0.9.2";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png"];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("letsflow-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => {   // the page asks to keep its own URL (whatever the file is called)
  const d = e.data || {};
  if (d.type === "cache-page" && d.url) e.waitUntil(caches.open(CACHE).then(c => c.match(d.url).then(hit => hit || c.add(new Request(d.url, { cache: "reload" })))).catch(() => null));
});

function withTimeout(p, ms) { return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error("timeout")), ms); p.then(v => { clearTimeout(t); res(v); }, x => { clearTimeout(t); rej(x); }); }); }

async function networkFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const r = await withTimeout(fetch(req), 8000);
    if (r && r.ok) c.put(req, r.clone()).catch(() => null);
    return r;
  } catch (err) {
    const url = new URL(req.url); url.hash = ""; url.search = "";
    const hit = await c.match(req, { ignoreSearch: true }) || await c.match(url.href) || (req.mode === "navigate" ? (await c.match("./index.html") || await c.match("./")) : null);
    if (hit) return hit;
    throw err;
  }
}
async function cacheFirst(req) {
  const c = await caches.open(CACHE); const hit = await c.match(req);
  const net = fetch(req).then(r => { if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()).catch(() => null); return r; }).catch(() => null);
  return hit || (await net) || Response.error();
}
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) { e.respondWith(networkFirst(req)); return; }
  if (FONT_HOSTS.includes(url.hostname)) { e.respondWith(cacheFirst(req)); return; }
});
