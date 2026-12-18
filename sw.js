// ArslanLife v7.2.3 — Temiz Pass-Through Service Worker
// Eski HTML/JS/CSS önbellek karışmasını ve "Importing a module script failed" hatasını kalıcı olarak önler.
const CACHE_NAME = "arslanlife-clean-v7.2.3";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// HTML, JS ve CSS isteklerine ASLA müdahale etme — tarayıcı doğrudan güncel sürümü alsın.
self.addEventListener("fetch", () => {});
