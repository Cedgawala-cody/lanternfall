/* select.mjs - finds and tests elements by selector: everything the game's style sheets use. */
const memo = new Map();
export function compile(text) { let c = memo.get(text); if (!c) { c = list(text.trim()); memo.set(text, c); } return c; }
const cut = (t) => { const out = []; let d = 0, s = 0, q = ''; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (c === ',' && !d) { out.push(t.slice(s, i)); s = i + 1; } } out.push(t.slice(s)); return out.map((x) => x.trim()).filter(Boolean); };
const list = (t) => cut(t).map(one);
/** One selector becomes its parts from right to left: [{ simple tests }, combinator, ...] */
function one(t) {
  const parts = []; let cur = fresh(), i = 0, comb = null; const push = () => { parts.push({ ...cur, comb }); cur = fresh(); };
  if (/^[>+~]/.test(t)) { t = `:scope ${t}`; }
  while (i < t.length) {
    const c = t[i], rest = t.slice(i); let m;
    if ((m = /^\s*([>+~])\s*|^\s+/.exec(rest))) { push(); comb = m[1] || ' '; i += m[0].length; continue; }
    if (c === '*') { i++; continue; }
    if ((m = /^([#.])((?:[\w-]|[^\x00-\x7f]|\\.)+)/.exec(rest))) { if (m[1] === '#') { cur.id = m[2]; cur.sp += 1e6; } else { cur.cls.push(m[2].replace(/\\/g, '')); cur.sp += 1e3; } i += m[0].length; continue; }
    if ((m = /^\[\s*([\w-]+)\s*(?:([~|^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+))\s*(i)?)?\s*\]/.exec(rest))) { cur.att.push([m[1], m[2], m[3] ?? m[4] ?? m[5]]); cur.sp += 1e3; i += m[0].length; continue; }
    if ((m = /^::?(-?[\w-]+)/.exec(rest))) { const two = rest.startsWith('::'), name = m[1]; i += m[0].length; let arg = null; if (t[i] === '(') { let d = 0, j = i; do { if (t[j] === '(') d++; if (t[j] === ')') d--; j++; } while (d && j < t.length); arg = t.slice(i + 1, j - 1); i = j; }
      if (two || name === 'before' || name === 'after') { cur.pseudo = name; cur.sp += 1; continue; }
      const p = { name, arg }; if (['not', 'is', 'where', 'has'].includes(name)) { p.list = list(arg); if (name !== 'where') cur.sp += Math.max(0, ...p.list.map((x) => x.sp)); } else { cur.sp += 1e3; if (/^nth-/.test(name)) p.nth = nth(arg); } cur.ps.push(p); continue; }
    if ((m = /^[a-zA-Z][\w-]*/.exec(rest))) { cur.tag = m[0]; cur.sp += 1; i += m[0].length; continue; }
    throw new Error(`Selector not understood: ${t}`);
  }
  push(); parts.reverse(); return { parts, sp: parts.reduce((a, p) => a + p.sp, 0), pseudo: parts[0].pseudo || '', text: t, dynamic: /:(hover|active|focus)/.test(t) };
}
const fresh = () => ({ tag: '', id: '', cls: [], att: [], ps: [], sp: 0, pseudo: '' });
const nth = (a) => { a = a.trim(); if (a === 'odd') return [2, 1]; if (a === 'even') return [2, 0]; const m = /^([+-]?\d*)n\s*(?:([+-])\s*(\d+))?$/.exec(a); if (m) return [m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : Number(m[1]), m[3] ? Number(m[2] + m[3]) : 0]; return [0, Number(a)]; };
const isNth = ([a, b], i) => (a === 0 ? i === b : (i - b) / a >= 0 && (i - b) % a === 0);
const state = (el, k) => el.ownerDocument[k];
function simple(el, p, scope) {
  if (p.tag && el.localName !== p.tag) return false; if (p.id && el._attr.get('id') !== p.id) return false; for (const c of p.cls) if (!el.classList.set.has(c)) return false;
  for (const [k, op, v] of p.att) { const a = k === 'class' ? el.className : k === 'style' ? el.style.cssText : el._attr.get(k); if (a === undefined) return false; if (op === '=' ? a !== v : op === '~=' ? !a.split(/\s+/).includes(v) : op === '^=' ? !a.startsWith(v) : op === '$=' ? !a.endsWith(v) : op === '*=' ? !a.includes(v) : op === '|=' ? a !== v && !a.startsWith(`${v}-`) : false) return false; }
  for (const q of p.ps) if (!pseudo(el, q, scope)) return false; return true;
}
const sibs = (el) => el.parentNode?.children || (el.parentNode ? el.parentNode.childNodes.filter((c) => c.nodeType === 1) : [el]);
function pseudo(el, { name, list: l, nth: n }, scope) {
  switch (name) {
    case 'not': return !l.some((c) => matches(el, c, scope)); case 'is': case 'where': return l.some((c) => matches(el, c, scope)); case 'has': return l.some((c) => has(el, c));
    case 'hover': { for (let h = state(el, '_hover'); h; h = h.parentNode) if (h === el) return true; return false; } case 'active': { for (let h = state(el, '_press'); h; h = h.parentNode) if (h === el) return true; return false; } case 'focus': return state(el, '_focus') === el; case 'focus-visible': return state(el, '_focus') === el && !!el.ownerDocument._keys; case 'focus-within': return el.contains(state(el, '_focus'));
    case 'first-child': return sibs(el)[0] === el; case 'last-child': return sibs(el).at(-1) === el; case 'only-child': return sibs(el).length === 1; case 'nth-child': return isNth(n, sibs(el).indexOf(el) + 1); case 'nth-last-child': { const s = sibs(el); return isNth(n, s.length - s.indexOf(el)); }
    case 'nth-of-type': return isNth(n, sibs(el).filter((x) => x.localName === el.localName).indexOf(el) + 1); case 'first-of-type': return sibs(el).find((x) => x.localName === el.localName) === el; case 'last-of-type': return sibs(el).findLast((x) => x.localName === el.localName) === el;
    case 'empty': return !el.childNodes.some((c) => c.nodeType === 1 || c._t); case 'disabled': return el._attr.has('disabled'); case 'enabled': return !el._attr.has('disabled'); case 'checked': return !!el._checked; case 'root': return el.localName === 'html'; case 'scope': return scope ? el === scope : el.localName === 'html'; case 'open': return el._attr.has('open'); case 'modal': return !!el._modal; case 'placeholder-shown': return !el.value; default: return false;
  }
}
function has(el, c) { const last = c.parts.at(-1), rel = last.ps.some((p) => p.name === 'scope') && c.parts.length > 1 ? c.parts.at(-2).comb : ' '; if (rel === '+') { const n = el.nextElementSibling; return !!n && matches(n, c, el); } if (rel === '~') { for (let n = el.nextElementSibling; n; n = n.nextElementSibling) if (matches(n, c, el)) return true; return false; } const go = (n) => n.childNodes.some((k) => k.nodeType === 1 && (matches(k, c, el) || go(k))); return go(el); }
export function matches(el, c, scope, i = 0) {
  const p = c.parts[i]; if (!simple(el, p, scope)) return false; if (i === c.parts.length - 1) return true;
  switch (p.comb) {
    case '>': return el.parentNode?.nodeType === 1 && matches(el.parentNode, c, scope, i + 1); case ' ': for (let n = el.parentNode; n?.nodeType === 1; n = n.parentNode) if (matches(n, c, scope, i + 1)) return true; return false;
    case '+': { const n = el.previousElementSibling; return !!n && matches(n, c, scope, i + 1); } case '~': for (let n = el.previousElementSibling; n; n = n.previousElementSibling) if (matches(n, c, scope, i + 1)) return true; return false; default: return true;
  }
}
