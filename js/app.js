const ccMobileQuery = window.matchMedia('all'); // une seule colonne sur tous les écrans : la fiche produit s'ouvre toujours en fenêtre
let selected = 'menus',
  current = items[0];
const chips = document.getElementById('chips'),
  products = document.getElementById('products'),
  search = document.getElementById('search');
function safe(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
/* Miniatures : images/X.webp → images/thumbs/X.webp (640 px, générées par scripts/make-thumbs.mjs).
   Les cartes, la bande « À découvrir », la boutique et les suggestions chargent la miniature ; la fiche produit charge l'original.
   Chaîne de secours quand une image ne se charge pas (hors ligne, fichier absent) : l'autre version (original ↔ miniature),
   puis l'image de remplacement locale images/placeholder.svg (mise en cache avec le reste : plus de photo externe). */
const CC_PLACEHOLDER = 'images/placeholder.svg';
function ccThumb(u) {
  return /^images\/[^/?#]+\.webp$/i.test(u) ? u.replace('images/', 'images/thumbs/') : u;
}
// Attributs src / data-next / onerror d'une image. urlHtml est DÉJÀ échappé pour du HTML ; full = true : fiche (original d'abord).
function ccImgAttrsHtml(urlHtml, full) {
  const t = ccThumb(urlHtml);
  if (t === urlHtml) return `src="${urlHtml}" onerror="ccImgErr(this)"`;
  return full
    ? `src="${urlHtml}" data-next="${t}" onerror="ccImgErr(this)"`
    : `src="${t}" data-next="${urlHtml}" onerror="ccImgErr(this)"`;
}
function ccImgAttrs(url, full) {
  return ccImgAttrsHtml(safe(url), full);
}
function ccImgErr(img) {
  const next = img.dataset.next;
  if (next) {
    delete img.dataset.next; // 1) l'autre version de la même image
    img.src = next;
    return;
  }
  img.onerror = null; // 2) rien d'autre : image de remplacement locale
  img.src = CC_PLACEHOLDER;
}
const ccDefaultCatIcon = '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="12" r="2"/>';
const catPaths = {
  menus: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  offres: '<path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9-9-9Z"/><circle cx="8" cy="8" r="1"/>',
  cafes: '<path d="M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h2a3 3 0 0 1 0 6h-2M2 22h19M7 6c-3-3 3-3 0-5M12 6c-3-3 3-3 0-5"/>',
  chaus: '<path d="M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h2a3 3 0 0 1 0 6h-2M2 22h19M7 6c-3-3 3-3 0-5M12 6c-3-3 3-3 0-5"/>',
  gourmands: '<path d="M4 7h16l-3 15H7L4 7ZM14 7l3-5h4M5 12h14"/><rect x="8" y="14" width="4" height="4" rx=".7" transform="rotate(-12 10 16)"/><rect x="13" y="17" width="3" height="3" rx=".5"/>',
  froids: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M6 5h12M6 19h12M10 3.5h4M6 15c4-7 8-7 12-4M6 17c4-7 8-7 12-4"/>',
  matin: '<path d="M3 16c1-8 6-12 12-11 4 1 6 4 6 8-1 5-7 8-12 7-3 0-5-2-6-4ZM9 9l3 3M15 7l2 4M6 14l4 2"/>',
  sales: '<path d="M3 11 12 4l9 7-9 9-9-9ZM6 13h12M9 16h6"/>',
  desserts: '<path d="M4 12c0-3 3-5 8-5s8 2 8 5v7H4v-7ZM4 13h16M8 4v3M12 3v4M16 4v3"/>',
  crepes: '<path d="M12 22 2 6Q12-2 22 6L12 22Z M4 9Q12 3 20 9 M7 11l2 1m5-3 2 1m-5 5 1 1"/>',
};
function renderChips() {
  // la catégorie « Crepes » de la feuille s'affiche « Gaufres & Crêpes » (un autre nom saisi dans la feuille est respecté)
  for (const c of cats) if (c.id === 'crepes' && /^cr[eê]pes?$/i.test(String(c.name).trim())) c.name = 'Gaufres & Crêpes';
  chips.innerHTML = cats
    .map(
      (c) =>
        `<button type="button" class="chip ${selected === c.id ? 'active' : ''}" data-cat="${c.id}" aria-pressed="${selected === c.id}"><span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24">${catPaths[c.id] || ccDefaultCatIcon}</svg></span><span>${safe(c.name)}</span></button>`,
    )
    .join('');
  chips.querySelectorAll('button').forEach(
    (b) =>
      (b.onclick = () => {
        ccResetFilters();
        selected = b.dataset.cat;
        renderChips();
        renderProducts();
        // même comportement que les sous-catégories : la liste monte à la même distance, que l'on soit en haut ou en bas
        requestAnimationFrame(ccScrollToList);
        const active = chips.querySelector('.active');
        if (active)
          active.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
            block: 'nearest',
            inline: 'center',
          });
      }),
  );
}
function ccCardLabel(p) {
  if (p.cat === 'menus' && ccAlOn()) {
    return '<span class="cc-menu-badge"><span aria-hidden="true">⚠︎</span> Allergènes selon vos choix</span>';
  }
  const label = p.cat === 'menus' ? 'Formule' : p.cat === 'cafes' ? 'Café' :
    p.cat === 'desserts' ? 'Pause sucrée' : p.cat === 'froids' ? 'Boisson fraîche' : 'À découvrir';
  return `<span class="product-label">${label}</span>`;
}
function ccCards(list, carousel = false) {
  // les produits épuisés passent en fin de liste (ordre d'origine conservé dans chaque groupe)
  list = [...list.filter((p) => !p.soldout), ...list.filter((p) => p.soldout)];
  return list
    .map((p, i) =>
      p.cat === 'offres'
        ? `<button class="product offer-card${p.soldout ? ' soldout' : ''}" data-id="${p.id}" aria-label="Découvrir ${safe(p.name)}"><span class="offer-badge">✦ ${safe(p.badge)}</span><div class="offer-photos"><img ${ccImgAttrs(p.img)} alt="" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async" width="144" height="144"><img ${ccImgAttrs(p.second)} alt="" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async" width="144" height="144"></div><h3>${safe(p.name)}</h3><p>${safe(p.desc)}</p><span class="offer-bottom"><span class="price">${safe(p.price)}</span><span class="offer-view" aria-hidden="true">↗</span></span>${ccIsDemo(p) ? '<span class="offer-disclaimer">Prix fictif · Démonstration</span>' : ''}</button>`
        : `<button class="product${p.soldout ? ' soldout' : ''}" data-id="${p.id}" aria-label="Voir ${safe(p.name)}${p.cat === 'menus' && ccAlOn() ? ', hors filtre, allergènes selon vos choix' : ''}${p.soldout ? ' (épuisé)' : ''}">${p.soldout ? '<span class="soldout-badge">Épuisé</span>' : ''}<img ${ccImgAttrs(p.img)} alt="${safe(p.name)}" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async" width="180" height="180">${ccCardLabel(p)}<h3>${safe(p.name)}</h3><p>${safe(p.desc)}</p><span class="price">${safe(p.price)}</span><span class="view" aria-hidden="true">↗</span></button>`,
    )
    .map((card) => carousel ? `<div class="cc-carousel-slot">${card}</div>` : card)
    .join('');
}
// Seules les offres d'exemple de data.js (secours hors ligne) sont des démonstrations ; les offres de la feuille sont réelles.
function ccIsDemo(p) {
  return /exemple/i.test(String(p.badge || ''));
}
function ccNormalize(v) {
  return String(v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
/* Sous-catégories (Desserts, Salé).
   1) Si la colonne « sub » de la feuille Produits est remplie, les boutons viennent d'elle (nom du bouton = contenu de la cellule,
      ordre = ordre d'apparition dans la feuille). Un produit sans « sub » va dans un bouton « Autres » qui n'apparaît que si besoin.
   2) Tant que la colonne est vide, on utilise les règles ci-dessous (classement d'après le nom). */
const ccSubDefs = {
  desserts: [
    ['premium', 'Pâtisseries Premium'],
    ['muffins', 'Muffins'],
    ['gaufres', 'Les classiques'],
    ['donuts', 'Donuts'],
    ['cookies', 'Cookies'],
    ['verrines', 'Verrines'],
  ],
  chaus: [
    ['avec-cafe', 'Avec café'],
    ['sans-cafe', 'Sans café'],
  ],
  gourmands: [
    ['iced-ube', 'Iced Ube Latte'],
    ['smoothies', 'Smoothies'],
    ['frappe', 'Boissons Frappé'],
    ['milkshake', 'Milkshake'],
    ['froides', 'Boissons froides'],
    ['cafes-glaces', 'Cafés glacés'],
    ['freshers', 'Freshers'],
  ],
  sales: [
    ['sandwichs', 'Sandwichs'],
    ['salades', 'Salades'],
    ['repas', 'Repas'],
  ],
};
const ccSubKey = (label) => ccNormalize(label).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Catégories à boutons fixes : les deux boutons sont toujours affichés (même vides), le produit va dans « Gaufres » ou « Crêpes »
const ccSubFixed = {
  crepes: [
    ['gaufres', 'Gaufres'],
    ['crepes', 'Crêpes'],
  ],
};
function ccSubByName(p) {
  const n = ccNormalize(p.name);
  if (p.cat === 'desserts') {
    if (/^muffin/.test(n)) return 'muffins';
    if (/^gaufre/.test(n)) return 'gaufres';
    if (/verrine/.test(n + ' ' + ccNormalize(p.desc))) return 'verrines'; // le mot « Verrine » est dans le nom OU la description
    if (/donut/.test(n)) return 'donuts';
    if (/cookie/.test(n)) return 'cookies';
    if (/(brownie|cinnamon|profiterole|carrot|fudge|cheesecake|flan|tiramisu|cake)/.test(n)) return 'premium';
    return 'autres';
  }
  if (p.cat === 'chaus') {
    // boissons chaudes : sans café d'abord (« matcha latte » et « ube latte » contiennent « latte »)
    if (/^(chocolat|matcha|ube|thes?\b|infusion)/.test(n)) return 'sans-cafe';
    if (/(espresso|decafeine|cortado|doppio|americano|cafe|latte|cappuccino|macchiato|mocha|ristretto|lungo)/.test(n)) return 'avec-cafe';
    return 'autres';
  }
  if (p.cat === 'gourmands') {
    const nd = n + ' ' + ccNormalize(p.desc);
    if (/^iced ube/.test(n)) return 'iced-ube';
    if (/^freshers/.test(ccNormalize(p.desc))) return 'freshers';
    if (/smoothie/.test(nd)) return 'smoothies';
    if (/^milkshake/.test(n)) return 'milkshake';
    if (/frapp/.test(n)) return 'frappe';
    if (/(macchiato|americano|espresso|cafe|latte|cappuccino|cortado)/.test(n) && /(glace|iced)/.test(n)) return 'cafes-glaces';
    return 'froides'; // jus, matcha glacé, chocolat glacé…
  }
  if (p.cat === 'sales') {
    if (/^(sandwich|wrap|tortilla|toaste|panini|baguette|croque|bagel)/.test(n)) return 'sandwichs';
    if (/^salade/.test(n)) return 'salades';
    return 'repas';
  }
  return 'all';
}
function ccSubUsesSheet(cat) {
  return items.some((p) => p.cat === cat && p.sub);
}
function ccSubOf(p) {
  if (ccSubFixed[p.cat]) {
    // colonne « sub » si elle dit Gaufre(s)/Crêpe(s), sinon d'après le nom ; tout le reste va dans « Crêpes »
    const k = p.sub ? ccSubKey(p.sub) : '';
    if (/^gaufre/.test(k)) return 'gaufres';
    if (/^crepe/.test(k)) return 'crepes';
    return /gaufre/.test(ccNormalize(p.name)) ? 'gaufres' : 'crepes';
  }
  if (ccSubUsesSheet(p.cat)) return p.sub ? ccSubKey(p.sub) : 'autres';
  return ccSubByName(p);
}
function ccSubTabs(cat) {
  if (ccSubFixed[cat]) return ccSubFixed[cat];
  if (!ccSubUsesSheet(cat)) {
    // mode « règles par nom » : on n'affiche que les boutons qui contiennent des produits, et un bouton « Autres »
    // apparaît si un produit ne correspond à aucune règle (sinon ce produit ne serait visible nulle part)
    const defs = (ccSubDefs[cat] || []).filter(([k]) => items.some((p) => p.cat === cat && ccSubByName(p) === k));
    if (defs.length && items.some((p) => p.cat === cat && ccSubByName(p) === 'autres')) defs.push(['autres', 'Autres']);
    return defs;
  }
  const tabs = [],
    seen = new Set();
  let other = false;
  items.forEach((p) => {
    if (p.cat !== cat) return;
    if (!p.sub) other = true;
    else if (!seen.has(ccSubKey(p.sub))) {
      seen.add(ccSubKey(p.sub));
      tabs.push([ccSubKey(p.sub), p.sub]);
    }
  });
  if (other) tabs.push(['autres', 'Autres']);
  return tabs;
}
// descend en douceur jusqu'au début de la liste des produits (sous la barre collante des catégories)
/* Barre collante (catégories + filtre) : la barre de filtre (Tous / Chaud…) est rangée dès qu'on descend ou qu'on touche une catégorie,
   et ne revient PAS en remontant un peu : seulement tout en haut de la page (ou si on la focalise au clavier). */
let ccBarKeepUntil = 0;
let ccBarPinned = false; // vrai après un clic sur une catégorie, jusqu'à ce qu'on soit redescendu puis remonté tout en haut
(() => {
  // la barre est créée plus bas dans ce fichier : on la cherche au moment du défilement
  let bar = null,
    lastY = window.scrollY,
    ticking = false;
  const getBar = () => bar || (bar = document.querySelector('.cc-sticky-controls'));
  const show = () => getBar()?.classList.remove('cc-bar-hidden');
  const update = () => {
    ticking = false;
    const b = getBar();
    if (!b) return;
    const y = Math.max(0, window.scrollY),
      dy = y - lastY;
    if (y >= 120) ccBarPinned = false; // la page a défilé : le masquage par défilement prend le relais
    if (Date.now() < ccBarKeepUntil || ccBarPinned) {
      // clic sur une catégorie / sous-catégorie (et défilement automatique vers la liste) : la barre de filtre reste rangée
      b.classList.add('cc-bar-hidden');
      lastY = y;
      return;
    }
    if (y < 120) show(); // tout en haut de la page uniquement
    else b.classList.add('cc-bar-hidden'); // dès qu'on est descendu : rangée, même en remontant un peu
    lastY = y;
  };
  addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  // clavier / lecteur d'écran : si un élément de la barre reçoit le focus, elle doit être visible
  document.addEventListener('focusin', (e) => {
    if (e.target.closest && e.target.closest('.cc-sticky-controls')) show();
  });
  window.ccShowStickyBar = show;
})();
function ccScrollToList() {
  // la rangée des catégories reste collée en haut : on place le début de la liste juste dessous.
  // Si un filtre d'allergènes est actif, on remonte jusqu'à son bandeau pour qu'il reste visible.
  const chipsBar = document.getElementById('chips');
  const subBar = document.getElementById('ccSubcats');
  const stuck = (chipsBar ? chipsBar.offsetHeight : 0) + (subBar && !subBar.hidden ? subBar.offsetHeight + 8 : 0);
  const offset = stuck + (subBar && !subBar.hidden ? 6 : 82);
  const target = document.getElementById('listTitle');
  const shop = document.getElementById('ccBoutique');
  const heading = shop?.querySelector('.cc-shop-head h2');
  const nav = document.querySelector('.home .nav');

  let delta = target.getBoundingClientRect().top - offset;

  if (
    heading?.getClientRects().length &&
    nav?.getClientRects().length &&
    !products.classList.contains('cc-grouped') &&
    !ccAlOn() &&
    products.querySelector('.cc-carousel-slot')
  ) {
    const box = heading.getBoundingClientRect();

    const edge =
      nav.getBoundingClientRect().bottom - box.height * 0.28;

    const gap = parseFloat(getComputedStyle(shop).marginTop) || 0;

    const desiredGap = gap + edge + delta - box.top;

    const nextGap = Math.max(0, Math.min(64, desiredGap));

    shop.style.setProperty(
      'margin-top',
      nextGap + 'px',
      'important'
    );

    delta = heading.getBoundingClientRect().top - edge;
  }

  const top = window.scrollY + delta;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  ccBarKeepUntil = Date.now() + 1400;
  ccBarPinned = true;
  document.querySelector('.cc-sticky-controls')?.classList.add('cc-bar-hidden'); // se range tout de suite, même si la page ne défile pas
  window.scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' });
}
let ccSub = '',
  ccSubFor = '';
function ccRenderSubs(show, tabs) {
  const bar = document.getElementById('ccSubcats');
  if (!bar) return;
  if (!show || !tabs.length) {
    bar.hidden = true;
    return;
  }
  const sig = selected + '|' + tabs.map((t) => t.join(':')).join('|');
  if (bar.dataset.sig !== sig) {
    bar.dataset.sig = sig;
    bar.setAttribute('aria-label', 'Sous-catégories : ' + (cats.find((c) => c.id === selected)?.name || ''));
    bar.innerHTML = tabs
      .map(([id, label]) => `<button type="button" class="sub-tab" data-sub="${safe(id)}" aria-pressed="false">${safe(label)}</button>`)
      .join('');
    bar.scrollLeft = 0;
  }
  bar.querySelectorAll('.sub-tab').forEach((b) => {
    const on = b.dataset.sub === ccSub;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  bar.hidden = false;
}
document.getElementById('ccSubcats')?.addEventListener('click', (e) => {
  const b = e.target.closest('.sub-tab');
  if (!b) return;
  ccSub = b.dataset.sub;
  renderProducts();
  const bar = e.currentTarget;
  bar.scrollTo({ left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  ccScrollToList();
});
const ccAlOn = () => typeof ccAlIsActive === 'function' && ccAlIsActive();
// Les formules restent consultables à part, sans entrer dans le total filtré.
function ccSplitResults(list) {
  if (!ccAlOn()) return { matches: list, menus: [], unknown: [] };
  const matches = [], menus = [], unknown = [];
  for (const p of list) {
    if (p.cat === 'menus') menus.push(p);
    else if (ccAlPass(p)) matches.push(p);
    else if (!ccAllergenData(p).verified) unknown.push(p);
  }
  return { matches, menus, unknown };
}
function ccMenuGroup(menus) {
  if (!menus.length) return '';
  return `<section class="cc-result-group cc-menu-group"><h3>Les menus</h3>
    ${ccMenuNotice()}<div class="products">${ccCards(menus)}</div></section>`;
}
function renderProducts() {
  document.getElementById('ccBoutique')?.style.removeProperty('margin-top');
  let q = ccNormalize(search.value);
  const ccTabs = ccSubTabs(selected);
  if (ccSubFor !== selected || !ccTabs.some((t) => t[0] === ccSub)) {
    ccSubFor = selected;
    ccSub = ccTabs.length ? ccTabs[0][0] : ''; // changement de section : le premier bouton est sélectionné
  }
  let source =
    selected === 'menus' ? menuItems : selected === 'offres' ? offers : items.filter((p) => p.cat === selected);
  if (ccTabs.length) source = source.filter((p) => ccSubOf(p) === ccSub);
  let globalFilter = window.ccReady && window.ccFilterMatch && ccFilter !== 'all';
  let matches = (p) => !q || q.split(/\s+/).every((w) => ccNormalize(p.name + ' ' + p.desc).includes(w));
  let grouped = !!q || globalFilter;
  ccRenderSubs(!grouped, ccTabs);
  const candidates = (
    grouped ? [...menuItems, ...items, ...offers].filter((p) => !globalFilter || window.ccFilterMatch(p)) : source
  ).filter(matches);
  const { matches: list, menus, unknown } = ccSplitResults(candidates);
  document.getElementById('listTitle').textContent =
    selected === 'menus' ? 'Les menus' : cats.find((c) => c.id === selected)?.name || selected;
  document.querySelector('.eyebrow').textContent =
    selected === 'offres'
      ? 'Offres gourmandes'
      : selected === 'menus'
        ? 'Formules issues de la carte Club Café'
        : 'Faites-vous plaisir';
  document.querySelector('.headingNote').textContent = '';
  const title = document.getElementById('listTitle');
  if (globalFilter) title.textContent = 'Résultats : ' + ccFilters.find((f) => f[0] === ccFilter)[1];
  if (q) title.textContent = menus.length && !list.length
    ? 'Menus hors filtre · ' + menus.length
    : 'Résultats de recherche · ' + list.length;
  else if (globalFilter) title.textContent += ' · ' + list.length;
  ccRenderFavorites();
  products.classList.toggle('offers-grid', !grouped && selected === 'offres');
  if (list.length || menus.length) {
    products.innerHTML = grouped
      ? ccGroups(list) + ccMenuGroup(menus)
      : ccCards(menus.length ? menus : list, true);
  } else {
    const message = !menuItems.length && !items.length && !offers.length
      ? 'La carte est momentanément indisponible. Vérifiez votre connexion puis rechargez la page.'
      : ccAlOn() ? 'Aucun produit ne correspond au filtre allergènes dans cette vue.'
      : !grouped && ccSubFixed[selected] ? 'Aucun produit pour le moment.'
      : 'Aucun produit trouvé. Essayez une autre recherche.';
    products.innerHTML = `<p class="empty cc-empty">${message}</p>`;
  }
  products.classList.toggle('cc-grouped', !!grouped);
  ccBindCards(products);
  if (typeof ccAlSetNote === 'function') {
    ccAlSetNote(!grouped && menus.length > 0);
    ccAlSetUnknown(unknown);
  }
  if (window.ccAlSync) window.ccAlSync();
}
function ccBindCards(root) {
  root.querySelectorAll('.product').forEach(
    (b) =>
      (b.onclick = () =>
        showItem(
          [...menuItems, ...items, ...offers].find((p) => p.id === Number(b.dataset.id)),
          true,
        )),
  );
}
function ccGroups(list) {
  return cats
    .map((c) => {
      let group = list.filter((p) => p.cat === c.id);
      return group.length
        ? `<section class="cc-result-group"><h3>${safe(c.name)}</h3><div class="products ${c.id === 'offres' ? 'offers-grid' : ''}">${ccCards(group)}</div></section>`
        : '';
    })
    .join('');
}
function ccRenderFavorites() {
  const panel = document.getElementById('ccFavoritePanel');
  if (!panel) return;

  const saved = ccAll.filter((p) => ccFav.has(p.id));
  const { matches: visible, menus } = ccSplitResults(saved);
  const note = visible.length + menus.length < saved.length
    ? '<p class="club-page-note">Certains favoris sont masqués par le filtre Allergènes.</p>'
    : '';
  panel.innerHTML = saved.length
    ? note + ccGroups(visible) + ccMenuGroup(menus)
    : '<p class="club-page-note">Aucun favori enregistré. Touchez le cœur dans la fiche d’un produit pour le retrouver ici.</p>';
  ccBindCards(panel);
}

function ccResetFilters() {
  if (!window.ccReady) return;
  if (window.ccFilterMatch) {
    ccFilter = 'all';
    ccSelect.value = 'all';
  }
}
const ccDetailSteps = [];
function detailHTML(p, m = false) {
  return ccDetailSteps.reduce((html, step) => step(html, p, m), ccDetailBase(p, m));
}
function ccDetailBase(p, mobile = false) {
  return `<div class="detailtop"><div class="detailactions"><button class="outline" data-back aria-label="Retour"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7"/></svg></button><span class="outline" aria-hidden="true">♡</span></div><img class="heroimage" ${ccImgAttrs(p.img, true)} alt="${safe(p.name)}" decoding="async" fetchpriority="high"></div><div class="detailbody"><span class="tag">${p.cat === 'offres' && ccIsDemo(p) ? '✦ Offre de démonstration' : '✦ Club Café'}</span><div class="detailheading"><h1>${safe(p.name)}</h1><span class="pricepill">${safe(p.price)}</span></div><div class="detail-divider"></div><p class="detail-intro">Une pause à savourer</p><h2>À découvrir</h2><p class="description">${safe(p.detail)}</p><div class="specs">${p.extra ? `<span class="spec">${safe(p.extra)}</span>` : ''}<span class="spec">${safe(cats.find((c) => c.id === p.cat)?.name || '')}</span></div><p class="footerline">${p.cat === 'offres' && ccIsDemo(p) ? 'Offre fictive : composition et prix uniquement illustratifs.' : 'Noms et recettes d’après les cartes Club Café. Photos illustratives non contractuelles ; allergènes à confirmer en café.'}</p></div>`;
}
let ccReturnFocus = null;
// Toucher fiable : agit dès que le doigt se lève (sans attendre « click », qui peut être perdu si le doigt bouge un peu
// ou si l'écran s'anime), et évite le double déclenchement avec le click qui suit.
let ccLastFastTap = 0; // global : le click qui suit peut tomber sur le NOUVEAU bouton si l'écran a été re-rendu entre-temps
function ccFastTap(el, fn) {
  let sx = 0,
    sy = 0,
    down = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    down = true;
    sx = e.clientX;
    sy = e.clientY;
  });
  el.addEventListener('pointercancel', () => {
    down = false;
  });
  // Empêche les événements souris/click « de compatibilité » d'atterrir sur l'élément qui apparaît sous le bouton une fois l'écran fermé
  el.addEventListener('touchend', (e) => {
    if (Date.now() - ccLastFastTap < 500 && e.cancelable) e.preventDefault();
  });
  el.addEventListener('pointerup', (e) => {
    if (!down) return;
    down = false;
    if (Math.hypot(e.clientX - sx, e.clientY - sy) > 14) return;
    ccLastFastTap = Date.now();
    fn();
  });
  el.addEventListener('click', (e) => {
    e.preventDefault();
    if (Date.now() - ccLastFastTap < 600) return;
    fn();
  });
}
// Le « click » synthétique qui suit un toucher rapide tombait sur l'élément situé SOUS le bouton qui vient de disparaître
// (ex. la loupe de recherche sous « Retour à la carte ») et ouvrait le clavier : on l'annule en phase de capture.
let ccLastPointerDown = 0;
document.addEventListener('pointerdown', () => (ccLastPointerDown = Date.now()), true);
document.addEventListener(
  'click',
  (e) => {
    // seulement si aucun NOUVEAU toucher n'a commencé depuis le toucher rapide (sinon c'est un vrai clic)
    if (Date.now() - ccLastFastTap < 500 && ccLastPointerDown <= ccLastFastTap && e.isTrusted && !e.target.closest('[data-back], .club-page-back')) {
      e.preventDefault();
      e.stopPropagation();
    }
  },
  true,
);
const ccShell = document.querySelector('.shell');
// Pendant l'ouverture d'une fiche produit, tout le fond est inerte SAUF la barre de navigation du bas (elle reste cliquable).
function ccSetBackgroundInert(value) {
  ccShell.querySelectorAll('.home > :not(.nav), #desktopDetail').forEach((el) => {
    el.inert = value;
  });
}
function showItem(p, openMobile = false) {
  if (!p) return;
  current = p;
  const d = document.getElementById('desktopDetail');
  const m = document.getElementById('mobileDetail');
  const mobileViewport = ccMobileQuery.matches;
  if (!mobileViewport) {
    d.innerHTML = detailHTML(p);
    d.querySelector('[data-back]').onclick = () => {
      ccResetFilters();
      selected = current.cat;
      renderChips();
      renderProducts();
    };
    enhanceDetailMotion(d);
  }
  if (openMobile && mobileViewport) {
    const wasOpen = m.classList.contains('open'); // fiche déjà ouverte : on change de produit sans rejouer l'animation d'entrée
    if (!wasOpen) ccReturnFocus = document.activeElement;
    m.innerHTML = detailHTML(p, true);
    ccFastTap(m.querySelector('[data-back]'), () => {
      // Retour d'une seule étape : produit précédent, ou fermeture de la fiche (immédiat, sans attendre popstate)
      if (window.ccBack) window.ccBack();
      else closeDetail();
    });
    m.classList.add('open');
    m.removeAttribute('aria-hidden');
    m.inert = false;
    ccSetBackgroundInert(true);
    document.body.style.overflow = 'hidden';
    m.scrollTop = 0;
    m.querySelector('[data-back]').focus({ preventScroll: true });
    if (wasOpen) {
      // changement de produit dans une fiche déjà ouverte : la fiche remonte tout en haut d'un coup (parfois > 1000 px).
      // Un fondu très court (sans déplacement) cache ce saut, au lieu de rejouer l'animation d'entrée complète.
      m.classList.remove('fx-detail-enter');
      if (m.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        [...m.children].forEach((c) => c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }));
    } else enhanceDetailMotion(m);
  }
}
// Apparition douce d'un élément (fondu, avec léger glissement vers le haut si lift = true). Sans effet si l'utilisateur réduit les animations.
function ccFadeIn(node, lift) {
  if (!node || !node.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  node.animate(
    lift
      ? [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }]
      : [{ opacity: 0 }, { opacity: 1 }],
    { duration: lift ? 300 : 220, easing: 'cubic-bezier(0.22, 0.8, 0.22, 1)' },
  );
}
function enhanceDetailMotion(node) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  node.classList.remove('fx-detail-enter');
  void node.offsetWidth;
  requestAnimationFrame(() => node.classList.add('fx-detail-enter'));
}
function closeDetail(restoreFocus = true) {
  const m = document.getElementById('mobileDetail');
  if (!m.classList.contains('open')) return;
  m.classList.remove('open');
  ccSetBackgroundInert(false);
  document.body.style.overflow = '';
  if (restoreFocus) {
    // On rend le focus à l'élément d'origine, mais JAMAIS à la barre de recherche (elle s'ouvrait toute seule
    // quand l'élément d'origine avait disparu, par ex. après retrait d'un favori).
    const t = ccReturnFocus;
    if (t && t.isConnected && t !== search && !t.closest('.search, #ccSearchSuggestions')) t.focus({ preventScroll: true });
    else if (m.contains(document.activeElement) || document.activeElement === search) document.activeElement.blur();
  } else if (m.contains(document.activeElement)) document.activeElement.blur();
  m.inert = true;
  m.setAttribute('aria-hidden', 'true');
  ccReturnFocus = null;
}
function ccViewportChanged() {
  if (!ccMobileQuery.matches) {
    closeDetail(false);
    if (current) showItem(current);
  }
}
if (ccMobileQuery.addEventListener) ccMobileQuery.addEventListener('change', ccViewportChanged);
else ccMobileQuery.addListener(ccViewportChanged);
document.addEventListener('keydown', (e) => {
  const m = document.getElementById('mobileDetail');
  if (!m.classList.contains('open') || document.querySelector('dialog[open]')) return;
  if (e.key !== 'Tab') return;
  const controls = [...m.querySelectorAll('button:not([disabled]),a[href],input,[tabindex="0"]')].filter(
    (x) => x.getClientRects().length,
  );
  if (!controls.length) {
    e.preventDefault();
    return;
  }
  const first = controls[0],
    last = controls.at(-1);
  if (e.shiftKey && (document.activeElement === first || !m.contains(document.activeElement))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (document.activeElement === last || !m.contains(document.activeElement))) {
    e.preventDefault();
    first.focus();
  }
});
let searchFrame = 0;
search.addEventListener('input', () => {
  if (searchFrame) cancelAnimationFrame(searchFrame);
  searchFrame = requestAnimationFrame(() => {
    searchFrame = 0;
    renderProducts();
  });
});
function ccGoHome() {
  if (searchFrame) {
    cancelAnimationFrame(searchFrame);
    searchFrame = 0;
  }
  ccResetFilters();
  selected = 'menus';
  search.value = '';
  search.blur();
  search.closest('.search').classList.remove('has-query');
  if (ccDialog.open) ccDialog.close();
  closeDetail();
  document.getElementById('mobileDetail').innerHTML = '';
  current = items[0];
  renderChips();
  renderProducts();
  showItem(current);
  chips.scrollTo({ left: 0, behavior: 'instant' });
  document.querySelector('.featured-items')?.scrollTo({ left: 0, behavior: 'instant' });
  document.querySelector('.extras-ticker')?.scrollTo({ left: 0, behavior: 'instant' });
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}
document.getElementById('homeBtn').onclick = ccGoHome;
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.querySelector('dialog[open]')) closeDetail();
});
renderChips();
renderProducts();
showItem(current);
if (typeof ccAlMountFilter === 'function')
  ccAlMountFilter({
    onChange: () => {
      renderProducts();
      if (window.ccRenderFeatured) window.ccRenderFeatured();
      // La barre de navigation reste accessible pendant la consultation d’une fiche.
      const detail = document.getElementById('mobileDetail');
      if (current && detail?.classList.contains('open')) {
        const top = detail.scrollTop;
        showItem(current, true);
        detail.scrollTop = top;
      }
    },
    toList: ccScrollToList,
    openTable: () => window.ccOpenAllergens && window.ccOpenAllergens(),
  });

