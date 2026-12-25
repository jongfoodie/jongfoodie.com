const CACHE_NAME = 'jongfoodie-v' + Date.now();
const URLS_TO_CACHE = [
  '/',
  '/index.html',
  '/reviews.html',
  '/guides.html',
  '/videos.html',
  '/map.html',
  '/community.html',
  '/hotel.html',
  '/friends.html',
  '/about.html',
  '/404.html',
  '/privacy.html'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(URLS_TO_CACHE))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  // Only this website's own pages and files. The database, fonts and analytics
  // go straight to the network, without a detour through this worker.
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  // The reels for the admin are large: never keep them in the cache.
  if (new URL(event.request.url).pathname.startsWith('/reels/')) return;
  event.respondWith(
    fetch(event.request).then(response => {
      const clone = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
      return response;
    }).catch(() => caches.match(event.request))
  );
});
