/* weekly.js - the exclusives of the week. Every Monday (Manila time) the Store puts out eight things nobody has seen before:
   two mounts, a class, two outfits, two name colours and a title, in the colours of that week's two themes. All of it grows
   from the number of the week, so every player sees the same, nothing has to be drawn by hand, and there is always a next
   week. What somebody bought can be grown again from its id for ever, long after it left the Store. */
import { seeded } from './bosses.js';
import { lookOf } from './cosmetics.js';

export const FIRST = 2974, LAST = FIRST + 440, DAY = 864e5, ZONE = 8 * 36e5;                    // FIRST: the week of 28 December 2026
/* The last thirty are never a week of their own. What grows from them fills the daily offers, see features/daily.js. */
export const POOL = LAST - 29, isPool = (w) => w >= POOL && w <= LAST;
export const shopWeek = (now) => Math.floor(((now + ZONE) / DAY + 3) / 7), weekStart = (w) => (w * 7 - 3) * DAY - ZONE, weekStop = (w) => weekStart(w + 1);
const ok = (w) => Number.isInteger(w) && w >= FIRST && w <= LAST, mod = (a, n) => ((a % n) + n) % n;
const dice = (w, slot) => { const r = seeded((w * 7919 + slot * 104729) >>> 0), pick = (l) => l[Math.floor(r() * l.length)], draw = (l) => l.splice(Math.floor(r() * l.length), 1)[0]; return { r, pick, draw }; };

