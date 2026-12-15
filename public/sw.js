// Cache only a versioned public shell. Never put an authenticated response in Cache Storage.
const version = 'xunlian-shell-5';
const assets = [
  "/ai-context.js",
  "/answer.js",
  "/app.js",
  "/appearance.css",
  "/appearance.js",
  "/calendar-view.js",
  "/calendar.css",
  "/calendar.js",
  "/chart-interactions.js",
  "/coach-request.js",
  "/coach.js",
  "/daily-message.js",
  "/en.js",
  "/exercise.js",
  "/favicon.svg",
  "/favorites.css",
  "/favorites.js",
  "/glass.css",
  "/i18n.js",
  "/icon-180.png",
  "/icon-192.png",
  "/icon-512.png",
  "/island.css",
  "/island.js",
  "/lens.js",
  "/manifest.en.webmanifest",
  "/manifest.webmanifest",
  "/mobile.css",
  "/mobile.js",
  "/motion.js",
  "/offline.js",
  "/picker.css",
  "/picker.js",
  "/plan-view.js",
  "/plan.css",
  "/plan.js",
  "/progress-view.js",
  "/progress.css",
  "/progress.js",
  "/session-view.js",
  "/style.css",
  "/surfaces.css",
  "/theme-init.js",
  "/threads.css",
  "/threads.js",
  "/tooltips.css",
  "/tooltips.js",
  "/typography.css",
  "/week.css",
  "/week.js",
  "/weekly-view.js",
  "/fonts/italic.woff",
  "/"
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(assets)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('xunlian-shell-') && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.search) return;
  const path = url.pathname === '/index.html' ? '/' : url.pathname;
  if (!assets.includes(path) || (path === '/') !== (request.mode === 'navigate')) return;
  event.respondWith(fetch(request).catch(async () => {
    const cached = await (await caches.open(version)).match(path);
    return cached || new Response('离线 · Offline', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }));
});
