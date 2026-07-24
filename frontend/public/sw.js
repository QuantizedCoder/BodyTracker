/**
 * Offline app-shell service worker.
 *
 * Strategy:
 *  - /api/            never touched — data must always be live.
 *  - navigations      network-first; the last good index.html is the offline fallback.
 *  - /assets/         cache-first: filenames are content-hashed and served immutable.
 *  - other statics    network-first; cache is only the offline fallback. These
 *                     files (icons, manifest, body3d.js, vendor three.js) are
 *                     unhashed, so serving them cache-first left users one
 *                     deploy behind until they hard-refreshed.
 *
 * Bump VERSION when changing this file's logic; old caches are dropped on
 * activate. App deploys don't need a bump — everything except immutable
 * hashed assets is network-first, so a plain reload picks up a new deploy.
 */
const VERSION = 'bct-v2';
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;
const SHELL_URLS = [
  '/',
  '/manifest.webmanifest',
  '/icon.png',
  '/favicon-32.png',
  '/apple-touch-icon.png',
  '/body3d.js',
  '/vendor/three.module.min.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy));
          }
          return response;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(ASSET_CACHE).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request)),
  );
});
