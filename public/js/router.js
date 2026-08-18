// router.js
// Jednoduchý router podle #hash v adrese (např. #/exercises).
// Hash-router funguje i offline a bez nastavování serveru.

const routes = {};
let notFoundHandler = () => {};

/** Zaregistruje obrazovku pro danou cestu. Handler smí být i async. */
export function route(path, handler) {
  routes[path] = handler;
}

/** Handler pro neznámou cestu. */
export function setNotFound(handler) {
  notFoundHandler = handler;
}

/** Aktuální cesta z adresy (bez "#"), výchozí "/". */
export function currentPath() {
  return location.hash.replace(/^#/, '') || '/';
}

/** Přejde na cestu. Když jsme na ní už teď, jen ji překreslí. */
export function navigate(path) {
  if (currentPath() === path) renderCurrent();
  else location.hash = path;
}

/** Spustí router a vykreslí aktuální obrazovku. */
export function startRouter() {
  window.addEventListener('hashchange', renderCurrent);
  renderCurrent();
}

function renderCurrent() {
  const path = currentPath();
  const handler = routes[path] || notFoundHandler;
  handler(path);
}
