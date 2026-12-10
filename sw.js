
const CACHE_NAME = "elis-tv-shell-v2";

const APP_FILES = [
  "./",
  "./index.html",
  "./yayin.html",
  "./manifest.webmanifest",
  "./playlist.json",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key =>
              key.startsWith("elis-tv-shell-") &&
              key !== CACHE_NAME
            )
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;
  if (request.method !== "GET") return;

  if (
    request.headers.has("range") ||
    request.destination === "video" ||
    request.destination === "audio" ||
    /\.(mp4|m4v|mov|webm|m3u8|ts|m4s|mpd)(\?|$)/i.test(url.href)
  ) {
    return;
  }

  const isPlaylist = url.pathname.endsWith("/playlist.json");
  const isPage =
    request.mode === "navigate" ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith("/");

  if (isPlaylist || isPage) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME)
              .then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;

          if (isPage) {
            const player = await caches.match("./yayin.html");
            if (player) return player;
          }

          return new Response("ELİS TV bağlantısı şu anda kullanılamıyor.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" }
          });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;

      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME)
            .then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
