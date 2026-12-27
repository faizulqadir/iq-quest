// Offline support. Bump V with each release so players get the new files.
const V = 'iqquest-1';
const FILES = ['./', 'index.html', 'css/game.css', 'js/logic.js', 'js/content.js', 'js/art.js', 'js/sound.js', 'js/games.js', 'js/app.js', 'fonts/lilita.woff2', 'fonts/nunito.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('iqquest-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
