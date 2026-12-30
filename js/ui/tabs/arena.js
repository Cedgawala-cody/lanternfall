/* arena.js - floor controls, hero numbers and the combat log. */
import { h, icon, text, show, disable, keyed } from '../dom.js';
import { art } from '../../engine/art.js';
import { fmt, pct, duration } from '../../core/bignum.js';
import { ELEMENTS, AFFIXES, HERO } from '../../config/balance.js';
import { biomeOf } from '../../engine/sim.js';
import { gradeOf } from '../../engine/items.js';
import { bossFor, nextBossFloor, TRAITS } from '../../config/bosses.js';
import { elementMult } from '../../engine/stats.js';

const KEYED = ['elem', 'boss', 'comp', 'gold', 'xp', 'luck'];

export default {
  id: 'arena', label: 'Arena', icon: 'sword',
  mount(root, g) {
    const status = h('p'), foe = h('p.dim'), ahead = h('p.dim');
    const go = (d) => () => { g.s.retry = null; g.s.autoAdvance = false; auto.checked = false; g.sim.goTo(g.s.floor + d); g.changed(); };
    const back10 = h('button.btn.slim', { type: 'button', onclick: go(-10) }, '\u221210'), back = h('button.btn.slim', { type: 'button', onclick: go(-1) }, '\u22121');
    const fwd = h('button.btn.slim', { type: 'button', onclick: go(1) }, '+1'), deepest = h('button.btn.slim', { type: 'button', onclick: () => { g.sim.goTo(g.s.runBest); g.changed(); } }, 'Deepest');
    const auto = h('input', { type: 'checkbox', checked: g.s.autoAdvance, onchange: () => { g.s.autoAdvance = auto.checked; if (!auto.checked) g.s.retry = null; g.changed(); } });
    const retry = h('button.btn.go.wide', { type: 'button', onclick: () => { g.sim.retryNow(); g.changed(); } }, 'Try again now');

    const rows = {}, stats = h('dl.statgrid'), main = h('div.statbig');
    const add = (k, label) => { rows[k] = h('dd'); stats.append(h('div', {}, h('dt', {}, label), rows[k])); };
    for (const [k, label, pic, c] of [['atk', 'Attack', 'sword', '#ff9a3c'], ['hp', 'Life', 'heart', '#ff4f7d'], ['def', 'Defense', 'shirt', '#3fb6ff']]) { rows[k] = h('b'); main.append(h('div', { style: { '--c': c } }, icon(pic, 34), h('div', {}, h('span', {}, label), rows[k]))); }
    add('aspd', 'Attacks per second'); add('crit', 'Crit chance'); add('critDmg', 'Crit damage'); add('regen', 'Life per second');
    for (const k of KEYED) add(k, AFFIXES[k].name);

    const totals = {}, life = h('dl.statgrid.plain');
    for (const [k, label] of [['best', 'Deepest floor'], ['kills', 'Enemies defeated'], ['hit', 'Biggest hit'], ['grade', 'Best gear grade found'], ['online', 'Time online'], ['offline', 'Time offline']]) { totals[k] = h('dd'); life.append(h('div', {}, h('dt', {}, label), totals[k])); }
    const log = h('ol.log'), empty = h('p.dim', {}, 'Notable finds, bosses and defeats will be listed here.');

    const bossPic = h('img', { alt: '' }), bossName = h('h2'), bossAt = h('span.bossat'), road = h('i'); let drawn = 0;
    root.append(h('div.arenapage', {},
      h('section.nextboss', {}, h('div.bosspicbox', {}, bossPic), h('div', {}, bossAt, bossName, ahead, h('div.road', {}, road))),
      h('div.cols', {},
        h('section.sect', {}, h('h2', {}, 'Your hero'), main, stats),
        h('div', {}, h('section.sect', {}, h('h2', {}, 'Where to fight'), status, foe,
          h('div.stepper', {}, back10, back, fwd, deepest), retry,
          h('label.check', {}, auto, h('span', {}, 'Keep pushing deeper', h('br'), h('span.dim.small', {}, 'After a defeat, farm one floor up and retry automatically.')))),
        h('section.sect', {}, h('h2', {}, 'So far'), life))),
      h('section.sect', {}, h('h2', {}, 'Log'), empty, log)));

    let top = null;
    return {
      update() {
        const { s, sim } = g, st = sim.st, r = s.retry, e = sim.enemy, el = ELEMENTS[biomeOf(s.floor).el];
        auto.checked = s.autoAdvance;
        text(status, s.paused ? 'Paused. Nothing happens until you resume.'
          : r && s.autoAdvance ? `Farming floor ${s.floor}. Next try at floor ${r.floor} in ${duration(Math.max(0, r.at - s.stats.playTime))}, or sooner if you get stronger.`
          : s.autoAdvance ? `Pushing past floor ${s.floor}.` : `Farming floor ${s.floor}. Bosses are skipped.`);
        const m = e ? elementMult(st.weaponEl, e.el) : 1;
        text(foe, e ? `${e.name}, ${ELEMENTS[e.el].name}. ${m > 1 ? 'Your weapon is strong against it.' : m < 1 ? 'Your weapon is weak against it.' : 'No elemental advantage.'}` : `Mostly ${el.name} enemies here.`);
        const nf = nextBossFloor(s.floor), nb = bossFor(nf);
        if (drawn !== nf) { drawn = nf; art.applyEnemy(bossPic, { ...nb, boss: true }); text(bossName, nb.name); text(bossAt, `Next boss, floor ${nf}`); bossPic.closest('.nextboss').style.setProperty('--c', nb.color || '#9a4bff'); text(ahead, nb.traits.map((t) => `${TRAITS[t].name}: ${TRAITS[t].text}`).join('. ') || 'No special tricks.'); }
        road.style.width = `${Math.max(4, Math.min(100, (5 - (nf - s.floor)) / 5 * 100))}%`;
        show(back10, s.floor > 10); show(back, s.floor > 1); show(fwd, s.floor < s.runBest); show(deepest, s.floor < s.runBest);
        show(retry, r && s.autoAdvance);
        text(rows.atk, fmt(st.atk)); text(rows.hp, fmt(st.hp)); text(rows.def, fmt(st.def));
        text(rows.aspd, st.aspd.toFixed(2) + (st.aspd >= HERO.maxAspd ? ' (max)' : ''));
        text(rows.crit, pct(st.crit)); text(rows.critDmg, '+' + pct(st.critDmg)); text(rows.regen, pct(st.regen));
        for (const k of KEYED) text(rows[k], '+' + pct(st.pools[k]));
        text(totals.best, s.bestFloor); text(totals.kills, fmt(s.stats.kills)); text(totals.hit, fmt(s.stats.bestHit)); const bg = gradeOf(s.stats.bestGrade); text(totals.grade, s.stats.items ? bg.text : 'None yet'); totals.grade.style.color = s.stats.items ? bg.color : ''; text(totals.online, duration(s.stats.online)); text(totals.offline, duration(s.stats.offline)); totals.online.title = `Played in all, also before this was counted apart: ${duration(s.stats.playTime)}`;
        if (s.log[0] !== top) {
          top = s.log[0];
          show(empty, !top);
          keyed(log, s.log, (l) => l, (l) => h('li', {}, h('time', {}, new Date(l.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })), h('span', { style: { color: l.c || 'inherit' } }, l.t)));
        }
      },
    };
  },
};
