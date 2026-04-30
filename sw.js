// ═══════════════════════════════════════════
// Lowe's Professional — Service Worker v2.0
// ═══════════════════════════════════════════

const CACHE_NAME = "lowes-pro-v2";
const STATIC_ASSETS = [
  "./index_v4.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

// ── تثبيت ──
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[SW] Caching static assets");
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// ── تفعيل: حذف الكاش القديم ──
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch ──
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // طلبات خارجية → من الشبكة دائماً
  if (
    url.hostname.includes("supabase") ||
    url.hostname.includes("googleapis") ||
    url.hostname.includes("jsdelivr") ||
    url.hostname.includes("qrserver") ||
    url.hostname.includes("confetti")
  ) {
    event.respondWith(fetch(event.request).catch(() => new Response("")));
    return;
  }

  // ملفات محلية → Cache-First
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        // تحديث الكاش في الخلفية
        fetch(event.request).then((response) => {
          if (response && response.status === 200) {
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, response));
          }
        });
        return cached;
      }
      return fetch(event.request).then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => {
        if (event.request.destination === "document") {
          return caches.match("./index_v4.html");
        }
      });
    })
  );
});

// ── Push Notifications ──
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || "Lowe's Professional", {
      body: data.body || "لديك إشعار جديد",
      icon: "./icons/icon-192.png",
      badge: "./icons/icon-192.png",
      dir: "rtl",
      lang: "ar",
      vibrate: [200, 100, 200]
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow("./index_v4.html"));
});
