// Obrazovka: Trénink.
// Tři stavy:
//   1) PŘÍPRAVA (renderSetup)  – výběr sekvence dle rotace, hmotnost, pořadí cviků
//   2) PRŮBĚH   (renderRunning) – zápis sérií, alternativy, dokončení/ukončení
//   3) HOTOVO   (renderDone)    – potvrzení po uložení
//
// Rozpracovaný trénink žije jen v paměti (proměnná `active`) a do databáze
// se uloží až při dokončení / předčasném ukončení. Když se appka mezitím
// zavře, rozpracovaný trénink se ztratí – to je pro MVP v pořádku.

import { el, mount, czPlural } from '../ui.js';
import { navigate } from '../router.js';
import {
  listSequences,
  listExercises,
  getSuggestedSequence,
  saveSession,
  saveDraft,
  loadDraft,
  clearDraft,
} from '../db.js';
import { measurementLabel, youtubeSearchUrl } from '../exercise-meta.js';

let active = null; // rozpracovaný trénink, nebo null
let saving = false; // pojistka proti dvojímu uložení (dvojklik na „Dokončit")

// Průběžně ukládá rozdělaný trénink, ať přežije zavření appky.
function persistDraft() {
  if (active) saveDraft(active);
}

// Pojistka: když uživatel appku odloží/zavře, ještě uložíme rozdělaný trénink.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') persistDraft();
});

export async function renderWorkout() {
  // Po startu appky obnovíme rozdělaný trénink z minula (pokud nějaký je).
  if (!active) active = await loadDraft();
  if (active) return renderRunning();
  return renderSetup();
}

// ===================== 1) PŘÍPRAVA =====================

async function renderSetup() {
  const [sequences, exercises] = await Promise.all([listSequences(), listExercises()]);
  const nameById = new Map(exercises.map((e) => [e.id, e.name]));

  if (sequences.length === 0) {
    mount(
      el('section', { class: 'screen' }, [
        el('h2', { class: 'screen-title', text: 'Trénink' }),
        el('div', { class: 'card' }, [
          el('p', { text: 'Nejdřív si vytvoř aspoň jednu sekvenci (tréninkový plán).' }),
          el('button', { class: 'btn', onClick: () => navigate('/sequences') }, 'Přejít na Sekvence'),
        ]),
      ])
    );
    return;
  }

  const suggested = await getSuggestedSequence();
  const startSeq = suggested || sequences[0];

  const setup = {
    sequenceId: startSeq.id,
    bodyWeight: '',
    orderUsed: [...(startSeq.exerciseIds || [])],
  };

  function draw() {
    const chosenSeq = sequences.find((s) => s.id === setup.sequenceId);

    const seqSelect = el(
      'select',
      {
        class: 'input',
        onChange: (e) => {
          setup.sequenceId = Number(e.target.value);
          const seq = sequences.find((s) => s.id === setup.sequenceId);
          setup.orderUsed = [...(seq.exerciseIds || [])];
          draw();
        },
      },
      sequences.map((s) =>
        el(
          'option',
          { value: s.id, selected: s.id === setup.sequenceId },
          s.name + (suggested && s.id === suggested.id ? '  (na řadě)' : '')
        )
      )
    );

    let orderSection;
    if (setup.orderUsed.length === 0) {
      orderSection = el('p', { class: 'muted', text: 'Tato sekvence nemá žádné cviky.' });
    } else {
      orderSection = el(
        'div',
        { class: 'card' },
        setup.orderUsed.map((id, i) => sessionOrderRow(id, i, setup, nameById, draw))
      );
    }

    mount(
      el('section', { class: 'screen' }, [
        el('h2', { class: 'screen-title', text: 'Zahájit trénink' }),

        el('div', { class: 'field' }, [el('label', { text: 'Sekvence' }), seqSelect]),

        el('div', { class: 'field' }, [
          el('label', { text: 'Tělesná hmotnost (kg) – nepovinné' }),
          // type="text" + inputmode="decimal": číselná klávesnice na mobilu,
          // ale povolí i desetinnou čárku (82,5) – tu si přepočítáme sami.
          el('input', {
            class: 'input',
            type: 'text',
            inputmode: 'decimal',
            value: setup.bodyWeight,
            placeholder: 'Nech prázdné pro přeskočení',
            onInput: (e) => (setup.bodyWeight = e.target.value),
          }),
        ]),

        el('div', { class: 'field' }, [
          el('label', {
            text: `Pořadí cviků pro tento trénink (${setup.orderUsed.length} ${czPlural(
              setup.orderUsed.length,
              'cvik',
              'cviky',
              'cviků'
            )})`,
          }),
          el('p', { class: 'muted', text: 'Přeuspořádání platí jen pro dnešek, sekvenci to nemění.' }),
          orderSection,
        ]),

        el(
          'button',
          {
            class: 'btn btn-block',
            disabled: setup.orderUsed.length === 0,
            onClick: () => startWorkout(setup, chosenSeq),
          },
          'Zahájit trénink'
        ),
      ])
    );
  }

  draw();
}

