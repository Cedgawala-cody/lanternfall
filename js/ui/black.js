/* black.js - background mode. The whole page is taken off the screen and nothing is drawn; only the game itself runs. */
import { h, text } from './dom.js';
import { fmt } from '../core/bignum.js';

const TOUCH = matchMedia('(pointer: coarse)').matches;
export function createBlack(g) {
  const floor = h('b'), rest = h('p'), info = h('div.blackinfo', {}, floor, rest, h('p', {}, TOUCH ? 'Tap again to come back' : 'Click to come back'));
  const box = h('dialog.blackout', { 'aria-label': 'The game is running in the background. Click to come back.' }, info);
  let from = null, dim = 0, since = 0, touched = Date.now();
  const peek = () => { const { s } = g; text(floor, `Floor ${fmt(s.floor)}`); text(rest, `Level ${fmt(s.level)}, ${fmt(s.gold)} gold, ${fmt(s.gems)} gems`); box.classList.add('peek'); clearTimeout(dim); dim = setTimeout(() => box.classList.remove('peek'), 4000); };
  const back = (e) => { if (Date.now() - since < 400) return; e?.preventDefault(); e?.stopPropagation(); off(); };
  box.addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) peek(); }); box.addEventListener('click', (e) => (TOUCH && !box.classList.contains('peek') ? peek() : back(e)));   // on a phone the first tap only looks
  /* Keys never wake it: not the game's own shortcuts, and not Escape, which would close a dialog. */
  addEventListener('keydown', (e) => { if (!g.dark) return; e.stopImmediatePropagation(); if (e.key === 'Escape') e.preventDefault(); }, true);
  box.addEventListener('cancel', (e) => e.preventDefault()); box.addEventListener('close', () => { if (g.dark) box.showModal(); });
  function on() {
    if (g.dark || g.stopped) return;
    if (g.taskbar.popped) g.taskbar.closePop();
    g.dark = true; since = Date.now(); from = g.sim.snapshot(); document.body.append(box); document.body.classList.add('dark'); box.showModal(); peek(); g.renderer.layoutChanged(); g.beatRate(); g.awake?.(true);
  }
  function off() {
    if (!g.dark) return; g.dark = false; g.awake?.(false); clearTimeout(dim); box.close(); box.remove(); document.body.classList.remove('dark'); touched = Date.now();
    g.beat(); g.beatRate(); g.renderer.layoutChanged(); g.renderer.scene.fit?.();
    const now = g.sim.snapshot(), up = now.best - from.best; if (Date.now() - since > 60000) g.toast(`While the screen was black: ${fmt(now.kills - from.kills)} enemies defeated${up > 0 ? `, ${up} floors deeper` : ''}, ${fmt(now.items - from.items)} items found.`, { ms: 9000 });
  }
  /* Go black by itself after a while without a touch, if asked to. */
  for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(e, () => { touched = Date.now(); }, { passive: true, capture: true });
  setInterval(() => { const m = g.s.settings.blackAfter; if (m > 0 && !g.dark && !document.hidden && !g.taskbar.popped && Date.now() - touched > m * 60000 && !document.querySelector('dialog[open], .cinema')) on(); }, 5000);
  addEventListener('keydown', (e) => { if (e.key.toLowerCase() !== 'b' || e.repeat || g.dark || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select') || document.querySelector('dialog[open], .cinema')) return; on(); });
  return { on, off, peek, touch: (at) => { touched = at; } };
}
