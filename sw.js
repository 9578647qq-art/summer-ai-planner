const CACHE_NAME = 'ai-planner-v2';
const PRECACHE_URLS = [
  '/summer-ai-planner/',
  '/summer-ai-planner/index.html',
  '/summer-ai-planner/planner.html',
  '/summer-ai-planner/log.html',
  '/summer-ai-planner/css/style.css',
  '/summer-ai-planner/js/db.js',
  '/summer-ai-planner/js/constants.js',
  '/summer-ai-planner/js/ai-pet.js',
  '/summer-ai-planner/js/planner.js',
  '/summer-ai-planner/js/log.js',
  '/summer-ai-planner/js/animations.js',
  '/summer-ai-planner/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