function sessionOrderRow(id, index, setup, nameById, redraw) {
  return el('div', { class: 'reorder-row' }, [
    el('span', { class: 'order-num', text: `${index + 1}.` }),
    el('span', { class: 'name', text: nameById.get(id) || 'Smazaný cvik' }),
    el('div', { class: 'reorder-controls' }, [
      el(
        'button',
        {
          class: 'mini-btn',
          title: 'Nahoru',
          disabled: index === 0,
          onClick: () => {
            swap(setup.orderUsed, index, index - 1);
            redraw();
          },
        },
        '↑'
      ),
      el(
        'button',
        {
          class: 'mini-btn',
          title: 'Dolů',
          disabled: index === setup.orderUsed.length - 1,
          onClick: () => {
            swap(setup.orderUsed, index, index + 1);
            redraw();
          },
        },
        '↓'
      ),
    ]),
  ]);
}

function startWorkout(setup, sequence) {
  active = {
    sequenceId: setup.sequenceId,
    sequenceName: sequence ? sequence.name : '',
    bodyWeight: toNum(setup.bodyWeight), // prázdné/záporné -> null
    orderUsed: [...setup.orderUsed],
    startedAt: new Date().toISOString(),
    // Pro každý cvik jeden „slot": co bylo plánované, co se reálně provádí, a série.
    slots: setup.orderUsed.map((id) => ({
      plannedExerciseId: id,
      performedExerciseId: id,
      sets: [],
    })),
  };
  persistDraft(); // hned uložit, ať přežije i okamžité zavření
  renderWorkout();
}

// ===================== 2) PRŮBĚH =====================

async function renderRunning() {
  const exercises = await listExercises();
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  drawRun(exMap, false);
}

function drawRun(exMap, keepScroll) {
  const redraw = () => drawRun(exMap, true);

  mount(
    el('section', { class: 'screen' }, [
      el('div', { class: 'row-between' }, [
        el('h2', { class: 'screen-title', text: 'Probíhá trénink' }),
        el('span', {
          class: 'badge',
          text: active.bodyWeight != null ? `${active.bodyWeight} kg` : 'bez váhy',
        }),
      ]),
      el('p', { class: 'muted', text: active.sequenceName }),
      el('p', { class: 'muted small', text: '💾 Průběžně se ukládá – klidně appku zavři a vrať se později.' }),

      ...active.slots.map((slot, i) => exerciseCard(slot, i, exMap, redraw)),

      el('div', { class: 'run-end' }, [
        el('button', { class: 'btn btn-block', onClick: () => finish() }, 'Dokončit trénink'),
        el('button', { class: 'btn btn-tonal btn-block', onClick: () => discard() }, 'Zahodit trénink'),
      ]),
    ]),
    { keepScroll }
  );
}

