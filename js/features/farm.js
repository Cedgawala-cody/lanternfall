/* farm.js - farming mode. Plants grow by the clock on the wall, also when the game is closed, and bear fruit again and again.
   s.farm = { on, plots: [{ k, at, mut, wet } | null], xp, clover, up, book, bought, n, pantry, auto, shop: { slot, left } }
   World events mutate whatever is growing at that moment. Seeds never run out of kinds. */
import { D, curve } from '../core/bignum.js';
import { CURVE } from '../config/balance.js';
import { int, num, map, list, hash, picker } from './clean.js';
import { TIERS as FT, SLOTS, KINDS, levelOf, xpAt } from './fishing.js';
import { addEgg } from './pets.js';
export { SLOTS, KINDS, levelOf, xpAt };
export const TIERS = FT, BIG = 1e300, RESTOCK = 5 * 60e3, PLOTS = 24, CAP = 12 * 3600e3;

const FORMS = ['root', 'bush', 'flower', 'stalk', 'gourd', 'tree', 'shroom', 'vine', 'cactus'];
const FIRST = [['Carrot', 'root', 24], ['Strawberry', 'bush', 350], ['Tulip', 'flower', 330], ['Corn', 'stalk', 48], ['Blueberry', 'bush', 225], ['Tomato', 'vine', 5], ['Sunflower', 'flower', 45], ['Pumpkin', 'gourd', 28], ['Moon Melon', 'gourd', 190], ['Dragonfruit', 'cactus', 325], ['Golden Apple Tree', 'tree', 46], ['Candy Blossom', 'tree', 318]];
const N1 = ['Whisper', 'Thunder', 'Velvet', 'Glass', 'Honey', 'Ghost', 'Ember', 'Frost', 'Star', 'Shadow', 'Coral', 'Sugar', 'Copper', 'Dream', 'Lantern', 'Comet'], N2 = { root: ['Radish', 'Turnip', 'Beet', 'Yam'], bush: ['Berry', 'Currant', 'Cherry'], flower: ['Lily', 'Rose', 'Orchid', 'Daisy'], stalk: ['Cane', 'Wheat', 'Bamboo'], gourd: ['Squash', 'Melon', 'Gourd'], tree: ['Plum Tree', 'Peach Tree', 'Willow'], shroom: ['Morel', 'Puffball', 'Truffle'], vine: ['Grape', 'Pepper', 'Bean'], cactus: ['Cactus', 'Aloe', 'Pear'] };
const kinds = new Map();
export function crop(i) {
  if (kinds.has(i)) return kinds.get(i); const w = Math.floor(i / KINDS), j = i % KINDS, { r, pick } = picker(hash(i, 6113)), f = FIRST[i], form = f ? f[1] : pick(FORMS);
  const o = { i, key: `${w}:${j}`, w, j, tier: SLOTS[j], name: f ? f[0] : `${pick(N1)} ${pick(N2[form])}`, form, hue: f ? f[2] : Math.floor(r() * 360), sat: 72, sec: Math.round(Math.min(4 * 3600, 25 * 1.42 ** Math.min(i, 20) * (0.9 + r() * 0.2))), sell: Math.min(BIG, 2.2 * 1.95 ** i), price: Math.min(BIG, Math.round(9 * 2.15 ** i)), seed: hash(i, 9) };
  kinds.set(i, o); return o;
}
export const kind = (w, j) => crop(w * KINDS + j);
export const layer = (w) => ({ i: w, name: w ? `Seed catalogue ${w + 1}` : 'Garden classics' });

