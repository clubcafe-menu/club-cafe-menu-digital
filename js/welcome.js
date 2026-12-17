// Club Café — message d'accueil (temps d'occupation des tables), affiché au plus une fois toutes les 24 h.
(() => {
  'use strict';
  const STORAGE_KEY = 'ccWelcomeLastSeen';
  const DURATION = 24 * 60 * 60 * 1000;

  let lastSeen = 0;
  try { lastSeen = Number(localStorage.getItem(STORAGE_KEY)) || 0; } catch (e) { /* stockage indisponible */ }
  if (Date.now() - lastSeen < DURATION) return;

  const dialog = document.createElement('dialog');
  dialog.id = 'ccWelcomeDialog';
  dialog.className = 'cc-welcome-dialog';
  dialog.setAttribute('aria-labelledby', 'ccWelcomeTitle');
  dialog.innerHTML = `
    <button id="ccWelcomeClose" class="cc-welcome-close" type="button" aria-label="Fermer">×</button>
    <img class="cc-welcome-logo" src="images/logo.png" alt="Club Café" width="885" height="328">
    <h2 id="ccWelcomeTitle">Le plaisir se partage</h2>
    <div class="cc-welcome-clock" aria-hidden="true"><span></span><svg viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="20" stroke="currentColor" stroke-width="2.5"/><path d="M24 12V24L32 30" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg><span></span></div>
    <p class="cc-welcome-intro">Pour permettre à chacun de profiter d’un agréable moment chez Club Café, le temps d’occupation des tables est limité à</p>
    <div class="cc-welcome-duration"><strong>30</strong> <span>minutes</span></div>
    <p class="cc-welcome-period">En période de forte affluence.</p>
    <p class="cc-welcome-note">En dehors de ces périodes, merci de limiter raisonnablement votre temps de présence et de libérer votre table après votre consommation.</p>
    <p class="cc-welcome-thanks">Merci pour votre compréhension<br>et votre bienveillance.</p>
    <button id="ccWelcomeConfirm" class="cc-welcome-confirm" type="button">Compris, accéder au menu <span aria-hidden="true">›</span></button>`;
  document.body.append(dialog);
  if (window.ccWatchWelcome) window.ccWatchWelcome(dialog);

  const unlock = () => document.documentElement.classList.remove('cc-welcome-locked');
  function closeWelcome() {
    try { localStorage.setItem(STORAGE_KEY, String(Date.now())); } catch (e) { /* ignore */ }
    if (dialog.open) dialog.close();
  }
  dialog.querySelector('#ccWelcomeClose').addEventListener('click', closeWelcome);
  dialog.querySelector('#ccWelcomeConfirm').addEventListener('click', closeWelcome);
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeWelcome(); });
  dialog.addEventListener('close', () => {
    // fermé par le bouton « retour » : on mémorise aussi la lecture
    try { localStorage.setItem(STORAGE_KEY, String(Date.now())); } catch (e) { /* ignore */ }
    unlock();
  });

  dialog.tabIndex = -1;
  dialog.showModal();
  dialog.focus({ preventScroll: true }); // évite l'anneau de focus sur le bouton ×
  document.documentElement.classList.add('cc-welcome-locked');
})();
