/* guide.js - the first steps of a new player: one small button that always names the next useful thing, and pays for it.
   It is gone for good after the last step, and players who are already far never see it. */
import { h, icon, text, show } from './dom.js';

const PAY = 100;
const STEPS = [
  ['comets', 'Summon ten heroes', (s) => s.wish.pulls >= 10, (g) => g.renderer.open('summon'), 'You start with ten Comet Tickets'],
  ['shirt', 'Fill your squad', (s) => s.heroes.line.length >= Math.min(5, Object.keys(s.heroes.own).length) && s.heroes.line.length > 2, (g) => g.renderer.open('squad'), 'Press Best five'],
  ['flag', 'Reach floor 10', (s) => s.bestFloor >= 10, (g) => g.renderer.open('arena'), 'It climbs by itself. Tap the enemy to help'],
  ['scroll', 'Look at your quests', null, (g) => g.renderer.open('quests'), 'Finished ones pay gems'],
  ['chest', 'Enhance your weapon', (s) => Object.keys(s.grind.enh.weapon?.lv || {}).length > 0, (g) => g.renderer.open('grind', false, 'enh'), 'It takes 12 materials of one area'],
  ['mug', 'Visit a town', (s) => !!s.place, (g) => g.renderer.open('town'), 'Pick any place to go there'],
  ['fish', 'Catch a fish', (s) => s.fishing.n > 0, (g) => g.mode.start('harbor'), 'Drop the line and pull when it bites'],
  ['chest', 'Finish a daily quest', (s) => s.grind.marks > 0 || Object.keys(s.grind.seal).length > 0, (g) => g.renderer.open('grind', false, 'today'), 'They earn special classes'],
  ['star', 'Ascend for the first time', (s) => s.stats.ascensions > 0, (g) => g.renderer.open('ascension'), 'From floor 40 on. Weapons stay'],
];
export const GUIDE_END = STEPS.length;
export function setupGuide(g) {
  const pic = h('span.evpic'), what = h('b'), note = h('span.gnote'), chip = h('div.guidechip', { hidden: true }, h('button.guidego', { type: 'button', onclick: (e) => { e.stopPropagation(); const st = STEPS[g.s.guide]; if (!st) return; g.renderer.focus(false); st[3](g); if (!st[2]) next(); } }, pic, h('span', {}, what, note)), h('button.guidex', { type: 'button', title: 'Hide these first steps', 'aria-label': 'Hide these first steps', onclick: (e) => { e.stopPropagation(); g.s.guide = GUIDE_END; g.changed(true); tick(); } }, '\u00d7'));
  document.getElementById('arena-scene').append(chip); let drawn = -1;
  const next = () => { const last = ++g.s.guide >= GUIDE_END; g.s.gems += PAY; g.chimes.play('rare'); g.toast(last ? `You know the way now. +${PAY} gems` : `Well done. +${PAY} gems`, { kind: 'story', color: 'var(--gold)', pic: 'gems' }); g.changed(true); };
  function tick() {
    const st = STEPS[g.s.guide]; show(chip, !!st && !g.dark && !g.s.place && !g.sim.raid && !g.sim.duel); if (!st) return; if (st[2]?.(g.s)) { next(); return tick(); }
    if (drawn !== g.s.guide) { drawn = g.s.guide; pic.replaceChildren(icon(st[0])); text(what, st[1]); text(note, st[4]); }
  }
  setInterval(() => { if (!g.stopped) tick(); }, 1500); tick();
}
