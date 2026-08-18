// db.js
// Databáze v telefonu (IndexedDB přes Dexie). Všechna osobní data zůstávají
// jen v zařízení. Dexie je načtený globálně z dexie.min.js (jako "Dexie").

import { nextSequence, shouldAdvanceRotation } from './logic.js';

// Vytvoření databáze a schématu.
// Zápis 'schéma': za dvojtečkou jsou INDEXOVANÁ pole (podle kterých umíme rychle hledat).
// Ostatní pole objektu se ukládají taky, jen bez indexu.
export const db = new Dexie('TreninkDB');

db.version(1).stores({
  exercises: '++id, name',
  sequences: '++id, sortOrder',
  sessions: '++id, date, sequenceId',
  sessionLogs: '++id, sessionId, performedExerciseId',
  settings: 'key', // key/value úložiště (rotace, jednotky, atd.)
});

// ---------- Nastavení (key/value) ----------

/** Přečte hodnotu z nastavení, nebo vrátí fallback, když klíč neexistuje. */
export async function getSetting(key, fallback = null) {
  const row = await db.settings.get(key);
  return row ? row.value : fallback;
}

/** Uloží hodnotu do nastavení. */
export async function setSetting(key, value) {
  await db.settings.put({ key, value });
}

// ---------- Cviky (knihovna) ----------

/** Všechny cviky seřazené podle názvu. */
export function listExercises() {
  return db.exercises.orderBy('name').toArray();
}

/** Jeden cvik podle ID. */
export function getExercise(id) {
  return db.exercises.get(id);
}

/** Připraví „čistý" objekt cviku z formulářových dat (společné pro add i update). */
function exerciseFromForm(data) {
  return {
    name: data.name.trim(),
    measurementType: data.measurementType, // "weight_reps" | "reps" | "time"
    timeUnit: data.measurementType === 'time' ? data.timeUnit : null, // "s" | "min"
    note: data.note && data.note.trim() ? data.note.trim() : null,
    videoUrl: data.videoUrl && data.videoUrl.trim() ? data.videoUrl.trim() : null,
    alternativeExerciseIds: data.alternativeExerciseIds || [],
  };
}

/** Přidá nový cvik, vrátí jeho ID. */
export function addExercise(data) {
  return db.exercises.add({
    ...exerciseFromForm(data),
    createdAt: new Date().toISOString(),
  });
}

/** Upraví existující cvik. */
export function updateExercise(id, data) {
  return db.exercises.update(id, exerciseFromForm(data));
}

/**
 * Smaže cvik a uklidí odkazy na něj:
 *  - odebere ho z alternativ ostatních cviků,
 *  - odebere ho z tréninkových sekvencí.
 * (Historii tréninků necháváme být – ta si drží vlastní záznamy.)
 */
export function deleteExercise(id) {
  return db.transaction('rw', db.exercises, db.sequences, async () => {
    const exercises = await db.exercises.toArray();
    for (const ex of exercises) {
      if (ex.alternativeExerciseIds?.includes(id)) {
        await db.exercises.update(ex.id, {
          alternativeExerciseIds: ex.alternativeExerciseIds.filter((x) => x !== id),
        });
      }
    }
    const sequences = await db.sequences.toArray();
    for (const s of sequences) {
      if (s.exerciseIds?.includes(id)) {
        await db.sequences.update(s.id, {
          exerciseIds: s.exerciseIds.filter((x) => x !== id),
        });
      }
    }
    await db.exercises.delete(id);
  });
}

// ---------- Sekvence (tréninkové plány) ----------

/** Všechny sekvence v pořadí rotace (podle sortOrder). */
export function listSequences() {
  return db.sequences.orderBy('sortOrder').toArray();
}

/** Jedna sekvence podle ID. */
export function getSequence(id) {
  return db.sequences.get(id);
}