/* Lightweight visual effects: no cart, ordering or tracking. */
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const gallery = document.getElementById('products');
  const markImages = (root) => {
    root.querySelectorAll('img').forEach((img) => {
      if (img.dataset.fxBound) return;
      img.dataset.fxBound = '1';
      if (!img.complete) {
        img.classList.add('fx-image-loading');
        const finish = () => img.classList.remove('fx-image-loading');
        img.addEventListener('load', finish, { once: true });
        img.addEventListener('error', finish, { once: true });
      }
    });
  };
  const enhanceCards = () => {
    [...gallery.querySelectorAll('.product')].forEach((card, i) => {
      if (!reduced.matches) {
        card.style.setProperty('--fx-delay', Math.min(i, 5) * 18 + 'ms');
        card.classList.add('fx-enter');
      }
    });
    markImages(gallery);
  };
  new MutationObserver(enhanceCards).observe(gallery, { childList: true });
  enhanceCards();
  // Keep bottom navigation's active indicator consistent with existing actions.
  const home = document.getElementById('homeBtn'),
    categories = document.getElementById('menuBtn'),
    about = document.getElementById('aboutBtn');
  [home, categories, about].forEach((btn) =>
    btn.addEventListener('click', () => {
      [home, categories, about].forEach((b) => b.classList.toggle('active', b === btn));
    }),
  );
  const chips = document.getElementById('chips');
  chips.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    [home, categories, about].forEach((b) => b.classList.toggle('active', b === categories));
  });
  const input = document.getElementById('search');
  input.addEventListener('input', () => {
    [home, categories, about].forEach((b) => b.classList.toggle('active', b === categories));
  });
})();

