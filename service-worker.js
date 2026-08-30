/* =========================================================
   SHUBH RENTAL — service worker
   Minimal cache-first strategy for the app shell. This is what
   makes the site installable ("Add to Home Screen") and gives
   it basic offline resilience. Bump CACHE_NAME whenever you
   change the cached files so old caches get cleared out.
   ========================================================= */

const CACHE_NAME = "shubh-rental-v2";
const APP_SHELL = [
  "./index.html",
  "./style.css",
  "./script.js",
  "./analytics.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  // Only handle same-origin GET requests; let everything else
  // (Supabase calls, Google Fonts, the Razorpay/Supabase CDN
  // scripts) go straight to the network.
  if (event.request.method !== "GET" || !event.request.url.startsWith(self.location.origin)) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
