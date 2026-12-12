/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// Offline support. The app shell is cached on the first visit. Each request
// tries the network first, so updates arrive, and falls back to the cache when
// the network is down. Paths are relative, so the app works under any sub-path.
const VERSION = "0.2.0";
const CACHE = `dosewise-${VERSION}`;
const SHELL = [
  "./",
  "index.html",
  "styles.css",
  "manifest.webmanifest",
  "icon.svg",
  "fonts/atkinson-hyperlegible-latin-400-normal.woff2",
  "fonts/atkinson-hyperlegible-latin-700-normal.woff2",
  "fonts/atkinson-hyperlegible-mono-latin-700-normal.woff2",
  "src/theme-init.js",
  "src/main.js",
  "src/context.js",
  "src/storage.js",
  "src/version.js",
  "src/core/adherence.js",
  "src/core/backup.js",
  "src/core/doses.js",
  "src/core/medication.js",
  "src/core/migrate.js",
  "src/core/pin.js",
  "src/core/route.js",
  "src/core/schedule.js",
  "src/core/stock.js",
  "src/core/store.js",
  "src/core/time.js",
  "src/core/today.js",
  "src/ui/dom.js",
  "src/ui/fx.js",
  "src/ui/icons.js",
  "src/ui/notify.js",
  "src/ui/theme.js",
  "src/views/gate.js",
  "src/views/log.js",
  "src/views/meds.js",
  "src/views/print.js",
  "src/views/settings.js",
  "src/views/today.js",
  "src/views/week.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((p) => new URL(p, self.registration.scope).href)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("dosewise-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(req));
});

/** @param {Request} req */
async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === "navigate") {
      const shell = await cache.match(new URL("index.html", self.registration.scope).href);
      if (shell) return shell;
    }
    return new Response("Offline and not saved yet.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
