/* Service worker – MÓJ GARAŻ: działanie offline po pierwszym otwarciu.
   Przy każdej zmianie plików zwiększ VERSION, aby telefony pobrały nową wersję. */
const VERSION = 'moj-garaz-v1.4.0';
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/app.js', './js/fonts.js', './js/logo.js', './js/config.js', './js/ocr.js',
  './js/vendor/chart.umd.min.js', './js/vendor/jspdf.umd.min.js', './js/vendor/jspdf.plugin.autotable.min.js',
  './js/vendor/html2canvas.min.js', './js/vendor/xlsx.full.min.js',
  './icons/icon-32.png', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './assets/logo.jpg',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('moj-garaz-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Najpierw sieć (świeża wersja), przy braku sieci – pamięć podręczna.
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