/** What each world event does to plants: [name, colour, times the worth]. */
export const MUTATIONS = {
  golden: ['Golden', '#ffd257', 6], giant: ['Giant', '#8ee08a', 3], rainbow: ['Rainbow', '#ff8ad0', 25], goldrain: ['Gilded', '#ffc94d', 5], glow: ['Radiant', '#f0ff9a', 4], thunder: ['Shocked', '#9fb8ff', 8], bloodmoon: ['Bloodlit', '#ff5a6a', 7], aurora: ['Frozen', '#a8f0ff', 6],
  parade: ['Fluffy', '#ffc2e0', 4], crystal: ['Crystal', '#c9b0ff', 10], starfall: ['Celestial', '#e0a8ff', 20], frenzy: ['Soaked', '#5fd8ff', 3], motherlode: ['Petrified', '#d8b48a', 4],
};
export const times = (mut) => mut.reduce((n, m) => n + MUTATIONS[m][2] - 1, 1);
export const TACKLE = {
  soil:   { name: 'Soil',         icon: 'wood',  base: 30, text: (n) => `Plants grow ${grow(n).toFixed(2)} times as fast` },
  can:    { name: 'Watering can', icon: 'herb',  base: 40, text: (n) => `World events mutate ${(mutChance(n) * 100).toFixed(0)}% of plants every minute` },
  seeds:  { name: 'Lucky seeds',  icon: 'star',  base: 50, text: (n) => `${(luck(n) * 100).toFixed(1)}% of plants come up golden, giant or rainbow` },
  basket: { name: 'Basket',       icon: 'chest', base: 45, text: (n) => `Crops are worth ${(1 + n * 0.12).toFixed(2)} times the Clovers` },
};
export const TACKLE_KEYS = Object.keys(TACKLE), grow = (n) => 1 + 2.5 * n / (n + 25), mutChance = (n) => 0.12 + 0.6 * n / (n + 30), luck = (n) => 0.03 + 0.3 * n / (n + 40);
export const upCost = (s, k) => Math.min(BIG, Math.round(TACKLE[k].base * 1.42 ** s.farm.up[k]));
export function upgrade(s, k) { const c = upCost(s, k); if (s.farm.clover < c) return false; s.farm.clover -= c; s.farm.up[k]++; return true; }
export const plotPrice = (s) => Math.round(120 * 2.6 ** (s.farm.plots.length - 6));
export function buyPlot(s) { const c = plotPrice(s); if (s.farm.plots.length >= PLOTS || s.farm.clover < c) return false; s.farm.clover -= c; s.farm.plots.push(null); return true; }

