self.addEventListener('install', (e) => {
    console.log('[Service Worker] Install');
});

self.addEventListener('fetch', (e) => {
    // Zatiaľ nerobí offline caching, len púšťa requesty ďalej
});