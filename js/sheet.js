// Club Café — menu lu depuis Google Sheets.
// Les produits et les catégories viennent de deux feuilles Google publiées au format CSV.
// Si la lecture échoue (hors ligne, lien cassé, feuille vide), le site garde les données de data.js
// ou la dernière version de la feuille mémorisée sur l'appareil. Pour désactiver : ajouter ?nosheet à l'adresse.
(() => {
  'use strict';

  const SHEETS = window.CC_SHEETS || {
  produits: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTSIcWkmBcw6NNsN4vkCOmgs7ee9fmEU9_r9AY0yCgqxejdj0EJNlfhBpFtjGYfbcvMTNdsylcu_ZX6/pub?gid=8411535&single=true&output=csv',
  categories: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQBd2mUxxCC_VChbaHDBViUdAn0jR6E2jB1h9_cuUD48LzwoAmqEJplobTNf5BXaMxkyOEJU1wW8XST/pub?gid=746672387&single=true&output=csv'
  };
  const CACHE_KEY = 'ccSheetCache.v3';
  const TIMEOUT_MS = 8000;

  if (/[?&]nosheet\b/.test(location.search)) return;
  if (typeof cats === 'undefined' || typeof items === 'undefined' || typeof menuItems === 'undefined' || typeof offers === 'undefined') return;

  window.ccSheetStatus = { source: 'data.js', error: null };

  const Core = window.CCSheetCore;
  if (!Core) return; // sheet-core.js non chargé : on garde data.js
  const { readCategories } = Core;
  const readProducts = (csv) => Core.readProducts(csv, {
    photo: typeof photo !== 'undefined' ? photo : {},
    productFallbacks: typeof productFallbacks !== 'undefined' ? productFallbacks : {},
    onSkipped: (n) => console.warn('[sheet] lignes ignorées (id manquant, doublon ou nom vide) :', n)
  });

  // ---------- application des données ----------
  const replace = (arr, next) => { arr.length = 0; Array.prototype.push.apply(arr, next); };
  const snapshot = () => JSON.stringify({
  cats,
  menuItems,
  offers,
  items,
  shop: window.ccShopData || []
});

  function apply(d) {
    replace(cats, d.cats);
    replace(menuItems, d.menuItems);
    replace(offers, d.offers);
    replace(items, d.items);
    if (Array.isArray(d.shop)) {   // produits de La Boutique (lignes cat = boutique)
      window.ccShopData = d.shop.length ? d.shop : null;
      if (typeof window.ccSetShopGoods === 'function') window.ccSetShopGoods(d.shop);
    }
    // une catégorie utilisée par un produit mais absente de la feuille « categories » est ajoutée
    const known = new Set(cats.map(c => c.id));
    [...menuItems, ...offers, ...items].forEach(p => {
      if (!known.has(p.cat)) { known.add(p.cat); cats.push({ id: p.cat, name: p.cat, icon: '' }); console.warn('[sheet] catégorie absente de la feuille categories :', p.cat); }
    });
  }

  function readCache() {
    try {
      const d = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (d && Array.isArray(d.cats) && Array.isArray(d.menuItems) && Array.isArray(d.offers) && Array.isArray(d.items) && d.menuItems.length + d.offers.length + d.items.length > 0) return d;
    } catch (e) { /* ignore */ }
    return null;
  }
  function writeCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ cats, menuItems, offers, items, shop: window.ccShopData || [], time: Date.now() })); } catch (e) { /* ignore */ }
  }

  function whenReady(fn) {
    if (document.readyState === 'complete') fn();
    else window.addEventListener('load', fn, { once: true });
  }

  function refreshUI() {
    try {
      const all = () => [...items, ...menuItems, ...offers];
      // app.js garde une liste unique de tous les produits (favoris, suggestions, recherche, compteurs) : on la remet à jour
      if (typeof ccAll !== 'undefined') { ccAll.length = 0; Array.prototype.push.apply(ccAll, [...menuItems, ...items, ...offers]); }
      const id = typeof current !== 'undefined' && current ? current.id : null;
      const md = document.getElementById('mobileDetail');
      const detailOpen = !!(md && md.classList.contains('open'));
      const stillThere = id !== null && all().find(p => p.id === id);
      current = stillThere || items[0] || menuItems[0] || offers[0];
      if (!cats.some(c => c.id === selected)) selected = cats[0] ? cats[0].id : selected;
      renderChips();
      renderProducts();
      if (typeof window.ccRenderFeatured === 'function') window.ccRenderFeatured();
      if (detailOpen && !stillThere) {
        // le produit affiché a disparu de la feuille : on ferme la fiche plutôt que d'en montrer un autre sans prévenir
        if (typeof closeDetail === 'function') closeDetail();
        if (current) showItem(current);
      } else if (current) {
        // fiche ouverte : on la redessine avec les nouvelles données (prix, épuisé, allergènes) sans la faire remonter
        const top = detailOpen ? md.scrollTop : 0;
        showItem(current, detailOpen);
        if (detailOpen) md.scrollTop = top;
      }
      if (window.ccRefreshAllergens) window.ccRefreshAllergens();
      if (typeof window.ccPrecacheImages === 'function') window.ccPrecacheImages(); // nouvelles images de la feuille : copie sur l'appareil
    } catch (e) { console.error('[sheet] rafraîchissement impossible', e); }
  }

  async function fetchText(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.text();
    } finally { clearTimeout(timer); }
  }

  // 1) version mémorisée sur l'appareil : appliquée tout de suite, avant l'affichage
  const cached = readCache();
  if (cached) { apply(cached); window.ccSheetStatus.source = 'cache'; }
  else {
    // première visite : instantané généré par scripts/sync-sheet.mjs (évite d'attendre Google Sheets)
    const snap = window.CC_SNAPSHOT;
    if (snap && Array.isArray(snap.cats) && Array.isArray(snap.menuItems) && Array.isArray(snap.offers) && Array.isArray(snap.items) && snap.menuItems.length + snap.offers.length + snap.items.length > 0) {
      apply(snap); window.ccSheetStatus.source = 'snapshot';
    }
  }
  let applied = snapshot();

  // 2) version à jour depuis Google Sheets
  Promise.allSettled([fetchText(SHEETS.produits), fetchText(SHEETS.categories)]).then(([prod, cat]) => {
    let next;
    try {
      if (prod.status !== 'fulfilled') throw prod.reason;
      const p = readProducts(prod.value);
      let c = cats.map(x => ({ ...x }));
      if (cat.status === 'fulfilled') {
        const parsed = readCategories(cat.value);
        if (parsed.length) c = parsed;
      }
      next = { cats: c, ...p };
    } catch (e) {
      window.ccSheetStatus.error = String(e && e.message || e);
      console.warn('[sheet] lecture impossible, données conservées :', window.ccSheetStatus.error);
      return;
    }
    apply(next);
    window.ccSheetStatus.source = 'sheet';
    const fresh = snapshot();
    writeCache();
    if (fresh !== applied) { applied = fresh; whenReady(refreshUI); }
  });
})();
