// Club Café — service worker
// Fichiers du site (HTML, JS, CSS) : le réseau d'abord (le client voit toujours la dernière version),
// le cache seulement si la connexion est coupée. Aucun fichier à lister à la main.
// Images : une copie reste sur l'appareil (cache « images », conservé lors des mises à jour du site).
// Elle s'affiche tout de suite, même sans réseau, puis est rafraîchie en arrière-plan à chaque visite en ligne.
// Après la première visite, la page demande de télécharger toutes les miniatures (message « precache »)
// pour que chaque rubrique s'affiche aussi hors ligne.
const CACHE = "club-cafe-v46";
const IMG_CACHE = "club-cafe-img-v1";

// Fichiers préchargés à l'installation (facultatif : tout fichier visité est mis en cache automatiquement).
const ASSETS = ["./", "./index.html", "./css/style.css", "./js/app.js", "./js/allergens.js", "./css/allergens.css", "./js/feedback.js", "./js/welcome.js", "./css/welcome.css", "./css/feedback.css", "./js/snapshot.js", "./js/data.js", "./js/install.js", "./js/sheet.js", "./js/sheet-core.js", "./manifest.webmanifest", "./favicon.ico", "./images/logo.png", "./images/icon-512.png", "./images/apple-touch-icon.png", "./images/icon-192.png", "./images/placeholder.svg"];

const MATCH_IMG = { ignoreSearch: true, ignoreVary: true };
const MAX_PRECACHE = 600; // garde-fou : nombre maximum d'images par demande
const MIN_FOR_PRUNE = 20; // nettoyage seulement si la liste reçue compte au moins 20 images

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
      .then(keys => Promise.all(keys.filter(key => key.startsWith('club-cafe-') && key !== CACHE && key !== IMG_CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Téléchargement en arrière-plan des images demandées par la page (miniatures de tous les produits).
// Seules les images du site lui-même sont acceptées ; celles déjà en cache ne sont pas retéléchargées.
async function precache(urls, prune) {
  const cache = await caches.open(IMG_CACHE);
  if (prune && urls.length >= MIN_FOR_PRUNE) await pruneImages(cache, urls);
  const todo = [];
  for (const u of new Set(urls.slice(0, MAX_PRECACHE))) {
    let url;
    try { url = new URL(u, self.location.href); } catch (e) { continue; }
    if (url.origin !== self.location.origin || !/\/images\/[^/]/.test(url.pathname)) continue;
    if (!(await cache.match(url.href, MATCH_IMG))) todo.push(url.href);
  }
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const href = todo[next++];
      try {
        const res = await fetch(href, { credentials: 'same-origin' });
        if (res.ok && res.type === 'basic') await cache.put(href, res);
      } catch (e) { /* hors ligne ou fichier absent : on continue, la prochaine visite réessaiera */ }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

// Nettoyage : une photo de produit supprimé (ou renommée) dans la feuille ne doit pas rester pour toujours sur l'appareil.
// `urls` = la liste COMPLÈTE des images dont la carte a besoin aujourd'hui (miniatures) ; on garde aussi l'original de chacune.
// On ne touche qu'aux photos de produits (images/*.webp et images/thumbs/*.webp), et seulement si la liste est assez grande
// (garde-fou : une liste vide ou très courte, après une erreur de lecture de la feuille, ne doit jamais tout effacer).
async function pruneImages(cache, urls) {
  const keep = new Set();
  for (const u of urls) {
    try {
      const url = new URL(u, self.location.href);
      keep.add(url.origin + url.pathname);
      keep.add(url.origin + url.pathname.replace('/images/thumbs/', '/images/'));
    } catch (e) { /* adresse invalide : ignorée */ }
  }
  for (const req of await cache.keys()) {
    const url = new URL(req.url);
    if (url.origin !== self.location.origin || !/\/images\/(thumbs\/)?[^/]+\.webp$/i.test(url.pathname)) continue;
    if (!keep.has(url.origin + url.pathname)) await cache.delete(req);
  }
}

self.addEventListener('message', event => {
  const d = event.data;
  if (d && d.type === 'precache' && Array.isArray(d.urls)) event.waitUntil(precache(d.urls.filter(u => typeof u === 'string'), d.prune === true));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.endsWith('/sw.js')) return;

  event.respondWith((async () => {
    try {
      // Images : la copie de l'appareil s'affiche tout de suite ; en parallèle on la met à jour depuis le réseau
      // (une image remplacée sur le site apparaît donc à la visite suivante). Sans copie : réseau, puis copie gardée pour la suite.
      if (req.destination === 'image') {
        const imgCache = await caches.open(IMG_CACHE);
        const cached = await imgCache.match(req, MATCH_IMG);
        const refresh = fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            event.waitUntil(imgCache.put(req, copy));
          }
          return res;
        });
        if (cached) {
          event.waitUntil(refresh.then(() => {}, () => {})); // hors ligne : la copie suffit, on ignore l'échec
          return cached;
        }
        return await refresh;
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