/* Search enhancement: existing live filtering remains the source of truth. */
(() => {
  const field = document.getElementById('search');
  const wrapper = field.closest('.search');
  const clear = document.getElementById('clearSearch');
  const searchButton = wrapper.querySelector('button[aria-label="Rechercher"]');
  const sync = () => wrapper.classList.toggle('has-query', field.value.length > 0);
  field.addEventListener('input', sync);
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && field.value) {
      field.value = '';
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  clear.addEventListener('click', () => {
    field.value = '';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.focus();
  });
  searchButton.addEventListener('click', () => {
    if (!field.value.trim()) field.focus();
    else ccSubmitSearch();
  });
  // Also sync when the Home action clears the search programmatically.
  document.getElementById('homeBtn').addEventListener('click', () => requestAnimationFrame(sync));
  sync();
})();

// Les anciens instantanés ne contiennent pas les identifiants de la boutique.
// Les produits restent visibles en boutique, sans inventer de correspondance.
function ccShopProducts() {
  return (window.ccShopData || []).filter((p) =>
    p && p.cat === 'boutique' && Number.isSafeInteger(p.id) && p.id > 0 && p.name
  );
}
function ccFindPick(id) {
  return ccAll.find((p) => p.id === id) || ccShopProducts().find((p) => p.id === id);
}
function ccOpenPick(p) {
  if (!p) return;
  if (p.cat === 'boutique') window.ccOpenShopById(p.id);
  else showItem(p, true);
}

