// Club Café — génère js/snapshot.js à partir des feuilles Google Sheets publiées.
// Usage : node scripts/sync-sheet.mjs
// Test hors ligne : SHEET_PRODUITS_FILE=... SHEET_CATEGORIES_FILE=... node scripts/sync-sheet.mjs
// La logique de lecture est partagée avec le site : js/sheet-core.js.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URLS = {
  produits: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTSIcWkmBcw6NNsN4vkCOmgs7ee9fmEU9_r9AY0yCgqxejdj0EJNlfhBpFtjGYfbcvMTNdsylcu_ZX6/pub?gid=8411535&single=true&output=csv',
  categories: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQBd2mUxxCC_VChbaHDBViUdAn0jR6E2jB1h9_cuUD48LzwoAmqEJplobTNf5BXaMxkyOEJU1wW8XST/pub?gid=746672387&single=true&output=csv'
};

// photo + productFallbacks viennent de data.js (images de secours)
const ctx = vm.createContext({});
const { photo, productFallbacks } = vm.runInContext(
  readFileSync(path.join(root, 'js/data.js'), 'utf8') + '\n;({ photo, productFallbacks })', ctx);

async function load(envFile, url) {
  if (process.env[envFile]) return readFileSync(process.env[envFile], 'utf8');
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' : ' + url);
  return res.text();
}

// La logique de lecture vit dans js/sheet-core.js (partagée avec le site).
const core = {};
vm.runInContext(readFileSync(path.join(root, 'js/sheet-core.js'), 'utf8'), ctx);
Object.assign(core, ctx.CCSheetCore);
const { readCategories } = core;
const readProducts = (csv) => core.readProducts(csv, { photo, productFallbacks });

const [prodCsv, catCsv] = await Promise.all([
  load('SHEET_PRODUITS_FILE', URLS.produits),
  load('SHEET_CATEGORIES_FILE', URLS.categories)
]);
const data = readProducts(prodCsv);
let cats = readCategories(catCsv);
const known = new Set(cats.map(c => c.id));
for (const p of [...data.menuItems, ...data.offers, ...data.items]) {
  if (!known.has(p.cat)) { known.add(p.cat); cats.push({ id: p.cat, name: p.cat, icon: '' }); }
}
if (!cats.length) throw new Error('aucune catégorie');

const out = '// Fichier généré par scripts/sync-sheet.mjs — ne pas modifier à la main.\n' +
  'window.CC_SNAPSHOT = ' + JSON.stringify({ cats, ...data }).replace(/</g, '\\u003c') + ';\n';
const file = path.join(root, 'js/snapshot.js');
let old = '';
try { old = readFileSync(file, 'utf8'); } catch {}
if (old !== out) { writeFileSync(file, out); console.log('js/snapshot.js mis à jour'); }
else console.log('aucun changement');
