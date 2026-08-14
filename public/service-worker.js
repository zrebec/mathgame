const CACHE_PREFIX = 'matematika-v';
const CACHE_NAME = `${CACHE_PREFIX}1.3.0-ts2`;
const SCOPE_URL = new URL(self.registration.scope);
const INDEX_URL = new URL('index.html', SCOPE_URL);
const APP_SHELL_URLS = [
    '',
    'index.html',
    'style.css',
    'app.js',
    'manifest.json',
    'favicon.svg',
    'apple-touch-icon.png'
].map(path => new URL(path, SCOPE_URL).href);

self.addEventListener('install', event => {
    const requests = APP_SHELL_URLS.map(url => new Request(url, { cache: 'reload' }));

    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(requests))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(cacheNames => Promise.all(
                cacheNames
                    .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
                    .map(name => caches.delete(name))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const requestUrl = new URL(request.url);
    const isInsideScope = requestUrl.origin === SCOPE_URL.origin
        && requestUrl.pathname.startsWith(SCOPE_URL.pathname);
    if (!isInsideScope) return;

    const isAppNavigation = request.mode === 'navigate'
        && (requestUrl.pathname === SCOPE_URL.pathname
            || requestUrl.pathname === INDEX_URL.pathname);

    if (isAppNavigation) {
        event.respondWith(
            caches.open(CACHE_NAME).then(async cache => {
                const cachedPage = await cache.match(request, { ignoreSearch: true })
                    || await cache.match(INDEX_URL.href);
                return cachedPage || fetch(request);
            })
        );
        return;
    }

    event.respondWith(
        caches.match(request).then(cached => cached || fetch(request))
    );
});
