# club-cafe-menu-digital
## Tailles et prix — configuration Google Sheets
Ajouter deux colonnes facultatives à la feuille Produits : `price_m` (taille Moyen) et `price_l` (taille Grand). Formats acceptés : `4,10`, `4.10` ou `4,10 €`. Si une seule colonne est remplie, un seul bouton de taille s'affiche ; si les deux sont vides, aucun choix de taille n'est proposé. Le prix affiché sur la carte reste celui de la colonne `price`.
Offres : toutes les offres de la feuille sont considérées comme réelles. Seules les offres d'exemple de `js/data.js` (badge « OFFRE EXEMPLE », utilisées hors ligne) sont marquées « démonstration ». La colonne `official` = oui affiche « Offre officielle · Prix en café » ; sinon « Prix à confirmer en café ».
## Allergènes — configuration Google Sheets
Ajouter quatre colonnes à la feuille Produits : `allergens`, `traces`, `allergens_verified`, `allergens_updated`.
Utiliser les identifiants séparés par des virgules : gluten, crustaces, oeufs, poissons, arachides, soja, lait, fruits-a-coque, celeri, moutarde, sesame, sulfites, lupin, mollusques.
Utiliser `aucun` uniquement si l'absence déclarée a été vérifiée. Une cellule vide signifie information inconnue. Après contrôle des fiches fournisseurs, recettes et risques de traces, saisir TRUE et la date ISO (AAAA-MM-JJ). Ne pas valider une formule ou un produit à options sans contrôler toutes les variantes. Les sulfites sont à déclarer selon le seuil réglementaire applicable. Conserver les fiches détaillées (notamment céréales et fruits à coque concernés) à disposition du personnel. Les données non vérifiées sont exclues des résultats filtrés. Les informations mises en cache peuvent être anciennes : confirmer auprès du personnel. Le tableau est accessible depuis l'accueil et Infos. Le filtre agit sur le tableau, pas sur la carte principale. La date de vérification doit être une date réelle, non future ; au-delà de 180 jours (constante `CC_AL_MAX_AGE_DAYS` dans `js/allergens.js`), la fiche repasse automatiquement « À vérifier ». `allergens_verified` n'est accepté que sous forme booléenne (TRUE/oui/1… dans la feuille, converti par `sheet.js` et `sync-sheet.mjs`).

## Architecture — lecture du Google Sheet
La logique CSV → produits/catégories est dans **`js/sheet-core.js`** (une seule copie). Elle est utilisée par le site (`js/sheet.js`) et par `scripts/sync-sheet.mjs`. Pour changer une colonne ou une règle de nettoyage, modifier uniquement `sheet-core.js`.

## Images — miniatures
Les cartes de la carte, la bande « À découvrir », la boutique et les suggestions chargent `images/thumbs/X.webp` (640 px, ≈ 15-20 Ko) au lieu de `images/X.webp` ; la fiche produit garde l'image d'origine. Les miniatures sont générées par **`scripts/make-thumbs.mjs`** (`npm i --no-save sharp && node scripts/make-thumbs.mjs`) et, sur GitHub, automatiquement par le workflow `thumbs.yml` dès qu'un fichier `images/*.webp` est ajouté ou modifié. Si une miniature manque, le site charge l'original (plus lourd, mais rien ne casse). Seuls les fichiers `images/*.webp` ont une miniature (pas les `.jpg` / `.png`). Une miniature est régénérée quand l'image d'origine change réellement (empreinte SHA-1 dans `images/thumbs/manifest.json`, à laisser dans le dépôt) : on peut donc remplacer une photo en gardant le même nom.

## Données de secours
`js/data.js` ne contient plus de produits de démonstration : les produits viennent de `js/snapshot.js` (généré par `scripts/sync-sheet.mjs`), puis de Google Sheets. Si ni l'un ni l'autre n'est disponible (première visite, hors ligne, fichier introuvable), la carte affiche « La carte est momentanément indisponible ».

## Hors ligne et images
- Les fichiers du site (HTML, JS, CSS) : réseau d'abord, copie gardée si la connexion est coupée (`sw.js`, cache `club-cafe-vNN` : changer le numéro à chaque grosse mise à jour).
- Les images ont leur propre cache (`club-cafe-img-v1`) : la copie de l'appareil s'affiche tout de suite, même sans réseau, puis est rafraîchie en arrière-plan à chaque visite en ligne (une image remplacée apparaît à la visite suivante). Ce cache n'est pas vidé quand on change le numéro de `club-cafe-vNN`.
- Quelques secondes après le chargement, le site télécharge en arrière-plan les miniatures de tous les produits (≈ 3 Mo, une seule fois) : toutes les rubriques s'affichent alors hors ligne. Seule une connexion très lente (2G) saute cette étape.
- Image absente ou impossible à charger : miniature → original → `images/placeholder.svg` (dessin local aux couleurs du café, mis en cache avec le site). Plus aucune photo externe (Unsplash) n'est utilisée ; `photo` / `productFallbacks` de `js/data.js` pointent vers ce fichier.

## Quand la feuille Google Sheets change
- **Produit supprimé** : il disparaît dès que la feuille est relue (à chaque ouverture en ligne, après ~1 s). Ses photos sont supprimées de l'appareil à la visite suivante (nettoyage du cache `club-cafe-img-v1`).
- **Produit ajouté** : il apparaît de la même façon. Sa photo doit être un fichier de `images/` (envoyé dans le dépôt GitHub) : les liens externes (`https://…`) s'affichent en ligne mais ne sont pas gardés hors ligne. Tant que la miniature n'est pas générée (workflow `thumbs.yml`, ~1 min), le site utilise l'original ; si le fichier est absent, il affiche `images/placeholder.svg`.
- **Photo changée** : soit un autre nom de fichier dans la colonne `img` (effet immédiat), soit le même nom avec une nouvelle image (la copie de l'appareil s'affiche d'abord, la nouvelle à la visite suivante).
- **Google Sheets inaccessible ou en erreur** : le site garde la dernière version reçue (mémorisée sur l'appareil) et ne supprime aucune image.
- `js/snapshot.js` (copie du menu pour les toutes premières visites) est mise à jour automatiquement toutes les 30 minutes par `sync-sheet.yml`.
