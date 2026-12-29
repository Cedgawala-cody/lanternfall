/* overlay.js - toasts and dialogs. */
import { h } from './dom.js';
import { fmt, duration } from '../core/bignum.js';

export function toast(message, { color, ms = 4500 } = {}) {
  const box = document.getElementById('toasts');
  while (box.children.length >= 4) box.firstChild.remove();
  const el = h('div.toast', color ? { style: { '--c': color } } : {}, message);
  box.append(el);
  setTimeout(() => el.remove(), ms);
}

/** buttons: [{ label, kind, run }]. A button closes the dialog unless run returns false. */
export function dialog(title, body, buttons = [{ label: 'Close', kind: 'go' }], { locked = false } = {}) {
  const box = h('dialog', { 'aria-label': title });
  const close = () => { box.close(); box.remove(); };
  box.append(h('h2', {}, title), ...[].concat(body), h('div.foot', {}, buttons.map((b) =>
    h('button.btn' + (b.kind ? '.' + b.kind : ''), { type: 'button', onclick: () => { if (b.run?.() !== false) close(); } }, b.label))));
  box.addEventListener('cancel', (e) => { e.preventDefault(); if (!locked) close(); });
  document.body.append(box);
  box.showModal();
  box.closeNow = close;
  return box;
}

export function awaySummary(r) {
  const rows = [
    ['Enemies defeated', fmt(r.kills)], ['Bosses defeated', fmt(r.bosses)], ['Floors gained', r.floors > 0 ? `+${r.floors}` : '0'],
    ['Levels gained', r.levels > 0 ? `+${r.levels}` : '0'], ['Gold earned', fmt(r.gold)], ['Items found', fmt(r.items)],
    ['Legendary or better', fmt(r.legendaries)], ['Gems', `+${fmt(Math.max(0, r.gems))}`],
  ];
  return [h('p.dim', { style: { 'margin-bottom': '14px' } }, `You were away for ${duration(r.seconds)}. The lantern stayed lit.`),
    h('dl.kv', {}, rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))];
}