/** Přidá novou sekvenci na konec rotace. */
export async function addSequence(data) {
  const all = await db.sequences.toArray();
  const maxOrder = all.reduce((max, s) => Math.max(max, s.sortOrder ?? 0), 0);
  return db.sequences.add({
    name: data.name.trim(),
    exerciseIds: data.exerciseIds || [],
    sortOrder: maxOrder + 1,
    createdAt: new Date().toISOString(),
  });
}

/** Upraví sekvenci (název a seznam cviků). Pořadí v rotaci se tu nemění. */
export function updateSequence(id, data) {
  return db.sequences.update(id, {
    name: data.name.trim(),
    exerciseIds: data.exerciseIds || [],
  });
}

/** Smaže sekvenci. (Historie i rotace si s chybějící sekvencí poradí.) */
export function deleteSequence(id) {
  return db.sequences.delete(id);
}

/**
 * Posune sekvenci v rotaci nahoru/dolů – prohodí sortOrder se sousedem.
 * @param {number} id
 * @param {"up"|"down"} direction
 */
export async function moveSequence(id, direction) {
  const all = await db.sequences.orderBy('sortOrder').toArray();
  const index = all.findIndex((s) => s.id === id);
  const swapIndex = direction === 'up' ? index - 1 : index + 1;
  if (index === -1 || swapIndex < 0 || swapIndex >= all.length) return;

  const a = all[index];
  const b = all[swapIndex];
  await db.transaction('rw', db.sequences, async () => {
    await db.sequences.update(a.id, { sortOrder: b.sortOrder });
    await db.sequences.update(b.id, { sortOrder: a.sortOrder });
  });
}

// ---------- Rotace sekvencí ----------

/**
 * Vrátí sekvenci, kterou má appka navrhnout jako „na řadě".
 * Kombinuje data z DB s čistou logikou z logic.js.
 */
export async function getSuggestedSequence() {
  const sequences = await db.sequences.toArray();
  const rotation = await getSetting('rotation', { lastCompletedSequenceId: null });
  return nextSequence(sequences, rotation.lastCompletedSequenceId);
}

// ---------- Uložení odcvičeného tréninku ----------

/** Převede vstup na nezáporné číslo, nebo null (bere i desetinnou čárku). */
function toNumOrNull(value) {
  if (value == null || value === '') return null;
  const n = Number(String(value).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Uloží odcvičený trénink: session + záznamy cviků (sessionLogs).
 * Zapíší se jen cviky, u kterých je aspoň jedna vyplněná série.
 * Podle pravidla rotace případně posune „na řadě" na další sekvenci.
 *
 * @param {object} active  Rozpracovaný trénink z paměti (viz workout.js).
 * @param {"completed"|"ended_early"} status
 * @returns {Promise<number>} ID uložené session.
 */
export async function saveSession(active, status) {
  const now = new Date().toISOString();

  // Mapa cviků kvůli uložení typu měření přímo do záznamu (viz níže).
  const exMap = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));

  // Sestavíme záznamy cviků; prázdné série a prázdné cviky vyhodíme.
  const logs = [];
  active.slots.forEach((slot, index) => {
    const sets = slot.sets
      .map((s) => ({
        weight: toNumOrNull(s.weight),
        reps: toNumOrNull(s.reps),
        seconds: toNumOrNull(s.seconds),
      }))
      .filter((s) => s.weight != null || s.reps != null || s.seconds != null);

    if (sets.length === 0) return; // cvik bez zapsané série neukládáme

    // Typ měření uložíme přímo do záznamu, aby historie fungovala i tehdy,
    // když cvik později smažeš z knihovny.
    const performed = exMap.get(slot.performedExerciseId);

    logs.push({
      plannedExerciseId: slot.plannedExerciseId,
      performedExerciseId: slot.performedExerciseId,
      measurementType: performed ? performed.measurementType : null,
      timeUnit: performed ? performed.timeUnit : null,
      orderIndex: index,
      sets,
    });
  });

  // Rozhodnutí o rotaci počítáme z finálních (neprázdných) záznamů.
  const advance = shouldAdvanceRotation({ status }, logs);

  return db.transaction('rw', db.sessions, db.sessionLogs, db.settings, async () => {
    const sessionId = await db.sessions.add({
      date: active.startedAt.slice(0, 10), // YYYY-MM-DD (pro seskupení v historii)
      startedAt: active.startedAt,
      endedAt: now,
      bodyWeight: active.bodyWeight ?? null,
      sequenceId: active.sequenceId,
      orderUsed: active.orderUsed,
      status,
    });

    for (const log of logs) {
      await db.sessionLogs.add({ sessionId, ...log });
    }

    if (advance) {
      await db.settings.put({
        key: 'rotation',
        value: { lastCompletedSequenceId: active.sequenceId },
      });
    }

    // Rozdělaný trénink je hotový – smažeme jeho rozpracovanou verzi (draft)
    // ve stejné transakci, ať nezůstane „viset".
    await db.settings.delete('activeWorkout');

    return sessionId;
  });
}

