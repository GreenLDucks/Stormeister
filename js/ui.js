// Små DOM-hjælpere.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
let toastTimer;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}
// Ark fra bunden. Androids tilbageknap lukker det øverste ark i stedet for appen.
const openSheets = [];
let pendingBack = false;
const settledQueue = [];
export function whenSettled(fn) { pendingBack ? settledQueue.push(fn) : fn(); }
export function openSheet(...content) {
  const sheet = h('div', { class: 'sheet', role: 'dialog' }, h('div', { class: 'grab' }), ...content);
  const back = h('div', { class: 'backdrop' }, sheet);
  let closed = false;
  const close = fromPop => {
    if (closed) return; closed = true;
    back.remove(); openSheets.splice(openSheets.indexOf(close), 1);
    if (fromPop !== true && openSheets.length === 0 && !pendingBack) { pendingBack = true; history.back(); }
    if (close.onClosed) close.onClosed();
  };
  back.addEventListener('click', e => { if (e.target === back) close(); });
  if (openSheets.length === 0 && !pendingBack) history.pushState({ sheet: true }, '');
  document.getElementById('sheetHost').append(back);
  openSheets.push(close);
  const first = sheet.querySelector('input, textarea');
  if (first) setTimeout(() => first.focus(), 60);
  return close;
}
window.addEventListener('popstate', () => {
  if (pendingBack) {
    pendingBack = false;
    if (openSheets.length) history.pushState({ sheet: true }, '');
    while (settledQueue.length) settledQueue.shift()();
    return;
  }
  const top = openSheets[openSheets.length - 1];
  if (top) { top(true); if (openSheets.length) history.pushState({ sheet: true }, ''); }
});
export function confirmSheet(title, text, okLabel) {
  return new Promise(resolve => {
    let answer = false;
    const close = openSheet(h('h2', {}, title), h('p', { class: 'muted' }, text),
      h('div', { class: 'row' },
        h('button', { class: 'btn grow', onclick: () => close() }, 'Annuller'),
        h('button', { class: 'btn grow danger', onclick: () => { answer = true; close(); } }, okLabel)));
    close.onClosed = () => whenSettled(() => resolve(answer));
  });
}
