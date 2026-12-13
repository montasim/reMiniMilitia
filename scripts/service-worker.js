// CACHE and CORE are generated after Vite hashes the assets.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll([new Request("/", { cache: "reload" }), ...CORE]),
      ),
  );
});

// Wait for the last game on the previous release to close before cleanup.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("remini-shell-") && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      ),
  );
});

// Save only artwork the player has already opened, including on first visit.
self.addEventListener("message", (event) => {
  const assets = event.data?.art;
  if (!Array.isArray(assets)) return;
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        assets.map(async (path) => {
          if (
            typeof path !== "string" ||
            !/^\/assets\/[\w-]+\.webp$/.test(path)
          )
            return;
          if (!(await cache.match(path)))
            await cache.add(new Request(path, { cache: "force-cache" }));
        }),
      ),
    ),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (
    req.mode === "navigate" &&
    (url.pathname === "/" || url.pathname.startsWith("/join/"))
  ) {
    event.respondWith(
      fetch(req).catch(async () => (await caches.open(CACHE)).match("/")),
    );
  } else if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches
        .open(CACHE)
        .then(async (cache) => (await cache.match(req)) || fetch(req)),
    );
  }
});
