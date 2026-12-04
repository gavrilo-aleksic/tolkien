const CACHE_NAME = 'silmarilion-v2';
const PRECACHE_URLS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './quiz.js',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './CHANGELOG.md',
  './CHANGELOG_DB.md',
  './db/characters.json',
  './db/locations.json',
  './db/races.json',
  './db/family_trees.json',
  './db/items.json',
  './db/maps.json'
];
const MAPS_URL = './db/maps.json';

async function precacheMapImages(cache) {
  try {
    const response = await cache.match(MAPS_URL);
    const maps = response ? await response.json() : [];
    await cache.addAll(maps.map(map => map.image_url).filter(Boolean));
  } catch (err) {
    console.warn('Keširanje mapa nije uspelo:', err);
  }
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_URLS).then(() => precacheMapImages(cache)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  const isNavigation = request.mode === 'navigate';
  const cacheKey = isNavigation ? './index.html' : request;

  event.respondWith(
    caches.open(CACHE_NAME).then(async cache => {
      const cached = await cache.match(cacheKey, { ignoreSearch: isNavigation });
      const network = fetch(request)
        .then(response => {
          if (response.ok) cache.put(cacheKey, response.clone());
          return response;
        })
        .catch(() => cached);
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      return network;
    })
  );
});
