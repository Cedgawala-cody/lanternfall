/* grind.js - the long game: daily and weekly quests, earned classes, heirlooms, legends, materials and rare finds. */
import { h, icon, bar } from '../dom.js';
import { page, btn } from '../page.js';
import { subnav } from '../subnav.js';
import { dialog } from '../overlay.js';
import { art } from '../../engine/art.js';
import { orePic } from '../../engine/oreart.js';
import { fmt } from '../../core/bignum.js';
import { AFFIXES, ELEMENTS } from '../../config/balance.js';
import { SPECIAL, classFor } from '../../config/classes.js';
import { classLook, lookOf } from '../../config/cosmetics.js';
import { heroLook } from '../../config/cosmetics.js';
import { MATS, PARTS, FINDS, HEIRLOOMS, WORKS, LEGENDS, LINES, FINAL, AREAS, areaOf, PAY } from '../../config/grind.js';
import * as G from '../../features/grind.js';
import { thinks } from '../../features/mind.js';
import { say } from '../../features/pilot.js';
import { dayEnds, weekEnds } from '../../features/clean.js';

const STAT = { atk: 'attack', hp: 'life', def: 'defense', gold: 'gold', xp: 'experience' };
const left = (ms) => { const m = Math.max(1, Math.floor(ms / 6e4)), d = Math.floor(m / 1440), hr = Math.floor(m / 60) % 24; return d ? `${d}d ${hr}h` : hr ? `${hr}h ${m % 60}m` : `${m}m`; };
const fxWords = (fx, k = 1) => Object.entries(fx).map(([a, v]) => `+${Math.round(v * k * 10) / 10}% ${AFFIXES[a].name.toLowerCase()}`).join(', ');
const COLOR = { part: '#6fd38a', work: '#ff9d5c', heir: '#ffa53d', legend: '#ff5c7a', class: '#ffcf4a', find: '#ff9ad8', mat: '#7f8fe0' };
/** The picture of anything in here. */
export function face(g, id, size = 56) {
  const im = h('img', { alt: '', class: 'gface', style: { width: `${size}px`, height: `${size}px` } }), kind = G.kindOf(id), d = MATS[id] || PARTS[id] || WORKS[id] || FINDS[id];
  if (d) { im.src = orePic(d.pic, d.pic.tier >= 3 ? COLOR[kind] : null); return im; } if (id[0] === '#') return icon(id.slice(1), size); if (id === '@crest') return icon('crown', size); if (id === '@mark') return icon('flag', size); if (id[0] === '*') return icon('scroll', size);
  if (kind === 'class') { art.hero(im, classLook(classFor(SPECIAL[id])), 2); return im; } const l = HEIRLOOMS[id] || LEGENDS[id]; art.hero(im, { ...heroLook(g.s, g.sim.st.cls), [l.slot]: lookOf(l.slot, l.look) }, 1); return im;
}
/** What it is good for. */
function gives(s, id) {
  const lv = Math.max(1, G.levelOf(s, id)); if (HEIRLOOMS[id]) return `${fxWords(HEIRLOOMS[id].fx, 1 + (lv - 1) * 0.4)}, always on. Also a look for your wardrobe.`; if (LEGENDS[id]) return `${Object.entries(LEGENDS[id].mult).map(([k, v]) => `+${Math.round((v + (lv - 1) * 0.05) * 100)}% ${STAT[k]}`).join(', ')} on top of everything else, always on.`;
  if (FINDS[id]) return `${fxWords(FINDS[id].fx)}. More copies give more.`; if (PARTS[id]) return 'A part for heirlooms, great works and classes.'; if (WORKS[id]) return 'A great work, for legends.'; if (MATS[id]) return `Drops in ${areaOf(MATS[id].area).name}${MATS[id].rare ? ', mostly from elites and bosses' : ''}.`; return '';
}
/** The window with the recipe. */
export function recipe(g, id) {
  document.querySelectorAll('dialog[open]').forEach((d) => d.closeNow?.()); const { s, sim } = g, kind = G.kindOf(id), lv = G.levelOf(s, id), c = kind === 'class' ? classFor(SPECIAL[id]) : null, smart = !!sim.plus, d = HEIRLOOMS[id] || LEGENDS[id];
  const again = () => { g.changed(true); g.renderer.tabs.grind.view?.update(); recipe(g, id); }, row = (k, n) => { const v = G.have(s, k), b = bar(v >= n ? '#54c98a' : '#6a78d1', true); b.set(Math.min(1, v / n), `${fmt(v)} / ${fmt(n)}`); const go = G.kindOf(k); return h(go ? 'button.gneed' : 'div.gneed', go ? { type: 'button', onclick: () => recipe(g, k) } : {}, face(g, k, 38), h('div', {}, h('b', {}, G.nameOf(k)), b)); };
  const wants = G.wants(s, id), cost = Object.entries(G.costOf(s, id)), ok = G.canMake(s, id), raw = Object.entries(G.missing(s, id)).filter(([k]) => MATS[k]), makes = !['mat', 'find'].includes(kind), area = MATS[id]?.area || FINDS[id]?.area;
  const box = dialog(G.nameOf(id), h('div.grecipe', {}, h('div.ghead', { style: { '--c': COLOR[kind] } }, face(g, id, 118), h('div', {}, h('p.gkind', {}, { part: 'Part', work: 'Great work', heir: 'Heirloom', legend: 'Legend', class: 'Earned class', find: 'Rare find', mat: 'Material' }[kind], lv > 0 && makes && ['heir', 'legend', 'class'].includes(kind) ? `, ${kind === 'class' ? 'rank' : 'level'} ${lv}` : ''), h('p', {}, c ? `${c.note} ${ELEMENTS[c.el].name}. ${fxWords(c.fx)}. No weak spot.` : gives(s, id)), d && h('p.dim.small', {}, d.text), kind === 'find' && h('p.dim.small', {}, `One boss in 500 has it. After 1,500 without it, it comes for certain. So far: ${fmt(s.grind.dry[id] || 0)}. You have ${G.have(s, id)}.`), kind === 'mat' && h('p', {}, 'You have ', h('b', {}, fmt(G.have(s, id))), '. Hunting there brings three times as much.'))),
    wants.length > 0 && h('div.gwants', {}, h('h3', {}, 'First you need'), wants.map(([t, met, k]) => h('button.gwant', { type: 'button', class: `gwant${met ? ' met' : ''}`, onclick: () => recipe(g, k) }, icon(met ? 'star' : 'lock', 18), t))),
    makes && h('div', {}, h('h3', {}, lv && ['heir', 'legend', 'class'].includes(kind) ? `For ${kind === 'class' ? 'rank' : 'level'} ${lv + 1}` : 'Takes'), h('div.gneeds', {}, cost.map(([k, n]) => row(k, n)))),
    makes && raw.length > 0 && h('p.dim.small', {}, `Still to find in all: ${raw.sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${fmt(n)} ${G.nameOf(k)}`).join(', ')}.`),
    h('div.row.gap.gacts', {}, makes && h('button.btn.go', { type: 'button', disabled: !ok, onclick: () => { const r = G.make(sim, id); if (!r) return; g.chimes.play(['part', 'work'].includes(r.kind) ? 'rare' : 'legendary'); g.toast(`Made: ${r.name}${r.level > 1 ? `, ${r.kind === 'class' ? 'rank' : 'level'} ${r.level}` : ''}`); if (r.kind === 'class' && r.first) { box.closeNow(); g.changed(true); } else again(); } }, lv && kind !== 'part' && kind !== 'work' ? 'Make it stronger' : 'Make it'),
      smart ? btn('Let your pilot get it', () => { sim.s.auto.on = sim.s.auto.think = true; const r = say(sim, `${makes ? 'make' : 'farm'} ${G.nameOf(id)}`); box.closeNow(); g.toast(r.t); g.changed(true); }, '.slim') : area && btn(`Hunt in ${areaOf(area).name}`, () => { const on = G.hunt(sim, area, FINDS[id]?.half); box.closeNow(); g.toast(on ? `Hunting in ${areaOf(area).name}` : `You climb until ${areaOf(area).name} is within reach, then you hunt there`); g.changed(true); }, '.slim'))), [{ label: 'Close' }]);
}
export default {
  id: 'grind', label: 'Grind', icon: 'chest',
  mount(root, g) {
    const S = () => g.s.grind, box = () => h('section.sect.gsect'), today = box(), classes = box(), forge = box(), legends = box(), stash = box();
    const card = (id, note) => { const lv = G.levelOf(g.s, id), ok = G.canMake(g.s, id), kind = G.kindOf(id); return h('button.gcard', { type: 'button', class: `gcard${ok ? ' ready' : ''}${lv ? ' own' : ''}`, style: { '--c': COLOR[kind] }, onclick: () => recipe(g, id) }, face(g, id, 84), h('b', {}, G.nameOf(id)), h('small', {}, note), ok && h('span.dot', {}, '!')); };
    const hunting = (kit) => { const H = S().hunt; return H && h('div.ghunt', {}, face(g, `${H.area}_a`, 40), h('div', {}, h('b', {}, `Hunting in ${areaOf(H.area).name}`), h('p.small', {}, g.sim.hunting ? `On floor ${fmt(g.sim.hunting)}. Three times as many materials here, and no climbing meanwhile.` : 'Not within reach yet, so you climb until it is.')), btn('Stop', () => { if (H.by !== 'you') say(g.sim, 'stop hunting'); G.stop(g.sim); g.changed(true); view.update(); }, '.slim')); };
    const row = (q) => { const b = bar(q.done ? '#54c98a' : '#6a78d1', true); b.set(q.got / q.goal, q.done ? 'Done' : `${fmt(q.got)} / ${fmt(q.goal)}`); return h('article.gquest', { class: `gquest${q.done ? ' done' : q.ready ? ' ready' : ''}` }, face(g, q.k, 56), h('div', {}, h('b', {}, q.name), h('p.small', {}, q.text), b), h('div.gpay', {}, h('span', {}, `${q.seals} ${q.seal}s`), h('span', {}, icon('gems', 16), q.gems), q.week && h('span', {}, icon('crown', 16), '1 Crest'), q.ready && btn('Claim', () => { const r = G.claim(g.sim, q.k, q.week); if (r) { g.chimes.play('rare'); g.toast(`${r.name}: +${r.seals} ${r.seal}s, +${r.gems} gems${r.mark ? ', and a Day Mark for doing all six' : ''}`); g.changed(true); view.update(); } }, '.go.slim'))); };
    const stampQ = (w) => G.quests(g.s, w).map((q) => `${q.got}${q.done}`).join();
    const pages = [
      page(today, g, { stamp: () => JSON.stringify([stampQ(false), stampQ(true), S().hunt, g.sim.hunting, g.s.auto.dailies, g.sim.plus, Math.floor(Date.now() / 6e4)]), draw: () => {
        const a = g.s.auto, dl = G.quests(g.s, false), n = dl.filter((q) => q.done).length, plus = thinks(g.sim);
        return [hunting(), h('div.gauto', {}, icon('auto', 44), h('div', {}, h('b', {}, a.dailies && plus ? 'Your pilot does these every day' : 'Let your pilot do these'), h('p.small', {}, plus ? 'It goes fishing, digs and hunts for them, also while the game is closed.' : 'Autopilot+ can fish, dig and hunt for them, every day. Without it, they count while you play.')), plus ? btn(a.dailies ? 'Switch off' : 'Do my dailies', () => { if (a.dailies) say(g.sim, 'stop doing dailies'); else g.toast(say(g.sim, 'do my dailies').t); if (!a.dailies) G.stop(g.sim); g.changed(true); view.update(); }, a.dailies ? '.slim' : '.go.slim') : null),
          h('div.row.spread', {}, h('h2', {}, `Today, ${n} of 6`), h('span.dim', {}, `New ones in ${left(dayEnds())}`)), h('p.dim.small', {}, `All six in one day give a Day Mark. You have ${fmt(S().marks)}.`), h('div.gquests', {}, dl.map(row)),
          h('div.row.spread', { style: { 'margin-top': '22px' } }, h('h2', {}, `This week, ${G.quests(g.s, true).filter((q) => q.done).length} of 6`), h('span.dim', {}, `New ones in ${left(weekEnds())}`)), h('p.dim.small', {}, `Each gives a Weekly Crest, for great works. You have ${fmt(S().crest)}.`), h('div.gquests', {}, G.quests(g.s, true).map(row))]; } }),
      page(classes, g, { stamp: () => JSON.stringify([S().seal, S().mat, S().marks, S().own, g.s.cls.seed, g.s.cls.score, g.s.roster.map((c) => c.score)]), draw: () => [h('h2', {}, 'Earned classes'), h('p.dim', {}, 'Never at the altar and never for sale. Each has its own daily and weekly quest, which give its Seals. A class you have can be raised in rank again and again.'), h('div.gcards', {}, G.KEYS.map((k) => { const lv = G.levelOf(g.s, k), c = G.costOf(g.s, k)[`*${k}`]; return card(k, `${lv ? `Rank ${lv}. ` : ''}${fmt(G.have(g.s, `*${k}`))} of ${fmt(c)} ${LINES[k].seal}s`); })),
        h('h2', { style: { 'margin-top': '24px' } }, 'The last one'), h('div.gfinal', {}, card(FINAL.key, G.levelOf(g.s, FINAL.key) ? `Rank ${G.levelOf(g.s, FINAL.key)}` : `${fmt(S().marks)} of ${FINAL.marks} Day Marks`), h('p', {}, 'The strongest class there is. It asks for all three legends, all six earned classes at rank 2, and a hundred days with every daily done. Nobody gets it quickly.'))] }),
      page(forge, g, { stamp: () => JSON.stringify([S().mat, S().crest, S().own, g.s.cls.seed, Object.values(g.s.craft.mat).map((v) => Math.min(200, Math.floor(v / 10)))]), draw: () => [h('h2', {}, 'Heirlooms'), h('p.dim', {}, 'Their bonus counts always, whatever you wear, and no ascension takes them. Make one again to raise its level, without an end.'), h('div.gcards', {}, Object.keys(HEIRLOOMS).map((k) => card(k, G.levelOf(g.s, k) ? `Level ${G.levelOf(g.s, k)}` : fxWords(HEIRLOOMS[k].fx)))),
        h('h2', { style: { 'margin-top': '24px' } }, 'Parts'), h('div.gcards.small', {}, Object.keys(PARTS).map((k) => card(k, `You have ${fmt(G.have(g.s, k))}`)))] }),
      page(legends, g, { stamp: () => JSON.stringify([S().mat, S().crest, S().own, S().finds, g.s.cls.seed]), draw: () => [h('h2', {}, 'Legends'), h('p.dim', {}, 'The longest grinds in the game. Each one takes weeks of great works, two heirlooms at level 5 and three rare finds.'), h('div.gcards.big', {}, Object.keys(LEGENDS).map((k) => card(k, G.levelOf(g.s, k) ? `Level ${G.levelOf(g.s, k)}` : gives(g.s, k).split(' on top')[0]))),
        h('h2', { style: { 'margin-top': '24px' } }, 'Great works'), h('p.dim.small', {}, `Each takes nine parts and a Weekly Crest. You have ${fmt(S().crest)} of those.`), h('div.gcards.small', {}, Object.keys(WORKS).map((k) => card(k, `You have ${fmt(G.have(g.s, k))}`))),
        h('h2', { style: { 'margin-top': '24px' } }, `Rare finds, ${Object.keys(FINDS).filter((k) => S().finds[k]).length} of 12`), h('p.dim.small', {}, 'Every boss of an area has a one in 500 chance to leave its own.'), h('div.gcards.small', {}, Object.keys(FINDS).map((k) => card(k, S().finds[k] ? `You have ${S().finds[k]}` : `${areaOf(FINDS[k].area).name} bosses`)))] }),
      page(stash, g, { stamp: () => JSON.stringify([S().mat, S().hunt, g.sim.hunting, g.s.runBest]), draw: () => [hunting(), h('h2', {}, 'Where to hunt'), h('p.dim', {}, 'Everything you fight leaves materials of its area. Hunt in one area for three times as much.'), h('div.gareas', {}, AREAS.map((a) => { const A = areaOf(a), on = S().hunt?.area === a; return h('article.garea', { style: { '--c': A.accent } }, h('div.row.spread', {}, h('h3', {}, A.name), btn(on ? 'Stop' : 'Hunt here', () => { if (on) G.stop(g.sim); else { if (g.sim.plus) say(g.sim, 'cancel'); G.hunt(g.sim, a); } g.changed(true); view.update(); }, on ? '.slim' : '.go.slim')), ['a', 'b'].map((x) => h('button.gmat', { type: 'button', onclick: () => recipe(g, `${a}_${x}`) }, face(g, `${a}_${x}`, 44), h('span', {}, G.nameOf(`${a}_${x}`)), h('b', {}, fmt(G.have(g.s, `${a}_${x}`)))))); }))] }),
    ];
    const nav = subnav([['today', 'Dailies', [today]], ['classes', 'Classes', [classes]], ['forge', 'Heirlooms', [forge]], ['legends', 'Legends', [legends]], ['stash', 'Materials', [stash]]], () => view.update());
    root.append(nav.el, today, classes, forge, legends, stash); const order = ['today', 'classes', 'forge', 'legends', 'stash'];
    const count = (l) => l.filter((k) => G.canMake(g.s, k)).length;
    const view = { show: (id) => nav.pick(id), open() { for (const p of pages) p.open(); }, update() { pages[order.indexOf(nav.open)].update(); nav.badge('today', G.ready(g.s)); nav.badge('classes', count([...G.KEYS, FINAL.key])); nav.badge('forge', count(Object.keys(HEIRLOOMS))); nav.badge('legends', count(Object.keys(LEGENDS))); } };
    return view;
  },
};