(() => {
  const box = document.getElementById('featuredItems');
  if (!box) return;
  window.ccRenderFeatured = () => {
    const all = [...items, ...menuItems, ...offers];
    let picks = [...all, ...ccShopProducts()].filter((p) => p.featured);
    // numéros dans la colonne « featured » (1, 2, 3…) : ordre de la bande ; sans numéro, à la suite dans l'ordre de la feuille
    picks = picks
      .map((p, i) => [p, i])
      .sort((a, b) => (a[0].featuredOrder || 1e9) - (b[0].featuredOrder || 1e9) || a[1] - b[1])
      .map((x) => x[0]);
    if (!picks.length) {
      // 1) sélection d'origine, retrouvée par id puis par nom (les ids changent quand la feuille Google est mise à jour)
      const names = ['matcha latte', 'ube latte', 'matcha glacé', 'iced ube latte classique'];
      const norm = (t) => String(t || '').toLowerCase().trim();
      picks = [311, 312, 322, 400]
        .map((id, i) => all.find((p) => p.id === id) || all.find((p) => norm(p.name) === names[i]))
        .filter(Boolean);
      // 2) sinon : les premiers produits de boissons / gourmandises, pour que la bande ne disparaisse jamais
      if (!picks.length) {
        const pool = items.filter((p) => p.name && p.img);
        const pref = pool.filter((p) => ['gourmands', 'froids', 'cafes'].includes(p.cat));
        picks = (pref.length >= 4 ? pref : pool).slice(0, 6);
      }
    }
    if (ccAlOn()) picks = picks.filter(ccAlPass);
    box.innerHTML = '';
    const sec = box.closest('.featured-collection');
    if (sec) sec.hidden = !picks.length;
    picks.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      const img = document.createElement('img');
      img.loading = i < 3 ? 'eager' : 'lazy'; // la bande défile en largeur : seules les premières vignettes sont visibles au départ
      img.decoding = 'async';
      const thumb = ccThumb(p.img);
      if (thumb !== p.img) img.dataset.next = p.img;
      img.onerror = () => ccImgErr(img);
      img.src = thumb;
      img.alt = '';
      const label = document.createElement('span');
      label.textContent = p.name;
      b.append(img, label);
      if (p.soldout) {
        b.classList.add('soldout');
        const sb = document.createElement('span');
        sb.className = 'soldout-badge';
        sb.textContent = 'Épuisé';
        b.append(sb);
      }
      b.onclick = () => ccOpenPick(p);
      box.append(b);
    });
  };
  window.ccRenderFeatured();
})();

(() => {
  const b = document.getElementById('scrollTopClub');
  if (!b) return;
  const update = () => {
    b.hidden = window.scrollY < 450 || document.getElementById('mobileDetail').classList.contains('open');
  };
  window.addEventListener('scroll', update, { passive: true });
  new MutationObserver(update).observe(document.getElementById('mobileDetail'), {
    attributes: true,
    attributeFilter: ['class'],
  });
  b.onclick = () =>
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  update();
})();

