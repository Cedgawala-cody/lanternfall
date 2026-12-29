/* page.js - for pages that change now and then. draw() runs only when stamp() changes; the small
   live parts made with t(), can() and fill() refresh in between without rebuilding anything. */
import { h, text, disable, bar } from './dom.js';
export function page(root, g, { stamp, draw }) {
  let was = null, live = [];
  const kit = {
    t: (fn, tag = 'span') => { const el = h(tag); live.push(() => text(el, fn())); return el; },
    can: (btn, fn) => { live.push(() => disable(btn, !fn())); return btn; },
    fill: (fn, color, label) => { const b = bar(color, !!label); live.push(() => b.set(Math.max(0, Math.min(1, fn())), label?.())); return b; },
    each: (fn) => { live.push(fn); },
  };
  const box = h('div.pagebody'); root.append(box);
  const view = { open() { was = null; }, update() { const now = String(stamp()); if (now !== was) { was = now; live = []; box.replaceChildren(...[draw(kit)].flat().filter(Boolean)); } for (const f of live) f(); }, redo() { was = null; view.update(); } };
  return view;
}
export const btn = (label, run, cls = '') => h(`button.btn${cls}`, { type: 'button', onclick: run }, label);