/* ---------- The seed shop: new stock every five minutes, the same for every player ---------- */
export const reach = (s) => Math.max(5, ...Object.keys(s.farm.book).map((k) => { const [w, j] = k.split(':'); return w * KINDS + +j + 4; }));
export function stock(s, now) {
  const slot = Math.floor(now / RESTOCK), F = s.farm; if (F.shop.slot !== slot) F.shop = { slot, left: {} }; const top = reach(s), out = [];
  for (let i = 0; i <= top; i++) { const { r } = picker(hash(slot, i, 77)), c = crop(i), p = [1, 0.7, 0.42, 0.2, 0.08, 0.03][c.tier]; if (i > 0 && i < top - 16) continue; const n = i < 2 || r() < p ? 1 + Math.floor(r() * [6, 4, 3, 2, 1, 1][c.tier]) : 0; out.push({ c, n: Math.max(0, n - (F.shop.left[i] || 0)), of: n }); }
  return { list: out, next: (slot + 1) * RESTOCK };
}
export function plant(s, i, spot, now, rng = Math.random) {
  const F = s.farm, o = stock(s, now).list.find((x) => x.c.i === i); if (!o || o.n < 1 || F.clover < o.c.price || spot < 0 || spot >= F.plots.length) return false;
  F.clover -= o.c.price; F.shop.left[i] = (F.shop.left[i] || 0) + 1; F.plots[spot] = sprout(s, i, now, rng); return true;
}
function sprout(s, i, now, rng) { const mut = [], l = luck(s.farm.up.seeds); if (rng() < l * 0.55) mut.push('giant'); if (rng() < l * 0.4) mut.push('golden'); if (rng() < l * 0.05) mut.push('rainbow'); return { k: i, at: now, mut, wet: false }; }
export const span = (s, p) => crop(p.k).sec * 1000 / grow(s.farm.up.soil);
export const done = (s, p, now) => Math.max(0, Math.min(1, (now - p.at) / span(s, p)));
export function water(s, p, now) { if (!p || p.wet || done(s, p, now) >= 1) return false; p.wet = true; p.at -= Math.max(0, span(s, p) - (now - p.at)) * 0.25; return true; }
/** Pick what is ripe; the plant stays and bears again. */
export function pick(sim, spot, now, rng = Math.random, quiet = false) {
  const s = sim.s, F = s.farm, p = F.plots[spot]; if (!p || done(s, p, now) < 1) return null; const c = crop(p.k), T = TIERS[c.tier], t = times(p.mut), size = 0.7 + rng() * 0.7, cm = Math.round((8 + c.tier * 6 + (c.seed % 20)) * size * (p.mut.includes('giant') ? 3 : 1) * 10) / 10, old = F.book[c.key], fresh = !old;
  const pearls = Math.min(BIG, Math.max(1, Math.round(c.sell * t * (0.5 + size * 0.5) * (1 + F.up.basket * 0.12) * (1 + levelOf(F.xp) * 0.01)))), got = { ...c, mut: p.mut, cm, pearls, fresh, record: !!old && cm > old[1], times: t, gems: (fresh ? T.first : 0) + (t >= 20 ? 10 : 0), gold: null };
  F.book[c.key] = [(old?.[0] || 0) + 1, Math.max(cm, old?.[1] || 0)]; F.clover = Math.min(BIG, F.clover + pearls); F.xp += 0.6 + c.i * 0.5; F.n++; F.pantry = Math.min(1e6, F.pantry + 1 + c.tier); s.gems += got.gems; s.craft.mat.herb += 1;
  if (!quiet) sim.addGold(curve(CURVE.gold, Math.max(1, s.runBest) - 1).mul(T.kills)); F.plots[spot] = sprout(s, p.k, now, rng); return got;
}
/** Runs once a second, whatever else is going on. event = the world event of the moment, if any. */
export function tick(sim, now, event, rng = Math.random) {
  const s = sim.s, F = s.farm, out = { got: [], changed: [], gap: 0 }, dt = Math.max(0, Math.min(5, (now - (sim.farmAt || now)) / 1000)); sim.farmAt = now;
  F.plots.forEach((p, i) => {
    if (!p) return; if (p.at > now + 1000) p.at = now;
    if (event && MUTATIONS[event] && !p.mut.includes(event) && rng() < 1 - (1 - mutChance(F.up.can)) ** (dt / 60)) { p.mut.push(event); out.changed.push({ i, m: event }); }
    if (F.auto && done(s, p, now) >= 1) { const T = span(s, p), more = Math.floor(Math.min(CAP, now - p.at) / T); if (more > 1) { out.gap++; const k = Math.min(60, more), at = F.clover; for (let q = 0; q < k; q++) { F.plots[i].at = now - T - 1; const r = pick(sim, i, now, rng, true); if (r) out.got.push(r); } if (more > k) F.clover = Math.min(BIG, F.clover + (F.clover - at) * (more / k - 1)); } else { const r = pick(sim, i, now, rng); if (r) out.got.push({ ...r, spot: i }); } }
  });
  return out;
}
export const WARES = {
  gems:   { name: '50 gems', icon: 'gems', base: 250, up: 1.35, give: (sim) => { sim.s.gems += 50; } },
  treats: { name: '5 Pet Treats', icon: 'treat', base: 180, up: 1.3, give: (sim) => { sim.s.pets.treats += 5; } },
  gift:   { name: '2 Friendship gifts', icon: 'gift', base: 220, up: 1.3, give: (sim) => { sim.s.gifts += 2; } },
  comet:  { name: 'Comet Ticket', icon: 'comets', base: 800, up: 1.45, give: (sim) => { sim.s.wish.comets += 1; } },
  egg:    { name: 'Garden Egg', icon: 'egg', base: 1800, up: 1.55, give: (sim, n, rng) => (addEgg(sim.s, 4 + Math.min(5, n * 0.25) + rng() * 2, rng) ? '' : 'No room for the egg, so it came with treats instead') },
};
export const WARE_KEYS = Object.keys(WARES);
export const wareCost = (s, k) => Math.min(BIG, Math.round(WARES[k].base * WARES[k].up ** (s.farm.bought[k] || 0)));
export function buy(sim, k, rng = Math.random) { const F = sim.s.farm, c = wareCost(sim.s, k), n = F.bought[k] || 0; if (F.clover < c) return null; F.clover -= c; F.bought[k] = n + 1; return WARES[k].give(sim, n, rng) || WARES[k].name; }
export const found = (s, w) => SLOTS.filter((_, j) => s.farm.book[`${w}:${j}`]).length;
export const chances = () => TIERS.map(() => 0);
export const fresh = () => ({ on: false, plots: Array(6).fill(null), xp: 0, clover: 40, up: { soil: 0, can: 0, seeds: 0, basket: 0 }, book: {}, bought: {}, cooked: {}, n: 0, pantry: 0, auto: true, shop: { slot: 0, left: {} } });
export function clean(raw) {
  const f = fresh(); if (!raw || typeof raw !== 'object') return f; const plots = (Array.isArray(raw.plots) ? raw.plots.slice(0, PLOTS) : []).map((p) => (p && Number.isFinite(p.k) ? { k: int(p.k, 0, 0, 900), at: num(p.at), mut: list(p.mut, (m) => Object.hasOwn(MUTATIONS, m) && m, 13), wet: !!p.wet } : null)); while (plots.length < 6) plots.push(null);
  return { on: !!raw.on, plots, xp: num(raw.xp), clover: num(raw.clover, 40, 0, BIG), up: Object.fromEntries(TACKLE_KEYS.map((k) => [k, int(raw.up?.[k], 0, 0, 1e5)])), n: int(raw.n), pantry: num(raw.pantry, 0, 0, 1e6), auto: raw.auto !== false,
    book: map(raw.book, (k) => /^\d{1,2}:(\d|1[01])$/.test(k), (v) => (Array.isArray(v) ? [int(v[0], 1, 1), num(v[1], 1, 0.1, 1e6)] : null)), bought: map(raw.bought, (k) => Object.hasOwn(WARES, k), (v) => int(v, 0, 0, 1e4)), cooked: map(raw.cooked, (k) => /^\d$/.test(k), (v) => int(v)), shop: { slot: int(raw.shop?.slot), left: map(raw.shop?.left, (k) => /^\d{1,3}$/.test(k), (v) => int(v)) } };
}

