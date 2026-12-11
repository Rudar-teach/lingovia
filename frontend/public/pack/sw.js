const CACHE = "lingovia-market-v2",
  files = ["/pack/index.html", "/pack/market.js"];
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(files))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("fetch", (event) => {
  const path = new URL(event.request.url);
  if (
    path.origin === location.origin &&
    (files.includes(path.pathname) || path.pathname === "/pack/")
  )
    event.respondWith(
      caches
        .open(CACHE)
        .then(
          async (c) =>
            (await c.match(
              path.pathname === "/pack/" ? files[0] : path.pathname,
            )) || fetch(event.request),
        ),
    );
});
