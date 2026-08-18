// exercise-meta.js
// Sdílené věci okolo cviků: typy měření a odkaz na YouTube.
// Používá se ve více obrazovkách (knihovna cviků, průběh tréninku, historie).

/** Nabídka typů měření cviku (pro formulář). */
export const MEASUREMENT_TYPES = [
  { value: 'weight_reps', label: 'Váha + opakování', hint: 'stroje, činky' },
  { value: 'reps', label: 'Jen opakování', hint: 'kliky, shyby' },
  { value: 'time', label: 'Čas', hint: 'plank, chůze na pásu' },
];

/** Krátký lidský popisek typu měření daného cviku (do seznamu, do detailu). */
export function measurementLabel(exercise) {
  switch (exercise.measurementType) {
    case 'weight_reps':
      return 'Váha + opakování';
    case 'reps':
      return 'Opakování';
    case 'time':
      return `Čas (${exercise.timeUnit || 's'})`;
    default:
      return '';
  }
}

/** Odkaz na vyhledávání techniky provedení cviku na YouTube. */
export function youtubeSearchUrl(name) {
  const query = encodeURIComponent(`${name} správné provedení technika`);
  return `https://www.youtube.com/results?search_query=${query}`;
}

/** Číslo pro zobrazení s desetinnou čárkou (např. 82.5 -> "82,5"). */
export function formatNum(n) {
  if (n == null) return '';
  return String(n).replace('.', ',');
}

/** Čas v sekundách na čitelný tvar: 45 -> "45 s", 105 -> "1 min 45 s", 120 -> "2 min". */
export function formatDuration(seconds) {
  if (seconds == null) return '';
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s === 0 ? `${m} min` : `${m} min ${s} s`;
}
