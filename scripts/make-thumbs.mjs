// Club Café — génère les miniatures images/thumbs/*.webp (640 px de large) à partir de images/*.webp.
// Usage : npm i --no-save sharp && node scripts/make-thumbs.mjs
// Les cartes du site chargent la miniature (≈ 15-20 Ko) ; la fiche produit garde l'image d'origine.
// Si une miniature manque, le site charge automatiquement l'original : rien ne casse, c'est seulement plus lourd.
// Le script ne régénère que les miniatures absentes ou plus anciennes que l'original, et supprime celles dont l'original a disparu.
import { readdirSync, statSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const { default: sharp } = await import('sharp');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'images');
const out = path.join(src, 'thumbs');
const WIDTH = 640, QUALITY = 75;

mkdirSync(out, { recursive: true });
const originals = readdirSync(src).filter(f => /\.webp$/i.test(f));
let made = 0, kept = 0, removed = 0;

for (const f of originals) {
  const from = path.join(src, f), to = path.join(out, f);
  if (existsSync(to) && statSync(to).mtimeMs >= statSync(from).mtimeMs) { kept++; continue; }
  await sharp(from).rotate().resize({ width: WIDTH, withoutEnlargement: true }).webp({ quality: QUALITY, effort: 4 }).toFile(to);
  made++;
}
for (const f of readdirSync(out)) {
  if (!originals.includes(f)) { unlinkSync(path.join(out, f)); removed++; }
}
console.log(`miniatures : ${made} créées, ${kept} à jour, ${removed} supprimées`);
