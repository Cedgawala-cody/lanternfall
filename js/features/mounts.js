/* mounts.js - exclusive mounts. They answer at the Sky Stable (under Summon). There are named breeds, foals (a breed
   in colours of its own) and wild ones, grown whole from a seed: head, body, wings, tail and all. There is no last one.
   s.mounts = { own: { id: { n, xp } }, ride, pity, sure, pulls }. id: breed, breed~seed, or wild<tier>~seed. */
import { ELEMENTS } from '../config/balance.js';
import { STORE_MOUNTS } from '../config/exclusive.js';
import { weeklyMount } from '../config/weekly.js';
import { int, num, hash, newSeed, picker, weekOf } from './clean.js';

/* tier: 0 Rare, 1 Epic, 2 Legendary, 3 Mythic. pic: a public-domain picture in assets/mounts. */
export const MOUNTS = {
  direwolf: { name: 'Dire Wolf', tier: 0, el: 'frost', fx: { atkPct: 14, crit: 3 }, body: 'quad', head: 'wolf', legs: 'paw', tail: 'tuft', c: '#7d88a8', c2: '#dfe6f7', armour: '#4a5270', eye: '#8ff0ff' },
  thunderram: { name: 'Thunder Ram', tier: 0, el: 'storm', fx: { atkPct: 12, hpPct: 14 }, body: 'quad', head: 'ram', legs: 'hoof', tail: 'short', c: '#d9d2ea', c2: '#ffe066', bolts: 1 },
  warbear: { name: 'War Bear', tier: 0, el: 'light', fx: { hpPct: 26 }, body: 'big', head: 'bear', legs: 'paw', tail: 'short', low: 1, c: '#8a5a3a', c2: '#c98a4a', armour: '#8f97b0' },
  polarbear: { name: 'Glacier Bear', tier: 0, el: 'frost', fx: { hpPct: 22, defPct: 10 }, pic: 'polar_bear', sit: 40 }, scorpion: { name: 'Emperor Scorpion', tier: 0, el: 'venom', fx: { critDmg: 34 }, pic: 'emperor_scorpion', sit: 27 }, basilisk: { name: 'Basilisk', tier: 0, el: 'venom', fx: { atkPct: 12, elem: 12 }, pic: 'basilisk', sit: 34 },
  owlking: { name: 'Owl King', tier: 1, el: 'light', fx: { xp: 40, luck: 14 }, body: 'bird', head: 'owl', legs: 'talon', tail: 'short', wings: 'feather', c: '#a8784a', c2: '#e8cfa0', c3: '#8a5a34', horned: null },
  hippocamp: { name: 'Hippocamp', tier: 1, el: 'frost', fx: { hpPct: 24, xp: 24 }, body: 'quad', head: 'horse', legs: 'hoof', tail: 'fish', mane: 'hair', mark: 'scales', c: '#3fa8b8', c2: '#9ff0e0', cloud: '#bfe8ff' },
  spider: { name: 'Widow Queen', tier: 1, el: 'venom', fx: { critDmg: 40, gold: 24 }, body: 'spider', c: '#3a2f55', c2: '#e0486a' },
  mammoth: { name: 'Frost Mammoth', tier: 1, el: 'frost', fx: { hpPct: 44 }, body: 'big', head: 'mammoth', legs: 'trunk', tail: 'tuft', low: 1, c: '#8a6a58', c2: '#c9a88a', saddle: '#3f6fa3' },
  direphant: { name: 'Siege Elephant', tier: 1, el: 'fire', fx: { hpPct: 30, boss: 20 }, pic: 'elephant_dire', sit: 40 }, hellhound: { name: 'Hell Hound', tier: 1, el: 'fire', fx: { atkPct: 26, elem: 16 }, pic: 'hell_hound', sit: 35 }, raiju: { name: 'Raiju', tier: 1, el: 'storm', fx: { atkPct: 22, haste: 6 }, pic: 'raiju', sit: 36 }, hippogriff: { name: 'Ember Hippogriff', tier: 1, el: 'fire', fx: { atkPct: 20, gold: 30 }, pic: 'hippogriff', sit: 37 },
  tiger: { name: 'Cloud Tiger', tier: 1, el: 'storm', fx: { atkPct: 24, crit: 5 }, body: 'quad', head: 'cat', legs: 'paw', tail: 'tuft', mark: 'stripes', c: '#f4f1ff', c2: '#5a5f8f', cloud: '#dfe6fb', eye: '#5fd0ff' },
  griffin: { name: 'Griffin', tier: 2, el: 'light', fx: { atkPct: 38, gold: 40 }, body: 'quad', head: 'eagle', legs: 'paw', front: 'talon', tail: 'tuft', wings: 'feather', c: '#d99a45', c2: '#8a4f2a', c3: '#f2dcae', chest: '#fff0d4' },
  pegasus: { name: 'Pegasus', tier: 2, el: 'light', fx: { xp: 60, haste: 8 }, body: 'quad', head: 'horse', legs: 'hoof', tail: 'hair', mane: 'hair', wings: 'feather', c: '#f6f2ff', c2: '#ffc6e0', c3: '#dfe4ff', hoof: '#ffd257', saddle: '#5a78d9' },
  unicorn: { name: 'Unicorn', tier: 2, el: 'light', fx: { luck: 40, hpPct: 30 }, body: 'quad', head: 'horse', legs: 'hoof', tail: 'hair', mane: 'hair', horned: 'one', mark: 'stars', c: '#fdeeff', c2: '#b98cff', hoof: '#c9a0ff', saddle: '#d9629a', glow: '#e6c8ff' },
  nightmare: { name: 'Nightmare', tier: 2, el: 'shadow', fx: { atkPct: 46, elem: 30 }, body: 'quad', head: 'horse', legs: 'hoof', tail: 'flame', mane: 'flame', fire: '#ff6a3d', mark: 'cracks', c: '#2f2747', c2: '#ff6a3d', eye: '#ff5c5c', saddle: '#5a2030' },
  ninetails: { name: 'Nine-Tailed Fox', tier: 2, el: 'fire', fx: { luck: 34, elem: 40 }, body: 'quad', head: 'fox', legs: 'paw', tail: 'nine', c: '#ffb45c', c2: '#fff4e0', fire: null, saddle: '#7a4fc0' },
  cerberus: { name: 'Cerberus', tier: 2, el: 'fire', fx: { atkPct: 40, boss: 34 }, body: 'quad', head: 'wolf', heads: 3, legs: 'paw', tail: 'flame', c: '#5a3444', c2: '#ff7a3d', eye: '#ffb04d', armour: '#2f2a40' },
  manticore: { name: 'Manticore', tier: 2, el: 'venom', fx: { critDmg: 70, crit: 6 }, body: 'quad', head: 'lion', legs: 'paw', tail: 'scorpion', wings: 'bat', c: '#d98a4a', c2: '#8f2f2a', c3: '#b0483a' },
  chimera: { name: 'Chimera', tier: 2, el: 'venom', fx: { atkPct: 34, elem: 34 }, body: 'quad', head: 'lion', legs: 'paw', tail: 'snake', wings: 'bat', c: '#c98f55', c2: '#e0a040', c3: '#5f9a4a', horned: 'antlers', horn: '#efe2c0' },
  clockwork: { name: 'Clockwork Stag', tier: 2, el: 'storm', fx: { haste: 14, gold: 40 }, body: 'quad', head: 'stag', legs: 'gear', tail: 'short', mark: 'cracks', c: '#c98f3f', c2: '#ffe28a', horn: '#ffd257', eye: '#6fe0ff', saddle: '#2f5f6f' },
  roc: { name: 'Storm Roc', tier: 2, el: 'storm', fx: { gold: 80, haste: 6 }, body: 'bird', head: 'eagle', legs: 'talon', tail: 'plume', wings: 'feather', c: '#4f6fb8', c2: '#9fd0ff', c3: '#3f5aa0', crest: '#e6f0ff', bolts: 1, span: 1.08 },
  wyvern: { name: 'Emerald Wyvern', tier: 2, el: 'venom', fx: { atkPct: 36, critDmg: 40 }, pic: 'wyvern', sit: 40 }, bonedragon: { name: 'Bone Dragon', tier: 2, el: 'shadow', fx: { boss: 60, hpPct: 24 }, pic: 'bone_dragon', sit: 38 }, quicksilver: { name: 'Quicksilver Serpent', tier: 2, el: 'frost', fx: { haste: 14, luck: 24 }, pic: 'quicksilver_dragon', sit: 37 },
  emberwing: { name: 'Emberwing Dragon', tier: 3, el: 'fire', fx: { atkPct: 80, elem: 60 }, body: 'quad', head: 'dragon', legs: 'paw', tail: 'spike', mane: 'spikes', wings: 'bat', c: '#c93f3a', c2: '#ffb04d', c3: '#e8743a', saddle: '#3a2a5a', glow: '#ffcf7a', span: 1.08 },
  frostwing: { name: 'Frostwing Dragon', tier: 3, el: 'frost', fx: { hpPct: 90, elem: 60 }, body: 'quad', head: 'dragon', legs: 'paw', tail: 'spike', mane: 'spikes', wings: 'crystal', c: '#4f8fd9', c2: '#d9f4ff', c3: '#8fd0ff', saddle: '#f2f6ff', glow: '#bfeaff', span: 1.08 },
  voidwing: { name: 'Voidwing Dragon', tier: 3, el: 'shadow', fx: { critDmg: 130, boss: 60 }, body: 'quad', head: 'dragon', legs: 'paw', tail: 'spike', mane: 'spikes', wings: 'bat', mark: 'stars', c: '#3a2a6b', c2: '#c77dff', c3: '#5f3fa8', eye: '#ff7ad0', saddle: '#1a1433', glow: '#c9a0ff', span: 1.08 },
  phoenix: { name: 'Phoenix', tier: 3, el: 'fire', fx: { atkPct: 60, regen: 3, xp: 60 }, body: 'bird', head: 'eagle', legs: 'talon', tail: 'plume', wings: 'flame', c: '#ff7a3d', c2: '#ffd257', c3: '#ff5a3d', crest: '#ffb04d', eye: '#ffffff', glow: '#ffe08a', span: 1.12 },
  qilin: { name: 'Qilin', tier: 3, el: 'light', fx: { luck: 70, gold: 120 }, body: 'quad', head: 'dragon', legs: 'hoof', tail: 'flame', mane: 'flame', horned: 'antlers', mark: 'scales', beard: 1, c: '#3fae9a', c2: '#ffc94d', cloud: '#fff0cc', hoof: '#ffd257', saddle: '#c0392f', glow: '#ffe9a3' },
  cloudserpent: { name: 'Cloud Serpent', tier: 3, el: 'storm', fx: { haste: 20, atkPct: 60 }, body: 'serpent', c: '#3f9fd9', c2: '#ffd257', eye: '#ffffff', glow: '#cfeaff' },
  worldturtle: { name: 'World Turtle', tier: 3, el: 'light', fx: { hpPct: 110, defPct: 50 }, body: 'island', c: '#7fa85a', c2: '#8a6a45', glow: '#d8f0b0' },
  goldendragon: { name: 'Golden Dragon', tier: 3, el: 'light', fx: { gold: 200, atkPct: 50 }, pic: 'golden_dragon', sit: 38, glow: 1 },
};
export const BREEDS = Object.keys(MOUNTS), STORE_BREEDS = Object.keys(STORE_MOUNTS);      // the Store's own never answer at the Sky Stable
Object.assign(MOUNTS, STORE_MOUNTS);
export const RULES = { tickets: 12, gems: 1200, ten: 10800, rates: [0.62, 0.28, 0.088, 0.012], epic: 10, legend: 30, mythic: 100, fresh: 0.65, coin: 0.5, perCopy: 0.25, perLevel: 0.02, haste: 10, calamity: 1, calamityAgain: 0.2, tower: 25 };
const FIRST = ['Star', 'Ash', 'River', 'Dawn', 'Velvet', 'Thorn', 'Echo', 'Saffron', 'Midnight', 'Opal', 'Copper', 'Willow', 'Comet', 'Raven', 'Honey', 'Frost', 'Ruby', 'Cobalt'], LAST = ['runner', 'heart', 'mane', 'wing', 'song', 'step', 'whisper', 'crest', 'blaze', 'shade', 'dancer', 'fall', 'eye', 'wake'];
const memo = new Map(), hsl = (h, a, l) => `hsl(${Math.round(((h % 360) + 360) % 360)} ${Math.round(a)}% ${Math.round(l)}%)`;
export const breedOf = (id) => String(id).split('~')[0];
/* What a wild one can be made of. Better ones have more to them. */
const HEAD = { horse: ['Charger', 'hoof'], eagle: ['Gryph', 'talon'], dragon: ['Drake', 'paw'], wolf: ['Warg', 'paw'], lion: ['Leonid', 'paw'], fox: ['Kitsu', 'paw'], bear: ['Ursa', 'paw'], ram: ['Ibex', 'hoof'], owl: ['Strix', 'talon'], stag: ['Hart', 'hoof'], cat: ['Panther', 'paw'] };
const PRE = { fire: ['Ember', 'Cinder', 'Sun', 'Magma'], frost: ['Rime', 'Glacier', 'Pearl', 'Tide'], storm: ['Thunder', 'Gale', 'Tempest', 'Spark'], venom: ['Thorn', 'Moss', 'Viper', 'Jade'], light: ['Dawn', 'Halo', 'Gilded', 'Star'], shadow: ['Dusk', 'Void', 'Raven', 'Umbral'] }, HUE = { fire: 14, frost: 200, storm: 48, venom: 110, light: 44, shadow: 275 };
const GIFT = { atkPct: 24, hpPct: 28, gold: 40, xp: 34, luck: 20, critDmg: 44, boss: 24, elem: 24, haste: 6, crit: 3 };
function grow(tier, seed) {
  const { r, pick } = picker(hash(seed, 33, tier)), el = pick(Object.keys(PRE)), head = pick(Object.keys(HEAD)), odd = r() < 0.16 + tier * 0.04, body = head === 'owl' || (head === 'eagle' && r() < 0.5) ? 'bird' : head === 'bear' ? 'big' : odd && r() < 0.4 ? pick(['serpent', 'spider', 'island']) : 'quad', hue = HUE[el] + r() * 70 - 35, light = el === 'light' ? 74 + r() * 14 : el === 'shadow' ? 24 + r() * 14 : 34 + r() * 30;
  const has = (p) => r() < p, wings = has([0.12, 0.35, 0.7, 0.95][tier]) ? pick(el === 'fire' ? ['flame', 'bat', 'feather'] : el === 'frost' ? ['crystal', 'feather'] : el === 'shadow' ? ['bat', 'bat', 'feather'] : ['feather', 'bat', 'crystal']) : null, fire = tier > 1 && has(0.3), legs = body === 'bird' ? 'talon' : body === 'big' ? pick(['paw', 'trunk']) : has(0.15) ? 'gear' : HEAD[head][1] === 'talon' ? 'paw' : HEAD[head][1];
  const c = hsl(hue, el === 'light' ? 30 : 40 + r() * 35, light), c2 = hsl(hue + pick([150, 180, 210, 40, -40]), 60 + r() * 30, 58 + r() * 22), c3 = hsl(hue + pick([0, 25, -25, 170]), 45 + r() * 30, light > 60 ? light - 8 : light + 10), keys = Object.keys(GIFT), size = [1, 1.35, 2.1, 3.4][tier], fx = {};
  const o = { tier, el, body, head, legs, front: head === 'eagle' && body === 'quad' ? 'talon' : undefined, c, c2, c3, wings, low: body === 'big' ? 1 : 0, tail: body === 'bird' ? pick(['plume', 'short']) : pick(['tuft', 'hair', 'spike', 'short', ...(tier ? ['flame', 'fish', 'scorpion', 'snake'] : []), ...(tier > 1 ? ['nine'] : [])]), mane: body === 'quad' ? pick([null, 'hair', 'spikes', ...(tier > 1 ? ['flame', 'flame'] : [])]) : null, horned: ['horse', 'dragon', 'cat', 'lion', 'fox', 'wolf'].includes(head) && has(0.2 + tier * 0.12) ? pick(['one', 'antlers']) : null, mark: pick([null, 'stripes', 'scales', 'stars', 'cracks']), heads: body === 'quad' && tier > 1 && has(0.12) ? 3 : 1, chest: has(0.25) ? hsl(hue + 30, 30, 84) : undefined,
    cloud: !fire && has(tier * 0.13) ? hsl(hue, 40, 90) : undefined, fire: fire ? c2 : undefined, bolts: el === 'storm' && has(0.5) ? 1 : 0, armour: has(0.18) ? hsl(hue + 180, 18, 42) : undefined, eye: hsl(hue + 180, 90, 72), saddle: hsl(hue + pick([120, 180, 240]), 48, 40), hoof: has(0.3) ? '#ffd257' : undefined, horn: has(0.5) ? '#ffd257' : '#f2e2bd', beard: head === 'dragon' && has(0.3) ? 1 : 0, glow: tier === 3 || (tier === 2 && has(0.4)) ? hsl(hue + 20, 90, 84) : undefined, span: 0.9 + r() * 0.2 };
  for (let n = 0; n < (tier > 1 ? 3 : 2); n++) { const k = keys.splice(Math.floor(r() * keys.length), 1)[0]; fx[k] = Math.round(GIFT[k] * size * (0.7 + r() * 0.5) / (tier > 1 ? 1.35 : 1) * 10) / 10; }
  const kind = body === 'serpent' ? 'Wyrm' : body === 'spider' ? 'Weaver' : body === 'island' ? 'Tortoise' : `${HEAD[head][0]}${wings && head !== 'eagle' && head !== 'owl' ? ' of the Air' : ''}`; return { ...o, fx, name: pick(FIRST) + pick(LAST), kind: `${pick(PRE[el])} ${kind}`, wild: true };
}
/** Everything about one mount. A foal takes its breed's shape, with its own name, colours and gifts. */
export function mountInfo(id) {
  if (memo.has(id)) return memo.get(id); const wk = weeklyMount(id); if (wk) { const d = { ...wk, id, breed: 'weekly', kind: 'Only in the Store' }; memo.set(id, d); return d; } const [breed, sd] = String(id).split('~'), w = /^wild([0-3])$/.exec(breed), b = MOUNTS[breed]; if (!b && !(w && sd)) return null; let d = b ? { ...b, id, breed } : { ...grow(+w[1], +sd), id, breed };
  if (b && sd) { const { r, pick } = picker(hash(+sd, 91)), up = 1.05 + r() * 0.35; d = { ...d, name: pick(FIRST) + pick(LAST), kind: b.name, turn: 25 + Math.floor(r() * 310), el: pick(Object.keys(ELEMENTS)), foal: true, fx: Object.fromEntries(Object.entries(b.fx).map(([k, v]) => [k, Math.round(v * up * 10) / 10])) }; }
  else if (b) d.kind = STORE_MOUNTS[id] ? 'Only in the Store' : 'First of its kind'; if (memo.size > 4000) memo.clear(); memo.set(id, d); return d;
}
/** Only what the painter needs, so equal looks share a picture. */
export const mountArt = (d) => { const o = {}; for (const k of ['body', 'head', 'heads', 'legs', 'front', 'tail', 'mane', 'wings', 'horned', 'mark', 'chest', 'cloud', 'fire', 'bolts', 'armour', 'eye', 'saddle', 'hoof', 'horn', 'crest', 'beard', 'glow', 'span', 'low', 'c', 'c2', 'c3', 'turn']) if (d[k]) o[k] = d[k]; return o; };
export const featured = (week = weekOf()) => { const { pick } = picker(hash(week, 505)), of = (t) => BREEDS.filter((k) => MOUNTS[k].tier === t), mythic = pick(of(3)), l = of(2), a = pick(l); return { mythic, legends: [a, pick(l.filter((k) => k !== a))] }; };
export const fresh = () => ({ own: {}, ride: '', pity: { epic: 0, legend: 0, mythic: 0 }, sure: false, pulls: 0, tower: 0 });
export function clean(raw) {
  const f = fresh(); if (!raw || typeof raw !== 'object') return f; const own = {};
  for (const [id, o] of Object.entries(raw.own || {}).slice(0, 1000)) if (/^[a-z]+[0-3]?(~\d+)?$/.test(id) && (MOUNTS[breedOf(id)] || /^wild[0-3]~\d+$/.test(id) || weeklyMount(id))) own[id] = { n: int(o?.n, 0), xp: num(o?.xp) };
  return { own, ride: own[raw.ride] ? raw.ride : '', pity: { epic: int(raw.pity?.epic), legend: int(raw.pity?.legend), mythic: int(raw.pity?.mythic) }, sure: !!raw.sure, pulls: int(raw.pulls), tower: int(raw.tower) };
}
export const levelOf = (o) => 1 + Math.floor((o.xp / 12) ** (1 / 1.7)), xpAt = (lv) => 12 * (lv - 1) ** 1.7;
export const powerOf = (o) => (1 + o.n * RULES.perCopy) * (1 + (levelOf(o) - 1) * RULES.perLevel);
export const worth = (s, id) => { const d = mountInfo(id); return (4 ** d.tier) * (d.foal || d.wild ? 1.15 : 1) * powerOf(s.mounts.own[id]); };
export const ranked = (s) => Object.keys(s.mounts.own).map((id) => [id, worth(s, id)]).sort((a, b) => b[1] - a[1]).map(([id]) => id);
export const price = (s, n) => (s.wish.comets >= n * RULES.tickets ? { comets: n * RULES.tickets } : { gems: n === 10 ? RULES.ten : RULES.gems * n });
export const canCall = (s, n) => s.wish.comets >= n * RULES.tickets || s.gems >= price(s, n).gems;
/** Give one mount. Meeting the same one again makes it stronger. */
export function give(s, id) { const o = s.mounts.own[id], isNew = !o; if (isNew) { s.mounts.own[id] = { n: 0, xp: 0 }; if (Object.keys(s.mounts.own).length > 900) for (const k of ranked(s).slice(800)) if (k !== s.mounts.ride && k !== id && !STORE_MOUNTS[k] && !weeklyMount(k)) delete s.mounts.own[k]; } else o.n++; if (!s.mounts.ride) s.mounts.ride = id; return { id, isNew, n: s.mounts.own[id].n }; }
export function call(s, n, rng = Math.random, week = weekOf()) {
  if (!canCall(s, n)) return null; const p = price(s, n), M = s.mounts, F = featured(week), out = []; if (p.comets) s.wish.comets -= p.comets; else s.gems -= p.gems;
  for (let i = 0; i < n; i++) {
    M.pulls++; for (const k in M.pity) M.pity[k]++; const x = rng(), R = RULES.rates; let t = x < R[3] ? 3 : x < R[3] + R[2] ? 2 : x < R[3] + R[2] + R[1] ? 1 : 0;
    if (M.pity.mythic >= RULES.mythic) t = 3; else if (M.pity.legend >= RULES.legend) t = Math.max(t, 2); else if (M.pity.epic >= RULES.epic) t = Math.max(t, 1);
    if (t >= 1) M.pity.epic = 0; if (t >= 2) M.pity.legend = 0; if (t >= 3) M.pity.mythic = 0;
    let breed, won = false; const all = BREEDS.filter((k) => MOUNTS[k].tier === t);
    if (t === 3) { won = M.sure || rng() < RULES.coin; M.sure = !won; breed = won ? F.mythic : all.filter((k) => k !== F.mythic)[Math.floor(rng() * (all.length - 1))]; } else if (t === 2 && rng() < 0.5) breed = F.legends[Math.floor(rng() * 2)]; else breed = all[Math.floor(rng() * all.length)];
    let id = breed; if (!won && s.mounts.own[breed] && rng() < RULES.fresh) id = MOUNTS[breed].pic || rng() < 0.6 ? `wild${t}~${newSeed(rng)}` : `${breed}~${newSeed(rng)}`; else if (!won && t < 3 && rng() < 0.25) id = `wild${t}~${newSeed(rng)}`;
    out.push({ ...give(s, id), won, tier: t });
  }
  return out;
}
export const riding = (s) => (s.mounts.ride && s.mounts.own[s.mounts.ride] ? mountInfo(s.mounts.ride) : null);
/** What you ride gives everything it has; the rest of the stable helps a little. */
export function mountFx(s) {
  const d = riding(s), out = [], n = Object.keys(s.mounts.own).length; if (d) out.push([d.fx, powerOf(s.mounts.own[d.id])], [{ haste: RULES.haste }, 1]); if (n > 1) out.push([{ hpPct: 2, atkPct: 2 }, n - 1]); return out;
}
/** Tickets for a mount from the hardest fights. Returns for how many mounts. */
export function reward(s, what, rng = Math.random) { let n = 0; if (what === 'calamity') n = 1; else if (what === 'calamityAgain') n = rng() < RULES.calamityAgain ? 1 : 0; else if (what === 'tower') { const t = Math.floor(s.tower.best / RULES.tower); n = Math.max(0, t - s.mounts.tower); s.mounts.tower = Math.max(t, s.mounts.tower); } s.wish.comets += n * RULES.tickets; return n; }
/** Send home everything but the strongest few. What they learned on the road goes to the one you ride. */
export function sendHome(s, keep = 40) { const M = s.mounts, gone = ranked(s).slice(keep).filter((id) => id !== M.ride); let xp = 0; for (const id of gone) { xp += 60 * 3 ** mountInfo(id).tier + M.own[id].xp * 0.5; delete M.own[id]; } if (M.own[M.ride]) M.own[M.ride].xp += xp; return gone.length; }
/** Autopilot: rides the best one, unless you are already on one. */
export function tend(s) { if (s.mounts.ride || !Object.keys(s.mounts.own).length) return false; s.mounts.ride = ranked(s)[0]; return true; }