(() => {
  const home = document.querySelector('.home'),
    page = document.getElementById('clubNavPage'),
    hb = document.getElementById('homeBtn'),
    mb = document.getElementById('menuBtn'),
    fav = document.getElementById('ccNavFav'),
    ab = document.getElementById('aboutBtn');
  const motion = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  function active(btn) {
    [hb, mb, fav, ab].forEach((b) => {
      b.classList.toggle('active', b === btn);
      if (b === btn) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
  }
  function top() {
    window.scrollTo({ top: 0, behavior: motion() });
  }
  let subFromInfo = false; // « Allergènes » ouvert depuis « Infos » : le retour revient à « Infos » (une seule étape)
  function closePage() {
    subFromInfo = false;
    home.classList.remove('nav-page-open');
    page.innerHTML = '';
    active(hb);
    // la carte réapparaît en fondu au lieu de surgir d'un coup
    [...home.children].filter((c) => !c.matches('.nav')).forEach((c) => ccFadeIn(c, false));
  }
  function openPage(html, btn) {
    const alreadyOpen = home.classList.contains('nav-page-open');
    page.innerHTML = html;
    home.classList.add('nav-page-open');
    active(btn);
    // la carte est masquée : on se place en haut tout de suite (plus de défilement visible sous la nouvelle page), puis la page apparaît en douceur
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    ccFadeIn(page, !alreadyOpen);
    ccFastTap(page.querySelector('.club-page-back'), () => {
      if (subFromInfo && window.ccSubBack) return window.ccSubBack();
      closePage();
      top();
    });
  }
  const back = '<button type="button" class="club-page-back">← Retour à la carte</button>';
  fav.onclick = () => {
    subFromInfo = false;
    openPage(
      back + '<h1 class="club-page-title">Mes favoris</h1>' +
        '<div id="ccFavoritePanel"></div>',
      fav,
    );
    ccRenderFavorites();
  };
  // « Accueil » : retour complet au tout début, depuis n'importe quelle page (fiche produit, catégorie, recherche, favoris, infos…)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const toStart = () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    chips.scrollTo({ left: 0, behavior: 'instant' });
    products.scrollTo({ left: 0, behavior: 'instant' });
    document.querySelector('.featured-items')?.scrollTo({ left: 0, behavior: 'instant' });
  };
  hb.onclick = () => {
    closePage();
    ccGoHome();
    toStart();
    // le navigateur peut restaurer l'ancienne position après la fermeture de la fiche : on remet le haut juste après
    requestAnimationFrame(toStart);
    setTimeout(toStart, 120);
    setTimeout(toStart, 400);
  };
  window.ccOpenCategories = () => mb.onclick();
  mb.onclick = () => {
    openPage(
      back +
        '<h1 class="club-page-title">Catégories</h1><p class="club-page-note">Choisissez votre envie du moment.</p><div class="club-cat-grid">' +
        cats
          .map(
            (c) =>
              `<button type="button" data-category="${c.id}"><svg viewBox="0 0 24 24" aria-hidden="true">${catPaths[c.id] || ccDefaultCatIcon}</svg><span>${safe(c.name)}</span><small>${(c.id === 'menus' ? menuItems : c.id === 'offres' ? offers : items.filter((p) => p.cat === c.id)).length} produits</small></button>`,
          )
          .join('') +
        '</div>',
      mb,
    );
    page.querySelectorAll('[data-category]').forEach(
      (b) =>
        (b.onclick = () => {
          ccResetFilters();
          selected = b.dataset.category;
          search.value = '';
          search.closest('.search').classList.remove('has-query');
          window.ccPageToCat = true; // l'entrée d'historique de la page « Catégories » devient « catégorie choisie »
          closePage();
          renderChips();
          renderProducts();
          active(mb);
          requestAnimationFrame(() => {
            document.getElementById('listTitle').scrollIntoView({ behavior: motion(), block: 'center' });
            chips.querySelector('.active')?.scrollIntoView({ behavior: motion(), block: 'nearest', inline: 'center' });
          });
        }),
    );
  };
  function openAllergens() {
    const fromInfo = home.classList.contains('nav-page-open') && !!page.querySelector('.club-info');
    if (fromInfo && window.ccPushSub) window.ccPushSub();
    openPage(back + '<h1 class="club-page-title">Allergènes</h1><p class="club-page-note">Consultez les informations de notre carte.</p>', ab);
    // Ajouter le contenu sans recréer le bouton Retour déjà lié.
    const mount = document.createElement('div'); page.append(mount); ccMountAllergens(mount);
    subFromInfo = fromInfo;
  }
  window.ccOpenAllergens = openAllergens; // le bouton de l'accueil ouvre maintenant le filtre ; le tableau reste accessible depuis le filtre, la fiche produit et « Infos »
  page.addEventListener('click', e => { if (e.target.closest('[data-cc-allergens]')) openAllergens(); });
  // Bouton « Voir le tableau des allergènes » dans la fiche produit : on ferme la fiche, puis on ouvre le tableau
  // une fois l'historique du bouton « retour » resynchronisé (sinon l'ouverture de la page et la fermeture de la fiche se marchent dessus).
  document.addEventListener('click', e => {
    if (!e.target.closest('#mobileDetail [data-cc-allergens], #desktopDetail [data-cc-allergens]')) return;
    closeDetail(false);
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      removeEventListener('popstate', go);
      setTimeout(openAllergens, 0);
    };
    addEventListener('popstate', go);
    setTimeout(go, 250);
  });
  // Lien « Laisser un avis Google » : à remplir avec le lien d'avis du café (voir explications). Vide = la carte n'apparaît pas.
  const ccReviewUrl = 'https://search.google.com/local/writereview?placeid=ChIJpZXcB0f15kcReG6Zc9onsis';
  window.ccReviewUrl = ccReviewUrl;
  const ccReviewCard = /^https:\/\//.test(ccReviewUrl)
    ? `<a class="cc-gbtn" href="${ccReviewUrl}" target="_blank" rel="noopener noreferrer" aria-label="Donnez votre avis sur Google"><img class="cc-gbtn-logo" src="images/logo.png" alt="Club Café" width="885" height="328"><span class="cc-gbtn-sep" aria-hidden="true"></span><svg class="cc-gbtn-g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span class="cc-gbtn-txt"><small>Donnez votre avis sur</small><strong>Google</strong><span class="cc-gbtn-stars" aria-hidden="true">★★★★★</span></span><svg class="cc-gbtn-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a>`
    : '';
  window.ccReviewCardHTML = ccReviewCard;
  const openInfo = () => {
    subFromInfo = false;
    openPage(
      back +
        `<h1 class="club-page-title">Infos pratiques</h1><p class="club-page-note">Votre café Club Café</p><div class="club-info"><a class="cc-dashboard-link"
           href="https://sites.google.com/view/clubcafdashboard/dashboard"
           target="_blank"
           rel="noopener noreferrer">
          <span class="cc-dashboard-icon" aria-hidden="true">
            <span class="cc-dashboard-grid">
              <i></i><i></i><i></i><i></i>
            </span>
          </span>
        
          <span class="cc-dashboard-text">
            <span class="cc-dashboard-title">Dashboard</span>
            <span class="cc-dashboard-subtitle">Espace réservé au personnel</span>
          </span>
        
          <span class="cc-dashboard-arrow" aria-hidden="true"></span>
        </a>${ccReviewCard}<a class="cc-gbtn cc-igbtn" href="https://www.instagram.com/clubcafefr/" target="_blank" rel="noopener noreferrer" aria-label="Suivez-nous sur Instagram, @clubcafefr"><span class="cc-igbtn-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="0.6" fill="#fff"/></svg></span><span class="cc-gbtn-txt"><small>Suivez-nous sur Instagram</small><strong>@clubcafefr</strong></span><svg class="cc-gbtn-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a><article><h3>Horaires d’ouverture</h3><ul class="club-hours"><li><span>Lundi – Samedi</span><b>08h30 – 20h00</b></li><li><span>Dimanche</span><b>09h30 – 19h00</b></li></ul></article><article><h3>Adresse</h3><p>Rue de la Croix des Maheux<br>95000 Cergy</p><a class="club-maplink" href="https://www.google.com/maps/search/?api=1&amp;query=Club%20Caf%C3%A9%20Cergy&amp;query_place_id=ChIJpZXcB0f15kcReG6Zc9onsis" target="_blank" rel="noopener noreferrer">Ouvrir dans Google Maps <span aria-hidden="true">→</span></a></article><article><h3>Allergènes</h3><p>Pour toute allergie ou intolérance, demandez les informations à notre équipe avant de consommer.</p><button type="button" class="cc-al-entry" data-cc-allergens>Consulter le tableau des allergènes →</button></article><article><h3>Notre carte digitale</h3><p>Photos illustratives. Aucun achat ni commande en ligne.</p></article>
        </div>`,
      ab,
    );
  };
  ab.onclick = openInfo;
  window.ccReopenInfo = openInfo;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && home.classList.contains('nav-page-open')) closePage();
  });
  active(hb);
})();

const ccAll = [...menuItems, ...items, ...offers];
ccDetailSteps.push((html, p) => html.replace('<p class="footerline">', ccAllergenDetail(p) + '<p class="footerline">'));
showItem(current);

ccDetailSteps.push((html, p) => {
  let picks = [];
  if (Array.isArray(p.pair) && p.pair.length) {
    // choix manuel : colonne « pair » de la feuille produits (ids séparés par des virgules)
    picks = [...new Set(p.pair)].map(ccFindPick)
      .filter((x) => x && x.id !== p.id && (!ccAlOn() || ccAlPass(x)))
      .slice(0, 4);
  } else {
    // automatique : un produit par catégorie différente (indépendant des noms de catégories)
    const byCat = new Map();
    items.forEach((x) => {
      if (x.id === p.id || x.cat === p.cat || !x.name || (ccAlOn() && !ccAlPass(x))) return;
      if (!byCat.has(x.cat)) byCat.set(x.cat, []);
      byCat.get(x.cat).push(x);
    });
    picks = [...byCat.values()].map((list) => list[p.id % list.length]).slice(0, 3);
  }
  if (!picks.length) return html; // rien à proposer : la section n'est pas affichée
  return html.replace(
    '<p class="footerline">',
    `<section class="cc-extra"><h3>Suggestions gourmandes</h3><div class="cc-pairs">${picks.map((x) => `<button type="button" data-pair="${x.id}"${x.soldout ? ' class="soldout"' : ''}>${x.soldout ? '<span class="soldout-badge">Épuisé</span>' : ''}<img ${ccImgAttrs(x.img)} alt="" loading="lazy" decoding="async"><span>${safe(x.name)}</span></button>`).join('')}</div></section><p class="footerline">`,
  );
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pair]');
  if (b) ccOpenPick(ccFindPick(Number(b.dataset.pair)));
});
showItem(current);

let ccFav = new Set();
try {
  ccFav = new Set(JSON.parse(localStorage.getItem('cc-favorites') || '[]'));
} catch {}
const ccTools = document.createElement('div');
ccTools.className = 'cc-tools';
document.getElementById('chips').after(ccTools);
ccDetailSteps.push((html, p) =>
  html.replace(
    '<span class="outline" aria-hidden="true">♡</span>',
    `<button class="outline cc-fav" data-fav="${p.id}" aria-label="Favori" aria-pressed="${ccFav.has(p.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg></button>`,
  ),
);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-fav]');
  if (!b) return;
  const id = +b.dataset.fav;
  ccFav.has(id) ? ccFav.delete(id) : ccFav.add(id);
  try {
    localStorage.setItem('cc-favorites', JSON.stringify([...ccFav]));
  } catch {}
  document.querySelectorAll('[data-fav="' + id + '"]').forEach((x) => {
    x.setAttribute('aria-pressed', ccFav.has(id));
  });
  ccRenderFavorites();
});
window.ccReady = true;
showItem(current);

