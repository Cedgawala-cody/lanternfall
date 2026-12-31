/* mounts.js - the Sky Stable banner, its film, and the stable of exclusive mounts. */
import { h, icon } from '../dom.js';
import { art } from '../../engine/art.js';
import { page, btn } from '../page.js';
import { fmt, duration } from '../../core/bignum.js';
import { ELEMENTS, GACHA_TIERS } from '../../config/balance.js';
import { weekEnds } from '../../features/clean.js';
import * as M from '../../features/mounts.js';
import { dialog } from '../overlay.js';
import { cinema } from '../cinema.js';
import { fxLine } from './squad.js';

const SHOE = 'Golden Horseshoe', pic = (id, cls = 'steedpic') => art.mount(h(`img.${cls}`, { alt: '' }), id), tierOf = (d) => GACHA_TIERS[d.tier];
const kindOf = (d) => (d.kind === 'Only in the Store' ? `${tierOf(d).name}, only in the Store` : d.kind === 'First of its kind' ? `${tierOf(d).name}, first of its kind` : `${tierOf(d).name} ${d.kind}`);
const about = (d) => `${ELEMENTS[d.el].name}. ${fxLine(d.fx)}, +${M.RULES.haste}% attack speed.`;
/** Flaps its wings while it is on the page. */
function alive(im, id) { const reel = art.mountReel(id); if (!reel) return im; let n = 0; const beat = () => { if (!im.isConnected && n > 3) return; if (!document.hidden && !document.body.classList.contains('calm')) im.src = reel[n % 4]; n++; setTimeout(beat, 170); }; beat(); return im; }
export function mountSheet(g, id, after = () => {}) {
  const d = M.mountInfo(id), own = g.s.mounts.own[id], T = tierOf(d), on = g.s.mounts.ride === id;
  dialog(d.name, h('div.herosheet', { style: { '--e': T.color } }, h('div.splash.thingsplash', {}, alive(pic(id), id)), h('div', {}, h('p', {}, h('b', { style: { color: T.color } }, kindOf(d))), h('p', { style: { margin: '8px 0' } }, about(d)), own ? h('p', {}, `Level ${M.levelOf(own)}, met ${own.n + 1} time${own.n ? 's' : ''}: gifts at ${Math.round(M.powerOf(own) * 100)}%.`) : h('p.dim', {}, 'Not in your stable yet.'))),
    [own && { label: on ? 'Get off' : 'Ride', kind: on ? '' : 'go', run: () => { ride(g, on ? '' : id); after(); } }, { label: 'Close' }].filter(Boolean));
}
function ride(g, id) { g.s.mounts.ride = id; g.sim.recompute(); g.gear(true); }
/** Call one or ten, and show the film. */
export function callOn(g, n, done = () => {}) {
  const r = M.call(g.s, n); if (!r) return g.toast(`Not enough gems or ${SHOE}s yet`);
  g.sim.recompute(); g.gear(true); done(); const best = r.reduce((a, b) => (b.tier > a.tier ? b : a)), again = M.canCall(g.s, n), P = M.price(g.s, n);
  cinema(g, r.map((x) => { const d = M.mountInfo(x.id), T = tierOf(d); return { stars: d.tier + 3, color: T.color, el: ELEMENTS[d.el].color, name: d.name, sub: kindOf(d), detail: about(d), note: x.won ? 'Featured!' : x.isNew ? 'New!' : `Met again, +${Math.round(M.RULES.perCopy * 100)}%`, big: (im) => { im.classList.add('thing', 'steedpic'); art.mount(im, x.id); } }; }),
    { scene: 'sky', shape: art.mountReel(best.id) || [`assets/mounts/${M.mountInfo(best.id).pic}.png`], calm: g.s.settings.reducedMotion || g.s.settings.quickPull, again: again ? { label: [`Call ${n} again`, icon(P.bridles ? 'bridles' : 'gems', 18), fmt(P.bridles || P.gems)], run: () => callOn(g, n, done) } : null });
}
export const thumb = () => pic(M.featured().mythic, 'steedthumb');
export function skyBanner(g, { t, can, fill }, again) {
  const F = M.featured(), d = M.mountInfo(F.mythic), T = tierOf(d), y = g.s.mounts.pity, cost = (n) => { const el = h('span.costs'); let was = ''; return { el, paint() { const p = M.price(g.s, n), k = JSON.stringify(p); if (k !== was) { was = k; el.replaceChildren(h('span.price', {}, icon(p.bridles ? 'bridles' : 'gems', 20), fmt(p.bridles || p.gems))); } } }; }, one = cost(1), ten = cost(10);
  const row = (k, name, max, tier) => h('div.pityrow', {}, h('span', { style: { color: GACHA_TIERS[tier].color } }, name), fill(() => g.s.mounts.pity[k] / max, GACHA_TIERS[tier].color), h('b', {}, t(() => max - g.s.mounts.pity[k])));
  return h('section.herobanner.thingbanner.sky', { style: { '--e': ELEMENTS[d.el].color } }, h('div.cine-rays'), h('div.bannerart.pedestal.mounts', {}, alive(pic(F.mythic), F.mythic)),
    h('div.bannerwords', {}, h('p.small', {}, t(() => `Limited, ends in ${duration(weekEnds() / 1000)}`)), h('h2', {}, 'The Sky Stable'), h('button.featured', { type: 'button', onclick: () => mountSheet(g, F.mythic) }, h('b', {}, d.name), h('span.tierchip', { style: { color: T.color } }, T.name), h('span.small', {}, about(d))),
      h('div.fours', {}, F.legends.map((id) => { const x = M.mountInfo(id); return h('button', { type: 'button', title: `${x.name}, details`, style: { '--e': tierOf(x).color }, onclick: () => mountSheet(g, id) }, pic(id, 'steedpic'), h('span', {}, x.name)); }))),
    h('div.bannerfoot', {}, h('div.pitybox', {}, h('div.small', {}, 'Certain within this many calls'), row('epic', 'Epic', M.RULES.epic, 1), row('legend', 'Legendary', M.RULES.legend, 2), row('mythic', 'Mythic', M.RULES.mythic, 3), h('div.small', {}, t(() => (g.s.mounts.sure ? `The next Mythic is certain to be the ${d.name}` : `The next Mythic has a 50% chance to be the ${d.name}`)))),
      h('div', {}, h('div.row.small.have', {}, 'You have ', icon('bridles', 18), h('b', {}, t(() => fmt(g.s.mounts.bridles))), `${SHOE}s`), h('div.row', {}, can(btn(['Call 1', one.el], () => callOn(g, 1, again)), () => { one.paint(); return M.canCall(g.s, 1); }), can(btn(['Call 10', ten.el], () => callOn(g, 10, again), '.go'), () => { ten.paint(); return M.canCall(g.s, 10); })))));
}
export const skyRules = () => dialog('Rates and rules', h('div.rules', {}, h('ul', {}, [`${M.RULES.rates.map((v, i) => `${GACHA_TIERS[i].name} ${(v * 100).toFixed(1)}%`).join(', ')}.`, `An Epic or better at least every ${M.RULES.epic} calls, a Legendary within ${M.RULES.legend}, a Mythic within ${M.RULES.mythic}.`, 'A Mythic has a 50% chance to be the featured one. If it is not, the next one will be. That promise carries over to next week.',
  `There are ${M.BREEDS.length} named breeds. Once you know a breed, it often sends a foal in colours of its own, or a wild mount nobody has seen before. There is no last one.`, `Meeting the same mount again makes its gifts ${Math.round(M.RULES.perCopy * 100)}% stronger, without limit. Riding raises its level.`, `${SHOE}s come from Calamity bosses and every ${M.RULES.tower}th Tower floor. They are used before gems.`].map((x) => h('li', {}, x)))));

