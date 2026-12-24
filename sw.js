'use strict';

// Change this number on every release so installed apps get the new files.
const VERSION = '5';

const PREFIX = 'ghestak-';
const CACHE = PREFIX + VERSION;
const FILES = [
  './',
  './style.css',
  './manifest.webmanifest',
  './js/db.js',
  './js/format.js',
  './js/sheet.js',
  './js/app.js',
  './fonts/vazirmatn.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // "reload" skips the HTTP cache, so old files are never stored as new.
    await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Other projects on the same github.io address share this storage,
    // so remove only Ghestak's own old caches. IndexedDB is never touched.
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = request.mode === 'navigate' ? './' : request;
    return (await cache.match(key, { ignoreSearch: true, ignoreVary: true })) ?? fetch(request);
  })());
});
