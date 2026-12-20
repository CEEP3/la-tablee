// Service worker de La Tablée : rend l'appli installable et garde une copie des pages,
// pour afficher un message clair si le serveur est injoignable (extinction de nuit, coupure).
const CACHE = 'tablee-v1';
const COQUILLE = ['./', 'index.html', 'style.css', 'app.js', 'catalogue.json', 'vendor/qrcode.js', 'icone.svg', 'infos.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUILLE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  // On ne nettoie que nos propres caches (d'autres applis partagent la même adresse).
  e.waitUntil(caches.keys().then((cles) => Promise.all(cles.filter((k) => k.startsWith('tablee-') && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// Réseau d'abord (toujours la dernière version), copie de secours sinon.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((rep) => {
        if (rep.ok) {
          const copie = rep.clone();
          caches.open(CACHE).then((c) => c.put(req, copie));
        }
        return rep;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))),
  );
});
