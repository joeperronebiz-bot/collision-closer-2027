/* The Collision Closer 2027 service worker: app shell and lesson data cached so it opens fast on spotty shop Wi-Fi. */
const CACHE = "closer2027-v9-sizzling-cover";
const SHELL = ["./", "./index.html", "./styles.css", "./config.js", "./app.js", "./manifest.json", "./data/scenarios-2027.json", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png", "./icons/favicon-32.png", "./fonts/NGShv5HMAFg6IuGlBNMjxLsC66ZMtb8hyW62x0xwHx5QiKs2Pei4.woff2", "./fonts/NGShv5HMAFg6IuGlBNMjxLsC66ZMtb8hyW62x0xwHx5eiKs2Pei4ErM.woff2", "./fonts/NGSwv5HMAFg6IuGlBNMjxLsH8ahuQ2e8.woff2", "./fonts/NGSwv5HMAFg6IuGlBNMjxLsJ8ahuQ2e8Smg.woff2", "./fonts/aFTR7PB1QTsUX8KYvumzEY2tbYf-Vlh3uA.woff2", "./fonts/aFTR7PB1QTsUX8KYvumzEYOtbYf-Vlg.woff2", "./fonts/aFTU7PB1QTsUX8KYthSQBK6PYK3EXw.woff2", "./fonts/aFTU7PB1QTsUX8KYthqQBK6PYK0.woff2", "./fonts/jizBRFtNs2ka5fXjeivQ4LroWlx-6zUTjnTLgNs.woff2", "./fonts/jizBRFtNs2ka5fXjeivQ4LroWlx-6zsTjnTLgNuZ5w.woff2", "./fonts/jizHRFtNs2ka5fXjeivQ4LroWlx-6zAjgn7Motmp5r61.woff2", "./fonts/jizHRFtNs2ka5fXjeivQ4LroWlx-6zAjjH7Motmp5g.woff2", "./fonts/closer-fonts.css"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (req.headers.has("range") || /\.mp3$/i.test(url.pathname)) return;
  // Cache first (ignoring ?day= and ?date=), then refresh the cache in the background.
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => { if (res && res.status === 200) c.put(req.url.split("?")[0], res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || (req.mode === "navigate" ? c.match("./index.html") : Response.error());
  }));
});
