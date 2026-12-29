/* mining.js - mining mode: one shaft that goes down for ever. No drawing here, so it also runs in Node.
   s.mining = { on, depth, best, quartz, xp, up: { pick, arms, lamp, cart }, book: { 'layer:slot': [found, heaviest kg] }, bought, n, broken }
   Every 40 metres is a new layer with twelve kinds of stone and gem, the same ones for everybody. */
import { D, curve } from '../core/bignum.js';
import { CURVE } from '../config/balance.js';
import { int, num, map, hash, picker } from './clean.js';
import { TIERS as FISH_TIERS, SLOTS, KINDS, levelOf, xpAt } from './fishing.js';
import { newFurniture } from './home.js';

export { SLOTS, KINDS, levelOf, xpAt };
export const TIERS = FISH_TIERS.map((t, i) => ({ ...t, w: [600, 250, 100, 26, 5, 0.7][i] })), DEEP = 40, BIG = 1e300;
const NAMED = [['Lantern Gallery', 32, 'The first gallery. Somebody left a sandwich.'], ['Mossgreen Tunnels', 110, 'Soft walls, loud drips.'], ['Copper Choir', 20, 'Every blow rings like a bell.'], ['Glass Caves', 195, 'Mind the floor. And the walls. And the ceiling.'], ['The Furnace', 8, 'Bring water. Bring a lot of water.'], ['Whisper Vault', 270, 'It repeats what you say, but politely.'], ['Frozen Root', 210, 'A tree so old that it froze into stone.'], ['Star Grave', 245, 'Where falling stars end up.']];
const A = ['Silent', 'Buried', 'Hollow', 'Ashen', 'Crystal', 'Sunless', 'Gilded', 'Broken', 'Humming', 'Velvet', 'Iron', 'Forgotten'], B = ['Gallery', 'Hollows', 'Vein', 'Halls', 'Pit', 'Cathedral', 'Maze', 'Heart', 'Throat', 'Archive', 'Crown', 'Bed'];
const layers = new Map();
export const layerAt = (depth) => Math.floor((depth - 1) / DEEP);
export function layer(i) { if (layers.has(i)) return layers.get(i); const { r, pick } = picker(hash(i, 7177)), k = NAMED[i], o = { i, name: k ? k[0] : `${pick(A)} ${pick(B)}`, hue: k ? k[1] : Math.floor(r() * 360), text: k ? k[2] : pick(['The map ends here.', 'It is warmer than it should be.', 'Something down here is ticking.', 'The rock looks back.']), from: i * DEEP + 1, worth: Math.min(BIG, 1.7 ** i) }; layers.set(i, o); return o; }

const O1 = [['Dull', 'Muddy', 'Grey', 'Plain', 'Rusty', 'Chalky'], ['Banded', 'Bright', 'Smoky', 'Honey', 'Speckled'], ['Glowing', 'Clear', 'Twin', 'Frosted'], ['Royal', 'Phantom', 'Prism'], ['Imperial', 'Ancient', 'Burning'], ['Starborn', 'Heart of', 'Eternal']];
const O2 = [['Slate', 'Flint', 'Marble', 'Granite', 'Coal', 'Limestone', 'Basalt'], ['Copper', 'Tin', 'Iron', 'Quartz', 'Lead', 'Zinc'], ['Silver', 'Jade', 'Amethyst', 'Topaz', 'Garnet'], ['Gold', 'Sapphire', 'Emerald', 'Ruby'], ['Platinum', 'Diamond', 'Opal'], ['Moonstone', 'Sunstone', 'Dragonstone']];
export const FORMS = ['rock', 'nugget', 'crystal', 'gem', 'cluster', 'geode'];
const kinds = new Map();
export function kind(w, j) {
  const key = `${w}:${j}`; if (kinds.has(key)) return kinds.get(key); const tier = SLOTS[j], { r, pick } = picker(hash(w, j, 311)), a = O1[tier], b = O2[tier], first = a[(w + j * 5) % a.length], last = b[(w * 3 + j) % b.length];
  const o = { key, w, j, tier, name: first === 'Heart of' ? `Heart of ${last}` : `${first} ${last}`, form: tier === 0 ? 'rock' : tier === 1 ? pick(['nugget', 'rock']) : tier === 2 ? pick(['crystal', 'gem', 'nugget']) : tier === 5 ? 'geode' : pick(['gem', 'cluster', 'crystal']), hue: Math.floor(tier < 1 ? layer(w).hue + r() * 40 : r() * 360) % 360, sat: [12, 45, 60, 72, 80, 88][tier], cm: (3 + r() * 9) * (1 + (5 - tier) * 0.3), seed: hash(w, j, 5) };
  kinds.set(key, o); return o;
}

