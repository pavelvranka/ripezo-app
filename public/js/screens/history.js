// Obrazovka: Historie odcvičených tréninků.
// Seznam (nejnovější první) -> detail s jednotlivými sériemi a souhrny.

import { el, mount, czPlural } from '../ui.js';
import {
  listSessions,
  getSessionWithLogs,
  deleteSession,
  listSequences,
  listExercises,
} from '../db.js';
import { summarizeLog } from '../logic.js';
import { measurementLabel, formatNum, formatDuration } from '../exercise-meta.js';

// ---------- Seznam tréninků ----------

export async function renderHistory() {
  const [sessions, sequences] = await Promise.all([listSessions(), listSequences()]);
  const seqName = new Map(sequences.map((s) => [s.id, s.name]));

  let content;
  if (sessions.length === 0) {
    content = el('div', { class: 'empty-state' }, [
      el('p', { text: 'Zatím žádné odcvičené tréninky.' }),
      el('p', { class: 'muted', text: 'Až nějaký dokončíš, objeví se tady.' }),
    ]);
  } else {
    content = el(
      'div',
      {},
      sessions.map((s) => sessionCard(s, seqName))
    );
  }

  mount(
    el('section', { class: 'screen' }, [
      el('h2', { class: 'screen-title', text: 'Historie' }),
      content,
    ])
  );
}

function sessionCard(session, seqName) {
  const statusText = session.status === 'completed' ? 'Úplný' : 'Neúplný';
  const statusClass = session.status === 'completed' ? 'badge badge-ok' : 'badge badge-warn';

  return el(
    'div',
    { class: 'card clickable', onClick: () => renderSessionDetail(session.id) },
    [
      el('div', { class: 'row-between' }, [
        el('strong', { text: formatDate(session.date) }),
        el('span', { class: statusClass, text: statusText }),
      ]),
      el('p', { class: 'muted', text: seqName.get(session.sequenceId) || 'Smazaná sekvence' }),
      session.bodyWeight != null
        ? el('p', { class: 'muted small', text: `Tělesná hmotnost: ${formatNum(session.bodyWeight)} kg` })
        : null,
      el('span', { class: 'chevron', text: 'Zobrazit detail ›' }),
    ]
  );
}

// ---------- Detail tréninku ----------

async function renderSessionDetail(sessionId) {
  const [data, sequences, exercises] = await Promise.all([
    getSessionWithLogs(sessionId),
    listSequences(),
    listExercises(),
  ]);

  if (!data) {
    renderHistory();
    return;
  }

  const { session, logs } = data;
  const seqName = new Map(sequences.map((s) => [s.id, s.name]));
  const exById = new Map(exercises.map((e) => [e.id, e]));

  const statusText = session.status === 'completed' ? 'Úplný' : 'Neúplný';
  const statusClass = session.status === 'completed' ? 'badge badge-ok' : 'badge badge-warn';

  const logCards = logs.map((log) => {
    const performed = exById.get(log.performedExerciseId);
    const planned = exById.get(log.plannedExerciseId);
    const isAlt = log.performedExerciseId !== log.plannedExerciseId;
    const name = performed ? performed.name : 'Smazaný cvik';

    // Typ měření bereme přednostně z uloženého záznamu, ať historie sedí
    // i u cviku, který byl mezitím smazán z knihovny.
    const typeInfo = {
      measurementType: log.measurementType || (performed && performed.measurementType) || 'weight_reps',
      timeUnit: log.timeUnit || (performed && performed.timeUnit) || 's',
    };

    return el('div', { class: 'card' }, [
      el('div', { class: 'row-between' }, [
        el('strong', { text: name }),
        el('span', { class: 'badge', text: measurementLabel(typeInfo) }),
      ]),
      isAlt && planned ? el('p', { class: 'muted small', text: `náhrada za ${planned.name}` }) : null,
      el('div', { class: 'set-lines' }, log.sets.map((set, i) => setLine(typeInfo, set, i))),
      el('p', { class: 'muted small summary', text: summaryText(typeInfo, log) }),
    ]);
  });

  mount(
    el('section', { class: 'screen' }, [
      el('button', { class: 'text-btn', onClick: () => renderHistory() }, '‹ Zpět na historii'),
      el('h2', { class: 'screen-title', text: formatDate(session.date) }),

      el('div', { class: 'card' }, [
        el('div', { class: 'row-between' }, [
          el('strong', { text: seqName.get(session.sequenceId) || 'Smazaná sekvence' }),
          el('span', { class: statusClass, text: statusText }),
        ]),
        session.bodyWeight != null
          ? el('p', { class: 'muted', text: `Tělesná hmotnost: ${formatNum(session.bodyWeight)} kg` })
          : null,
      ]),

      logs.length === 0 ? el('p', { class: 'muted', text: 'Žádné zapsané cviky.' }) : el('div', {}, logCards),

      el(
        'button',
        {
          class: 'btn btn-tonal btn-block',
          onClick: async () => {
            if (confirm('Smazat tento trénink z historie?')) {
              await deleteSession(session.id);
              renderHistory();
            }
          },
        },
        'Smazat trénink'
      ),
    ])
  );
}

/** Jeden řádek série v detailu podle typu měření. */
function setLine(exercise, set, index) {
  const type = exercise ? exercise.measurementType : 'weight_reps';
  let text;
  if (type === 'weight_reps') {
    const w = set.weight != null ? `${formatNum(set.weight)} kg` : 'bez zátěže';
    text = `${w} × ${set.reps ?? '?'}`;
  } else if (type === 'reps') {
    text = `${set.reps ?? '?'} opakování`;
  } else if (type === 'time') {
    text = formatDuration(set.seconds);
  } else {
    text = '';
  }
  return el('div', { class: 'set-line' }, [
    el('span', { class: 'set-num', text: `${index + 1}.` }),
    el('span', { text }),
  ]);
}

/** Textový souhrn cviku (z čistého summarizeLog). */
function summaryText(exercise, log) {
  const s = summarizeLog(exercise, log);
  const type = exercise ? exercise.measurementType : 'weight_reps';
  const serie = `${s.setCount} ${czPlural(s.setCount, 'série', 'série', 'sérií')}`;

  if (type === 'weight_reps') {
    const top = s.topWeight != null ? `nejtěžší ${formatNum(s.topWeight)} kg` : 'bez zátěže';
    return `${serie} · ${top} · objem ${formatNum(s.totalVolume)} kg`;
  }
  if (type === 'reps') {
    return `${serie} · celkem ${s.totalReps} opakování`;
  }
  if (type === 'time') {
    return `${serie} · celkem ${formatDuration(s.totalSeconds)}`;
  }
  return serie;
}

/** "2026-08-12" -> "12. 8. 2026" */
function formatDate(iso) {
  const [y, m, d] = String(iso).split('-');
  return `${Number(d)}. ${Number(m)}. ${y}`;
}
