// Service Worker for Matrix PWA
// تاريخ التحديث: 2026
// المطور: Eng. Mandor

const CACHE_NAME = 'matrix-cache-v1';
const RUNTIME_CACHE = 'matrix-runtime-cache';

// تثبيت Service Worker
self.addEventListener('install', (event) => {
    console.log('Service Worker: Installing...');
    self.skipWaiting();
});

// تفعيل Service Worker
self.addEventListener('activate', (event) => {
    console.log('Service Worker: Activating...');
    event.waitUntil(clients.claim());
    
    // تنظيف الـ Caches القديمة
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME && cacheName !== RUNTIME_CACHE) {
                        console.log('Service Worker: Deleting cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
});

// التعامل مع الطلبات
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // تجاهل الطلبات من خارج التطبيق
    if (request.method !== 'GET') {
        return;
    }

    // استراتيجية: Network First, Cache Fallback
    event.respondWith(
        fetch(request)
            .then((response) => {
                // حفظ الاستجابة الناجحة
                if (response && response.status === 200) {
                    const responseToCache = response.clone();
                    caches.open(RUNTIME_CACHE).then((cache) => {
                        cache.put(request, responseToCache);
                    });
                }
                return response;
            })
            .catch(() => {
                // الرجوع للـ Cache في حالة عدم توفر الإنترنت
                return caches.match(request)
                    .then((response) => {
                        if (response) {
                            return response;
                        }
                        
                        // رسالة offline
                        return new Response(
                            '📡 بدون اتصال إنترنت - يمكنك الاستمرار في العمل مع بياناتك المحفوظة',
                            {
                                status: 503,
                                statusText: 'Service Unavailable',
                                headers: new Headers({
                                    'Content-Type': 'text/plain; charset=utf-8'
                                })
                            }
                        );
                    });
            })
    );
});

// معالجة الرسائل من التطبيق
self.addEventListener('message', (event) => {
    console.log('Service Worker: Message received:', event.data);
    
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

// Background Sync (للمشاركة والمزامنة في الخلفية)
self.addEventListener('sync', (event) => {
    console.log('Service Worker: Background sync triggered');
    
    if (event.tag === 'sync-data') {
        event.waitUntil(
            // محاولة مزامنة البيانات
            fetch('/api/sync', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    timestamp: Date.now()
                })
            })
            .then(response => response.json())
            .then(() => {
                console.log('Background sync successful');
            })
            .catch(error => {
                console.log('Background sync failed:', error);
            })
        );
    }
});

// Push Notifications (اختياري)
self.addEventListener('push', (event) => {
    const options = {
        body: event.data ? event.data.text() : 'تحديث جديد!',
        icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect fill="%230a0e27" width="192" height="192"/><text x="96" y="140" font-size="140" font-weight="900" font-family="Orbitron" fill="%2300FF41" text-anchor="middle">⬢</text></svg>',
        badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect fill="%2300FF41" width="96" height="96"/><text x="48" y="70" font-size="70" font-weight="900" font-family="Orbitron" fill="%230a0e27" text-anchor="middle">M</text></svg>',
        vibrate: [200, 100, 200],
        tag: 'matrix-notification',
        requireInteraction: false
    };

    event.waitUntil(
        self.registration.showNotification('Matrix - نظام الجدولة الذكي', options)
    );
});

// معالجة النقر على الإشعارات
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(
        clients.matchAll({ type: 'window' })
            .then((clientList) => {
                // البحث عن نافذة مفتوحة
                for (let i = 0; i < clientList.length; i++) {
                    const client = clientList[i];
                    if (client.url === '/' && 'focus' in client) {
                        return client.focus();
                    }
                }
                // فتح نافذة جديدة إذا لم تكن مفتوحة
                if (clients.openWindow) {
                    return clients.openWindow('/');
                }
            })
    );
});

console.log('Service Worker: Loaded successfully');
