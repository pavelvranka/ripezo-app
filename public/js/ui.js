// ui.js
// Malí pomocníci na tvorbu HTML z JavaScriptu, ať se obrazovky píšou přehledně.

/**
 * Vytvoří HTML element.
 * @param {string} tag  Např. "div", "button".
 * @param {object} props  Vlastnosti: class, text, html, dataset, onClick, nebo běžné atributy.
 * @param {Array|Node|string} children  Potomci (elementy nebo texty).
 *
 * Příklad: el('button', { class: 'btn', onClick: () => alert('ahoj') }, 'Klikni')
 */
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(props)) {
    if (value == null) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      // onClick -> "click", onInput -> "input", ...
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) node.setAttribute(key, '');
    else if (value !== false) node.setAttribute(key, value);
  }

  const kids = Array.isArray(children) ? children : [children];
  for (const kid of kids) {
    if (kid == null || kid === false) continue;
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

/**
 * České skloňování podle počtu.
 * @example czPlural(2, 'cvik', 'cviky', 'cviků') -> 'cviky'
 */
export function czPlural(n, one, few, many) {
  if (n === 1) return one;
  if (n >= 2 && n <= 4) return few;
  return many;
}

/**
 * Vloží obrazovku do hlavního kontejneru (nahradí předchozí obsah).
 * @param {Node} node
 * @param {{keepScroll?: boolean}} [opts]  keepScroll = neposouvat na začátek
 *        (užitečné při překreslení během tréninku, ať stránka „neposkakuje").
 */
export function mount(node, opts = {}) {
  const app = document.getElementById('app');
  const y = window.scrollY;
  app.replaceChildren(node);
  window.scrollTo(0, opts.keepScroll ? y : 0);
}
