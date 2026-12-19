// Club Café — données de base du site.
// Les produits viennent de js/snapshot.js (généré par scripts/sync-sheet.mjs) puis de Google Sheets (js/sheet.js) :
// les tableaux ci-dessous restent vides jusque-là et sont remplis par sheet.js avant l'affichage.
// `photo` et `productFallbacks` : image de remplacement d'un produit sans photo (lue par js/sheet-core.js et scripts/sync-sheet.mjs).
// C'est un fichier local (mis en cache avec le site) : plus aucune photo externe.
const cats=[{id:'menus',name:'Les menus',icon:'📋'},{id:'offres',name:'Les offres',icon:'🏷️'},{id:'cafes',name:'Cafés',icon:'☕'},{id:'gourmands',name:'Gourmands',icon:'🍫'},{id:'froids',name:'Boissons fraîches',icon:'🧊'},{id:'matin',name:'Petit-déjeuner',icon:'🥐'},{id:'sales',name:'Salé',icon:'🥪'},{id:'desserts',name:'Desserts',icon:'🍪'}];
const photo = { capp: 'images/placeholder.svg' };
const productFallbacks = {};
const items = [], menuItems = [], offers = [];
