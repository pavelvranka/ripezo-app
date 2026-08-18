// info.js
// Okénko s informacemi o cviku: slovní popis techniky (hlavní),
// odkaz na uložené video (doplněk) a hledání na YouTube.

import { el } from './ui.js';
import { youtubeSearchUrl } from './exercise-meta.js';

/** Otevře modální okénko s informacemi o cviku. */
export function openExerciseInfo(exercise) {
  if (!exercise) return;
  const name = exercise.name || 'Cvik';

  const body = [];
  // Hlavní: slovní popis techniky.
  if (exercise.note) {
    body.push(el('p', { class: 'info-note', text: exercise.note }));
  } else {
    body.push(el('p', { class: 'muted', text: 'U tohoto cviku není uložený popis.' }));
  }

  // Doplněk: odkazy na video.
  const links = [];
  if (exercise.videoUrl) {
    links.push(
      el('a', { class: 'info-link', href: exercise.videoUrl, target: '_blank', rel: 'noopener' }, '▶ Přehrát video')
    );
  }
  links.push(
    el('a', { class: 'info-link', href: youtubeSearchUrl(name), target: '_blank', rel: 'noopener' }, '🔎 Hledat na YouTube')
  );
  body.push(el('div', { class: 'info-links' }, links));

  // Překrytí – klik mimo okno ho zavře.
  const overlay = el(
    'div',
    {
      class: 'modal-overlay',
      onClick: (e) => {
        if (e.target === overlay) overlay.remove();
      },
    },
    [
      el('div', { class: 'modal' }, [
        el('div', { class: 'row-between' }, [
          el('h3', { text: name }),
          el('button', { class: 'mini-btn', title: 'Zavřít', onClick: () => overlay.remove() }, '✕'),
        ]),
        ...body,
      ]),
    ]
  );

  document.body.appendChild(overlay);
}