let ccFilter = 'all';
const ccSelect = document.createElement('select');
ccSelect.setAttribute('aria-label', 'Filtrer les produits');
const ccFilters = [
  ['all', 'Tous'],
  ['hot', 'Chaud'],
  ['cold', 'Froid'],
  ['softs', 'Softs'],
  ['sweet', 'Sucré'],
  ['savory', 'Salé'],
];
ccSelect.innerHTML = ccFilters.map(([v, f]) => `<option value="${v}">${f}</option>`).join('');
ccTools.append(ccSelect);
ccSelect.onchange = () => {
  ccFilter = ccSelect.value;
  renderProducts();
};
// catégories de chaque choix du filtre (ids de la feuille « categories »)
const ccFilterCats = {
  hot: ['chaus', 'cafes'], // Boissons Chauds
  cold: ['gourmands'], // Boissons fraîches
  softs: ['froids'], // Softs : boissons gazeuses, jus, eaux
  sweet: ['desserts'],
  savory: ['sales'],
};
const ccFilterHas = (v, p) => v === 'all' || (ccFilterCats[v] || []).includes(p.cat);
window.ccFilterMatch = (p) => ccFilterHas(ccFilter, p);

const ccDialog = document.createElement('dialog');
ccDialog.className = 'cc-photo-dialog';
ccDialog.setAttribute('aria-label', 'Photo du produit');
ccDialog.innerHTML = '<button type="button">×</button><img alt=""><p></p>';
document.body.append(ccDialog);
ccDialog.querySelector('button').onclick = () => ccDialog.close();
ccDialog.addEventListener('click', (e) => {
  if (e.target === ccDialog) ccDialog.close();
});
function ccZoom(img) {
  ccDialog.querySelector('img').src = img.currentSrc || img.src;
  ccDialog.querySelector('img').alt = img.alt;
  ccDialog.querySelector('p').textContent = img.alt;
  ccDialog.querySelector('button').setAttribute('aria-label', 'Fermer');
  ccDialog.showModal();
}
document.addEventListener('click', (e) => {
  if (e.target.matches('.heroimage')) ccZoom(e.target);
});
document.addEventListener('keydown', (e) => {
  if (e.target.matches('.heroimage') && ['Enter', ' '].includes(e.key)) {
    e.preventDefault();
    ccZoom(e.target);
  }
});
function ccPhotoAccess() {
  document.querySelectorAll('.heroimage').forEach((x) => {
    x.tabIndex = 0;
    x.setAttribute('role', 'button');
  });
}
let ccPhotoRaf = 0;
new MutationObserver(() => {
  if (!ccPhotoRaf)
    ccPhotoRaf = requestAnimationFrame(() => {
      ccPhotoRaf = 0;
      ccPhotoAccess();
    });
}).observe(document.body, { childList: true, subtree: true });
ccPhotoAccess();

function ccSubmitSearch() {
  search.blur();
  renderProducts();
  document.getElementById('ccSearchSuggestions').hidden = true;
  requestAnimationFrame(() =>
    document
      .getElementById('listTitle')
      .scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      }),
  );
}
(() => {
  const box = document.createElement('div');
  box.id = 'ccSearchSuggestions';
  box.className = 'cc-search-suggestions';
  box.hidden = true;
  search.closest('.search').after(box);
  search.setAttribute('enterkeyhint', 'search');
  search.setAttribute('autocomplete', 'off');
  function suggest() {
    const q = ccNormalize(search.value);
    box.replaceChildren();
    if (!q || document.activeElement !== search) {
      box.hidden = true;
      return;
    }
    const matches = ccAll.filter((p) =>
      (!ccAlOn() || p.cat === 'menus' || ccAlPass(p)) &&
      q.split(/\s+/).every((w) => ccNormalize(p.name).includes(w))
    ).slice(0, 5);
    for (const p of matches) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = p.name + (ccAlOn() && p.cat === 'menus' ? ' · Hors filtre' : '');
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.onclick = () => {
        search.value = p.name;
        search.dispatchEvent(new Event('input', { bubbles: true }));
        ccSubmitSearch();
      };
      box.append(b);
    }
    box.hidden = !matches.length;
  }
  search.addEventListener('input', suggest);
  search.addEventListener('focus', suggest);
  search.addEventListener('blur', () =>
    setTimeout(() => {
      if (!box.contains(document.activeElement)) box.hidden = true;
    }, 150),
  );
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      ccSubmitSearch();
    }
    if (e.key === 'Escape') box.hidden = true;
  });
  document.getElementById('homeBtn').addEventListener('click', () => (box.hidden = true));
  const sticky = document.createElement('div');
  sticky.className = 'cc-sticky-controls';
  chips.before(sticky);
  // ordre fixe : catégories → sous-catégories → filtre ; seules les deux premières restent collées en descendant
  sticky.append(chips);
  const subBar = document.getElementById('ccSubcats');
  if (subBar) {
    const subWrap = document.createElement('div');
    subWrap.className = 'cc-sub-wrap';
    subWrap.hidden = subBar.hidden;
    subWrap.append(subBar);
    sticky.append(subWrap);
    new MutationObserver(() => (subWrap.hidden = subBar.hidden)).observe(subBar, { attributes: true, attributeFilter: ['hidden'] });
  }
  sticky.append(ccTools);
  const count = document.createElement('span');
  count.className = 'cc-filter-count';
  count.setAttribute('aria-live', 'polite');
  ccTools.append(count);
  function counts() {
    const separate = products.querySelectorAll('.cc-menu-badge').length;
    const n = products.querySelectorAll('.product').length - separate;
    const label = n + ' ' + (n === 1 ? 'produit' : 'produits') +
      (separate ? ' · Menus hors filtre (' + separate + ')' : '');
    if (count.textContent !== label) count.textContent = label;
    const q = ccNormalize(search.value);
    const candidates = ccAll.filter((p) => !q ||
      q.split(/\s+/).every((w) => ccNormalize(p.name + ' ' + p.desc).includes(w)));
    const filtered = ccAlOn() ? candidates.filter(ccAlPass) : candidates;
    const excludedMenus = ccAlOn() ? candidates.filter(p => p.cat === 'menus').length : 0;
    for (const o of ccSelect.options) {
      const f = ccFilters.find((x) => x[0] === o.value);
      const k = filtered.filter(p => ccFilterHas(o.value, p)).length;
      const t = f[1] + ' (' + k + ')' +
        (o.value === 'all' && excludedMenus ? ' · Menus hors filtre (' + excludedMenus + ')' : '');
      if (o.textContent !== t) o.textContent = t;
    }
  }
  new MutationObserver(counts).observe(products, { childList: true });
  counts();
  window.addEventListener(
    'scroll',
    () => document.querySelector('.brand-header').classList.toggle('cc-compact', window.scrollY > 70),
    { passive: true },
  );
  function loading() {
    document.querySelectorAll('.product img,.heroimage').forEach((img) => {
      if (img.dataset.ccLoading) return;
      img.dataset.ccLoading = '1';
      if (!img.complete) {
        img.classList.add('fx-image-loading');
        const done = () => img.classList.remove('fx-image-loading');
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      }
    });
  }
  let ccLoadRaf = 0;
  new MutationObserver(() => {
    if (!ccLoadRaf)
      ccLoadRaf = requestAnimationFrame(() => {
        ccLoadRaf = 0;
        loading();
      });
  }).observe(document.body, { childList: true, subtree: true });
  loading();
})();
document.querySelector('.home .nav').addEventListener(
  'click',
  function (e) {
    if (e.target.closest('button')) closeDetail();
  },
  true,
);

// Tailles : colonnes « price_m » et « price_l » de la feuille Produits (ex. 4,10 ou 4.10 ou 4,10 €).
// Une seule colonne remplie = un seul bouton ; les deux vides = pas de choix de taille.
const ccParsePrice = (v) => {
  const m = /(\d+(?:[.,]\d{1,2})?)/.exec(String(v == null ? '' : v));
  const n = m ? Number(m[1].replace(',', '.')) : NaN;
  return n > 0 ? n : null;
};
const ccSizeMoney = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n);
ccDetailSteps.push((html, p) => {
  const prices = {};
  const m = ccParsePrice(p.price_m),
    l = ccParsePrice(p.price_l);
  if (m) prices.M = m;
  if (l) prices.L = l;
  if (!Object.keys(prices).length) return html;
  const sizes = Object.keys(prices);
  const chosen = sizes.includes('M') ? 'M' : sizes[0];
  const labels = { M: 'Moyen', L: 'Grand' };
  const section = `<section class="cc-sizes"><h2>Choisissez votre taille</h2><div class="cc-size-grid" role="group" aria-label="Tailles">${sizes.map((k) => `<button type="button" class="cc-size" aria-pressed="${k === chosen}" data-size-price="${prices[k]}"><strong>${k}</strong><span>${labels[k]}</span><b>${ccSizeMoney(prices[k])}</b></button>`).join('')}</div></section>`;
  return html
    .replace(/(<span class="pricepill">)[^<]*(<\/span>)/, `$1${ccSizeMoney(prices[chosen])}$2`)
    .replace('<div class="detail-divider"></div>', section + '<div class="detail-divider"></div>');
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('.cc-size');
  if (!b) return;
  const panel = b.closest('.detailbody');
  panel.querySelectorAll('.cc-size').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  panel.querySelector('.pricepill').textContent = ccSizeMoney(Number(b.dataset.sizePrice));
});
if (current) showItem(current, document.getElementById('mobileDetail').classList.contains('open'));