/** Karta jednoho cviku v průběhu tréninku. */
function exerciseCard(slot, index, exMap, redraw) {
  const performed = exMap.get(slot.performedExerciseId);
  const planned = exMap.get(slot.plannedExerciseId);
  const isAlt = slot.performedExerciseId !== slot.plannedExerciseId;
  const perfName = performed ? performed.name : 'Smazaný cvik';

  const header = el('div', { class: 'row-between' }, [
    el('div', {}, [
      el('strong', { text: `${index + 1}. ${perfName}` }),
      isAlt && planned ? el('div', { class: 'muted', text: `náhrada za ${planned.name}` }) : null,
    ]),
    performed ? el('span', { class: 'badge', text: measurementLabel(performed) }) : null,
  ]);

  const actions = el('div', { class: 'card-actions' }, [
    performed
      ? el(
          'button',
          {
            class: 'text-btn',
            onClick: () => window.open(youtubeSearchUrl(perfName), '_blank', 'noopener'),
          },
          'ℹ️ Info'
        )
      : null,
    alternativeSelect(slot, planned, exMap, redraw),
  ]);

  const setsBox = el(
    'div',
    { class: 'sets-box' },
    slot.sets.length === 0
      ? [el('p', { class: 'muted', text: 'Zatím žádná série.' })]
      : slot.sets.map((s, i) => setRow(slot, s, i, performed, redraw))
  );

  const addSetBtn = el(
    'button',
    {
      class: 'btn btn-tonal btn-block',
      onClick: () => {
        slot.sets.push({ weight: null, reps: null, seconds: null });
        persistDraft();
        redraw();
        focusLastSetInput(index); // rovnou naskoč do prvního pole nové série
      },
    },
    '+ Přidat sérii'
  );

  return el('div', { class: 'card', dataset: { slot: String(index) } }, [header, actions, setsBox, addSetBtn]);
}

/** Po přidání série naskočí kurzor do jejího prvního vstupního pole. */
function focusLastSetInput(cardIndex) {
  const card = document.querySelector(`.card[data-slot="${cardIndex}"]`);
  if (!card) return;
  const rows = card.querySelectorAll('.set-row');
  const lastInput = rows[rows.length - 1]?.querySelector('input');
  if (lastInput) lastInput.focus();
}

/** Rozbalovací výběr alternativy (jen když má plánovaný cvik alternativy). */
function alternativeSelect(slot, planned, exMap, redraw) {
  if (!planned || !planned.alternativeExerciseIds || planned.alternativeExerciseIds.length === 0) {
    return null;
  }
  const options = [planned, ...planned.alternativeExerciseIds.map((id) => exMap.get(id)).filter(Boolean)];

  return el(
    'select',
    {
      class: 'input alt-select',
      onChange: (e) => {
        const newId = Number(e.target.value);
        if (newId === slot.performedExerciseId) return;
        if (slot.sets.length > 0 && !confirm('Změna cviku smaže zapsané série u tohoto cviku. Pokračovat?')) {
          redraw(); // vrátí výběr na původní cvik
          return;
        }
        slot.performedExerciseId = newId;
        slot.sets = [];
        persistDraft();
        redraw();
      },
    },
    options.map((ex) =>
      el(
        'option',
        { value: ex.id, selected: ex.id === slot.performedExerciseId },
        ex.id === planned.id ? `${ex.name} (původní)` : ex.name
      )
    )
  );
}

/** Řádek jedné série – vstupní pole podle typu měření provedeného cviku. */
function setRow(slot, set, setIndex, performed, redraw) {
  const type = performed ? performed.measurementType : 'weight_reps';
  const fields = [];

  if (type === 'weight_reps') {
    fields.push(numField('kg', set.weight, (v) => (set.weight = v)));
    fields.push(numField('opakování', set.reps, (v) => (set.reps = v)));
  } else if (type === 'reps') {
    fields.push(numField('opakování', set.reps, (v) => (set.reps = v)));
  } else if (type === 'time') {
    const unit = performed.timeUnit || 's';
    const display = set.seconds == null ? '' : unit === 'min' ? set.seconds / 60 : set.seconds;
    fields.push(
      numField(unit === 'min' ? 'minuty' : 'sekundy', display, (v) => {
        // Ukládáme normalizovaně v sekundách; minuty zaokrouhlíme (bez „float šumu").
        set.seconds = v == null ? null : unit === 'min' ? Math.round(v * 60) : v;
      })
    );
  }

  return el('div', { class: 'set-row' }, [
    el('span', { class: 'set-num', text: `${setIndex + 1}.` }),
    ...fields,
    el(
      'button',
      {
        class: 'mini-btn danger',
        title: 'Odebrat sérii',
        onClick: () => {
          slot.sets.splice(setIndex, 1);
          persistDraft();
          redraw();
        },
      },
      '✕'
    ),
  ]);
}

