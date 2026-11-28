// Offline shell only. API calls (Supabase, payments) are NEVER cached: balances, sessions and prices must always be live.
const CACHE = '__CACHE_NAME__';
const SHELL = ['./', 'index.html', 'styles.css', 'main.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2', 'fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2', 'fonts/ibm-plex-sans-arabic-latin-400-normal.woff2', 'offline.html', 'offline.js'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;   // cross-origin (Supabase/Paymob) = network only
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request).then((r) => r || caches.match(e.request.mode === 'navigate' ? 'offline.html' : 'index.html'))));
});
