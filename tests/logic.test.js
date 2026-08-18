import { describe, it, expect } from 'vitest';
import {
  nextSequence,
  shouldAdvanceRotation,
  summarizeLog,
  serializeBackup,
  parseBackup,
} from '../public/js/logic.js';

// Pomocná funkce – vyrobí zjednodušenou sekvenci jen s poli, která rotace potřebuje.
const seq = (id, sortOrder) => ({ id, sortOrder, name: `Sekvence ${id}` });

describe('nextSequence – která sekvence je „na řadě"', () => {
  it('když žádné sekvence neexistují, vrátí null', () => {
    expect(nextSequence([], null)).toBeNull();
  });

  it('když ještě nic nebylo odcvičeno (null), navrhne první podle sortOrder', () => {
    const sequences = [seq(10, 2), seq(20, 1), seq(30, 3)];
    expect(nextSequence(sequences, null).id).toBe(20); // sortOrder 1 je první
  });

  it('po odcvičené sekvenci navrhne následující v pořadí', () => {
    const sequences = [seq(20, 1), seq(10, 2), seq(30, 3)];
    expect(nextSequence(sequences, 20).id).toBe(10); // po 1. přijde 2.
    expect(nextSequence(sequences, 10).id).toBe(30); // po 2. přijde 3.
  });

  it('po poslední sekvenci se rotace vrátí na začátek (zabalení)', () => {
    const sequences = [seq(20, 1), seq(10, 2), seq(30, 3)];
    expect(nextSequence(sequences, 30).id).toBe(20);
  });

  it('když naposledy odcvičená sekvence už neexistuje (smazaná), navrhne první', () => {
    const sequences = [seq(20, 1), seq(10, 2)];
    expect(nextSequence(sequences, 999).id).toBe(20);
  });

  it('nezáleží na pořadí v poli, řídí se výhradně sortOrder', () => {
    const sequences = [seq(30, 3), seq(10, 2), seq(20, 1)];
    expect(nextSequence(sequences, null).id).toBe(20);
  });
});

describe('shouldAdvanceRotation – má se rotace po tréninku posunout?', () => {
  const withOneSet = [{ sets: [{ weight: 50, reps: 8, seconds: null }] }];
  const noSets = [{ sets: [] }];

  it('dokončený trénink (completed) rotaci vždy posune', () => {
    expect(shouldAdvanceRotation({ status: 'completed' }, withOneSet)).toBe(true);
  });

  it('předčasně ukončený trénink posune rotaci, když je aspoň jedna série', () => {
    expect(shouldAdvanceRotation({ status: 'ended_early' }, withOneSet)).toBe(true);
  });

  it('předčasně ukončený trénink bez jediné série rotaci neposune', () => {
    expect(shouldAdvanceRotation({ status: 'ended_early' }, noSets)).toBe(false);
    expect(shouldAdvanceRotation({ status: 'ended_early' }, [])).toBe(false);
  });
});

describe('summarizeLog – souhrn cviku pro historii/grafy', () => {
  it('weight_reps: počet sérií, nejtěžší série a celkový objem (váha × opakování)', () => {
    const ex = { measurementType: 'weight_reps' };
    const log = { sets: [{ weight: 80, reps: 8 }, { weight: 82.5, reps: 6 }, { weight: 80, reps: 8 }] };
    const s = summarizeLog(ex, log);
    expect(s.setCount).toBe(3);
    expect(s.topWeight).toBe(82.5);
    expect(s.totalVolume).toBe(80 * 8 + 82.5 * 6 + 80 * 8); // 1775
  });

  it('reps: součet opakování', () => {
    const ex = { measurementType: 'reps' };
    const log = { sets: [{ reps: 20 }, { reps: 15 }, { reps: 10 }] };
    const s = summarizeLog(ex, log);
    expect(s.setCount).toBe(3);
    expect(s.totalReps).toBe(45);
  });

  it('time: součet sekund', () => {
    const ex = { measurementType: 'time', timeUnit: 's' };
    const log = { sets: [{ seconds: 60 }, { seconds: 45 }] };
    const s = summarizeLog(ex, log);
    expect(s.setCount).toBe(2);
    expect(s.totalSeconds).toBe(105);
  });

  it('poradí si s chybějícími hodnotami (weight = null → do objemu nepřispěje)', () => {
    const ex = { measurementType: 'weight_reps' };
    const log = { sets: [{ weight: null, reps: 10 }, { weight: 50, reps: 5 }] };
    const s = summarizeLog(ex, log);
    expect(s.topWeight).toBe(50);
    expect(s.totalVolume).toBe(50 * 5);
  });

  it('prázdný cvik (žádné série) nespadne', () => {
    const s = summarizeLog({ measurementType: 'weight_reps' }, { sets: [] });
    expect(s.setCount).toBe(0);
    expect(s.topWeight).toBeNull();
    expect(s.totalVolume).toBe(0);
  });
});

describe('serializeBackup / parseBackup – záloha dat', () => {
  const sampleData = {
    exercises: [{ id: 1, name: 'Dřep' }],
    sequences: [{ id: 1, name: 'A', exerciseIds: [1] }],
    sessions: [{ id: 1, date: '2026-08-12' }],
    sessionLogs: [{ id: 1, sessionId: 1, sets: [{ weight: 100, reps: 5 }] }],
    settings: [{ key: 'rotation', value: { lastCompletedSequenceId: 1 } }],
  };

  it('serializace obalí data hlavičkou aplikace', () => {
    const backup = serializeBackup(sampleData, '2026-08-12T10:00:00Z');
    expect(backup.app).toBe('ripezo');
    expect(backup.data.exercises).toEqual(sampleData.exercises);
    expect(backup.exportedAt).toBe('2026-08-12T10:00:00Z');
  });

  it('serializace -> JSON -> parse vrátí stejná data (round-trip)', () => {
    const json = JSON.stringify(serializeBackup(sampleData, null));
    const parsed = parseBackup(json);
    expect(parsed.exercises).toEqual(sampleData.exercises);
    expect(parsed.sessionLogs).toEqual(sampleData.sessionLogs);
    expect(parsed.settings).toEqual(sampleData.settings);
  });

  it('odmítne nevalidní JSON', () => {
    expect(() => parseBackup('{tohle není json')).toThrow();
  });

  it('odmítne cizí soubor (není to záloha RIPEZO)', () => {
    expect(() => parseBackup(JSON.stringify({ neco: 'jiného' }))).toThrow();
  });

  it('odmítne poškozenou zálohu (store není seznam)', () => {
    const bad = JSON.stringify({ app: 'ripezo', data: { exercises: 'ne-pole' } });
    expect(() => parseBackup(bad)).toThrow();
  });

  it('chybějící store doplní jako prázdný seznam', () => {
    const partial = JSON.stringify({ app: 'ripezo', data: { exercises: [{ id: 1, name: 'X' }] } });
    const parsed = parseBackup(partial);
    expect(parsed.exercises.length).toBe(1);
    expect(parsed.sessions).toEqual([]);
  });
});