/* ---------- Kitchen: fish, crops and herbs become long boosts ---------- */
export const DISHES = [
  ['Grilled Skewer', 'fortune', { fish: 20, pantry: 10 }, 45], ['Garden Salad', 'insight', { pantry: 25, herb: 10 }, 45], ['Fisherman\u2019s Soup', 'might', { fish: 30, herb: 15 }, 45], ['Berry Tart', 'clover', { pantry: 40, wood: 10 }, 60],
  ['Lantern Curry', 'fortune', { fish: 30, pantry: 50, herb: 20 }, 120, 1], ['Star Sushi', 'might', { fish: 80, pantry: 30 }, 120, 1], ['Harvest Feast', '*', { fish: 120, pantry: 160, herb: 60, wood: 40 }, 120, 1],
];
export const dishLevel = (s, i) => Math.floor(Math.sqrt(s.farm.cooked[i] || 0)), dishCost = (s, i) => Object.fromEntries(Object.entries(DISHES[i][2]).map(([k, n]) => [k, Math.round(n * (1 + dishLevel(s, i) * 0.1))])), dishMinutes = (s, i) => DISHES[i][3] + dishLevel(s, i) * 5;
const have = (s, k) => (k === 'pantry' ? s.farm.pantry : s.craft.mat[k]);
export const canCook = (s, i) => Object.entries(dishCost(s, i)).every(([k, n]) => have(s, k) >= n);
/** Eat it on the spot. gain(kind, strength, minutes) puts the boost on. */
export function cook(s, i, gain) { if (!canCook(s, i)) return null; const min = dishMinutes(s, i), [name, buff, , , strong] = DISHES[i]; for (const [k, n] of Object.entries(dishCost(s, i))) { if (k === 'pantry') s.farm.pantry -= n; else s.craft.mat[k] -= n; } s.farm.cooked[i] = (s.farm.cooked[i] || 0) + 1; for (const b of buff === '*' ? ['might', 'fortune', 'insight', 'clover'] : [buff]) gain(b, strong ? 2 : 1, min, `${name}:`); return name; }
