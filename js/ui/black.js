/* black.js - background mode. The whole page is taken off the screen and nothing is drawn; only the game itself runs. */
import { h, icon, text } from './dom.js';
import { D, Decimal, fmt, duration } from '../core/bignum.js';
import { idleCard, findTile } from './idle.js';
import { art } from '../engine/art.js';
import { gradeScore } from '../engine/items.js';
import { heroLook } from '../config/cosmetics.js';
import { bossFor, nextBossFloor } from '../config/bosses.js';

const TOUCH = matchMedia('(pointer: coarse)').matches;
export function createBlack(g) {
  /* The idle screen: everything worth knowing, drawn once every two seconds and otherwise left alone, so it costs next to nothing. */
  const el = (tag = 'b') => h(tag), clock = el('div.ibclock'), ran = el(), floor = el(), next = el('span'), road = h('i'), foe = h('img', { alt: '' }), me = h('img.ibhero', { alt: '' }), state = el('span'), hours = el('span'), finds = h('div.lts'), findT = el('h3'), cells = {}, tip = h('p.ibtip', {}, TOUCH ? 'Tap twice to come back' : 'Click anywhere to come back');
  const cell = (id, pic, label, c) => { const v = el(), per = el('small'); cells[id] = { v, per }; return h('div.idlebox', { style: { '--c': c } }, icon(pic, 32), h('div', {}, v, h('span', {}, label), per)); };
  const flip = h('button.btn.slim', { type: 'button', onclick: (e) => { e.stopPropagation(); const o = g.s.settings; o.blackInfo = !o.blackInfo; g.changed(true); label(); peek(); } }), wake = h('button.btn.go', { type: 'button', onclick: (e) => { e.stopPropagation(); since = 0; back(); } }, 'Back to the game'), label = () => text(flip, g.s.settings.blackInfo ? 'Turn fully black when still' : 'Keep these details on');
  const info = h('div.blackinfo', {}, h('header.ibtop', {}, h('div', {}, h('span', {}, 'Running in the background for '), ran), clock),
    h('div.ibmain', {}, me, h('div', {}, floor, h('div.road', {}, road), next), h('div.ibfoe', {}, foe)),
    h('div.idlegrid', {}, cell('floors', 'flag', 'Floors climbed', '#ff7a4a'), cell('gold', 'gold', 'Gold earned', '#ffc62e'), cell('gems', 'gems', 'Gems', '#3fd9ff'), cell('levels', 'star', 'Levels', '#8a7dff'), cell('kills', 'sword', 'Enemies defeated', '#ff5c7a'), cell('bosses', 'crown', 'Bosses defeated', '#ff5c9a'), cell('items', 'bag', 'Items found', '#7be86a'), cell('dust', 'dust', 'Forge dust now', '#c59bff')),
    h('div.idlehaul', {}, findT, finds), h('p.idlehours', {}, h('span', {}, h('i.dotline.on'), state), hours), h('footer', {}, tip, h('div.row.gap', {}, flip, wake)));
  const box = h('dialog.blackout', { 'aria-label': 'The game is running in the background. Click to come back.' }, info);
  let from = null, dim = 0, since = 0, started = 0, touched = Date.now(), tick = 0, haul = [], foeKey = '', findKey = '';
  const per = (n, sec) => (sec < 60 ? '' : `${fmt(D(n).mul(3600 / sec))} an hour`);
  function draw() {
    const { s, sim } = g, now = sim.snapshot(), sec = (Date.now() - started) / 1000, nf = nextBossFloor(s.floor), b = bossFor(nf), put = (id, v, rate) => { text(cells[id].v, v); text(cells[id].per, rate || ''); };
    info.style.translate = `${[0, 9, 0, -9][Math.floor(sec / 120) % 4]}px ${[-6, 0, 6, 0][Math.floor(sec / 120) % 4]}px`;          // never quite the same place, so nothing burns in
    text(ran, duration(sec)); text(clock, new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })); text(floor, `Floor ${fmt(D(s.floor))}`); text(next, `Next: ${b.name}, floor ${fmt(D(nf))}`); road.style.width = `${Math.max(4, (5 - (nf - s.floor)) / 5 * 100)}%`;
    if (foeKey !== b.name) { foeKey = b.name; art.applyEnemy(foe, { ...b, boss: true }); } art.hero(me, heroLook(s, sim.st.cls), 0);
    const up = Math.max(0, now.best - from.best), gold = Decimal.max(0, now.gold.sub(from.gold)), gems = Math.max(0, now.gems - from.gems), kills = Math.max(0, now.kills - from.kills), bosses = Math.max(0, now.bosses - from.bosses), items = Math.max(0, now.items - from.items), lv = Math.max(0, now.level - from.level);
    put('floors', `+${fmt(up)}`, per(up, sec)); put('gold', `+${fmt(gold)}`, per(gold, sec)); put('gems', `+${fmt(gems)}`, `${fmt(s.gems)} in all`); put('levels', `+${fmt(lv)}`, `Now level ${fmt(D(s.level))}`); put('kills', fmt(kills), per(kills, sec)); put('bosses', fmt(bosses), per(bosses, sec)); put('items', fmt(items), per(items, sec)); put('dust', fmt(s.dust));
    haul = [...haul, ...sim.takeHaul(8)].sort((x, y) => y.item.rar - x.item.rar || gradeScore(y.item) - gradeScore(x.item)).slice(0, 8); const key = haul.map((x) => x.item.id).join(); if (key !== findKey) { findKey = key; finds.replaceChildren(...haul.map(findTile)); } text(findT, haul.length ? 'Best finds so far' : 'Nothing special found yet');
    text(state, s.paused ? 'Paused' : s.place ? 'Resting in town' : s.retry ? `Getting stronger for floor ${fmt(D(s.retry.floor))}` : s.auto.on ? 'Climbing, Autopilot is on' : 'Climbing'); text(hours, `Online ${duration(s.stats.online)}, offline ${duration(s.stats.offline)}`);
  }
  const peek = () => { box.classList.add('peek'); clearTimeout(dim); dim = setTimeout(() => box.classList.remove('peek'), 6000); };
  const back = (e) => { if (Date.now() - since < 400) return; e?.preventDefault(); e?.stopPropagation(); off(); };
  box.addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) peek(); }); box.addEventListener('click', (e) => (TOUCH && !box.classList.contains('peek') ? peek() : back(e)));   // on a phone the first tap only looks
  /* Keys never wake it: not the game's own shortcuts, and not Escape, which would close a dialog. */
  addEventListener('keydown', (e) => { if (!g.dark) return; e.stopImmediatePropagation(); if (e.key === 'Escape') e.preventDefault(); }, true);
  box.addEventListener('cancel', (e) => e.preventDefault()); box.addEventListener('close', () => { if (g.dark) box.showModal(); });
  function on() {
    if (g.dark || g.stopped) return;
    if (g.taskbar.popped) g.taskbar.closePop();
    g.dark = true; since = started = Date.now(); from = g.sim.snapshot(); g.sim.takeHaul(); haul = []; findKey = '-'; label(); box.classList.toggle('stay', g.s.settings.blackInfo); draw(); clearInterval(tick); tick = setInterval(() => { box.classList.toggle('stay', g.s.settings.blackInfo); if (!document.hidden && (g.s.settings.blackInfo || box.classList.contains('peek'))) draw(); }, 2000); document.body.append(box); document.body.classList.add('dark'); box.showModal(); peek(); g.renderer.layoutChanged(); g.beatRate(); g.awake?.(true);
  }
  function off() {
    if (!g.dark) return; g.dark = false; clearInterval(tick); g.sim.haul = [...haul, ...(g.sim.haul || [])]; g.awake?.(false); clearTimeout(dim); box.close(); box.remove(); document.body.classList.remove('dark'); touched = Date.now();
    g.beat(); g.beatRate(); g.renderer.layoutChanged(); g.renderer.scene.fit?.();
    if (Date.now() - started > 60000) idleCard(g, from, (Date.now() - started) / 1000);
  }
  /* Go black by itself after a while without a touch, if asked to. */
  for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(e, () => { touched = Date.now(); }, { passive: true, capture: true });
  setInterval(() => { const m = g.s.settings.blackAfter; if (m > 0 && !g.dark && !document.hidden && !g.taskbar.popped && Date.now() - touched > m * 60000 && !document.querySelector('dialog[open], .cinema')) on(); }, 5000);
  addEventListener('keydown', (e) => { if (!g.s.settings.hotkeys || e.key.toLowerCase() !== 'b' || e.repeat || g.dark || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select') || document.querySelector('dialog[open], .cinema')) return; on(); });
  return { on, off, peek, touch: (at) => { touched = at; } };
}