(() => {
  const box = document.getElementById('products');
  // Sur écran tactile, le navigateur seul déplace les cartes. Une mise à l'échelle
  // calculée après le défilement fait reculer les bords d'une image à l'autre.
  const fixedSize = matchMedia('(hover: none), (any-pointer: coarse), (prefers-reduced-motion: reduce)');
  let raf = 0;
  let slots = [];
  const car = () => !box.classList.contains('cc-grouped');
  function update() {
    raf = 0;
    if (!car() || fixedSize.matches) return;
    const r = box.getBoundingClientRect();
    const mid = r.left + box.clientLeft + box.clientWidth / 2;
    // Mesurer le support fixe, jamais la carte déjà transformée.
    // Toutes les lectures précèdent les écritures pour éviter les recalculs en boucle.
    const values = slots.map((slot) => {
      const b = slot.getBoundingClientRect();
      const d = !b.width ? 0 : Math.min(1, Math.abs(b.left + b.width / 2 - mid) / (b.width * 1.1));
      return [(1 - d * 0.16).toFixed(3), (1 - d * 0.45).toFixed(3)];
    });
    slots.forEach((slot, i) => {
      const card = slot.firstElementChild;
      const [scale, opacity] = values[i];
      if (card.style.getPropertyValue('--s') !== scale) card.style.setProperty('--s', scale);
      if (card.style.getPropertyValue('--o') !== opacity) card.style.setProperty('--o', opacity);
    });
  }
  const req = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  function refresh() {
    slots = Array.from(box.querySelectorAll(':scope > .cc-carousel-slot'));
    if (car()) box.scrollTo({ left: 0, behavior: 'instant' });
    if (!fixedSize.matches) req();
  }
  function syncMotion() {
    if (fixedSize.matches) {
      box.removeEventListener('scroll', req);
      window.removeEventListener('resize', req);
      for (const slot of slots) {
        slot.firstElementChild.style.removeProperty('--s');
        slot.firstElementChild.style.removeProperty('--o');
      }
      return;
    }
    box.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req, { passive: true });
    req();
  }
  fixedSize.addEventListener?.('change', syncMotion);
  syncMotion();
  new MutationObserver(refresh).observe(box, { childList: true });
  refresh();
})();

/* Geste « retour » (Android / Samsung) : ferme seulement l’écran ouvert au lieu de quitter la page. */
(() => {
  const md = document.getElementById('mobileDetail'),
    home = document.querySelector('.home');
  const stack = [],
    trail = [];
  let skip = 0,
    skipTimer = 0,
    popping = false;
  // history.go() est asynchrone : si popstate n'arrive jamais, on ne doit pas rester bloqué avec skip > 0
  const goBack = (n) => {
    skip++;
    clearTimeout(skipTimer);
    skipTimer = setTimeout(() => (skip = 0), 500);
    history.go(-n);
  };
  // Sous-étape « Allergènes » depuis « Infos » : une entrée d'historique de plus, pour revenir à « Infos »
  window.ccPushSub = () => {
    stack.push('sub');
    history.pushState({ cc: 'sub' }, '');
  };
  window.ccSubBack = () => {
    if (stack[stack.length - 1] === 'sub') {
      stack.pop();
      goBack(1);
    }
    window.ccReopenInfo();
  };
  const baseShow = showItem;
  showItem = function (p, open) {
    if (open && ccMobileQuery.matches && md.classList.contains('open') && p && current && current.id !== p.id) {
      trail.push(current);
      stack.push('nav');
      history.pushState({ cc: 'nav' }, '');
    }
    return baseShow.apply(this, arguments);
  };
  const is = {
    detail: () => md.classList.contains('open'),
    page: () => home.classList.contains('nav-page-open'),
    dialog: () => ccDialog.open,
    shop: () => !!document.querySelector('dialog.cc-shop-dialog[open]'),
    al: () => !!document.querySelector('dialog.cc-alf-dialog[open]'),
    fb: () => !!document.querySelector('dialog.cc-fb-dialog[open]'),
    wl: () => !!document.querySelector('dialog.cc-welcome-dialog[open]'),
  };
  const shut = {
    detail: () => closeDetail(),
    page: () => document.querySelector('.club-page-back')?.click(),
    dialog: () => ccDialog.close(),
    shop: () => document.querySelector('dialog.cc-shop-dialog[open]')?.close(),
    al: () => document.querySelector('dialog.cc-alf-dialog[open]')?.close(),
    fb: () => document.querySelector('dialog.cc-fb-dialog[open]')?.close(),
    wl: () => document.querySelector('dialog.cc-welcome-dialog[open]')?.close(),
  };
  const was = { detail: false, page: false, dialog: false, shop: false, al: false, fb: false, wl: false };
  function sync(type) {
    const now = is[type]();
    if (now === was[type]) return;
    was[type] = now;
    if (now && type === 'page' && window.ccNoPushPage) {
      window.ccNoPushPage = false; // réouverture par « retour » : pas de nouvelle entrée
      return;
    }
    if (!now && type === 'page' && window.ccPageToCat) {
      window.ccPageToCat = false;
      const j = stack.lastIndexOf('page');
      if (j >= 0) stack[j] = 'cat';
      else {
        stack.push('cat');
        history.pushState({ cc: 'cat' }, '');
      }
      return;
    }
    if (now) {
      stack.push(type);
      history.pushState({ cc: type }, '');
    } else {
      if (popping) return;
      const i = stack.lastIndexOf(type);
      if (i < 0) return;
      const n = stack.length - i;
      stack.splice(i);
      if (type === 'detail') trail.length = 0;
      if (n > 0) goBack(n);
    }
  }
  new MutationObserver(() => sync('detail')).observe(md, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => sync('page')).observe(home, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => sync('dialog')).observe(ccDialog, { attributes: true, attributeFilter: ['open'] });
  ccDialog.addEventListener('close', () => sync('dialog'));
  // Panneau « Allergènes » (bouton de la barre du bas) : même historique que les autres boîtes
  const alDlg = document.getElementById('ccAlFilter');
  if (alDlg) {
    new MutationObserver(() => sync('al')).observe(alDlg, { attributes: true, attributeFilter: ['open'] });
    alDlg.addEventListener('close', () => sync('al'));
  }
  // Message d'accueil (créé par welcome.js)
  window.ccWatchWelcome = (d) => {
    new MutationObserver(() => sync('wl')).observe(d, { attributes: true, attributeFilter: ['open'] });
    d.addEventListener('close', () => sync('wl'));
  };
  // Boîte « Votre avis » (créée à la demande par feedback.js)
  window.ccWatchFeedback = (d) => {
    new MutationObserver(() => sync('fb')).observe(d, { attributes: true, attributeFilter: ['open'] });
    d.addEventListener('close', () => sync('fb'));
  };
  // Boîte « Boutique » : créée plus loin, on la branche sur le même historique
  window.ccWatchShopDialog = (dlg) => {
    new MutationObserver(() => sync('shop')).observe(dlg, { attributes: true, attributeFilter: ['open'] });
    dlg.addEventListener('close', () => sync('shop'));
  };
  // Bouton « retour » de la fiche : agit tout de suite, l'historique est resynchronisé ensuite
  window.ccBack = () => {
    if (!is.detail()) return;
    if (stack[stack.length - 1] === 'nav') {
      stack.pop();
      const prev = trail.pop();
      if (prev) baseShow(prev, true);
      goBack(1);
    } else closeDetail();
  };
  addEventListener('popstate', () => {
    if (skip > 0) {
      skip--;
      if (!skip) clearTimeout(skipTimer);
      return;
    }
    const type = stack.pop();
    if (!type) {
      // Une page ou une fiche restée ouverte sans entrée d'historique (ex. « Catégories » rouverte) : on la ferme.
      // Sinon rien à faire : sur l'accueil, « Retour » quitte simplement la page, comme sur n'importe quel site.
      if (is.detail()) shut.detail();
      else if (is.page()) shut.page();
      return;
    }
    if (type === 'nav') {
      const prev = trail.pop();
      if (prev) baseShow(prev, true);
      return;
    }
    if (type === 'sub') {
      window.ccReopenInfo();
      return;
    }
    if (type === 'cat') {
      // retour depuis la liste d'une catégorie choisie : on revient à la page « Catégories » (sans nouvelle entrée)
      if (!is.page()) window.ccNoPushPage = true;
      window.ccOpenCategories();
      return;
    }
    popping = true;
    try {
      shut[type]();
    } finally {
      was[type] = is[type]();
      popping = false;
    }
  });
})();
(function () {
  const goods = [
    {
      fr: 'Mug nomade',
      desc: 'Votre café partout.',
      price: '14,90 €',
      img: 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20180%20200%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22b%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23faf0df%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23dfc4a8%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22180%22%20height%3D%22200%22%20fill%3D%22url%28%23b%29%22%2F%3E%3Cellipse%20cx%3D%2290%22%20cy%3D%22165%22%20rx%3D%2258%22%20ry%3D%2212%22%20fill%3D%22%23c4a68b%22%20opacity%3D%22.55%22%2F%3E%3Crect%20x%3D%2252%22%20y%3D%2249%22%20width%3D%2276%22%20height%3D%22108%22%20rx%3D%2217%22%20fill%3D%22%23792039%22%2F%3E%3Crect%20x%3D%2247%22%20y%3D%2240%22%20width%3D%2286%22%20height%3D%2217%22%20rx%3D%226%22%20fill%3D%22%23482031%22%2F%3E%3Cpath%20d%3D%22M64%2067h52%22%20stroke%3D%22%23BE9455%22%20stroke-width%3D%222%22%2F%3E%3C%2Fsvg%3E',
    },
    {
      fr: 'Café en grains',
      desc: 'L’arôme à la maison.',
      price: '12,90 €',
      img: 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20180%20200%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22b%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23faf0df%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23dfc4a8%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22180%22%20height%3D%22200%22%20fill%3D%22url%28%23b%29%22%2F%3E%3Cellipse%20cx%3D%2290%22%20cy%3D%22165%22%20rx%3D%2258%22%20ry%3D%2212%22%20fill%3D%22%23c4a68b%22%20opacity%3D%22.55%22%2F%3E%3Cpath%20d%3D%22M52%2038h76l-5%20119H57z%22%20fill%3D%22%23792039%22%2F%3E%3Cpath%20d%3D%22M52%2048h76M57%20145h66%22%20stroke%3D%22%23BE9455%22%20stroke-width%3D%223%22%2F%3E%3Cellipse%20cx%3D%2290%22%20cy%3D%2299%22%20rx%3D%2219%22%20ry%3D%2225%22%20fill%3D%22%23BE9455%22%20transform%3D%22rotate%2835%2090%2099%29%22%2F%3E%3Cpath%20d%3D%22M79%20119q24-20%2022-40%22%20fill%3D%22none%22%20stroke%3D%22%23792039%22%20stroke-width%3D%223%22%2F%3E%3C%2Fsvg%3E',
    },
    {
      fr: 'Verre double paroi',
      desc: 'Une pause élégante.',
      price: '8,90 €',
      img: 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20180%20200%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22b%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23faf0df%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23dfc4a8%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22180%22%20height%3D%22200%22%20fill%3D%22url%28%23b%29%22%2F%3E%3Cellipse%20cx%3D%2290%22%20cy%3D%22165%22%20rx%3D%2258%22%20ry%3D%2212%22%20fill%3D%22%23c4a68b%22%20opacity%3D%22.55%22%2F%3E%3Cpath%20d%3D%22M49%2054h82l-9%2090q-32%2018-64%200z%22%20fill%3D%22%23fff8ec%22%20fill-opacity%3D%22.6%22%20stroke%3D%22%23a68b78%22%20stroke-width%3D%222%22%2F%3E%3Cpath%20d%3D%22M60%2082h60l-7%2053q-23%2012-46%200z%22%20fill%3D%22%23a66d46%22%2F%3E%3Cpath%20d%3D%22M59%2062l8%2073q23%2012%2046%200l8-73%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%223%22%2F%3E%3C%2Fsvg%3E',
    },
    {
      fr: 'Mug céramique',
      desc: 'Votre rituel quotidien.',
      price: '9,90 €',
      img: 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20180%20200%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22b%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23faf0df%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23dfc4a8%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22180%22%20height%3D%22200%22%20fill%3D%22url%28%23b%29%22%2F%3E%3Cellipse%20cx%3D%2290%22%20cy%3D%22165%22%20rx%3D%2258%22%20ry%3D%2212%22%20fill%3D%22%23c4a68b%22%20opacity%3D%22.55%22%2F%3E%3Cpath%20d%3D%22M121%2065q39-7%2032%2026t-32%2022%22%20fill%3D%22none%22%20stroke%3D%22%23792039%22%20stroke-width%3D%2212%22%2F%3E%3Crect%20x%3D%2243%22%20y%3D%2254%22%20width%3D%2285%22%20height%3D%2294%22%20rx%3D%2219%22%20fill%3D%22%23792039%22%2F%3E%3Cellipse%20cx%3D%2285%22%20cy%3D%2256%22%20rx%3D%2242%22%20ry%3D%229%22%20fill%3D%22%234d192c%22%2F%3E%3C%2Fsvg%3E',
    },
    {
      fr: 'Thermos',
      desc: 'Gardez votre café au chaud.',
      price: '19,90 €',
      img: 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20180%20200%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22b%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20stop-color%3D%22%23faf0df%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23dfc4a8%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22180%22%20height%3D%22200%22%20fill%3D%22url%28%23b%29%22%2F%3E%3Cellipse%20cx%3D%2290%22%20cy%3D%22165%22%20rx%3D%2258%22%20ry%3D%2212%22%20fill%3D%22%23c4a68b%22%20opacity%3D%22.55%22%2F%3E%3Crect%20x%3D%2265%22%20y%3D%2235%22%20width%3D%2250%22%20height%3D%2228%22%20rx%3D%228%22%20fill%3D%22%234d192c%22%2F%3E%3Crect%20x%3D%2255%22%20y%3D%2258%22%20width%3D%2270%22%20height%3D%22105%22%20rx%3D%2217%22%20fill%3D%22%23792039%22%2F%3E%3Cpath%20d%3D%22M65%2075h50%22%20stroke%3D%22%23BE9455%22%20stroke-width%3D%223%22%2F%3E%3C%2Fsvg%3E',
    },
  ];
  const shop = document.getElementById('ccBoutique');
  const dialog = document.createElement('dialog');
  dialog.className = 'cc-shop-dialog';
  dialog.setAttribute('aria-label', 'Détails de la boutique');
  document.body.append(dialog);
  if (window.ccWatchShopDialog) window.ccWatchShopDialog(dialog);
  function draw() {
    shop.innerHTML = `<header class="cc-shop-head"><small>L’UNIVERS CLUB CAFÉ</small><h2>La Boutique</h2><p>Prolongez l’expérience Club Café chez vous.</p><div class="cc-shop-indicators" role="group" aria-label="Pages de la boutique"></div></header><div class="cc-shop-track">${goods.map((g, i) => `<button type="button" class="cc-shop-card" data-shop="${i}" style="position:relative">${g.soldout ? '<span class="soldout-badge">Épuisé</span>' : ''}<img ${ccImgAttrsHtml(g.img)} alt="${g.fr}" loading="lazy" decoding="async"><span class="cc-shop-copy"><strong>${g.fr}</strong><small>${g.desc}</small><span class="cc-shop-price">${g.price}<i aria-hidden="true">↗</i></span></span></button>`).join('')}</div>${provisional ? '<p class="cc-shop-note">Illustrations et prix provisoires</p>' : ''}`;
    const track = shop.querySelector('.cc-shop-track'),
      dots = shop.querySelector('.cc-shop-indicators');
    let stops = [];
    function update() {
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      const pos = track.scrollLeft;
      let active = 0;
      stops.forEach((v, i) => {
        if (Math.abs(v - pos) < Math.abs(stops[active] - pos)) active = i;
      });
      Array.from(dots.children).forEach((b, i) => b.setAttribute('aria-current', String(i === active)));
    }
    function layout() {
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      if (!track.clientWidth) return;
      const cards = Array.from(track.children);
      const step = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth;
      const per = Math.max(1, Math.floor(track.clientWidth / step));
      stops = [0];
      for (let i = per; i < cards.length; i += per) {
        const v = Math.min(max, cards[i].offsetLeft - cards[0].offsetLeft);
        if (v - stops[stops.length - 1] > 2) stops.push(v);
      }
      if (max - stops[stops.length - 1] > 2) stops.push(max);
      dots.innerHTML = stops
        .map((v, i) => `<button type="button" aria-label="Page ${i + 1}" aria-current="false"></button>`)
        .join('');
      Array.from(dots.children).forEach(
        (b, i) =>
          (b.onclick = () =>
            track.scrollTo({
              left: stops[i],
              behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
            })),
      );
      update();
    }
    track.addEventListener('scroll', update, { passive: true });
    if (shop._dotObserver) shop._dotObserver.disconnect();
    if ('ResizeObserver' in window) {
      shop._dotObserver = new ResizeObserver(layout);
      shop._dotObserver.observe(track);
    } else window.addEventListener('resize', layout, { passive: true });
    layout();
  }
  let openedId = null;
  function openGood(g) {
    if (!g) return;
    openedId = g.id;
    dialog.innerHTML = `<button type="button" aria-label="Fermer">×</button>
      ${g.soldout ? '<span class="soldout-badge">Épuisé</span>' : ''}
      <img ${ccImgAttrsHtml(g.img, true)} alt="${g.fr}">
      <h2>${g.fr}</h2>
<strong>${g.price}</strong>
<p>${g.detail || g.desc}</p>
      ${provisional ? '<p>Illustration et prix provisoire.</p>' : ''}`;
    dialog.querySelector('button').onclick = () => dialog.close();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  window.ccOpenShopById = (id) => openGood(goods.find((g) => g.id === id));
  shop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-shop]');
    if (b) openGood(goods[Number(b.dataset.shop)]);
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  // Produits de la feuille « Boutique » (lue par sheet.js) ; sans feuille, les produits intégrés ci-dessus restent.
  let provisional = true; // vrai tant que les produits intégrés ci-dessus sont affichés (illustrations et prix d'exemple)
  const shopDefaults = goods.slice();
  const shopFallbackImg = goods[0].img;
  function useShop(list) {
    const next = Array.isArray(list)
      ? list.map((g) => ({
          id: g.id, soldout: g.soldout === true,
          fr: safe(g.fr || g.name || ''),
desc: safe(g.desc || ''),
detail: safe(g.detail || ''),
          price: safe(g.price || ''), img: safe(g.img || shopFallbackImg)
        }))
      : [];
    provisional = !next.length;
    goods.length = 0;
    Array.prototype.push.apply(goods, next.length ? next : shopDefaults);
  }
  window.ccSetShopGoods = (list) => {
    useShop(list);
    draw();
    if (dialog.open) {
      const updated = openedId && goods.find((g) => g.id === openedId);
      if (updated) openGood(updated);
      else dialog.close();
    }
  };
  if (window.ccShopData) useShop(window.ccShopData);
  draw();
})();

