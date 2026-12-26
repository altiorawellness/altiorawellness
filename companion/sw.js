/* Lightweight service worker for Altiora Companion.
   Scope is /companion/ so the public marketing site is left alone.
   Network-first with cache: "no-cache" revalidates GitHub Pages files
   when online, so access-code updates are not stuck behind a 10-minute HTTP cache. */

const CACHE = "altiora-companion-v28";
const PRECACHE = [
  "/companion/",
  "/companion/index.html",
  "/companion/companion.css?v=28",
  "/companion/companion.js?v=28",
  "/companion/guidance.js?v=28",
  "/companion/cloud-config.js?v=28",
  "/companion/cloud-sync.js?v=28",
  "/companion/clients.js?v=28",
  "/companion/quotes.js?v=28",
  "/companion/manifest.webmanifest?v=5",
  "/companion/icon-192.png?v=4",
  "/companion/icon-512.png?v=4",
  "/companion/icon-180.png?v=4",
  "/altiora-logo.png",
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
