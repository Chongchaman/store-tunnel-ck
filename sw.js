const CACHE_NAME = 'stc-store-v2';
const SHELL_ASSETS = [
  './',
  './index.html',
  './dashboard.html',
  './items.html',
  './withdraw.html',
  './return.html',
  './transactions.html',
  './alerts.html',
  './assets/styles.css',
  './assets/config.js',
  './assets/api.js',
  './assets/auth.js',
  './assets/ui.js',
  './assets/app.js'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Network-first so updates from GitHub/Cloudflare Pages appear immediately
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
