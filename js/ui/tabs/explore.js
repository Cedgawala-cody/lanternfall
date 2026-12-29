/* explore.js - everything there is to do besides climbing, as big buttons on one page. */
import { h, icon, show } from '../dom.js';
import { art } from '../../engine/art.js';
import { page } from '../page.js';
import { fmt } from '../../core/bignum.js';
import * as Home from '../../features/home.js';
import { levelOf } from '../../features/fishing.js';

export default {
  id: 'explore', label: 'Explore', icon: 'flag',
  mount(root, g) {
    const open = (id, part) => () => g.renderer.open(id, false, part), view = page(root, g, { stamp: () => JSON.stringify([g.s.fishing.n > 0 && levelOf(g.s.fishing.xp), g.s.mining.best, g.s.farm.plots.filter(Boolean).length, !!g.s.guild, g.cloud?.hub?.clan?.name, g.s.home.spots, g.together?.bossOn(), g.s.league.maps, !!g.cloud?.hub]), draw: () => {
      const s = g.s, H = s.home, pic = (u) => h('span.postcard', { style: { 'background-image': `url("${u}")` } }), card = (u, name, note, run, cls = '') => h(`button.place.bigplace${cls}`, { type: 'button', onclick: run }, pic(u), h('b', {}, name), h('span.small.dim', {}, note)), tile = (ic, name, note, run, hot) => h(`button.xtile${hot ? '.hot' : ''}`, { type: 'button', onclick: run }, icon(ic, 40), h('span', {}, h('b', {}, name), h('span.small.dim', {}, note)));
      const items = Home.SPOTS.map((p, i) => { const f = H.own.find((x) => x.id === H.spots[i]); return f && { ...p, f: Home.furniture(f) }; }).filter(Boolean), place = (id, o = {}) => art.procedural('place', id, o);
      return [h('h2', { style: { 'margin-bottom': '12px' } }, 'What do you want to do?'), h('div.places.xbig', {},
        card(place('harbor'), 'Fishing', s.fishing.n ? `Level ${levelOf(s.fishing.xp)}, ${fmt(s.fishing.n)} fish caught` : 'Just you and the water', () => g.mode.start('harbor')), card(place('mine'), 'Mining', s.mining.n ? `Deepest: ${fmt(s.mining.best)} m` : 'One shaft that never ends', () => g.mode.start('mine')), card(place('farm'), 'Garden', `${s.farm.plots.filter(Boolean).length} of ${s.farm.plots.length} beds planted`, () => g.mode.start('farm')),
        card(art.procedural('room', 'room', { wall: Home.WALLS[H.wall], floor: Home.WALLS[H.floor], items }), 'My house', 'Walk around with your pets', () => g.house.mine()), s.guild && card(place('house', { color: s.guild.color, emblem: s.guild.emblem }), 'Guild house', s.guild.name, () => g.house.guild()), card(place('square'), 'Town', 'Taverns, food, a hot spring', open('town'))),
      h('h2', { style: { margin: '24px 0 12px' } }, 'With other players'), h('div.xtiles', {},
        tile('sword', 'World boss', g.together?.bossOn() ? 'Here right now!' : 'At :10 and :40 every hour', () => (g.together.bossOn() ? g.together.joinBoss() : g.renderer.open('online', false, 'fights')), g.together?.bossOn()), tile('crown', 'Season', 'Free rewards and gift codes', open('online', 'season')), tile('star', 'Contests', 'Biggest fish, finest gem', open('online', 'contest')), tile('tower', 'Duels and dungeon', s.league.maps ? `${s.league.maps} treasure map${s.league.maps > 1 ? 's' : ''} waiting` : 'Fight real players\u2019 heroes', open('online', 'fights'), s.league.maps > 0), tile('shop', 'Market', 'Buy and sell for gems', open('online', 'market')), tile('party', 'Guild', g.cloud?.hub?.clan?.name || 'Join other players', open('guild', 'real')), g.cloud?.hub?.clan && tile('home', 'Shared guild house', 'Meet your guild mates', () => g.house.clan()), tile('hearts', 'Visit houses', 'See how others live', open('online', 'visit')))];
    } });
    return view;
  },
};
/** The button on the battle screen, and a word when a newer version of the game is out. */
export function setupExplore(g) {
  const b = h('button.evchip.xchip', { type: 'button', onclick: (e) => { e.stopPropagation(); g.renderer.open('explore'); } }, h('span.evpic', {}, icon('flag')), h('span', {}, 'Explore')); document.getElementById('arena-scene').append(b);
  setInterval(() => show(b, !(g.renderer.current === 'explore' && !g.renderer.focused)), 500);
  if (!/^https?:$/.test(location.protocol)) return; let mine = null, told = false; const look = async () => { if (told || g.stopped || document.hidden || !navigator.onLine) return; try { const v = /VERSION = '([^']+)'/.exec(await (await fetch(`sw.js?t=${Date.now()}`, { cache: 'no-store' })).text())?.[1]; if (!v) return; mine ??= v; if (v !== mine) { told = true; const n = h('button.newver', { type: 'button', onclick: () => { g.save.save(true); setTimeout(() => location.reload(), 300); } }, h('b', {}, 'A new version is ready'), h('span', {}, 'Tap to load it')); document.body.append(n); } } catch { /* later */ } };
  look(); setInterval(look, 4 * 60e3); document.addEventListener('visibilitychange', () => setTimeout(look, 1500));
}