/* Copie des images sur l'appareil : quelques secondes après le chargement, on demande au service worker de télécharger
   les miniatures de TOUS les produits (≈ 3 Mo, une seule fois ; ensuite seules les nouvelles images sont téléchargées).
   Les rubriques jamais ouvertes s'affichent ainsi aussi hors ligne. Appelée aussi par sheet.js quand la feuille change. */
(() => {
  let timer = 0;
  function run() {
    try {
      if (!('serviceWorker' in navigator) || navigator.onLine === false) return;
      const c = navigator.connection;
      if (c && /(^|-)2g$/.test(c.effectiveType || '')) return; // connexion très lente : on ne télécharge pas tout d'un coup
      const urls = new Set();
      const add = (u) => {
        if (typeof u !== 'string' || !/^(\.\/)?images\/[^?#]+$/i.test(u)) return; // images du site seulement
        urls.add(new URL(ccThumb(u.replace(/^\.\//, '')), location.href).href);
      };
      add(CC_PLACEHOLDER);
      [...menuItems, ...items, ...offers].forEach((p) => {
        add(p.img);
        add(p.second);
      });
      (window.ccShopData || []).forEach((g) => add(g.img));
      navigator.serviceWorker.ready.then((reg) => reg.active && reg.active.postMessage({ type: 'precache', urls: [...urls], prune: true }));
    } catch (e) {
      /* facultatif : le site fonctionne sans */
    }
  }
  window.ccPrecacheImages = () => {
    clearTimeout(timer);
    timer = setTimeout(run, 3000);
  };
})();

// Offline shell, only on supported secure origins.
if (location.protocol !== 'file:' && 'serviceWorker' in navigator) {
  // true si un service worker contrôle déjà la page (donc pas la toute première installation)
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;

  const reloadWhenIdle = () => {
    if (reloaded) return;
    const tag = (document.activeElement || {}).tagName || '';
    const busy = document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(tag);
    if (busy) { setTimeout(reloadWhenIdle, 3000); return; }
    reloaded = true;
    location.reload();
  };

  // Une nouvelle version de sw.js vient d'être activée : on recharge la page une seule fois.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) reloadWhenIdle();
  });

  window.addEventListener('load', () =>
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        window.ccPrecacheImages();
        // À chaque retour dans l'application : on demande au navigateur s'il existe une nouvelle version.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      })
      .catch(() => {}),
  );
}
