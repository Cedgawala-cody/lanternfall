/* crest.js - guild crests on the page: the picture, the line under a player's name, and the window where a crest is made. */
import { h } from './dom.js';
import { art } from '../engine/art.js';
import { dialog } from './overlay.js';
import { SYMBOLS, SHAPES, PATTERNS, FRAMES, TINTS, PLAIN, readCrest, packCrest, randomCrest } from '../config/crest.js';

export function crestPic(gu, size) { const im = art.apply(h('img.crestpic', { alt: '' }), 'crest', gu.emblem, { color: gu.color }); im.style.width = `${size}px`; return im; }
/** The guild somebody shows to the world: the one with real players first, else the one from their own game. */
export const badgeOf = (g) => g.cloud?.hub?.clan || g.s.guild || null;
/** <crest> <guild name>, for under a name. */
export const guildLine = (gu) => (gu ? h('span.gline', {}, crestPic(gu, 15), h('span', {}, gu.name)) : null);

/** Keep a new crest. from: 'own' or 'clan'. The same guild in both places keeps one crest. */
export async function keepCrest(g, from, c) {
  const hub = g.cloud?.hub, u = g.s.guild, clan = hub?.clan, same = u && clan && clan.boss === hub.uid && (clan.name === u.name.slice(0, 24).trim() || clan.name === `${u.name} Guild`.trim());
  if (u && (from === 'own' || same)) { u.color = c.color; u.emblem = c.emblem; }
  if (clan && (from === 'clan' || same)) await hub.setCrest(c.color, c.emblem);
  g.changed(true);
}
/** The crest maker. Calls done({ color, emblem }) when somebody keeps what they made. */
export function makeCrest(g, start, done) {
  let color = /^#[0-9a-f]{6}$/i.test(start.color) ? start.color : '#b5483f', c = readCrest(start.emblem) || { ...PLAIN };
  const code = (more = {}) => ({ color, emblem: packCrest({ ...c, ...more }) }), pic = h('div.crestbig'), small = h('div.crestline'), rows = {};
  const pick = (key, label, on, body) => h('button.crestpick', { type: 'button', title: label, 'aria-label': label, 'aria-pressed': String(on), onclick: () => { c = { ...c, ...key }; draw(); } }, body);
  const row = (name, id) => h('section', {}, h('h3', {}, name), rows[id] = h('div.crestrow')), swatch = (hex) => h('i.crestsw', { style: { background: hex || 'repeating-linear-gradient(45deg, #555a80 0 4px, #2f335c 4px 8px)' } });
  const one = h('input', { type: 'color', 'aria-label': 'First colour', oninput: (e) => { color = e.target.value; draw(); } }), two = h('input', { type: 'color', 'aria-label': 'Second colour', oninput: (e) => { c = { ...c, color2: e.target.value }; if (!c.pattern) c.pattern = 1; draw(); } });
  const label = (s) => s[0].toUpperCase() + s.slice(1);
  const symbols = SYMBOLS.map((s) => pick({ symbol: s }, label(s), false, crestPic({ emblem: packCrest({ symbol: s }), color: '#3f4a86' }, 42)));
  function draw() {
    one.value = color; two.value = c.color2; pic.replaceChildren(crestPic(code(), 144)); small.replaceChildren(crestPic(code(), 36), crestPic(code(), 18));
    symbols.forEach((b, i) => b.setAttribute('aria-pressed', String(SYMBOLS[i] === c.symbol)));
    rows.shape.replaceChildren(...SHAPES.map((n, i) => pick({ shape: i }, n, i === c.shape, crestPic(code({ shape: i }), 40))));
    rows.pattern.replaceChildren(...PATTERNS.map((n, i) => pick({ pattern: i }, n, i === c.pattern, crestPic(code({ pattern: i }), 40))));
    rows.frame.replaceChildren(...FRAMES.map(([n, x], i) => pick({ frame: i }, n, i === c.frame, swatch(x)))); rows.tint.replaceChildren(...TINTS.map(([n, x], i) => pick({ tint: i }, n, i === c.tint, swatch(x))));
  }
  const body = h('div.crestmaker', {}, h('div.crestside', {}, pic, small, h('div.row', {}, h('label.row', {}, 'Colours', one, two)), h('button.btn.slim', { type: 'button', onclick: () => { const r = randomCrest(); color = r.color; c = readCrest(r.emblem); draw(); g.chimes.play('forge'); } }, 'Surprise me')),
    h('div.crestparts', {}, h('section', {}, h('h3', {}, 'Symbol'), h('div.crestrow', {}, symbols)), row('Shape', 'shape'), row('Pattern', 'pattern'), row('Frame', 'frame'), row('Colour of the symbol', 'tint')));
  draw(); dialog('Design your crest', body, [{ label: 'Cancel' }, { label: 'Use this crest', kind: 'go', run: () => done(code()) }]);
}
