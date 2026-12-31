/* tour.js - the tutorial: a light that moves from one part of the screen to the next and says what it is for.
   New players see it once, right after they have chosen a name. Everyone can start it again under Menu > Tutorial.
   Also here: the Beta Tester pack, which is offered after the tutorial while it can be claimed. */
import { h, icon } from './dom.js';
import { dialog } from './overlay.js';
import { art } from '../engine/art.js';
import { classLook, heroLook, lookOf } from '../config/cosmetics.js';
import { SPECIAL, classFor } from '../config/classes.js';
import { ASCEND, COMBAT } from '../config/balance.js';
import { OUTFITS, HONOURS, NAMES } from '../config/exclusive.js';
import { HEIRLOOMS } from '../config/grind.js';
import { fxText } from '../config/titles.js';
import { BETA_PACK, BETA_WEAPON, betaOpen } from '../config/beta.js';
import { hand } from '../features/give.js';
import { gift } from '../features/grind.js';
import { INTRO } from '../config/story.js';
import { play, setupStory } from './story.js';

const PAY = 200, byText = (sel, t) => [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().startsWith(t) && e.offsetParent);
/* [title, words, picture, what to light up, what to open first]. No target: the words stand in the middle. */
const STEPS = (g) => { const R = g.renderer, tab = (id) => () => R.tabs[id].btn, group = (id) => () => R.groups[R.tabs[id].group].btn, open = (id, part) => () => R.open(id, false, part); return [
  ['Welcome to Lanternfall', 'Your hero climbs an endless stair by himself, even while the game is closed. You decide what he becomes. This short tour shows you where everything is.', 'star', null, () => R.focus(true)],
  ['The battle', `Your hero and his squad fight on their own. Click the enemy when you want to help. ${COMBAT.killsPerFloor} wins open the next floor, and a boss waits on every fifth one.`, 'sword', () => document.getElementById('arena-scene')],
  ['Your strength', 'Life, attack, and damage per second. The round buttons are your skills and heroes. They fire by themselves.', 'heart', () => document.getElementById('hud')],
  ['Summon heroes', 'You start with 30 Comet Tickets, enough for ten heroes. Spend them here on heroes, relics, companions and mounts.', 'comets', group('summon'), open('summon')],
  ['Your squad', 'Up to five heroes fight beside you. Press \u201cBest five\u201d whenever you have found new ones.', 'shirt', tab('squad'), open('squad')],
  ['Gear', 'Enemies drop gear, and the better piece is put on for you. Weapons are yours for good: no new start takes them away.', 'gear', tab('loadout'), open('loadout')],
  ['The long grind', 'Daily and weekly quests, special classes to earn, enhancements, and legends that take months. This is the reason to come back every day.', 'chest', tab('grind'), open('grind')],
  ['Ascension', `When the climb gets slow, ascend, from floor ${ASCEND.minFloor} on. You start at floor 1 again, but much stronger, and you climb higher than before.`, 'star', tab('ascension'), open('ascension')],
  ['The world', 'Towns, guilds, and other players to fight, trade and talk with.', 'mug', group('town'), open('town')],
  ['Explore', 'When you want a break from the stairs: fishing, mining and your own garden.', 'fish', () => document.querySelector('#arena-scene .xchip'), () => R.focus(true)],
  ['Autopilot', 'It does the chores for you: rewards, forging, squad and gear. Switch it on or off here, and choose its jobs under Menu.', 'auto', () => R.pilot],
  ['Everything else', 'Settings, wardrobe, titles, gift codes, the wiki with every answer, and this tutorial are in the menu.', 'scroll', () => R.menuBtn],
  ['You are ready', 'The small button on the battle always names a good next step, and pays gems for it. Have fun up there.', 'flag', () => document.querySelector('.guidechip:not([hidden])'), () => R.focus(true)],
]; };

