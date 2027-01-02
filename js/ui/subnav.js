/* subnav.js - splits a long page into parts with one row of buttons at the top. */
import { h, show, text } from './dom.js';

/** parts: [[id, label, [elements]]]. Elements outside the open part are hidden. */
export function subnav(parts, onPick) {
  const btns = {}, el = h('div.subnav', { role: 'tablist' });
  let now = parts[0][0], ready = false;
  const nav = {
    el,
    get open() { return now; },
    pick(id) {
      now = id; if (ready) { const b = btns[id], x = b.offsetLeft - el.offsetLeft; if (x < el.scrollLeft || x + b.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollTo({ left: x - 24, behavior: 'smooth' }); }
      for (const [k, , els] of parts) { btns[k].setAttribute('aria-selected', String(k === id)); for (const x of els) x.classList.toggle('sub-off', k !== id); }
      if (ready) onPick?.(id);
    },
    badge(id, n) { const d = btns[id].dot; show(d, n); if (n) text(d, n); },
  };
  for (const [id, label] of parts) {
    const dot = h('span.dot', { hidden: true });
    btns[id] = h('button', { type: 'button', role: 'tab', 'data-sub': id, onclick: () => nav.pick(id) }, label, dot);
    btns[id].dot = dot; el.append(btns[id]);
  }
  nav.pick(now); ready = true;
  return nav;
}
