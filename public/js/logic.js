// logic.js
// ---------------------------------------------------------------------------
// Čistá business logika RIPEZO – žádný DOM, žádná databáze.
// Funkce dostávají obyčejná data a vracejí výsledek, takže se snadno testují
// (viz tests/logic.test.js). Databázová vrstva (db.js) tyhle funkce jen volá.
// ---------------------------------------------------------------------------

/**
 * Vrátí sekvenci, která je „na řadě" v rotaci.
 *
 * Pravidla:
 *  - Sekvence se řadí podle pole `sortOrder` (vzestupně).
 *  - Když ještě nic nebylo odcvičeno (lastCompletedSequenceId je null)
 *    nebo naposledy odcvičená sekvence už neexistuje (byla smazaná),
 *    navrhne se první sekvence.
 *  - Jinak se navrhne sekvence hned za naposledy odcvičenou; po poslední
 *    se rotace vrací zpět na první (zabalení dokola).
 *
 * @param {Array<{id:number, sortOrder:number}>} sequences  Všechny sekvence.
 * @param {number|null} lastCompletedSequenceId  ID naposledy odcvičené sekvence.
 * @returns {object|null}  Objekt sekvence „na řadě", nebo null když žádné nejsou.
 */
export function nextSequence(sequences, lastCompletedSequenceId) {
  if (!sequences || sequences.length === 0) return null;

  // Seřadíme kopii podle sortOrder (při shodě podle id, ať je pořadí stabilní).
  const sorted = [...sequences].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.id - b.id
  );

  // Kde v seřazeném pořadí je naposledy odcvičená sekvence?
  const lastIndex = sorted.findIndex((s) => s.id === lastCompletedSequenceId);

  // Nic odcvičeno / smazaná sekvence → začínáme od první.
  if (lastIndex === -1) return sorted[0];

  // Následující sekvence, s návratem na začátek po poslední.
  return sorted[(lastIndex + 1) % sorted.length];
}

/**
 * Rozhodne, jestli má odcvičený trénink posunout rotaci na další sekvenci.
 *
 * Pravidla:
 *  - Dokončený trénink (status "completed") posune rotaci vždy.
 *  - Předčasně ukončený trénink ("ended_early") posune rotaci jen tehdy,
 *    když se stihla zapsat aspoň jedna série u aspoň jednoho cviku.
 *
 * @param {{status:string}} session  Session (stačí pole `status`).
 * @param {Array<{sets:Array}>} logs  Záznamy cviků v session (pole `sets`).
 * @returns {boolean}
 */
export function shouldAdvanceRotation(session, logs) {
  if (session.status === 'completed') return true;

  if (session.status === 'ended_early') {
    // Existuje aspoň jeden cvik s aspoň jednou sérií?
    return (logs || []).some((log) => log.sets && log.sets.length > 0);
  }

  return false;
}

/**
 * Spočítá souhrn jednoho odcvičeného cviku podle jeho typu měření.
 * Vrací čísla (ne text), aby se z nich daly snadno kreslit grafy.
 *
 * @param {{measurementType:string}} exercise  Provedený cvik (kvůli typu měření).
 * @param {{sets:Array}} log  Záznam cviku se sériemi.
 * @returns {{setCount:number, topWeight:number|null, totalVolume:number,
 *            totalReps:number, totalSeconds:number}}
 */
export function summarizeLog(exercise, log) {
  const sets = (log && log.sets) || [];
  const type = exercise ? exercise.measurementType : 'weight_reps';

  const summary = {
    setCount: sets.length,
    topWeight: null,
    totalVolume: 0,
    totalReps: 0,
    totalSeconds: 0,
  };

  if (type === 'weight_reps') {
    const weights = sets.map((s) => s.weight).filter((w) => w != null);
    summary.topWeight = weights.length ? Math.max(...weights) : null;
    summary.totalVolume = sets.reduce((sum, s) => sum + (s.weight || 0) * (s.reps || 0), 0);
    summary.totalReps = sets.reduce((sum, s) => sum + (s.reps || 0), 0);
  } else if (type === 'reps') {
    summary.totalReps = sets.reduce((sum, s) => sum + (s.reps || 0), 0);
  } else if (type === 'time') {
    summary.totalSeconds = sets.reduce((sum, s) => sum + (s.seconds || 0), 0);
  }

  return summary;
}

// ---------------------------------------------------------------------------
// Záloha dat (export/import)
// ---------------------------------------------------------------------------

// Které tabulky se zálohují.
const BACKUP_STORES = ['exercises', 'sequences', 'sessions', 'sessionLogs', 'settings'];

/**
 * Zabalí všechna data do objektu zálohy (s hlavičkou aplikace).
 * @param {object} data  { exercises, sequences, sessions, sessionLogs, settings }
 * @param {string|null} exportedAt  Časové razítko (dodává databázová vrstva).
 */
export function serializeBackup(data, exportedAt) {
  const out = { app: 'ripezo', schemaVersion: 1, exportedAt: exportedAt || null, data: {} };
  for (const store of BACKUP_STORES) {
    out.data[store] = data[store] || [];
  }
  return out;
}

/**
 * Zkontroluje a rozbalí zálohu. Vyhodí chybu, když soubor není platná záloha RIPEZO.
 * @param {string|object} json  Text zálohy (nebo už rozparsovaný objekt).
 * @returns {object}  { exercises, sequences, sessions, sessionLogs, settings }
 */
export function parseBackup(json) {
  let obj;
  try {
    obj = typeof json === 'string' ? JSON.parse(json) : json;
  } catch {
    throw new Error('Soubor není platný JSON.');
  }

  if (!obj || obj.app !== 'ripezo' || !obj.data) {
    throw new Error('Tohle nevypadá jako záloha RIPEZO.');
  }

  const result = {};
  for (const store of BACKUP_STORES) {
    const value = obj.data[store];
    if (value != null && !Array.isArray(value)) {
      throw new Error(`Poškozená záloha: „${store}" není seznam.`);
    }
    result[store] = value || [];
  }
  return result;
}
