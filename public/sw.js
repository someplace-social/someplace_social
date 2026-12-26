// Minimal service worker: exists so Chrome can install the site as an app.
// Pass-through only, no caching, so pages are never stale.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Let the browser handle every request normally.
});
