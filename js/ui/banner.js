/* banner.js - the scenic strip on top of a page: where you are, in one line, with what matters there right now. */
import { h, icon, text } from './dom.js';
import { art } from '../engine/art.js';
import { fmt, D } from '../core/bignum.js';
import { rating } from '../engine/stats.js';
import { pointsLeft } from '../features/skills.js';
import { questsReady } from '../engine/quests.js';

const n = (v) => fmt(D(v));
/* page: [scenery, one line, facts] */
const PAGES = {
  quests: ['tavern', 'Work for hire. Every finished contract pays.', (g) => [['scroll', `${n(questsReady(g.s))} ready`], ['marks', n(g.s.marks)]]],
  trials: ['shrine', 'Climb the tower, face the daily boss, duel in the arena.', (g) => [['tower', `Floor ${n((g.s.tower || g.s.trials.tower).best)}`]]],
  ascension: ['shrine', 'Begin again, and be stronger for good.', (g) => [['shards', n(g.s.shards)], ['star', `${n(g.s.stats.ascensions)}\u00d7`]]],
  ranks: ['square', 'Who has climbed the deepest?', (g) => [['flag', `Floor ${n(g.s.bestFloor)}`]]],
  squad: ['spring', 'Five heroes fight beside you.', (g) => [['shirt', `${n(Object.keys(g.s.heroes.own).length)} heroes`], ['gold', n(g.s.gold)]]],
  loadout: ['market', 'What you wear is what everybody sees.', (g) => [['bag', `${n(g.s.inventory.length)} in the bag`], ['dust', n(g.s.dust)]]],
  class: ['shrine', 'Your class decides how you fight.', (g) => [['hat', `${n(g.s.roster.length + 1)} owned`], ['gems', n(g.s.gems)]]],
  skills: ['farm', 'Grow your own way of fighting.', (g) => [['tree', `${n(pointsLeft(g.s))} ${pointsLeft(g.s) === 1 ? "point" : "points"}`], ['card', `${n(g.s.cards.own.length)} cards`]]],
  pets: ['farm', 'They hatch, grow, and carry you.', (g) => [['paw', `${n(g.s.pets.own.length)} pets`], ['treat', n(g.s.pets.treats)]]],
  town: ['square', 'Rest, meet people, and find a party.', (g) => [['party', `${n(g.s.party.length)} with you`]]],
  online: ['harbor', 'The season, contests and other players.', (g) => [['crown', `Step ${n(g.s.league.tier)}`]]],
  guild: ['house', 'Stronger together.', (g) => [['banner', g.s.guild?.name || 'No guild yet']]],
  craft: ['market', 'Materials come in by themselves. Make something of them.', (g) => [['ore', n(g.s.craft.mat.ore)], ['wood', n(g.s.craft.mat.wood)], ['herb', n(g.s.craft.mat.herb)]]],
  friends: ['tavern', 'Your rival, your party and their stories.', (g) => [['gift', n(g.s.gifts)]]],
  shops: ['market', 'New stock comes in all day long.', (g) => [['gold', n(g.s.gold)], ['gems', n(g.s.gems)]]],
  wardrobe: ['square', 'Dress up. Looks cost no strength.', () => []],
  titles: ['shrine', 'Wear what you have done above your head.', () => []],
  photo: ['harbor', 'Smile!', () => []],
  autopilot: ['mine', 'Choose what gets done for you.', (g) => [['auto', g.s.auto.on ? 'On' : 'Off']]],
  settings: ['tavern', 'Make the game yours.', () => []],
};
/** Put a banner on a page. Returns a function that keeps its facts fresh, or null. */
export function addBanner(g, def, page) {
  const P = PAGES[def.id]; if (!P) return null;
  const view = h('div.pagescene'), facts = h('div.pagefacts'); let was = '';
  page.prepend(h('header.pagebanner', {}, view, h('div.pageicon', {}, icon(def.icon, 44)), h('div.pagewords', {}, h('h2', {}, def.label), h('p', {}, P[1])), facts));
  art.placeLayer(view, P[0], P[0] === 'house' ? { color: g.s.guild?.color || '#b5483f', emblem: g.s.guild?.emblem } : {});
  return () => { let l; try { l = P[2](g); } catch { l = []; } const now = JSON.stringify(l); if (now !== was) { was = now; facts.replaceChildren(...l.map(([pic, t]) => h('span', {}, icon(pic, 20), String(t)))); } };
}
