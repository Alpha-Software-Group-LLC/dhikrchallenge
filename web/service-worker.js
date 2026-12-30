const CACHE = "dhikr-shell-v14";
const SHELL = [
  "/",
  "/offline.html",
  "/practice/practice.css",
  "/practice/content.js",
  "/practice/practice.js",
  "/salah/salah.css",
  "/salah/cities.js",
  "/salah/salah.js",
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
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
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

  const isStatic = /\.(?:css|js|jsx|png|svg|webmanifest|mp3)$/.test(url.pathname);
  if (!isStatic) return;
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE).then((cache) => cache.put(request, response.clone()));
      return response;
    }))
  );
});