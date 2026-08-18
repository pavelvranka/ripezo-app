// pwa.js
// Věci okolo instalovatelnosti: registrace service workeru (offline),
// žádost o trvalé úložiště a nenápadná iOS nápověda na přidání na plochu.

import { el } from './ui.js';

export function initPwa() {
  registerServiceWorker();
  requestPersistentStorage();
  maybeShowIosHint();
}

/** Zaregistruje service worker (obsluhuje offline režim). */
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('service-worker.js')
      .catch((err) => console.warn('RIPEZO: service worker se nepodařilo zaregistrovat:', err));
  });
}

/**
 * Požádá o trvalé úložiště, aby systém appce nesmazal data po delší nečinnosti.
 * (Prohlížeč o to může, ale nemusí vyhovět.)
 */
async function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const already = await navigator.storage.persisted();
      if (!already) await navigator.storage.persist();
    }
  } catch {
    /* ticho – není to kritické */
  }
}

/**
 * Na iOS (Safari) není automatická výzva k instalaci, tak zobrazíme
 * jednorázovou nápovědu. Dá se zavřít a víc se neukáže.
 */
function maybeShowIosHint() {
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone =
    window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  const dismissed = localStorage.getItem('ripezo-ios-hint') === '1';

  if (!isIos || isStandalone || dismissed) return;

  const bar = el('div', { class: 'ios-hint' }, [
    el('span', { text: 'Přidej RIPEZO na plochu: klepni na „Sdílet" a pak „Přidat na plochu".' }),
    el(
      'button',
      {
        class: 'text-btn',
        onClick: () => {
          localStorage.setItem('ripezo-ios-hint', '1');
          bar.remove();
        },
      },
      'OK'
    ),
  ]);
  document.body.appendChild(bar);
}
