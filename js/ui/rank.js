/* rank.js - ranks beside a name, and the owner's tools for making and giving them. */
import { h } from './dom.js';
import { paintName } from './paint.js';
import { dialog } from './overlay.js';
import { ranksOf, topRank, idsOf, allRanks, rankBy, holders, saveRank, dropRank, giveRank, BUILT_IN, LONGEST } from '../online/ranks.js';

const light = (c) => { const n = parseInt(c.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); };
export const chip = (r) => (r ? h(`span.rank${(light(r.a) + light(r.b)) / 2 > 165 ? '.dark' : ''}`, { style: { '--a': r.a, '--b': r.b } }, r.n) : null);
/** <before> name <after> TOP 3. Without any of them the name comes back as it was. A list with places of its own gives the place. */
export const withRank = (uid, el, place) => { const r = ranksOf(uid), t = place === undefined ? r.t : topRank(place); return r.p || r.s || t ? h('span.ranked', {}, chip(r.p), el, chip(r.s), chip(t)) : el; };
/** The same for a name tag that stays on the screen and changes. */
export function nameTag(el, uid, name, paint = null) {
  const { p, s, t } = ranksOf(uid), key = JSON.stringify([p, s, t, name, paint]); if (el._rank === key) return; el._rank = key;
  el.replaceChildren(...[chip(p), paintName(h('span.nm', {}, name), paint), chip(s), chip(t)].filter(Boolean)); el.classList.toggle('hasrank', !!(p || s || t));
}

const fail = (g) => () => g.toast('That did not work. Check your internet.');
/** Make a rank, or change one. */
export function editRank(g, id = '', then = null) {
  const was = rankBy(id) || { n: '', a: '#8b5cf6', b: '#ec4899' }, name = h('input', { type: 'text', maxlength: String(LONGEST), value: was.n, placeholder: 'For example VIP', 'aria-label': 'Name of the rank', autocomplete: 'off' });
  const a = h('input', { type: 'color', value: was.a, 'aria-label': 'First colour' }), b = h('input', { type: 'color', value: was.b, 'aria-label': 'Second colour' }), look = h('div.rankshow'), read = () => ({ n: name.value.trim(), a: a.value, b: b.value });
  const draw = () => look.replaceChildren(h('span.ranked', {}, chip({ ...read(), n: name.value.trim() || 'RANK' }), h('b', {}, g.s.title.name || 'Name')), h('span.ranked', {}, h('b', {}, g.s.title.name || 'Name'), chip({ ...read(), n: name.value.trim() || 'RANK' }))); for (const x of [name, a, b]) x.addEventListener('input', draw); draw();
  const box = dialog(id ? 'Change this rank' : 'New rank', h('div.rankform', {}, name, h('div.row.gap', {}, h('label', {}, 'Colours ', a, ' ', b)), look), [{ label: 'Cancel' }, { label: 'Save', kind: 'go', run: () => {
    const r = read(); if (!r.n) { name.focus(); return false; } if (allRanks().some(([k, x]) => k !== id && x.n.toLowerCase() === r.n.toLowerCase())) { g.toast('There is a rank with that name already.'); return false; }
    saveRank(g.cloud.live, id, r).then(() => { box.closeNow(); g.toast(`${r.n} is saved`); then?.(); }, fail(g)); return false;
  } }]); name.focus(); return box;
}
/** Two lists on a player's card: before the name, and after it. */
export function rankPicker(g, p) {
  const box = h('div.rankpick'), draw = () => { const now = idsOf(p.uid); box.replaceChildren(...[['p', 'Before the name'], ['s', 'After the name']].map(([side, t]) => h('label', {}, h('span', {}, t), h('select', { onchange: (e) => { const id = e.target.value; giveRank(g.cloud.live, p.uid, p.name, side, id).then(() => { g.toast(id ? `${p.name} has the rank ${rankBy(id)?.n}` : `Rank taken from ${p.name}`); draw(); }, fail(g)); } }, h('option', { value: '' }, 'None'), ...allRanks().map(([k, r]) => h('option', { value: k, selected: now[side] === k }, r.n))))), h('button.btn.slim', { type: 'button', onclick: () => editRank(g, '', draw) }, 'New rank')); };
  draw(); return box;
}
/** The page in the owner's panel. */
export function ranksPage(g) {
  const el = h('div'), draw = () => {
    if (!g.cloud?.live) return el.replaceChildren(h('section', {}, h('h3', {}, 'Ranks'), h('p.dim.small', {}, 'Ranks need the online version, signed in with the admin account.')));
    const L = g.cloud.live, B = (t, run, k = '') => h(`button.btn.slim${k}`, { type: 'button', onclick: run }, t), who = holders();
    return el.replaceChildren(h('section', {}, h('h3', {}, 'Ranks'), h('p.dim.small', {}, 'A rank stands before or after a player\u2019s name, everywhere others see it. It has nothing to do with titles.'),
      h('div.ranklist', {}, allRanks().map(([id, r]) => h('div.line', {}, chip(r), B('Change', () => editRank(g, id)), !BUILT_IN[id] && B('Delete', () => dialog(`Delete ${r.n}?`, h('p', {}, 'Everybody who has it loses it.'), [{ label: 'Cancel' }, { label: 'Delete', kind: 'danger', run: () => { dropRank(L, id).then(() => g.toast(`${r.n} is gone`), fail(g)); } }]), '.danger')))), B('New rank', () => editRank(g), '.go')),
    h('section', {}, h('h3', {}, 'Who has one'), h('p.dim.small', {}, 'To give one, tap a player\u2019s name in the chat, or type /rank Ced before VIP in the console.'), h('div.line', {}, h('b', {}, 'You'), rankPicker(g, { uid: g.cloud.me.uid, name: g.s.title.name })), who.filter(([uid]) => uid !== g.cloud.me.uid).map(([uid, x]) => h('div.line', {}, withRank(uid, h('b', {}, x.n || 'Player')), B('Take away', () => { L.patch({ [`ranks/of/${uid}`]: null }).then(() => g.toast(`${x.n || 'They'} has no rank now`), fail(g)); }, '.quiet')))));
  }; g.bus.on('ranks', () => { if (el.isConnected) draw(); }); draw(); return el;
}