export const TACKLE = {
  pick: { name: 'Pickaxe', icon: 'pick',  base: 12, text: (n) => `Each blow breaks ${fmt1(force(n))} rock` },
  arms: { name: 'Arms',    icon: 'auto',  base: 18, text: (n) => `${speed(n).toFixed(2)} blows a second` },
  lamp: { name: 'Lamp',    icon: 'star',  base: 22, text: (n) => `+${n * 6} luck: gems turn up more often` },
  cart: { name: 'Cart',    icon: 'chest', base: 26, text: (n) => `Finds are worth ${(1 + n * 0.12).toFixed(2)} times the Quartz` },
};
const fmt1 = (v) => (v < 1000 ? v.toFixed(v < 100 ? 1 : 0) : v.toExponential(1));
export const TACKLE_KEYS = Object.keys(TACKLE), force = (n) => Math.min(BIG, 1.16 ** n * (1 + n * 0.08)), speed = (n) => 1 + 2 * n / (n + 25);
export const upCost = (s, k) => Math.min(BIG, Math.round(TACKLE[k].base * 1.38 ** s.mining.up[k]));
export function upgrade(s, k) { const c = upCost(s, k); if (s.mining.quartz < c) return false; s.mining.quartz -= c; s.mining.up[k]++; return true; }
const luckOf = (s, more = 0) => 1 + 0.38 * Math.log(1 + (s.mining.up.lamp * 6 + more) / 60);
export function chances(s, more = 0, rich = 0) { const L = luckOf(s, more) * (1 + rich), w = TIERS.map((t, i) => t.w * L ** (i * 1.15)), sum = w.reduce((a, b) => a + b, 0); return w.map((x) => x / sum); }

