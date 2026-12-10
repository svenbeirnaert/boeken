const CACHE = 'bibliotheca-v5';
const FILES = ['./', 'index.html', 'styles.css', 'core.js', 'books.js', 'export.js', 'crop.js', 'app.js', 'config.js', 'manifest.webmanifest',
  'vendor/supabase.js', 'vendor/jspdf.umd.min.js', 'vendor/xlsx.mini.min.js', 'vendor/barcode-detector.js', 'vendor/zxing_reader.wasm',
  'fonts/cormorant-600.woff2', 'fonts/cormorant-500i.woff2', 'fonts/ebg-400.woff2', 'fonts/ebg-400i.woff2', 'fonts/ebg-600.woff2',
  'fonts/ebg-400.ttf', 'fonts/ebg-400i.ttf', 'fonts/ebg-600.ttf', 'fonts/cormorant-600.ttf',
  'icons/logo-gold.png', 'icons/placeholder.jpg', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('bibliotheca') && k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
