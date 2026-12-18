// Club Café — service worker
// Règle simple : le réseau d'abord (le client voit toujours la dernière version),
// le cache seulement si la connexion est coupée. Aucun fichier à lister à la main.
const CACHE = "club-cafe-v43";

// Fichiers préchargés à l'installation (facultatif : tout fichier visité est mis en cache automatiquement).
const ASSETS = ["./", "./index.html", "./css/style.css", "./js/app.js", "./js/allergens.js", "./css/allergens.css", "./js/feedback.js", "./js/welcome.js", "./css/welcome.css", "./css/feedback.css", "./js/snapshot.js", "./js/data.js", "./js/install.js", "./js/sheet.js", "./js/sheet-core.js", "./manifest.webmanifest", "./favicon.ico", "./images/logo.png", "./images/icon-512.png", "./images/apple-touch-icon.png", "./images/icon-192.png"];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache =>
    // Un fichier manquant ne doit jamais bloquer l'installation.
    Promise.allSettled(ASSETS.map(path => cache.add(new Request(path, { cache: 'reload' }))))
  ));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('club-cafe-') && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.endsWith('/sw.js')) return;

  event.respondWith((async () => {
    try {
      // Images : réseau d'abord (une image remplacée apparaît dès la visite suivante), copie en cache si le réseau est lent (3 s) ou coupé.
      if (req.destination === 'image') {
        const cached = await caches.match(req, { ignoreSearch: true });
        const fresh = fetch(url.href, { credentials: 'same-origin' }).then(res => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            event.waitUntil(caches.open(CACHE).then(cache => cache.put(req, copy)));
            return res;
          }
          if (cached) return cached;
          return res;
        });
        if (!cached) return fresh;
        return Promise.race([fresh, new Promise(resolve => setTimeout(() => resolve(cached), 3000))]).catch(() => cached);
      }
      // 'no-cache' : vérifie auprès du serveur à chaque fois (pas d'ancien fichier gardé par le navigateur).
      const response = await fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' });
      if (response.ok && response.type === 'basic') {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put(req, copy)));
      }
      return response;
    } catch (error) {
      // Hors ligne : version gardée en cache.
      return (await caches.match(req, { ignoreSearch: true }))
        || (req.mode === 'navigate' ? await caches.match('./index.html') : Response.error());
    }
  })());
});