/* ---------- Rock. Every tenth metre is a rich vein, every fortieth a crystal wall. ---------- */
export const wall = (d) => (d % DEEP === 0 ? 'crystal' : d % 10 === 0 ? 'vein' : 'rock');
export const toughness = (d) => Math.min(BIG, 5 * 1.0125 ** (d - 1) * (1 + d * 0.012) * { rock: 1, vein: 3, crystal: 8 }[wall(d)]);
export const face = (d) => ({ hp: toughness(d), max: toughness(d), kind: wall(d), spot: 0, t: 0, swing: 0.6, of: 0.6, blows: 0 });
function dig(s, d, rng, more) { const w = layerAt(d); let x = rng(), tier = 0; for (const p of chances(s, more, { rock: 0, vein: 0.25, crystal: 0.6 }[wall(d)])) { if (x < p || tier === 5) break; x -= p; tier++; } const list = SLOTS.map((t, j) => (t === tier ? j : -1)).filter((j) => j >= 0); return { ...kind(w, list[Math.floor(rng() * list.length)]), size: 0.5 + rng() * 0.9 + (rng() < 0.07 ? 0.6 : 0) }; }
/** Carry one find home. */
export function land(sim, f, gold = true) {
  const s = sim.s, M = s.mining, T = TIERS[f.tier], cm = Math.max(0.1, Math.round(f.cm * f.size * 10) / 10), old = M.book[f.key], fresh = !old, record = !!old && cm > old[1];
  const pearls = Math.min(BIG, Math.max(1, Math.round(1.2 * T.worth * layer(f.w).worth * (0.5 + f.size * 0.6) * (1 + M.up.cart * 0.12) * (1 + levelOf(M.xp) * 0.01))));
  M.book[f.key] = [(old?.[0] || 0) + 1, Math.max(cm, old?.[1] || 0)]; M.quartz = Math.min(BIG, M.quartz + pearls); M.xp += T.worth ** 0.6 + f.w * 0.3; M.n++; s.craft.mat.ore += 1;
  const got = { ...f, cm, pearls, fresh, record, gems: fresh ? T.first : f.tier === 5 ? 40 : f.tier === 4 ? 6 : 0, gold: null }; s.gems += got.gems; if (gold) { const g0 = s.gold; sim.addGold(curve(CURVE.gold, Math.max(1, s.runBest) - 1).mul(T.kills * 0.6)); got.gold = s.gold.sub(g0); } return got;
}
function smash(sim, rng) {
  const s = sim.s, M = s.mining, k = wall(M.depth), n = { rock: rng() < 0.62 ? 1 : 0, vein: 3, crystal: 6 }[k], more = sim.event?.luck || 0; let best = null;
  for (let i = 0; i < n; i++) { const r = land(sim, dig(s, M.depth, rng, more)); if (!best || r.tier > best.tier || (r.fresh && !best.fresh && r.tier === best.tier)) best = r; }
  const was = layerAt(M.depth); M.broken++; M.depth++; M.best = Math.max(M.best, M.depth); sim.rock = face(M.depth); sim.rock.swing = sim.rock.of = 0.9; sim.bus.emit('mined', { best, n, kind: k, deeper: layerAt(M.depth) > was });
}
/** One blow. Returns how hard it was, for the show. */
function blow(sim, k, rng) { const c = sim.rock; c.hp -= force(sim.s.mining.up.pick) * k * (sim.event?.atk || 1); c.blows++; sim.bus.emit('blow', { k, left: Math.max(0, c.hp / c.max) }); if (c.hp <= 0) smash(sim, rng); else if (c.blows % 15 === 0) sim.bus.emit('mined', { best: land(sim, dig(sim.s, sim.s.mining.depth, rng, sim.event?.luck || 0)), n: 1, kind: 'chip' }); }
export const blowTime = (sim) => 1 / speed(sim.s.mining.up.arms) / (sim.event?.dig || 1);
export function tick(sim, dt, rng = Math.random) {
  let c = sim.rock ??= face(sim.s.mining.depth), guard = 0; c.t += dt; if (c.spot && (c.spot.left -= dt) <= 0) c.spot = 0; if (!c.spot && c.blows > 0 && rng() < dt * 0.22) c.spot = { x: rng(), y: rng(), left: 2.6 };
  let left = dt; while (left > 0 && guard++ < 200) { c = sim.rock; if (c.swing > left) { c.swing -= left; break; } left -= c.swing; c.swing = c.of = blowTime(sim); blow(sim, 1, rng); }
}
/** A tap helps a little; a tap on the glowing crack helps a lot. */
export function tap(sim, onSpot = false, rng = Math.random) { const c = sim.rock; if (!c) return ''; const now = sim.now ?? 0; if (onSpot && c.spot) { c.spot = 0; blow(sim, 6, rng); return 'spot'; } if (now && now - (sim.tapped || 0) < 90) return ''; sim.tapped = now; blow(sim, 0.4, rng); return 'tap'; }
/** Go back up to a layer you know, to complete a collection. */
export function moveTo(sim, i) { const M = sim.s.mining; if (i < 0 || i > layerAt(M.best)) return false; M.depth = i === layerAt(M.best) ? M.best : i * DEEP + 1; sim.rock = face(M.depth); return true; }
export function away(sim, sec, rng = Math.random) {
  const s = sim.s, M = s.mining, sum = Math.min(sec, 12 * 3600), out = { seconds: sum, n: 0, pearls: 0, fresh: 0, best: null, gold: D(0), depth: 0 }, p0 = M.quartz, g0 = s.gold, d0 = M.depth, n0 = M.n, rate = force(M.up.pick) * speed(M.up.arms) * 0.6; let t = 0, i = 0;
  const off = sim.bus.on('mined', ({ best }) => { if (!best) return; if (best.fresh) out.fresh++; if (!out.best || best.tier > out.best.tier || (best.tier === out.best.tier && best.pearls > out.best.pearls)) out.best = best; }), quiet = sim.bus.quiet; sim.bus.quiet = false;
  while (t < sum && i < 1500) { const need = toughness(M.depth) / rate + 0.6; if (t + need > sum) break; t += need; i++; smash(sim, rng); }
  for (let left = Math.min(500, Math.floor(sum * speed(M.up.arms) / 30)); left > 0; left--) sim.bus.emit('mined', { best: land(sim, dig(s, M.depth, rng, 0)) });          // chips from a wall that will not break yet
  off?.(); sim.bus.quiet = quiet; if (i === 1500 && t < sum) { const k = Math.min(20, (sum - t) / t); M.quartz = Math.min(BIG, M.quartz + (M.quartz - p0) * k); s.gold = s.gold.add(s.gold.sub(g0).mul(k)); M.n += Math.floor((M.n - n0) * k); }
  out.n = M.n - n0; out.pearls = M.quartz - p0; out.gold = s.gold.sub(g0); out.depth = M.depth - d0; sim.rock = face(M.depth); return out;
}
export const WARES = {
  gems:   { name: '50 gems', icon: 'gems', base: 120, up: 1.3, give: (sim) => { sim.s.gems += 50; } },
  dust:   { name: 'A sack of dust', icon: 'dust', base: 100, up: 1.25, give: (sim) => { sim.s.dust = sim.s.dust.add(curve(CURVE.dust, sim.s.runBest - 1).mul(120).ceil()); } },
  gear:   { name: 'Forged gear, Epic or better', icon: 'sword', base: 350, up: 1.35, give: (sim, n) => sim.giveGear(sim.s.bestFloor + 2 + n, 3) },
  comet:  { name: 'Comet Ticket', icon: 'comets', base: 400, up: 1.4, give: (sim) => { sim.s.wish.comets += 1; } },
  key:    { name: 'Vault Key', icon: 'keys', base: 500, up: 1.4, give: (sim) => { sim.s.keys += 1; } },
  statue: { name: 'Something carved for the house', icon: 'home', base: 800, up: 1.5, give: (sim, n, rng) => newFurniture(sim.s, 4 + Math.min(5, n * 0.25) + rng() * 2, rng).name },
};
export const WARE_KEYS = Object.keys(WARES);
export const wareCost = (s, k) => Math.min(BIG, Math.round(WARES[k].base * WARES[k].up ** (s.mining.bought[k] || 0)));
export function buy(sim, k, rng = Math.random) { const M = sim.s.mining, c = wareCost(sim.s, k), n = M.bought[k] || 0; if (M.quartz < c) return null; M.quartz -= c; M.bought[k] = n + 1; return WARES[k].give(sim, n, rng) || WARES[k].name; }
export const found = (s, w) => SLOTS.filter((_, j) => s.mining.book[`${w}:${j}`]).length;
export const fresh = () => ({ on: false, depth: 1, best: 1, quartz: 0, xp: 0, up: { pick: 0, arms: 0, lamp: 0, cart: 0 }, book: {}, bought: {}, n: 0, broken: 0 });
export function clean(raw) {
  const f = fresh(); if (!raw || typeof raw !== 'object') return f; const best = int(raw.best, 1, 1, 39000);
  return { on: !!raw.on, best, depth: int(raw.depth, 1, 1, best), quartz: num(raw.quartz, 0, 0, BIG), xp: num(raw.xp), up: Object.fromEntries(TACKLE_KEYS.map((k) => [k, int(raw.up?.[k], 0, 0, 1e5)])), n: int(raw.n), broken: int(raw.broken),
    book: map(raw.book, (k) => /^\d{1,3}:(\d|1[01])$/.test(k), (v) => (Array.isArray(v) ? [int(v[0], 1, 1), num(v[1], 1, 0.1, 1e6)] : null)), bought: map(raw.bought, (k) => Object.hasOwn(WARES, k), (v) => int(v, 0, 0, 1e4)) };
}
