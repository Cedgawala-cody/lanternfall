/* dom.js - small DOM helpers. Setters remember the last value and skip the DOM
   when nothing changed, which is what keeps per-tick updates cheap. */
import { art } from '../engine/art.js';

export function h(tag, props = {}, ...kids) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

/** The same for drawings: vec('line', { x1: 0 }). Nothing on a page is ever built from a string of HTML. */
export function vec(tag, props = {}, ...kids) { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) if (v !== false && v !== null && v !== undefined) el.setAttribute(k, v); el.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return el; }

const memo = new WeakMap();
function changed(el, key, value) {
  let m = memo.get(el);
  if (!m) memo.set(el, (m = {}));
  if (m[key] === value) return false;
  m[key] = value;
  return true;
}
export const text = (el, v) => { v = String(v); if (changed(el, 't', v)) el.textContent = v; };
export const show = (el, on) => { if (changed(el, 'h', !!on)) el.hidden = !on; };
export const disable = (el, on) => { if (changed(el, 'd', !!on)) el.disabled = on; };
export const toggle = (el, cls, on) => { if (changed(el, 'c' + cls, !!on)) el.classList.toggle(cls, !!on); };
export const cssVar = (el, name, v) => { if (changed(el, 'v' + name, v)) el.style.setProperty(name, v); };
export const attr = (el, name, v) => { v = String(v); if (changed(el, 'a' + name, v)) el.setAttribute(name, v); };

export function bar(color, label = false, cls = '') {
  const fill = h('i'), span = label ? h('span') : null;
  const el = h('div.bar' + (cls ? '.' + cls : ''), color ? { style: { '--b': color } } : {}, fill, span);
  el.set = (frac, t) => {
    const f = Math.round(frac * 400) / 400;
    if (changed(fill, 'f', f)) fill.style.transform = `scaleX(${f})`;
    if (span && t !== undefined) text(span, t);
  };
  return el;
}

export const icon = (id, size) => { const im = h('img', { alt: '' }); if (size) im.style.width = size + 'px'; return art.apply(im, 'icon', id); };

/** Reconcile a keyed list: only new, removed or moved nodes touch the DOM. */
export function keyed(parent, items, key, make, update) {
  const map = parent._keyed ?? (parent._keyed = new Map()), alive = new Set();
  let cursor = parent.firstChild;
  for (const it of items) {
    const k = key(it);
    alive.add(k);
    let el = map.get(k);
    if (!el) { el = make(it); map.set(k, el); }
    update?.(el, it);
    if (el === cursor) cursor = cursor.nextSibling;
    else parent.insertBefore(el, cursor);
  }
  for (const [k, el] of map) if (!alive.has(k)) { el.remove(); map.delete(k); }
}

/** Restart a one-shot CSS animation by alternating its -a / -b twin classes. */
export function replay(el, name) {
  const next = el['_' + name] === 'a' ? 'b' : 'a';
  el.classList.remove(`${name}-a`, `${name}-b`);
  el.classList.add(`${name}-${next}`);
  el['_' + name] = next;
}
