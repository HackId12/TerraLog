// ══════════════════════════════════════════
//  TerraLog Service Worker  |  v1.0.0
//  Offline caching for full PWA support
// ══════════════════════════════════════════

const CACHE = 'terralog-v1';
const DYN   = 'terralog-dynamic-v1';

const SHELL = [
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

const CDN = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdnjs.cloudflare.com',
];

// Install — cache app shell
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

// Activate — clear old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE && k !== DYN).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Fetch — cache-first for CDN, network-first for app
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // CDN fonts & scripts: cache-first
  if (CDN.some(p => url.hostname.includes(p))) {
    e.respondWith(
      caches.match(request).then(cached => cached || fetch(request).then(res => {
        caches.open(DYN).then(c => c.put(request, res.clone()));
        return res;
      }))
    );
    return;
  }

  // App files: network-first, cache fallback
  e.respondWith(
    fetch(request)
      .then(res => {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(request, clone));
        return res;
      })
      .catch(() =>
        caches.match(request).then(cached =>
          cached || (request.mode === 'navigate' ? caches.match('./index.html') : new Response('Offline', { status: 503 }))
        )
      )
  );
});