/** The stable page. */
export function mountPage(root, g) {
  let shown = 40, tier = -1; const redo = () => view.redo();
  const view = page(root, g, { stamp: () => { const m = g.s.mounts; return JSON.stringify([m.ride, m.pulls, Object.keys(m.own).length, m.own[m.ride] && M.levelOf(m.own[m.ride]), shown, tier]); }, draw: ({ t, fill }) => {
    const { s } = g, m = s.mounts, all = M.ranked(s), list = tier < 0 ? all : all.filter((id) => M.mountInfo(id).tier === tier), d = M.riding(s), o = d && m.own[d.id], lv = o && M.levelOf(o);
    const top = d ? h('section.petmain.mounted', { style: { '--e': ELEMENTS[d.el].color } }, alive(pic(d.id), d.id), h('div', {}, h('h2', {}, d.name, ' ', h('span', { style: { color: tierOf(d).color } }, tierOf(d).name)), h('p.dim', {}, d.kind), h('p', {}, about({ ...d, fx: Object.fromEntries(Object.entries(d.fx).map(([k, v]) => [k, Math.round(v * M.powerOf(o) * 10) / 10])) })), h('div', { style: { margin: '10px 0' } }, fill(() => (o.xp - M.xpAt(lv)) / (M.xpAt(lv + 1) - M.xpAt(lv)), '#8ee08a', () => `Level ${lv}`)), h('div.row', {}, btn('Get off', () => { ride(g, ''); redo(); }, '.slim'))))
      : h('section.petmain', {}, h('div', {}, h('h2', {}, 'You are on foot'), h('p.dim', {}, all.length ? 'Pick a mount below. Until then a grown pet can carry you.' : 'Exclusive mounts answer at the Sky Stable: dragons, griffins, a phoenix, and wild ones nobody has seen.')));
    return [h('div.headrow', {}, h('div', {}, h('h2', {}, `Exclusive mounts: ${all.length}`), h('p.dim.small', {}, 'The one you ride gives all its gifts. Each of the others adds +2% attack and life.')), btn([icon('bridles', 18), t(() => `Call a mount (${fmt(m.bridles)})`)], () => g.renderer.open('summon', false, 'mounts'), '.go')), top,
      all.length > 0 && h('div.row', { style: { margin: '14px 0 10px' } }, [[-1, 'All'], ...GACHA_TIERS.map((x, i) => [i, x.name])].map(([v, name]) => h('button.btn.slim', { type: 'button', class: `btn slim${v === tier ? ' go' : ' quiet'}`, onclick: () => { tier = v; view.update(); } }, name)), all.length > 40 && btn('Send home all but the best 40', () => { const n = M.sendHome(s, 40); g.sim.recompute(); g.changed(true); g.toast(`${n} went home. The one you ride learned from them.`); redo(); }, '.slim.quiet')),
      h('div.stable.mounts', {}, list.slice(0, shown).map((id) => { const x = M.mountInfo(id), q = m.own[id]; return h('button.petcard', { type: 'button', style: { '--c': tierOf(x).color }, 'aria-pressed': String(id === m.ride), onclick: () => mountSheet(g, id, redo) }, pic(id), h('b', {}, x.name), h('span.small', {}, x.kind === 'First of its kind' ? tierOf(x).name : x.kind), h('span.small.dim', {}, `Level ${M.levelOf(q)}${q.n ? `, +${q.n}` : ''}`), id === m.ride && h('em', {}, 'Carries you')); })),
      list.length > shown && h('div.row.mid', {}, btn('Show more', () => { shown += 60; view.update(); }))];
  } });
  return view;
}