let running = null;
export function startTour(g, done) {
  if (running) return; document.querySelectorAll('dialog[open]').forEach((d) => d.closeNow?.()); const steps = STEPS(g); let at = 0;
  const hole = h('div.tourhole'), pic = h('span.tourpic'), title = h('h2'), words = h('p'), dots = h('div.tourdots', { 'aria-hidden': 'true' }, steps.map(() => h('i'))), back = h('button.btn.slim', { type: 'button', onclick: () => go(at - 1) }, 'Back'), next = h('button.btn.go', { type: 'button', onclick: () => go(at + 1) }), skip = h('button.tourskip', { type: 'button', onclick: () => end(false) }, 'Skip the tutorial');
  const card = h('div.tourcard', { role: 'group', 'aria-live': 'polite' }, h('div.tourtop', {}, pic, title), words, h('div.tourfoot', {}, dots, back, next), skip), box = h('dialog.tour', { 'aria-label': 'Tutorial' }, hole, card);
  /* Put the light on its target and the words where they do not cover it. */
  const place = () => {
    const el = steps[at][3]?.(), r = el?.getBoundingClientRect(), W = innerWidth, H = innerHeight, c = card.getBoundingClientRect(), pad = 6, seen = r && r.width > 4 && r.bottom > 0 && r.top < H; box.classList.toggle('mid', !seen);
    if (!seen) { Object.assign(card.style, { left: `${(W - c.width) / 2}px`, top: `${Math.max(12, (H - c.height) / 2)}px` }); return; }
    const x = Math.max(2, r.left - pad), y = Math.max(2, r.top - pad), x2 = Math.min(W - 2, r.right + pad), y2 = Math.min(H - 2, r.bottom + pad); Object.assign(hole.style, { left: `${x}px`, top: `${y}px`, width: `${x2 - x}px`, height: `${y2 - y}px` });
    const cx = Math.min(W - c.width - 12, Math.max(12, (x + x2) / 2 - c.width / 2)); let left = cx, top; if (H - y2 > c.height + 26) top = y2 + 14; else if (y > c.height + 26) top = y - c.height - 14; else if (W - x2 > c.width + 26) { left = x2 + 14; top = Math.max(12, (y + y2 - c.height) / 2); } else if (x > c.width + 26) { left = x - c.width - 14; top = Math.max(12, (y + y2 - c.height) / 2); } else top = y2 - c.height - 16; Object.assign(card.style, { left: `${left}px`, top: `${Math.min(H - c.height - 12, Math.max(12, top))}px` });
  };
  const go = (n) => { if (n >= steps.length) return end(true); at = Math.max(0, n); const [t, w, p, , open] = steps[at]; open?.(); title.textContent = t; words.textContent = w; pic.replaceChildren(icon(p, 40)); back.hidden = !at; skip.hidden = at === steps.length - 1; next.textContent = at === 0 ? 'Show me' : at === steps.length - 1 ? 'Start playing' : 'Next'; [...dots.children].forEach((d, i) => d.classList.toggle('on', i <= at)); place(); requestAnimationFrame(place); next.focus({ preventScroll: true }); };
  const end = (all) => { clearInterval(watch); removeEventListener('resize', place); box.close(); box.remove(); running = null; const first = !g.s.tour; g.s.tour = 1; if (first && all) { g.s.gems += PAY; g.chimes.play('rare'); g.toast(`Tutorial finished. +${PAY} gems`, { color: 'var(--gold)', pic: 'gems' }); } g.renderer.focus(true); g.changed(true); done?.(); };
  box.addEventListener('cancel', (e) => { e.preventDefault(); end(false); }); box.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1); e.stopPropagation(); });
  box.closeNow = () => end(false); document.body.append(box); box.showModal(); running = box; const watch = setInterval(place, 300); addEventListener('resize', place); go(0);
}

/* ---------- The Beta Tester pack ---------- */
const clock = (g) => g.cloud?.live?.time?.() ?? Date.now();
export const betaWaits = (g) => !g.s.beta && betaOpen(clock(g));
/** Hands everything over, once. */
export function claimBeta(g) {
  if (!betaWaits(g)) return false; g.s.beta = clock(g); gift(g.sim, BETA_WEAPON); for (const [kind, id, n] of BETA_PACK) hand(g.sim, { kind, id, n }); g.chimes.play('legendary'); g.toast('Welcome, Beta Tester! Everything is yours for good.', { color: 'var(--gold)', ms: 8000, pic: 'gift' }); g.gear?.(true); g.changed(true); g.save?.save?.(true); return true;
}
export function openBeta(g, gone) {
  const c = classFor(SPECIAL.beta), hero = art.hero(h('img', { alt: '' }), classLook(c), 3), wear = art.hero(h('img', { alt: '' }), { ...heroLook(g.s, g.sim.st.cls), ...Object.fromEntries(Object.entries(OUTFITS.firstlight.look).map(([p, l]) => [p, lookOf(p, l)])) }, 3), w = HEIRLOOMS[BETA_WEAPON];
  const row = (p, a, b) => h('li', {}, icon(p, 34), h('div', {}, h('b', {}, a), h('p.small', {}, b)));
  dialog('Beta Tester pack', h('div.betabox', {}, h('div.betahero', {}, h('figure', {}, hero, h('figcaption', {}, c.name)), h('figure', {}, wear, h('figcaption', {}, OUTFITS.firstlight.name))), h('p', {}, 'Thank you for playing while the game is still being finished. This is free, once per account, until 28 February 2027. You keep it all for good.'),
    h('ul.betalist', {}, row('hat', `${c.name} class`, 'As strong as the best at the altar, and never found there.'), row('sword', w.name, 'A beta weapon that is always on, through every ascension: +25% attack, +25% experience. You can raise its level.'), row('chest', 'Mythic gear, all eight pieces', 'For the floor you have reached.'), row('shirt', `${OUTFITS.firstlight.name} outfit`, OUTFITS.firstlight.note), row('crown', `\u201c${HONOURS.beta.text}\u201d title`, `While you wear it: ${fxText(HONOURS.beta.fx)}.`), row('star', `${NAMES.firstlight.name} name colour`, 'Everyone sees it in chat and in town.'), row('gems', '3,000 gems and 20 Comet Tickets', 'For a good start.'))),
  [{ label: 'Later' }, { label: 'Claim everything', kind: 'go', run: () => { if (claimBeta(g)) gone?.(); } }]);
}

/** Started once, when the game opens. */
export function setupTour(g) {
  const R = g.renderer; setupStory(g); R.addMenu('flag', 'Tutorial', () => startTour(g)); let item = null, asked = false; const gone = () => { item?.remove(); item = null; };
  setInterval(() => {
    if (g.stopped || g.dark || document.hidden) return; const open = betaWaits(g); if (open && !item) { R.addMenu('gift', 'Beta Tester pack', () => openBeta(g, gone)); item = R.saveEl.previousElementSibling; } else if (!open && item) gone();
    if (document.querySelector('dialog[open], .cinema, .gate, #admin') || g.sim.duel || g.sim.raid || g.s.place) return;
    if (!g.s.story.intro) { play(g, INTRO, () => { g.s.story.intro = 1; g.changed(true); if (!g.s.tour) startTour(g); }); return; } if (!g.s.tour) return startTour(g); if (open && !asked) { asked = true; openBeta(g, gone); }
  }, 900);
}
