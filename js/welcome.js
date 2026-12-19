// Club Café — message d'accueil
(() => {
  'use strict';

  const STORAGE_KEY = 'ccWelcomeLastSeen';
  const DURATION = 24 * 60 * 60 * 1000;

  let lastSeen = 0;
  let dialog = null;
  let awaitingClose = false;

  function rememberSeen() {
    lastSeen = Date.now();

    try {
      localStorage.setItem(STORAGE_KEY, String(lastSeen));
    } catch (e) {
      /* ignore */
    }
  }

  function createWelcome() {
    const dialog = document.createElement('dialog');

    dialog.id = 'ccWelcomeDialog';
    dialog.className = 'cc-welcome-dialog';
    dialog.setAttribute('aria-labelledby', 'ccWelcomeTitle');

    dialog.innerHTML = `
      <button id="ccWelcomeClose"
        class="cc-welcome-close"
        type="button"
        aria-label="Fermer">×</button>

      <img class="cc-welcome-logo"
        src="images/logo.png"
        alt="Club Café"
        width="885"
        height="328">

      <h2 id="ccWelcomeTitle">
        Le plaisir se partage
      </h2>

      <div class="cc-welcome-clock" aria-hidden="true">
        <span></span>

        <svg viewBox="0 0 48 48" fill="none">
          <circle cx="24" cy="24" r="20"
            stroke="currentColor"
            stroke-width="2.5"/>

          <path d="M24 12V24L32 30"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"/>
        </svg>

        <span></span>
      </div>

      <p class="cc-welcome-intro">
        Afin de permettre à chacun de profiter d’un agréable moment chez Club Café, le temps d’occupation des tables est limité à :
      </p>

      <div class="cc-welcome-duration">
        <strong>30</strong> <span>minutes</span>
      </div>

      <p class="cc-welcome-period">
        En période de forte affluence.
      </p>

      <p class="cc-welcome-note">
        En dehors de ces périodes, nous vous invitons à libérer votre table une fois votre consommation terminée, afin d’en faire profiter d’autres clients.
      </p>

      <p class="cc-welcome-thanks">
        Merci pour votre compréhension<br>et votre bienveillance.
      </p>

      <button id="ccWelcomeConfirm"
        class="cc-welcome-confirm"
        type="button">
        Accéder au menu
        <span aria-hidden="true">›</span>
      </button>`;

    document.body.append(dialog);

    if (window.ccWatchWelcome) {
      window.ccWatchWelcome(dialog);
    }

    const unlock = () => {
      document.documentElement.classList.remove(
        'cc-welcome-locked'
      );
    };

    function closeWelcome() {
      rememberSeen();

      if (dialog.open) {
        dialog.close();
      }
    }

    dialog.querySelector('#ccWelcomeClose')
      .addEventListener('click', closeWelcome);

    dialog.querySelector('#ccWelcomeConfirm')
      .addEventListener('click', closeWelcome);

    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeWelcome();
    });

    dialog.addEventListener('close', () => {
      rememberSeen();
      unlock();
      awaitingClose = false;
    });

    dialog.tabIndex = -1;

    return dialog;
  }

  function checkWelcome() {
    if (
      document.visibilityState === 'hidden' ||
      awaitingClose ||
      (dialog && dialog.open)
    ) {
      return;
    }

    try {
      lastSeen = Math.max(
        lastSeen,
        Number(localStorage.getItem(STORAGE_KEY)) || 0
      );
    } catch (e) {
      /* stockage indisponible */
    }

    if (Date.now() - lastSeen < DURATION) {
      return;
    }

    if (!dialog) {
      dialog = createWelcome();
    }

    dialog.showModal();
    awaitingClose = true;

    dialog.focus({ preventScroll: true });

    document.documentElement.classList.add(
      'cc-welcome-locked'
    );
  }

  document.addEventListener(
    'visibilitychange',
    checkWelcome
  );

  window.addEventListener(
    'pageshow',
    checkWelcome
  );

  window.addEventListener(
    'focus',
    checkWelcome
  );

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      checkWelcome,
      { once: true }
    );
  } else {
    checkWelcome();
  }
})();
