// sw.js - Service Worker для PWA (network-first стратегия)
const CACHE_NAME = 'mira-pwa-v5'; // ← увеличил версию, чтобы старый кэш удалился

const urlsToCache = [
    '/MiraAN/',
    '/MiraAN/index.html',
    '/MiraAN/manifest.json',
    '/MiraAN/icon-192.png',
    '/MiraAN/icon-512.png',
    '/MiraAN/egednevnik.js'
];

// ===== INSTALL: кэшируем статику =====
self.addEventListener('install', function(event) {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(function(cache) {
                console.log('[SW] Кеш открыт:', CACHE_NAME);
                return cache.addAll(urlsToCache);
            })
            .then(function() {
                console.log('[SW] Пропускаем ожидание');
                return self.skipWaiting();
            })
            .catch(function(err) {
                console.warn('[SW] Ошибка кэширования:', err);
            })
    );
});

// ===== ACTIVATE: удаляем старые кэши =====
self.addEventListener('activate', function(event) {
    event.waitUntil(
        caches.keys().then(function(cacheNames) {
            return Promise.all(
                cacheNames.map(function(cacheName) {
                    if (cacheName !== CACHE_NAME) {
                        console.log('[SW] Удаляем старый кеш:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(function() {
            console.log('[SW] Захватываем клиентов');
            return self.clients.claim();
        })
    );
});

// ===== FETCH: network-first для HTML/JS/CSS, cache-first для картинок =====
self.addEventListener('fetch', function(event) {
    const url = new URL(event.request.url);

    // Картинки, иконки, видео — cache-first (быстро и не меняются часто)
    if (/\.(png|jpe?g|gif|svg|webp|mp4|ico)$/i.test(url.pathname)) {
        event.respondWith(
            caches.match(event.request).then(function(response) {
                return response || fetch(event.request);
            })
        );
        return;
    }

    // HTML, JS, CSS, JSON — network-first (всегда свежие)
    event.respondWith(
        fetch(event.request)
            .then(function(networkResponse) {
                // Если ответ валидный — сохраняем в кэш для офлайна
                if (networkResponse && networkResponse.status === 200) {
                    const responseClone = networkResponse.clone();
                    caches.open(CACHE_NAME).then(function(cache) {
                        cache.put(event.request, responseClone);
                    });
                }
                return networkResponse;
            })
            .catch(function() {
                // Сеть недоступна — берём из кэша
                return caches.match(event.request);
            })
    );
});
