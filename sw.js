const CACHE_NAME = 'mxb-tanks-v3';

const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './favicon.svg',
  './og-preview.jpg',
  './assets/icon.svg',
  './src/constants.js',
  './src/pbr-fx.js',
  './src/terrain.js',
  './src/graphics.js',
  './src/audio.js',
  './src/math-engine.js',
  './src/physics.js',
  './src/ai.js',
  './src/tanks.js',
  './src/weapons.js',
  './src/shop.js',
  './src/multiplayer.js',
  './src/game.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        APP_SHELL.map((url) => cache.add(url).catch(() => null))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
  );
});
