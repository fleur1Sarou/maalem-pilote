// Garde l'application disponible hors ligne (cache des fichiers de l'app)
const CACHE = 'maalem-v4';
const FILES = [
  './', './index.html', './css/app.css', './manifest.webmanifest', './assets/icon.svg', './assets/icon-192.png',
  './js/app.js', './js/i18n.js', './js/store.js', './js/router.js', './js/ui.js', './js/util.js', './js/icons.js', './js/map.js', './js/logo.js',
  './js/views/auth.js', './js/views/client.js', './js/views/pro.js', './js/views/admin.js', './js/views/terms.js',
  './js/config.js', './js/backend.js', './js/events.js', './js/views/shared.js',
];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord pour avoir la dernière version, cache si hors ligne
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
