/* trials.js - tower, world boss and arena. */
import { h, icon } from '../dom.js';
import { art } from '../../engine/art.js';
import { page, btn } from '../page.js';
import { subnav } from '../subnav.js';
import { duration, fmt } from '../../core/bignum.js';
import { ELEMENTS } from '../../config/balance.js';
import { person } from '../../config/people.js';
import { gradeOf } from '../../engine/items.js';
import { dayEnds, prowess } from '../../features/clean.js';
import * as T from '../../features/trials.js';

const bossPic = (e) => art.apply(h('img', { alt: '' }), 'boss', e.art, { art: e.art, color: e.color, deco: e.deco });
const pct = (v) => `${v > 0.995 ? '99+' : v < 0.01 ? 'under 1' : Math.round(v * 100)}%`;
export default {
  id: 'trials', label: 'Trials', icon: 'tower',
  mount(root, g) {
    const a = h('div'), b = h('div'), c = h('div'); const nav = subnav([['tower', 'Tower', [a]], ['world', 'World boss', [b]], ['arena', 'Arena', [c]]], () => view?.update()); root.append(nav.el, a, b, c);
    const busy = () => g.sim.trial || g.sim.duel || g.sim.raid || g.s.paused, start = (k) => { if (g.sim.startTrial(k)) g.renderer.battleTop(); else g.toast('Finish the current fight first'); };
    const auto = () => g.s.auto.on && g.s.auto.trials && h('p.autonote', {}, icon('auto', 18), 'Autopilot fights these for you. You can still step in and watch.');
    const tower = page(a, g, { stamp: () => `${g.s.tower.best}|${!!busy()}|${Math.round(g.sim.rating * 12)}|${g.s.auto.on}${g.s.auto.trials}`, draw: () => {
      const t = g.s.tower.best + 1, e = T.towerFoe(t), R = T.RULES[e.rule], o = T.foresee(g.sim.st, e, T.TOWER.time);
      return [auto(), h('div.towerpage', {}, h('div.towerstack', {}, [4, 3, 2, 1, 0, -1, -2].map((k) => { const n = t + k; if (n < 1) return h('div.tfloor.base', {}, 'Way in'); const x = T.towerFoe(n); return h('div.tfloor', { class: `tfloor${k === 0 ? ' now' : k < 0 ? ' done' : ''}` }, bossPic(x), h('div', {}, h('b', {}, `Floor ${n}`), h('div.small', {}, k < 0 ? 'Cleared' : T.RULES[x.rule].name)), n % 10 === 0 ? icon('egg', 20) : n % 5 === 0 && icon('comets', 20)); })),
        h('section.sect', {}, h('h2', {}, `Floor ${t}: ${e.name}`), h('div.bossframe', { style: { '--e': ELEMENTS[e.el].color } }, bossPic(e)), h('h3', {}, R.name), h('p', {}, R.text), h('p.dim', { style: { margin: '10px 0' } }, `About as strong as floor ${T.towerFloor(t)}. You have ${T.TOWER.time} seconds. ${o.win ? 'You should win this.' : o.kill > T.TOWER.time ? 'You are not doing enough damage yet.' : 'You would fall before it does.'}`), h('p', {}, `Reward: ${T.TOWER.gems + Math.floor(t / 10) * 2 + (t % 10 ? 0 : 60)} gems${t % 5 ? '' : ', a Comet Ticket'}${t % 10 ? '' : ', an egg'}`), h('div.acts', {}, h('button.btn.go', { type: 'button', disabled: !!busy(), onclick: () => start('tower') }, 'Climb'))))];
    } });
    const world = page(b, g, { stamp: () => { const w = T.worldState(g.s); return `${w.day}|${Math.round(w.left * 200)}|${T.strikesLeft(g.s)}|${g.s.world.paid}|${!!busy()}|${g.s.auto.on}${g.s.auto.trials}`; }, draw: ({ t }) => {
      const w = T.worldState(g.s), e = T.worldFoe(w.day), n = T.strikesLeft(g.s), W = g.s.world;
      return [auto(), h('section.worldboss', { style: { '--e': ELEMENTS[e.el].color } }, h('div.bossframe', {}, bossPic(e)), h('div', {}, h('p.small', {}, `Today at ${e.where}`), h('h2', {}, e.name), h('p', { style: { color: ELEMENTS[e.el].color } }, ELEMENTS[e.el].name), h('div.lifebar', { role: 'img', 'aria-label': `${Math.round(w.left * 100)}% life left` }, h('i.left', { style: { width: `${w.left * 100}%` } }), h('i.mine', { style: { width: `${Math.min(1, w.mine) * 100}%` } }), h('i.them', { style: { width: `${w.others * 100}%` } })), h('p.small', {}, h('b.kmine', {}, `You ${Math.round(w.mine * 100)}%`), h('span.kthem', {}, `Other adventurers ${Math.round(w.others * 100)}%`), `${Math.round(w.left * 100)}% left`),
        W.paid ? h('p.good', {}, 'Beaten! A new one arrives tomorrow.') : h('p', {}, `Beat it before midnight for ${T.WORLD.gems + W.hits * T.WORLD.perStrike} gems, 2 Comet Tickets and an egg. If it gets away, you still get half.`), h('p.dim', {}, t(() => `${T.strikesLeft(g.s)} of ${T.WORLD.strikes} strikes ready${T.nextStrike(g.s) ? `, next in ${duration(T.nextStrike(g.s) / 1000)}` : ''}. Leaves in ${duration(dayEnds() / 1000)}.`)), h('div.acts', {}, h('button.btn.go', { type: 'button', disabled: !!busy() || !n || W.paid, onclick: () => start('world') }, 'Strike for a minute')), h('p.dim.small', {}, `${W.slain} world bosses beaten so far.`)))];
    } });
    const arena = page(c, g, { stamp: () => { const x = g.s.arena; return `${x.league}|${x.rank}|${x.wins}|${x.losses}|${T.tickets(g.s)}|${!!busy()}|${prowess(g.s).toFixed(1)}`; }, draw: ({ t }) => {
      const x = g.s.arena, n = T.tickets(g.s);
      return [auto(), h('div.headrow', {}, h('div', {}, h('h2', {}, `${T.leagueName(x.league)}, rank ${x.rank}`), h('p.dim', {}, `${x.wins} won, ${x.losses} lost. Reach rank 1 to move up a league. There is always another league.`)), h('div', {}, t(() => `${T.tickets(g.s)} of ${T.ARENA.tickets} duels ready${T.nextTicket(g.s) ? `, next in ${duration(T.nextTicket(g.s) / 1000)}` : ''}`))),
        h('div.duels', {}, T.rivals(g.s).map((r) => { const p = person(r), gr = gradeOf(r.score); return h('div.duelcard', { style: { '--c': gr.color } }, h('b.rank', {}, `#${r.rank}`), art.hero(h('img', { alt: '' }), p.look), h('h3', {}, p.name), h('p.dim.small', {}, `${p.cls.name}, casts ${p.skill.name}`), h('p', {}, `Your chances: ${pct(T.arenaChance(g.s, r))}`), h('div.acts.fill', {}, h('button.btn.go.slim', { type: 'button', disabled: !n || !!busy(), onclick: () => { if (busy() || !T.spendTicket(g.s)) return; if (g.s.place) g.travel(null); g.sim.startDuel(r, { foe: r, gap: r.power - prowess(g.s) }); g.renderer.battleTop(); g.changed(true); } }, 'Duel'))); })), h('p.dim.small', {}, 'Everyone here is imaginary, and a good sport about it.')];
    } });
    const view = { open() { tower.open(); world.open(); arena.open(); }, update() { ({ tower, world, arena })[nav.open].update(); } };
    return view;
  },
};