/* n: name, el: element, then main colour, bright colour, second colour, dark colour and glow. */
const THEMES = [
  ['Rosequartz', 'light', '#ff8fb8', '#fff0f6', '#d9578f', '#5a2344', '#ffc9df'], ['Obsidian', 'shadow', '#2b2440', '#a06bff', '#54407f', '#15101f', '#c9a4ff'], ['Seafoam', 'frost', '#3fc9b0', '#e2fff6', '#2a86a8', '#123f4f', '#a8ffe9'], ['Sunburst', 'fire', '#ff8a2b', '#ffe98a', '#d9432f', '#5c1f1a', '#ffd98a'],
  ['Starlit', 'light', '#3b4fc4', '#ffe9a8', '#7a8cff', '#141a4a', '#cfd8ff'], ['Jade', 'venom', '#2f9e6a', '#d6ffb8', '#1f6b58', '#0f352b', '#a4ffcf'], ['Frostfire', 'frost', '#4aa8ff', '#ff9a5c', '#d8f3ff', '#17335c', '#bfe8ff'], ['Voidlight', 'shadow', '#4a1f7a', '#5ff0ff', '#8a3fd1', '#190a2e', '#9ff4ff'],
  ['Honeygold', 'light', '#e8a62c', '#fff2c2', '#b56a1c', '#4a2a10', '#ffe08a'], ['Thunderhead', 'storm', '#5a6b9a', '#fff06b', '#8fa3d9', '#1f2740', '#fff6a8'], ['Bloodmoon', 'fire', '#a81f3a', '#ffb3a0', '#611026', '#2a0814', '#ff8f8f'], ['Peppermint', 'frost', '#f4fbff', '#ff5c74', '#7fe0c4', '#2c5a5a', '#e2fff6'],
  ['Toxicbloom', 'venom', '#8fd42f', '#f5a0ff', '#4a8a2a', '#26401a', '#d8ff8a'], ['Sapphire', 'frost', '#2257d6', '#bfe0ff', '#143a94', '#0c1d4d', '#8fc0ff'], ['Cinderglow', 'fire', '#4a3a3f', '#ff7a3d', '#7a4a45', '#1f1518', '#ffb27a'], ['Moonpearl', 'light', '#e9e6ff', '#9a8cff', '#c4bdf2', '#4b4580', '#f4f0ff'],
  ['Stormglass', 'storm', '#2fb5d1', '#f4ffb0', '#1f6f94', '#103447', '#c8fbff'], ['Amethyst', 'shadow', '#9a4fd9', '#ffd1ff', '#6a2fa8', '#2d1249', '#e3b0ff'], ['Autumnleaf', 'fire', '#c9622b', '#ffd36b', '#8a3a24', '#40190f', '#ffc78a'], ['Lotus', 'venom', '#f07ac0', '#c8ffb0', '#4fae7a', '#2a4a3a', '#ffd0f0'],
  ['Galaxy', 'shadow', '#2a2f8a', '#ff8ae0', '#6a4fe0', '#0f1040', '#c0b0ff'], ['Goldleaf', 'light', '#fff6e0', '#e0a92e', '#d8c49a', '#5c4414', '#fff0b8'], ['Emberfrost', 'storm', '#ff6a5c', '#a8e8ff', '#7a5fd1', '#2f1f4a', '#ffd0c4'], ['Nightshade', 'venom', '#3f2f6b', '#a8ff5c', '#6b3f8f', '#170f29', '#c8ff9a'],
].map(([n, el, c, c2, c3, dark, glow]) => ({ n, el, c, c2, c3, dark, glow }));
/* After those, themes are grown: a name of two halves that never comes twice, and colours that fit together. */
const HEAD = ['Moon', 'Wild', 'Dusk', 'Star', 'Silver', 'Storm', 'Velvet', 'Dream', 'Rain', 'Ever', 'Glimmer', 'Raven', 'Dawn', 'Crystal', 'Shadow', 'Fable', 'Cloud', 'Spirit', 'Winter', 'Lantern', 'Rune', 'Sky', 'Whisper', 'Summer', 'Myth', 'Comet', 'Dragon', 'Twilight', 'Fairy', 'Spell'], REST = ['bloom', 'prism', 'thorn', 'petal', 'tide', 'silk', 'flare', 'shade', 'berry', 'gleam', 'vine', 'stone', 'mist', 'song', 'spark', 'crest', 'fall', 'heart', 'veil', 'dust', 'leaf', 'water', 'light', 'wing', 'root', 'feather', 'wood', 'shell', 'frost'];
const hsl = (h, a, l) => { const f = (n) => { const k = (n + mod(h, 360) / 30) % 12; return Math.round(255 * (l - a * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
function grown(n) {
  const r = seeded(n * 6151 + 17), h = n * 137.5 + r() * 20, far = [150, 180, 210, 45, -45, 90][Math.floor(r() * 6)], [sat, l] = [[0.72, 0.52], [0.55, 0.26], [0.8, 0.76], [0.4, 0.42]][n % 4], x = mod(h, 360);
  return { n: HEAD[n % 30] + REST[n % 29], el: l < 0.3 && r() < 0.6 ? 'shadow' : l > 0.7 && r() < 0.6 ? 'light' : x < 32 || x > 335 ? 'fire' : x < 68 ? 'storm' : x < 165 ? 'venom' : x < 235 ? 'frost' : 'shadow', c: hsl(h, sat, l), c2: hsl(h + far, 0.9, l > 0.7 ? 0.58 : 0.78), c3: hsl(h + far / 3, sat, l > 0.6 ? l - 0.16 : l + 0.13), dark: hsl(h + 15, 0.5, 0.15), glow: hsl(h + far / 2, 0.95, 0.84) };
}
/** The two themes of a week. No theme ever returns. */
const theme = (n) => (n < THEMES.length ? THEMES[(n * 7) % 24] : once(`h${n}`, () => grown(n - THEMES.length)));
export const themes = (w) => [theme((w - FIRST) * 2), theme((w - FIRST) * 2 + 1)];
export const weekName = (w) => themes(w).map((t) => t.n).join(' and ');

/* ---------- Mounts: weekly~N, N = two for every week ---------- */
const BEASTS = [
  ['Dragon', { head: 'dragon', legs: 'paw', tail: 'spike', mane: 'spikes', wings: 'bat', horned: 'antlers', beard: 1, span: 1.1 }], ['Lion', { head: 'lion', legs: 'paw', tail: 'tuft', wings: 'feather', span: 1.05 }], ['Alicorn', { head: 'horse', legs: 'hoof', tail: 'hair', mane: 'hair', wings: 'feather', horned: 'one' }], ['Kitsune', { head: 'fox', legs: 'paw', tail: 'nine' }],
  ['Gryphon', { head: 'eagle', legs: 'paw', front: 'talon', tail: 'tuft', wings: 'feather' }], ['Stag', { head: 'stag', legs: 'hoof', tail: 'hair', mane: 'hair', wings: 'crystal' }], ['Phoenix', { body: 'bird', head: 'eagle', legs: 'talon', tail: 'plume', wings: 'flame', span: 1.1 }], ['Serpent', { body: 'serpent' }],
  ['Fenrir', { head: 'wolf', legs: 'paw', tail: 'flame', mane: 'flame' }], ['Panther', { head: 'cat', legs: 'paw', tail: 'hair', wings: 'bat' }], ['Ram', { head: 'ram', legs: 'hoof', tail: 'flame', mane: 'hair' }], ['Owl', { body: 'bird', head: 'owl', legs: 'talon', tail: 'plume', wings: 'feather' }], ['Cerberus', { head: 'wolf', heads: 3, legs: 'paw', tail: 'flame' }],
];
const FX = [['gold', 120], ['atkPct', 60], ['luck', 60], ['xp', 80], ['elem', 60], ['boss', 70], ['critDmg', 90], ['hpPct', 60]];
const memo = new Map(), once = (k, fn) => { if (!memo.has(k)) { if (memo.size > 3000) memo.clear(); memo.set(k, fn()); } return memo.get(k); };
const two = (l, draw) => { const all = [...l]; return Object.fromEntries([draw(all), draw(all)]); };
export function weeklyMount(id) {
  const m = /^weekly~(\d{4,6})$/.exec(id), n = m && Number(m[1]), w = Math.floor(n / 2), i = n % 2; if (!m || !ok(w)) return null;
  return once(id, () => {
    const t = themes(w)[i], { r, pick, draw } = dice(w, i), k = w - FIRST, [kind, b] = BEASTS[mod(k * 2 + i * 7 + Math.floor(k / 13), 13)], wings = b.wings && r() < 0.35 ? pick(['feather', 'bat', 'crystal', 'flame']) : b.wings, pale = parseInt(t.c.slice(1, 3), 16) + parseInt(t.c.slice(3, 5), 16) + parseInt(t.c.slice(5), 16) > 600;
    return { name: `${t.n} ${kind}`, tier: 3, el: t.el, body: 'quad', ...b, wings, mark: pick([undefined, 'stars', 'stars', 'scales', 'stripes', 'cracks']), c: t.c, c2: t.c2, c3: t.c3, fire: t.c2, crest: t.c2, horn: pick([t.c2, '#ffd257', '#ffffff']), eye: pale ? t.dark : t.glow, saddle: t.dark, hoof: t.c2, glow: t.glow, cloud: r() < 0.3 && b.body !== 'bird' ? t.glow : undefined, armour: r() < 0.2 ? t.c3 : undefined, bolts: t.el === 'storm' ? 1 : 0, fx: two(FX, draw) };
  });
}

/* ---------- Outfits and name colours: w<week>a and w<week>b ---------- */
const split = (id) => { const m = /^w(\d{4})([ab])$/.exec(id), w = m && Number(m[1]); return m && ok(w) ? [w, m[2] === 'a' ? 0 : 1] : null; };
const STYLES = [
  ['Regalia', ['crown', 'halo', 'crystal'], ['robe', 'stars', 'plate'], ['greatsword', 'staff', 'spear'], ['angel', 'banner'], ['star', 'coin'], 'gauntlets', 'sabatons'], ['Warplate', ['horned', 'viking', 'plume', 'crest'], ['plate', 'scales'], ['hammer', 'axe', 'greatsword', 'trident'], ['shield', 'batwing', 'banner'], ['ember', 'spark'], 'gauntlets', 'sabatons'],
  ['Masquerade', ['mask', 'tophat', 'jester'], ['checks', 'hem', 'sash'], ['umbrella', 'saber', 'scythe'], ['butterfly', 'batwing'], ['note', 'moon'], 'wraps', 'slippers'], ['Garden Dress', ['flowers', 'antlers', 'mushroom'], ['robe', 'hem', 'dots'], ['wand', 'staff', 'umbrella'], ['fairy', 'leafwing', 'butterfly'], ['petal', 'leaf'], 'wraps', 'slippers'],
  ['Idol Costume', ['catears', 'bunny', 'beret'], ['stripes', 'dots', 'stars'], ['guitar', 'wand'], ['fairy', 'angel'], ['heart', 'note'], 'wraps', 'slippers'], ['Shadowgarb', ['hood', 'bandana', 'mask'], ['sash', 'scales'], ['katana', 'dagger', 'scythe'], ['batwing', 'quiver'], ['moon', 'flake'], 'grips', 'treads'], ['Mage Robes', ['wizard', 'candles', 'crystal'], ['robe', 'stars'], ['staff', 'wand'], ['leafwing', 'angel'], ['star', 'bubble', 'flake'], 'wraps', 'slippers'],
];
const hueOf = (x) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); return d ? 60 * (hi === r ? mod((g - b) / d, 6) : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0; }, apart = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
/** The seed whose second colour comes closest to the one that is wanted; the first colour is a dye. */
const seedFor = (part, x, want, r) => { let best = null; for (let i = 0; i < 40; i++) { const l = { s: 1 + Math.floor(r() * 2147483000), r: 7, f: 2, x }, d = apart(hueOf(lookOf(part, l).c2), want); if (!best || d < best.d) best = { l, d }; } return best.l; };
export function weeklyOutfit(id) {
  const p = split(id); if (!p) return null;
  return once(`o${id}`, () => {
    const [w, i] = p, t = themes(w)[i], { r, pick } = dice(w, 10 + i), [name, hat, outfit, weapon, back, aura, hands, boots] = STYLES[mod((w - FIRST) * 2 + i * 3 + Math.floor((w - FIRST) / 7), 7)], want = hueOf(t.c2);
    const look = Object.fromEntries(Object.entries({ hat: pick(hat), outfit: pick(outfit), weapon: pick(weapon), back: pick(back), aura: pick(aura), lantern: 'glow', hands, boots }).map(([k, x]) => [k, seedFor(k, x, want, r)]));
    return { name: `${t.n} ${name}`, note: isPool(w) ? 'Only in the daily offers.' : `Made for the week of ${weekName(w)}.`, look, dyes: { hat: t.c3, outfit: t.c, weapon: t.c2, back: t.c3, aura: t.glow, lantern: t.glow, hands: t.dark, boots: t.dark } };
  });
}
export function weeklyInk(id) { const p = split(id); if (!p) return null; const t = themes(p[0])[p[1]], up = (c) => (parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5), 16) < 330 ? t.glow : c); return { name: t.n, list: [t.c2, up(t.c), t.glow, up(t.c3)], moving: true }; }

/* ---------- A title and a class: w<week> ---------- */
const only = (id) => { const m = /^w(\d{4})$/.exec(id), w = m && Number(m[1]); return m && ok(w) ? w : 0; };
const RANK = ['Keeper', 'Heir', 'Voice', 'Champion', 'Herald', 'Warden', 'Dreamer', 'Sovereign', 'Rider', 'Weaver', 'Guardian', 'Child', 'Lord'], THING = ['Dawn', 'Tide', 'Storm', 'Flame', 'Night', 'Stars', 'Bells', 'Garden', 'Frost', 'Crown', 'Horizon'], TFX = [['gold', 40], ['luck', 25], ['atkPct', 30], ['haste', 8], ['xp', 50], ['hpPct', 25], ['critDmg', 45], ['boss', 25]];
export function weeklyTitle(id) { const w = only(id); if (!w) return null; const k = w - FIRST, { draw } = dice(w, 20); return once(`t${id}`, () => ({ text: [`${RANK[mod(k * 5 + 1, 13)]} of the ${themes(w)[0].n} ${THING[mod(k * 4 + 2, 11)]}`, `${RANK[mod(k * 5 + 1, 13)]} of ${themes(w)[0].n}`].find((x) => x.length <= 32), s: 3100000000 + w, fx: two(TFX, draw) })); }
/* Seeds for these classes lie in a gap that neither the altar nor the other special classes use. */
const SEED = 2147483200; export const isWeeklySeed = (s) => ok(s - SEED + FIRST), weeklyClass = (id) => { const w = only(id); return w ? { seed: SEED + w - FIRST, score: 7 } : null; };
const ROLE = ['Oracle', 'Duelist', 'Harbinger', 'Virtuoso', 'Templar', 'Corsair', 'Reaper', 'Songweaver', 'Magus', 'Huntress', 'Dragoon', 'Alchemist', 'Paladin', 'Hexblade', 'Astronomer', 'Berserker', 'Stormcaller'], HIT = ['slash', 'beam', 'meteor', 'nova', 'rain', 'spikes', 'jaws', 'vortex', 'chain', 'bolt'];
/** What the class is made of; classes.js turns it into a class. */
export function classPlan(seed, boons, shapes) {
  const w = seed - SEED + FIRST, k = w - FIRST, [, t] = themes(w), { r, pick, draw } = dice(w, 30), pool = [...boons], hits = [...HIT], a = draw(hits), b = draw(hits), last = r() < 0.5 ? 'bloom' : 'drain', word = (x) => pick(shapes[x].names);
  return { name: `${t.n} ${ROLE[mod(k * 3 + 1, 17)]}`, note: isPool(w) ? 'Only in the daily offers of the Store.' : `Came with the week of ${weekName(w)}. Only in the Store.`, el: t.el, hat: pick(['wizard', 'horned', 'crown', 'antlers', 'plume', 'mask', 'halo']), arm: pick(['sword', 'staff', 'axe', 'scythe', 'hammer', 'spear']), color: t.c, boons: [draw(pool), draw(pool), draw(pool), draw(pool)], skills: [[a, t.el, `${t.n} ${word(a)}`, 5, 0.32], [b, t.el, `Greater ${word(b)}`, 8, 0.34], [last, last === 'bloom' ? 'light' : 'shadow', word(last), 12, last === 'bloom' ? 0.32 : 0.36]] };
}

/* ---------- The shelf ---------- */
/** The eight things of a week: [id on the price list, part of the Store, price in Lumens, kind, what it is]. */
export const weekShelf = (w) => (ok(w) ? [['m1', 'mount', 1800, 'mount', `weekly~${w * 2}`], ['m2', 'mount', 1500, 'mount', `weekly~${w * 2 + 1}`], ['c1', 'class', 2000, 'class', `w${w}`], ['o1', 'outfit', 800, 'outfit', `w${w}a`], ['o2', 'outfit', 800, 'outfit', `w${w}b`], ['n1', 'flair', 400, 'names', `w${w}a`], ['n2', 'flair', 400, 'names', `w${w}b`], ['t1', 'flair', 500, 'honour', `w${w}`]].map(([k, ...x]) => [`w${w}_${k}`, ...x]) : []);
