// Obrazovka: Nastavení – motiv + záloha dat.
import { el, mount } from '../ui.js';
import { getTheme, setTheme } from '../theme.js';
import { exportAllData, importAllData, getSetting, setSetting } from '../db.js';
import { serializeBackup, parseBackup } from '../logic.js';

const THEMES = [
  { value: 'system', label: 'Systém' },
  { value: 'light', label: 'Světlý' },
  { value: 'dark', label: 'Tmavý' },
];

export async function renderSettings() {
  const current = getTheme();
  const lastBackupAt = await getSetting('lastBackupAt', null);

  const themeButtons = THEMES.map((t) =>
    el(
      'button',
      {
        class: t.value === current ? 'btn' : 'btn btn-tonal',
        onClick: () => {
          setTheme(t.value);
          renderSettings();
        },
      },
      t.label
    )
  );

  mount(
    el('section', { class: 'screen' }, [
      el('h2', { class: 'screen-title', text: 'Nastavení' }),

      // --- Motiv ---
      el('div', { class: 'card' }, [
        el('h3', { text: 'Motiv' }),
        el('p', { class: 'muted', text: 'Vzhled appky – světlý, tmavý, nebo podle nastavení telefonu.' }),
        el('div', { class: 'button-row' }, themeButtons),
      ]),

      // --- Záloha dat ---
      el('div', { class: 'card' }, [
        el('h3', { text: 'Záloha dat' }),
        el('p', { class: 'muted', text: 'Data jsou jen v tomto zařízení. Občas si je zazálohuj do souboru – kdyby ses přesouval na jiný telefon nebo smazal appku.' }),
        el('p', { class: 'muted small', text: lastBackupAt ? `Poslední záloha: ${formatDateTime(lastBackupAt)}` : 'Zatím jsi nezálohoval.' }),
        needsBackupReminder(lastBackupAt)
          ? el('p', { class: 'reminder', text: '⚠️ Doporučujeme si data zazálohovat.' })
          : null,
        el('div', { class: 'button-row' }, [
          el('button', { class: 'btn', onClick: () => doExport() }, 'Exportovat zálohu'),
          el('button', { class: 'btn btn-tonal', onClick: () => doImport() }, 'Importovat zálohu'),
        ]),
      ]),
    ])
  );
}

// --- Export do souboru ---
async function doExport() {
  try {
    const data = await exportAllData();
    const backup = serializeBackup(data, new Date().toISOString());
    const json = JSON.stringify(backup, null, 2);

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ripezo-zaloha-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    await setSetting('lastBackupAt', new Date().toISOString());
    renderSettings();
  } catch (err) {
    alert('Export se nezdařil: ' + err.message);
  }
}

// --- Import ze souboru ---
function doImport() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.onchange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = parseBackup(text); // ověří, že je to záloha RIPEZO
      if (!confirm('Import PŘEPÍŠE všechna současná data v této appce. Pokračovat?')) return;
      await importAllData(data);
      alert('Data byla úspěšně obnovena. Appka se teď načte znovu.');
      location.reload();
    } catch (err) {
      alert('Import se nezdařil: ' + err.message);
    }
  };
  input.click();
}

/** Doporučit zálohu, když nikdy nezálohoval nebo je to víc než 14 dní. */
function needsBackupReminder(lastBackupAt) {
  if (!lastBackupAt) return true;
  const days = (Date.now() - new Date(lastBackupAt).getTime()) / (1000 * 60 * 60 * 24);
  return days > 14;
}

/** ISO čas -> "12. 8. 2026 14:30" */
function formatDateTime(iso) {
  const d = new Date(iso);
  const date = `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${date} ${time}`;
}
