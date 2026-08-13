const CACHE_NAME = 'matematika-v1.2.2';
const ASSETS = ['/', '/index.html', '/style.css', '/app.js', '/manifest.json', '/favicon.svg'];

self.addEventListener('install', (e) => {
    console.log('[Service Worker] Install');
    e.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('fetch', (e) => {
    console.log('[Service Worker] Fetch', e.request.url);
    e.respondWith(caches.match(e.request).then(res => res || fetch(e.request)));
});