/** Číselné pole série. Psaní jen aktualizuje data (nepřekresluje), ať nemizí fokus. */
function numField(placeholder, value, onChange) {
  return el('input', {
    // type="text" + inputmode="decimal": číselná klávesnice, ale povolí čárku.
    class: 'input set-input',
    type: 'text',
    inputmode: 'decimal',
    placeholder,
    value: value == null ? '' : value,
    onInput: (e) => onChange(toNum(e.target.value)),
    // Po opuštění pole uložíme rozdělaný trénink (psaní samo nepřekresluje).
    onChange: () => persistDraft(),
  });
}

/** Text -> nezáporné číslo, nebo null (bere i desetinnou čárku, záporné odmítne). */
function toNum(value) {
  if (value == null || value === '') return null;
  const n = Number(String(value).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

// ===================== 3) HOTOVO / ukončení =====================

// Série je „vyplněná", když má aspoň jednu hodnotu.
function setHasValue(s) {
  return toNum(s.weight) != null || toNum(s.reps) != null || toNum(s.seconds) != null;
}

async function finish() {
  if (saving) return; // pojistka proti dvojímu spuštění (dvojklik)

  const hasAnySet = active.slots.some((slot) => slot.sets.some(setHasValue));
  if (!hasAnySet) {
    // Není co uložit – rovnou nabídneme zahození.
    discard();
    return;
  }

  // Štítek si určíme sami: „úplný" = každý cvik má aspoň jednu sérii, jinak „neúplný".
  const allLogged = active.slots.every((slot) => slot.sets.some(setHasValue));
  const status = allLogged ? 'completed' : 'ended_early';

  saving = true;
  try {
    await saveSession(active, status); // uloží session + záznamy a smaže draft
    active = null;
    renderDone(status); // jednorázová obrazovka „hotovo" (nedrží se ve stavu)
  } catch (err) {
    console.error('RIPEZO: uložení tréninku selhalo:', err);
    alert('Trénink se nepodařilo uložit: ' + err.message + '\nTrénink zůstává otevřený, můžeš zkusit uložit znovu.');
  } finally {
    saving = false;
  }
}

/** Zahodí rozdělaný trénink bez uložení do historie. */
function discard() {
  if (!confirm('Zahodit rozdělaný trénink? Nic se neuloží do historie.')) return;
  active = null;
  clearDraft();
  renderWorkout();
}

// Zobrazí se jen hned po uložení. Není to trvalý stav – když uživatel odejde
// na jinou záložku a vrátí se, uvidí zase přípravu nového tréninku.
function renderDone(status) {
  mount(
    el('section', { class: 'screen' }, [
      el('h2', { class: 'screen-title', text: 'Trénink uložen ✅' }),
      el('div', { class: 'card' }, [
        el('p', {
          text:
            status === 'completed'
              ? 'Trénink dokončen – všechny cviky mají zapsanou sérii.'
              : 'Trénink uložen jako neúplný – u některých cviků nebyla zapsaná žádná série.',
        }),
      ]),
      el('button', { class: 'btn btn-block', onClick: () => navigate('/history') }, 'Zobrazit historii'),
      el('button', { class: 'btn btn-tonal btn-block', onClick: () => renderWorkout() }, 'Nový trénink'),
    ])
  );
}

function swap(arr, i, j) {
  [arr[i], arr[j]] = [arr[j], arr[i]];
}