// ---------- Historie ----------

/** Odcvičené tréninky, nejnovější první. */
export async function listSessions() {
  const all = await db.sessions.toArray();
  all.sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
  return all;
}

/** Jeden trénink i s jeho záznamy cviků (seřazenými podle pořadí). */
export async function getSessionWithLogs(sessionId) {
  const session = await db.sessions.get(sessionId);
  if (!session) return null;
  const logs = await db.sessionLogs.where('sessionId').equals(sessionId).toArray();
  logs.sort((a, b) => a.orderIndex - b.orderIndex);
  return { session, logs };
}

/** Smaže trénink i jeho záznamy cviků. */
export function deleteSession(sessionId) {
  return db.transaction('rw', db.sessions, db.sessionLogs, async () => {
    await db.sessionLogs.where('sessionId').equals(sessionId).delete();
    await db.sessions.delete(sessionId);
  });
}

// ---------- Rozdělaný trénink (draft, přežije zavření appky) ----------

/** Uloží aktuální rozpracovaný trénink, ať se k němu jde vrátit i po zavření. */
export function saveDraft(active) {
  return setSetting('activeWorkout', active);
}

/** Načte rozpracovaný trénink, nebo null když žádný není. */
export function loadDraft() {
  return getSetting('activeWorkout', null);
}

/** Zahodí rozpracovaný trénink. */
export function clearDraft() {
  return db.settings.delete('activeWorkout');
}

// ---------- Záloha (export/import) ----------

/** Načte všechna data ze všech tabulek (pro export). */
export async function exportAllData() {
  const [exercises, sequences, sessions, sessionLogs, settings] = await Promise.all([
    db.exercises.toArray(),
    db.sequences.toArray(),
    db.sessions.toArray(),
    db.sessionLogs.toArray(),
    db.settings.toArray(),
  ]);
  return { exercises, sequences, sessions, sessionLogs, settings };
}

/**
 * Nahradí VŠECHNA data daty ze zálohy (nejdřív smaže, pak vloží) – v jedné
 * transakci, takže při chybě zůstanou původní data nedotčená.
 */
export function importAllData(data) {
  return db.transaction('rw', db.exercises, db.sequences, db.sessions, db.sessionLogs, db.settings, async () => {
    await Promise.all([
      db.exercises.clear(),
      db.sequences.clear(),
      db.sessions.clear(),
      db.sessionLogs.clear(),
      db.settings.clear(),
    ]);
    if (data.exercises?.length) await db.exercises.bulkPut(data.exercises);
    if (data.sequences?.length) await db.sequences.bulkPut(data.sequences);
    if (data.sessions?.length) await db.sessions.bulkPut(data.sessions);
    if (data.sessionLogs?.length) await db.sessionLogs.bulkPut(data.sessionLogs);
    if (data.settings?.length) await db.settings.bulkPut(data.settings);
  });
}
