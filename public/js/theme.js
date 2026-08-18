// theme.js
// Přepínání světlého/tmavého motivu.
// Volba se ukládá do localStorage (rychlé, dostupné hned při startu).
// Hodnoty: "system" (řídí se telefonem), "light", "dark".

const KEY = 'ripezo-theme';

/** Vrátí uloženou volbu motivu (výchozí "system"). */
export function getTheme() {
  const t = localStorage.getItem(KEY);
  return t === 'light' || t === 'dark' ? t : 'system';
}

/** Aplikuje motiv na stránku (nastaví/odebere atribut data-theme na <html>). */
export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') {
    root.setAttribute('data-theme', theme);
  } else {
    root.removeAttribute('data-theme'); // "system" = žádný atribut = dle systému
  }
}

/** Uloží volbu a hned ji aplikuje. */
export function setTheme(theme) {
  localStorage.setItem(KEY, theme);
  applyTheme(theme);
}
