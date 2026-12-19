// Club Café — génère les miniatures images/thumbs/*.webp (640 px de large) à partir de images/*.webp.
// Usage : npm i --no-save sharp && node scripts/make-thumbs.mjs
// Les cartes du site chargent la miniature (≈ 15-20 Ko) ; la fiche produit garde l'image d'origine.
// Si une miniature manque, le site charge automatiquement l'original : rien ne casse, c'est seulement plus lourd.
// Une miniature est régénérée quand elle manque OU quand le CONTENU de l'original a changé (empreinte SHA-1 gardée dans
// images/thumbs/manifest.json) : remplacer une photo en gardant le même nom met donc bien la miniature à jour.
// (La date des fichiers ne sert pas : après un « git checkout » tous les fichiers ont la même date.)
// Les miniatures dont l'original a disparu sont supprimées.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const { default: sharp } = await import('sharp');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'images');
const out = path.join(src, 'thumbs');
const MANIFEST = path.join(out, 'manifest.json');
const WIDTH = 640, QUALITY = 75;
const SETTINGS = `w${WIDTH}-q${QUALITY}`; // si on change la taille ou la qualité, tout est régénéré

mkdirSync(out, { recursive: true });
let old = {};
try { old = JSON.parse(readFileSync(MANIFEST, 'utf8')); } catch { /* premier passage */ }
const known = old.settings === SETTINGS && old.files ? old.files : {};

const originals = readdirSync(src).filter(f => /\.webp$/i.test(f)).sort();
const files = {};
let made = 0, kept = 0, removed = 0;

for (const f of originals) {
  const from = path.join(src, f), to = path.join(out, f);
  const hash = createHash('sha1').update(readFileSync(from)).digest('hex');
  files[f] = hash;
  if (existsSync(to) && known[f] === hash) { kept++; continue; }
  await sharp(from).rotate().resize({ width: WIDTH, withoutEnlargement: true }).webp({ quality: QUALITY, effort: 4 }).toFile(to);
  made++;
}
for (const f of readdirSync(out)) {
  if (f !== 'manifest.json' && !originals.includes(f)) { unlinkSync(path.join(out, f)); removed++; }
}
const manifest = JSON.stringify({ settings: SETTINGS, files }, null, 1) + '\n';
let current = '';
try { current = readFileSync(MANIFEST, 'utf8'); } catch { /* absent */ }
if (current !== manifest) writeFileSync(MANIFEST, manifest);
console.log(`miniatures : ${made} créées ou mises à jour, ${kept} inchangées, ${removed} supprimées`);
