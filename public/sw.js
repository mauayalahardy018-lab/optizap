const cacheName = "optizap-offline-public-v1";
const shell = ["/offline.html", "/offline-catalog.js"];
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.addAll(shell))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (shell.includes(url.pathname)) {
    event.respondWith(
      caches
        .open(cacheName)
        .then(async (c) => (await c.match(url.pathname)) || fetch(req)),
    );
    return;
  }
  if (req.mode === "navigate")
    event.respondWith(
      fetch(req).catch(() =>
        caches.open(cacheName).then((c) => c.match("/offline.html")),
      ),
    );
});
