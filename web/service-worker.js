const CACHE = "dhikr-shell-v16";
// Kept across releases: people may have saved the whole Quran to read offline.
const QURAN = "dhikr-quran-v1";
const SHELL = [
  "/",
  "/offline.html",
  "/practice/practice.css",
  "/practice/content.js",
  "/practice/practice.js",
  "/salah/salah.css",
  "/salah/cities.js",
  "/salah/salah.js",
  "/companion/companion.css",
  "/companion/tabs.js",
  "/companion/player.js",
  "/companion/content.js",
  "/companion/companion.js",
  "/vendor/adhan-4.4.6.umd.min.js",
  "/styles.css",
  "/landing.css",
  "/bootstrap.js",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/src/data.jsx",
  "/src/components.jsx",
  "/src/landing.jsx",
  "/src/auth.jsx",
  "/src/platforms.jsx",
  "/src/app.jsx"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key !== QURAN).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) caches.open(CACHE).then((cache) => cache.put("/", response.clone()));
          return response;
        })
        .catch(async () => (await caches.match("/")) || caches.match("/offline.html"))
    );
    return;
  }

  if (url.pathname.startsWith("/quran/v1/")) {
    event.respondWith(caches.open(QURAN).then(async (cache) => {
      const kept = await cache.match(request);
      if (kept) return kept;
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(request, response.clone()));
      return response;
    }));
    return;
  }

  // Audio goes straight to the network: phones ask for it in ranges, which a cached copy can't answer.
  const isStatic = /\.(?:css|js|jsx|png|svg|webmanifest)$/.test(url.pathname);
  if (!isStatic) return;
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE).then((cache) => cache.put(request, response.clone()));
      return response;
    }))
  );
});