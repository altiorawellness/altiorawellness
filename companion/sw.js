/* Lightweight service worker for Altiora Companion.
   Scope is /companion/ so the public marketing site is left alone.
   Network-first with cache: "no-cache" revalidates GitHub Pages files
   when online, so access-code updates are not stuck behind a 10-minute HTTP cache. */

const CACHE = "altiora-companion-v3";
const PRECACHE = [
  "/companion/",
  "/companion/index.html",
  "/companion/companion.css?v=3",
  "/companion/companion.js?v=3",
  "/companion/clients.js?v=3",
  "/companion/quotes.js?v=3",
  "/companion/manifest.webmanifest",
  "/altiora-logo.png",
  "/apple-touch-icon.png",
  "/web-app-manifest-192x192.png",
  "/web-app-manifest-512x512.png",
  "/favicon.ico"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(PRECACHE);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) {
          return key !== CACHE;
        }).map(function (key) {
          return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") {
    return;
  }

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(request, { cache: "no-cache" }).then(function (response) {
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put(request, copy);
        });
      }
      return response;
    }).catch(function () {
      return caches.match(request).then(function (cached) {
        return cached || caches.match("/companion/");
      });
    })
  );
});
