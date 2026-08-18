// Obrazovka: Sekvence (tréninkové plány).
// Umí: vytvořit / upravit / smazat sekvenci, vybrat cviky v pořadí,
// řadit cviky uvnitř sekvence a měnit pořadí sekvencí v rotaci.

import { el, mount, czPlural } from '../ui.js';
import {
  listSequences,
  listExercises,
  addSequence,
  updateSequence,
  deleteSequence,
  moveSequence,
} from '../db.js';

// ---------- Seznam sekvencí ----------

export async function renderSequences() {
  const [sequences, exercises] = await Promise.all([listSequences(), listExercises()]);
  const nameById = new Map(exercises.map((e) => [e.id, e.name]));

  const addButton = el(
    'button',
    { class: 'btn btn-block', onClick: () => renderSequenceForm(null, exercises) },
    '+ Přidat sekvenci'
  );

  let listContent;
  if (sequences.length === 0) {
    listContent = el('div', { class: 'empty-state' }, [
      el('p', { text: 'Zatím žádné sekvence.' }),
      el('p', { class: 'muted', text: 'Vytvoř první tréninkový plán tlačítkem nahoře.' }),
    ]);
  } else {
    listContent = el(
      'div',
      {},
      sequences.map((seq, i) => sequenceCard(seq, i, sequences.length, exercises, nameById))
    );
  }

  mount(
    el('section', { class: 'screen' }, [
      el('h2', { class: 'screen-title', text: 'Sekvence' }),
      el('p', { class: 'muted', text: 'Pořadí zde určuje, jak se plány střídají v rotaci.' }),
      addButton,
      el('div', { style: 'height:16px' }),
      listContent,
    ])
  );
}

/** Karta jedné sekvence v seznamu. */
function sequenceCard(seq, index, total, exercises, nameById) {
  const count = seq.exerciseIds ? seq.exerciseIds.length : 0;
  const preview = (seq.exerciseIds || [])
    .map((id) => nameById.get(id) || '—')
    .join(' → ');

  return el('div', { class: 'card' }, [
    el('div', { class: 'row-between' }, [
      el('strong', { text: seq.name }),
      el('span', { class: 'badge', text: `${count} ${czPlural(count, 'cvik', 'cviky', 'cviků')}` }),
    ]),
    count > 0 ? el('p', { class: 'muted note-preview', text: preview }) : null,
    el('div', { class: 'card-actions' }, [
      // Pořadí v rotaci (nahoru/dolů)
      el(
        'button',
        {
          class: 'mini-btn',
          title: 'Posunout v rotaci nahoru',
          disabled: index === 0,
          onClick: async () => {
            await moveSequence(seq.id, 'up');
            renderSequences();
          },
        },
        '↑'
      ),
      el(
        'button',
        {
          class: 'mini-btn',
          title: 'Posunout v rotaci dolů',
          disabled: index === total - 1,
          onClick: async () => {
            await moveSequence(seq.id, 'down');
            renderSequences();
          },
        },
        '↓'
      ),
      el('span', { style: 'flex:1' }),
      el('button', { class: 'text-btn', onClick: () => renderSequenceForm(seq, exercises) }, 'Upravit'),
      el(
        'button',
        {
          class: 'text-btn danger',
          onClick: async () => {
            if (confirm(`Smazat sekvenci „${seq.name}"?`)) {
              await deleteSequence(seq.id);
              renderSequences();
            }
          },
        },
        'Smazat'
      ),
    ]),
  ]);
}

// ---------- Formulář (přidání / úprava) ----------

function renderSequenceForm(existing, exercises) {
  const draft = existing
    ? { name: existing.name, exerciseIds: [...(existing.exerciseIds || [])] }
    : { name: '', exerciseIds: [] };

  const nameById = new Map(exercises.map((e) => [e.id, e.name]));

  function draw() {
    // Sekce: cviky aktuálně v sekvenci (v pořadí), s možností řadit a odebrat.
    let chosenSection;
    if (draft.exerciseIds.length === 0) {
      chosenSection = el('p', { class: 'muted', text: 'Zatím prázdné – přidej cviky níže.' });
    } else {
      chosenSection = el(
        'div',
        { class: 'card' },
        draft.exerciseIds.map((id, i) => chosenRow(id, i, draft, nameById, draw))
      );
    }

    // Sekce: nabídka cviků z knihovny (přidají se na konec).
    let pickerSection;
    if (exercises.length === 0) {
      pickerSection = el('p', { class: 'muted', text: 'Nejdřív přidej cviky v záložce Cviky.' });
    } else {
      pickerSection = el(
        'div',
        { class: 'chips' },
        exercises.map((ex) =>
          el(
            'button',
            {
              type: 'button',
              class: 'chip',
              onClick: () => {
                draft.exerciseIds.push(ex.id);
                draw();
              },
            },
            `+ ${ex.name}`
          )
        )
      );
    }

    mount(
      el('section', { class: 'screen' }, [
        el('h2', { class: 'screen-title', text: existing ? 'Upravit sekvenci' : 'Nová sekvence' }),

        el('div', { class: 'field' }, [
          el('label', { text: 'Název sekvence' }),
          el('input', {
            class: 'input',
            type: 'text',
            value: draft.name,
            placeholder: 'Např. Push (tlaky)',
            onInput: (e) => (draft.name = e.target.value),
          }),
        ]),

        el('div', { class: 'field' }, [
          el('label', { text: 'Cviky v sekvenci (v pořadí)' }),
          chosenSection,
        ]),

        el('div', { class: 'field' }, [
          el('label', { text: 'Přidat cvik z knihovny' }),
          pickerSection,
        ]),

        el('div', { class: 'form-actions' }, [
          el('button', { class: 'btn btn-tonal', onClick: () => renderSequences() }, 'Zrušit'),
          el(
            'button',
            {
              class: 'btn',
              onClick: async () => {
                if (!draft.name.trim()) {
                  alert('Zadej prosím název sekvence.');
                  return;
                }
                if (existing) await updateSequence(existing.id, draft);
                else await addSequence(draft);
                renderSequences();
              },
            },
            'Uložit'
          ),
        ]),
      ])
    );
  }

  draw();
}

/** Jeden řádek zvoleného cviku ve formuláři: pořadí, název, šipky, odebrat. */
function chosenRow(id, index, draft, nameById, redraw) {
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
            swap(draft.exerciseIds, index, index - 1);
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
          disabled: index === draft.exerciseIds.length - 1,
          onClick: () => {
            swap(draft.exerciseIds, index, index + 1);
            redraw();
          },
        },
        '↓'
      ),
      el(
        'button',
        {
          class: 'mini-btn danger',
          title: 'Odebrat',
          onClick: () => {
            draft.exerciseIds.splice(index, 1);
            redraw();
          },
        },
        '✕'
      ),
    ]),
  ]);
}

/** Prohodí dva prvky pole na místě. */
function swap(arr, i, j) {
  [arr[i], arr[j]] = [arr[j], arr[i]];
}
