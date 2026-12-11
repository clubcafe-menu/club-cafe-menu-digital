/**
 * Club Café — réception des messages clients (Réclamation / Suggestion).
 *
 * Installation (une seule fois) :
 *  1. Créez un NOUVEAU Google Sheet privé, par exemple « Club Café – Messages » (pas celui du menu).
 *  2. Dans ce Sheet : Extensions > Apps Script. Supprimez le code existant et collez tout ce fichier.
 *  3. (Facultatif) Mettez votre adresse dans OWNER_EMAIL pour recevoir un e-mail à chaque message.
 *  4. Déployer > Nouveau déploiement > type « Application Web » :
 *       Exécuter en tant que : Moi        Qui a accès : Tout le monde
 *     Autorisez l'accès quand Google le demande, puis copiez l'URL « …/exec ».
 *  5. Collez cette URL dans js/feedback.js à la ligne FEEDBACK_URL.
 *
 * Chaque message ajoute une ligne dans l'onglet « Messages » et envoie un e-mail à OWNER_EMAIL.
 * Ne publiez JAMAIS cet onglet sur le web : il contient les messages de vos clients.
 */
const OWNER_EMAIL = ''; // facultatif : laissez vide pour ne PAS recevoir d'e-mail (les messages restent dans le Sheet)
const SHEET_NAME = 'Messages';
const MAX_PER_MINUTE = 10; // protection globale contre l'inondation

function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p.website) return ok_(); // champ piège rempli = robot : on ignore sans rien dire

  const message = clean_(p.message, 1000);
  if (message.length < 3) return ok_();
  const type = p.type === 'Suggestion' ? 'Suggestion' : 'Réclamation';
  const name = clean_(p.name, 80);
  const visit = clean_(p.visit, 80);

  // limite globale : au plus MAX_PER_MINUTE messages par minute, toutes personnes confondues
  const cache = CacheService.getScriptCache();
  const key = 'n' + Math.floor(Date.now() / 60000);
  const count = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(count), 120);
  if (count > MAX_PER_MINUTE) return ok_();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) {
      sh.appendRow(['Date', 'Type', 'Message', 'Nom', 'Visite', 'Statut']);
      sh.setFrozenRows(1);
    }
    sh.appendRow([new Date(), type, cell_(message), cell_(name), cell_(visit), 'Nouveau']);
  } finally {
    lock.releaseLock();
  }

  if (OWNER_EMAIL) try {
    MailApp.sendEmail({
      to: OWNER_EMAIL,
      subject: '[Club Café] ' + type + (name ? ' – ' + name : ''),
      body: type + (name ? ' de ' + name : '') + (visit ? '\nVisite : ' + visit : '') + '\n\n' + message,
    });
  } catch (err) {
    // l'e-mail est un plus : le message reste enregistré dans le Sheet
  }
  return ok_();
}

function doGet() {
  return ContentService.createTextOutput('Club Café — messages : service actif');
}

function clean_(v, max) {
  return String(v || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}
// empêche l'injection de formule dans le Sheet (=, +, -, @ en début de cellule)
function cell_(s) {
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function ok_() {
  return ContentService.createTextOutput('ok');
}
