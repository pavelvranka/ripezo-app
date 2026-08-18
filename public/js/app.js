// app.js
// Vstupní bod appky: propojí databázi, motiv, router a jednotlivé obrazovky.

import { db } from './db.js';
import { getTheme, applyTheme } from './theme.js';
import { route, setNotFound, startRouter, currentPath, navigate } from './router.js';

import { renderWorkout } from './screens/workout.js';
import { renderExercises } from './screens/exercises.js';
import { renderSequences } from './screens/sequences.js';
import { renderHistory } from './screens/history.js';
import { renderSettings } from './screens/settings.js';
import { initPwa } from './pwa.js';

// 1) Motiv – aplikujeme uloženou volbu (inline skript v <head> už řešil první problesknutí).
applyTheme(getTheme());

// 2) Otevřeme databázi (aby vznikla v telefonu a šla vidět v DevTools).
db.open()
  .then(() => console.log('RIPEZO: databáze připravena.'))
  .catch((err) => console.error('RIPEZO: databázi se nepodařilo otevřít:', err));

// 3) Zaregistrujeme obrazovky na jednotlivé cesty.
route('/', renderWorkout); // výchozí obrazovka = Trénink
route('/workout', renderWorkout);
route('/exercises', renderExercises);
route('/sequences', renderSequences);
route('/history', renderHistory);
route('/settings', renderSettings);
setNotFound(renderWorkout);

// 4) Zvýraznění aktivní záložky ve spodní navigaci.
function updateActiveNav() {
  const path = currentPath();
  document.querySelectorAll('.nav-item').forEach((item) => {
    item.classList.toggle('active', item.dataset.path === path);
  });
}
window.addEventListener('hashchange', updateActiveNav);

// 5) Když appku otevřeme bez #cesty, přesměrujeme na /workout (ať je hned aktivní záložka).
if (!location.hash) navigate('/workout');

// 6) Start.
startRouter();
updateActiveNav();

// 7) PWA: offline (service worker), trvalé úložiště, iOS nápověda.
initPwa();
