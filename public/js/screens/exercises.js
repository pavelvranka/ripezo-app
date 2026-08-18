// Obrazovka: Knihovna cviků.
// Umí: přidat / upravit / smazat cvik, zvolit typ měření, poznámku,
// otevřít YouTube (info) a přiřadit alternativní cviky.

import { el, mount } from '../ui.js';
import {
  listExercises,
  addExercise,
  updateExercise,
  deleteExercise,
} from '../db.js';
import { MEASUREMENT_TYPES, measurementLabel } from '../exercise-meta.js';
import { openExerciseInfo } from '../info.js';

// ---------- Seznam cviků ----------

export async function renderExercises() {
  const exercises = await listExercises();

  const addButton = el(
    'button',
    { class: 'btn btn-block', onClick: () => renderExerciseForm(null) },
    '+ Přidat cvik'
  );

  let listContent;
  if (exercises.length === 0) {
    listContent = el('div', { class: 'empty-state' }, [
      el('p', { text: 'Zatím žádné cviky.' }),
      el('p', { class: 'muted', text: 'Přidej první cvik tlačítkem nahoře.' }),
    ]);
  } else {
    listContent = el(
      'div',
      {},
      exercises.map((ex) => exerciseCard(ex))
    );
  }

  mount(
    el('section', { class: 'screen' }, [
      el('h2', { class: 'screen-title', text: 'Cviky' }),
      addButton,
      el('div', { style: 'height:16px' }),
      listContent,
    ])
  );
}

/** Karta jednoho cviku v seznamu. */
function exerciseCard(ex) {
  const altCount = ex.alternativeExerciseIds ? ex.alternativeExerciseIds.length : 0;

  return el('div', { class: 'card' }, [
    el('div', { class: 'row-between' }, [
      el('strong', { text: ex.name }),
      el('span', { class: 'badge', text: measurementLabel(ex) }),
    ]),
    ex.note ? el('p', { class: 'muted note-preview', text: ex.note }) : null,
    altCount > 0
      ? el('p', { class: 'muted', text: `Alternativy: ${altCount}` })
      : null,
    el('div', { class: 'card-actions' }, [
      el('button', { class: 'text-btn', onClick: () => openExerciseInfo(ex) }, 'ℹ️ Info'),
      el('button', { class: 'text-btn', onClick: () => renderExerciseForm(ex) }, 'Upravit'),
      el(
        'button',
        {
          class: 'text-btn danger',
          onClick: async () => {
            if (confirm(`Smazat cvik „${ex.name}"?`)) {
              await deleteExercise(ex.id);
              renderExercises();
            }
          },
        },
        'Smazat'
      ),
    ]),
  ]);
}

// ---------- Formulář (přidání / úprava) ----------

async function renderExerciseForm(existing) {
  // Pracovní kopie dat. U nového cviku výchozí hodnoty.
  const draft = existing
    ? {
        name: existing.name,
        measurementType: existing.measurementType,
        timeUnit: existing.timeUnit || 's',
        note: existing.note || '',
        videoUrl: existing.videoUrl || '',
        alternativeExerciseIds: [...(existing.alternativeExerciseIds || [])],
      }
    : {
        name: '',
        measurementType: 'weight_reps',
        timeUnit: 's',
        note: '',
        videoUrl: '',
        alternativeExerciseIds: [],
      };

  // Ostatní cviky = možné alternativy (bez toho, který zrovna upravujeme).
  const allExercises = await listExercises();
  const others = allExercises.filter((e) => !existing || e.id !== existing.id);

  // Vykreslení formuláře. Voláme znovu při změně typu měření (kvůli poli „jednotka").
  function draw() {
    mount(
      el('section', { class: 'screen' }, [
        el('h2', { class: 'screen-title', text: existing ? 'Upravit cvik' : 'Nový cvik' }),

        // Název
        el('div', { class: 'field' }, [
          el('label', { text: 'Název' }),
          el('input', {
            class: 'input',
            type: 'text',
            value: draft.name,
            placeholder: 'Např. Bench press',
            onInput: (e) => (draft.name = e.target.value),
          }),
        ]),

        // Typ měření (segmentovaná volba)
        el('div', { class: 'field' }, [
          el('label', { text: 'Jak se cvik měří' }),
          el(
            'div',
            { class: 'segmented' },
            MEASUREMENT_TYPES.map((t) =>
              el(
                'button',
                {
                  type: 'button',
                  class: t.value === draft.measurementType ? 'seg-btn active' : 'seg-btn',
                  onClick: () => {
                    draft.measurementType = t.value;
                    draw();
                  },
                },
                [el('span', { text: t.label }), el('small', { text: t.hint })]
              )
            )
          ),
        ]),

        // Jednotka času – jen když je typ „čas"
        draft.measurementType === 'time'
          ? el('div', { class: 'field' }, [
              el('label', { text: 'Jednotka času' }),
              el('div', { class: 'segmented' }, [
                unitButton('s', 'Sekundy', draft, draw),
                unitButton('min', 'Minuty', draft, draw),
              ]),
            ])
          : null,

        // Poznámka
        el('div', { class: 'field' }, [
          el('label', { text: 'Popis / poznámka k technice (nepovinné)' }),
          el('textarea', {
            class: 'textarea',
            placeholder: 'Např. na co si dát pozor při provedení.',
            onInput: (e) => (draft.note = e.target.value),
            text: draft.note,
          }),
        ]),

        // Odkaz na video
        el('div', { class: 'field' }, [
          el('label', { text: 'Odkaz na video (nepovinné)' }),
          el('input', {
            class: 'input',
            type: 'url',
            inputmode: 'url',
            placeholder: 'https://www.youtube.com/…',
            value: draft.videoUrl,
            onInput: (e) => (draft.videoUrl = e.target.value),
          }),
        ]),

        // Alternativy
        el('div', { class: 'field' }, [
          el('label', { text: 'Alternativní cviky (náhrady)' }),
          others.length === 0
            ? el('p', { class: 'muted', text: 'Zatím nejsou jiné cviky k výběru.' })
            : el(
                'div',
                { class: 'card' },
                others.map((o) => altCheckbox(o, draft))
              ),
        ]),

        // Akce
        el('div', { class: 'form-actions' }, [
          el('button', { class: 'btn btn-tonal', onClick: () => renderExercises() }, 'Zrušit'),
          el(
            'button',
            {
              class: 'btn',
              onClick: async () => {
                if (!draft.name.trim()) {
                  alert('Zadej prosím název cviku.');
                  return;
                }
                if (existing) await updateExercise(existing.id, draft);
                else await addExercise(draft);
                renderExercises();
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

/** Tlačítko pro volbu jednotky času. */
function unitButton(value, label, draft, redraw) {
  return el(
    'button',
    {
      type: 'button',
      class: value === draft.timeUnit ? 'seg-btn active' : 'seg-btn',
      onClick: () => {
        draft.timeUnit = value;
        redraw();
      },
    },
    label
  );
}

/** Řádek s checkboxem pro jednu alternativu. */
function altCheckbox(otherExercise, draft) {
  const checked = draft.alternativeExerciseIds.includes(otherExercise.id);
  const input = el('input', {
    type: 'checkbox',
    checked: checked,
    onChange: (e) => {
      if (e.target.checked) {
        draft.alternativeExerciseIds.push(otherExercise.id);
      } else {
        draft.alternativeExerciseIds = draft.alternativeExerciseIds.filter(
          (id) => id !== otherExercise.id
        );
      }
    },
  });
  return el('label', { class: 'check-row' }, [input, el('span', { text: otherExercise.name })]);
}
