/* fishing.js - fishing mode: the water, the fish, the tackle and the Pearl shop. No drawing here, so it also runs in Node.
   s.fishing = { on, water, open, xp, pearls, up: { rod, reel, lure, crate }, book: { 'water:slot': [caught, biggest cm] }, bought, n, gold }
   Waters, fish and upgrades never end. Every water has twelve kinds of fish, always the same ones for everybody. */
import { D, curve } from '../core/bignum.js';
import { CURVE } from '../config/balance.js';
import { int, num, map, hash, picker } from './clean.js';
import { addEgg } from './pets.js';
import { findCard, trim } from './skills.js';
import { bossFor } from '../config/bosses.js';

export const TIERS = [
  { name: 'Common', color: '#c3cce0', w: 560, worth: 1, need: 0.5, kills: 8, first: 3 }, { name: 'Uncommon', color: '#6fd38a', w: 260, worth: 2.5, need: 0.9, kills: 14, first: 6 },
  { name: 'Rare', color: '#5aa9ff', w: 110, worth: 7, need: 1.4, kills: 30, first: 12 }, { name: 'Epic', color: '#bd7bff', w: 34, worth: 22, need: 2.1, kills: 80, first: 30 },
  { name: 'Legendary', color: '#ffa53d', w: 6, worth: 90, need: 3, kills: 250, first: 90 }, { name: 'Mythic', color: '#ff5c7a', w: 0.8, worth: 450, need: 4.2, kills: 1000, first: 300 },
];
export const SLOTS = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 5], KINDS = SLOTS.length, BIG = 1e300;
export const BODIES = ['oval', 'eel', 'puffer', 'ray', 'angel', 'shark', 'squid', 'horse', 'koi', 'angler', 'sword', 'jelly'];
const SIZE = { oval: 24, eel: 70, puffer: 22, ray: 90, angel: 18, shark: 190, squid: 80, horse: 12, koi: 45, angler: 40, sword: 160, jelly: 35 };

/* ---------- Waters ---------- */
const NAMED = [
  ['Lantern Pond', 118, 'A quiet pond behind the harbor wall.'], ['Reedwhisper Lake', 95, 'The reeds gossip. The fish listen.'], ['Saltglass Bay', 190, 'So clear that the fish look embarrassed.'], ['Ember Springs', 18, 'Warm water, and fish with a temper.'],
  ['Frostmirror Tarn', 205, 'Cast through the hole. Mind your mittens.'], ['Moonwell', 250, 'It is always night over this water.'], ['The Sunken Library', 165, 'Return your catch within two weeks.'], ['Stormreach Deep', 225, 'The waves here keep score.'],
];
const A = ['Silent', 'Amber', 'Drowned', 'Hollow', 'Violet', 'Glass', 'Whale', 'Sleeping', 'Coral', 'Star', 'Iron', 'Honey', 'Ghost', 'Thunder', 'Velvet', 'Last'], B = ['Lagoon', 'Reach', 'Mere', 'Cove', 'Trench', 'Falls', 'Basin', 'Shallows', 'Fjord', 'Sound', 'Abyss', 'Marsh'];
const waters = new Map();
export function water(i) {
  if (waters.has(i)) return waters.get(i); const { r, pick } = picker(hash(i, 4411)), k = NAMED[i], night = i === 5 || (i > 7 && r() < 0.3);
  const w = { i, name: k ? k[0] : `${pick(A)} ${pick(B)}`, hue: k ? k[1] : Math.floor(r() * 360), text: k ? k[2] : pick(['Nobody has mapped this one.', 'The locals say it has no bottom.', 'Something large lives here. It is shy.', 'The map just says \u201cwet\u201d.', 'You can hear it hum at night.']), night, level: 1 + i * 4, price: i ? Math.min(BIG, Math.round(150 * 3.1 ** (i - 1) * (1 + i * 0.4))) : 0, worth: Math.min(BIG, 2.1 ** i) };
  waters.set(i, w); return w;
}

/* ---------- Fish ---------- */
const F1 = [['Mud', 'Silver', 'Pebble', 'Reed', 'Sleepy', 'Button', 'Copper', 'Common', 'Plain', 'Dusty', 'Little', 'Freckled'], ['Striped', 'Lantern', 'Bramble', 'Velvet', 'Whistling', 'Clover', 'Painted', 'Grumpy'], ['Glass', 'Moon', 'Thorn', 'Opal', 'Duelist', 'Singing'], ['Phantom', 'Royal', 'Storm', 'Prism', 'Clockwork'], ['Golden', 'Ancient', 'Crowned', 'Sunken'], ['Star-Eating', 'Forgotten', 'World-End', 'First']];
const F2 = { oval: ['Perch', 'Minnow', 'Bream', 'Roach', 'Dace'], eel: ['Eel', 'Lamprey', 'Loach'], puffer: ['Puffer', 'Blowfish', 'Bubblefish'], ray: ['Ray', 'Skate', 'Manta'], angel: ['Angelfish', 'Discus', 'Moonfin'], shark: ['Shark', 'Dogfish', 'Pike'], squid: ['Squid', 'Cuttle', 'Octopus'], horse: ['Seahorse', 'Sea Dragon'], koi: ['Koi', 'Carp', 'Goldfin'], angler: ['Angler', 'Lampfish', 'Gulper'], sword: ['Swordfish', 'Marlin', 'Needlefish'], jelly: ['Jelly', 'Bellfish', 'Drifter'] };
const kinds = new Map();
export function kind(w, j) {
  const key = `${w}:${j}`; if (kinds.has(key)) return kinds.get(key);
  const tier = SLOTS[j], { r, pick } = picker(hash(w, j, 907)), easy = ['oval', 'koi', 'eel', 'puffer', 'angel'], body = tier === 0 ? easy[(w + j) % 5] : BODIES[(w * 5 + j * 7 + Math.floor(r() * 3)) % BODIES.length], hue = (water(w).hue + (tier < 2 ? r() * 90 - 45 : r() * 360) + 720) % 360, first = F1[tier], a = first[(w * 5 + j * (tier ? 3 : 1)) % first.length], names = F2[body];
  const o = { key, w, j, tier, body, name: `${a} ${names[Math.floor(r() * names.length)]}`, hue: Math.round(hue), sat: tier === 0 ? 34 : 68, belly: pick(['light', 'light', 'warm', 'dark']), mark: pick(['none', 'stripes', 'spots', 'band', 'scales']), hue2: Math.round((hue + pick([30, 150, 180, 210])) % 360), cm: SIZE[body] * (0.7 + r() * 0.6) * (1 + tier * 0.22) };
  kinds.set(key, o); return o;
}

/* ---------- Tackle: four things to improve, for ever ---------- */
export const TACKLE = {
  rod:   { name: 'Rod',   icon: 'hook',  base: 14, text: (n) => `Holds fish up to strength ${(power(n)).toFixed(1)}. Weak rods lose big fish.` },
  reel:  { name: 'Reel',  icon: 'auto',  base: 18, text: (n) => `Fish bite ${speed(n).toFixed(2)} times as fast` },
  lure:  { name: 'Lure',  icon: 'star',  base: 22, text: (n) => `+${n * 6} luck: rare fish come more often` },
  crate: { name: 'Crate', icon: 'chest', base: 26, text: (n) => `Fish are worth ${(1 + n * 0.12).toFixed(2)} times the Pearls` },
};
export const TACKLE_KEYS = Object.keys(TACKLE);
export const power = (n) => 1 + n * 0.22, speed = (n) => 1 + 2.2 * n / (n + 22);
export const upCost = (s, k) => Math.min(BIG, Math.round(TACKLE[k].base * 1.38 ** s.fishing.up[k]));
export function upgrade(s, k) { const c = upCost(s, k); if (s.fishing.pearls < c) return false; s.fishing.pearls -= c; s.fishing.up[k]++; return true; }
export const levelOf = (xp) => 1 + Math.floor(Math.sqrt(xp / 12)), xpAt = (lv) => 12 * (lv - 1) ** 2;
export const canOpen = (s, i) => i === s.fishing.open + 1 && levelOf(s.fishing.xp) >= water(i).level && s.fishing.pearls >= water(i).price;
export function openWater(s, i) { if (!canOpen(s, i)) return false; s.fishing.pearls -= water(i).price; s.fishing.open = i; s.fishing.water = i; return true; }

/* ---------- One catch ---------- */
const luckOf = (s, more = 0) => 1 + 0.38 * Math.log(1 + (s.fishing.up.lure * 6 + more) / 60);
export function chances(s, more = 0) { const L = luckOf(s, more), w = TIERS.map((t, i) => t.w * L ** (i * 1.15)), sum = w.reduce((a, b) => a + b, 0); return w.map((x) => x / sum); }
/** What is on the hook. */
export function hook(s, rng = Math.random, more = 0) {
  let x = rng(), tier = 0; for (const p of chances(s, more)) { if (x < p || tier === 5) break; x -= p; tier++; }
  const list = SLOTS.map((t, j) => (t === tier ? j : -1)).filter((j) => j >= 0), k = kind(s.fishing.water, list[Math.floor(rng() * list.length)]);
  return { ...k, cm: k.cm, size: 0.6 + rng() * 0.75 + (rng() < 0.08 ? 0.5 : 0) };
}
/** The chance that it gets away, before any help from the player. A few waters on, an old rod is not enough. */
export const slip = (s, f) => { const need = TIERS[f.tier].need * (1 + s.fishing.water * 0.35), p = power(s.fishing.up.rod); return Math.max(0, Math.min(0.8, 0.55 * (need / p - 0.75))); };
/** Take it out of the water. perfect: the player struck at the right moment. */
export function land(sim, f, { perfect = false, gold = true } = {}) {
  const s = sim.s, F = s.fishing, T = TIERS[f.tier], size = f.size * (perfect ? 1.15 : 1), cm = Math.max(1, Math.round(f.cm * size * 10) / 10), old = F.book[f.key], fresh = !old, record = !!old && cm > old[1];
  const pearls = Math.min(BIG, Math.max(1, Math.round(2 * T.worth * water(f.w).worth * (0.5 + size * 0.6) * (1 + F.up.crate * 0.12) * (perfect ? 1.5 : 1) * (1 + levelOf(F.xp) * 0.01))));
  F.book[f.key] = [(old?.[0] || 0) + 1, Math.max(cm, old?.[1] || 0)]; F.pearls = Math.min(BIG, F.pearls + pearls); F.xp += T.worth ** 0.6 + f.w * 0.3; F.n++; s.stats.fish++; s.craft.mat.fish += 1;
  const got = { ...f, cm, pearls, fresh, record, perfect, gems: fresh ? T.first : f.tier === 5 ? 60 : f.tier === 4 ? 10 : 0, gold: null };
  s.gems += got.gems; if (gold) { const g0 = s.gold; sim.addGold(curve(CURVE.gold, Math.max(1, s.runBest) - 1).mul(T.kills)); got.gold = s.gold.sub(g0); }
  return got;
}
const JUNK = [['A bottle with gems in it', 'gems', 8], ['A barnacled key', 'keys', 1], ['A small brass bell', 'chimes', 1], ['A chest that was not locked', 'gems', 40], ['A comet, still warm', 'comets', 1]], ODDS = [0.5, 0.22, 0.16, 0.08, 0.04];
export function treasure(s, rng = Math.random) { let x = rng(), i = 0; while (i < 4 && x >= ODDS[i]) x -= ODDS[i++]; const [name, cur, n] = JUNK[i]; if (cur === 'comets') s.wish.comets += n; else s[cur] += n; return { name, cur, n, junk: true }; }

/* ---------- Fishing goes on by itself: cast, wait, bite, reel, show ---------- */
export const bobber = () => ({ at: 'cast', t: 1.2, of: 1.2, f: null, perfect: false, pulls: 0, nudges: 0 });
const waitTime = (sim, rng) => (7 + rng() * 6) / speed(sim.s.fishing.up.reel) / (sim.event?.bite || 1);
function go(sim, at, t) { const c = sim.rod; c.at = at; c.t = c.of = t; sim.bus.emit('fishing', { at, f: c.f }); }
/** Moves the line on by dt seconds. */
export function tick(sim, dt, rng = Math.random) {
  const s = sim.s, c = sim.rod ??= bobber(); let guard = 0; c.t -= dt;
  while (c.t <= 0 && guard++ < 50) {
    const over = c.t;
    if (c.at === 'cast') { c.f = null; c.perfect = false; c.pulls = c.nudges = 0; go(sim, 'wait', waitTime(sim, rng)); }
    else if (c.at === 'wait') { c.junk = rng() < 0.03; c.f = c.junk ? null : hook(s, rng, sim.event?.luck || 0); go(sim, 'bite', 1.3); }
    else if (c.at === 'bite') go(sim, 'reel', c.junk ? 1.2 : 1.2 + c.f.tier * 0.75 + slip(s, c.f) * 2);
    else if (c.at === 'reel') {
      let got; if (c.junk) got = treasure(s, rng); else if (rng() < Math.max(0, slip(s, c.f) - (c.perfect ? 0.12 : 0) - c.pulls * 0.05)) got = { ...c.f, lost: true }; else got = land(sim, c.f, { perfect: c.perfect });
      go(sim, 'show', got.fresh || got.tier >= 3 ? 3 : 1.7); sim.bus.emit('caught', got);
    } else go(sim, 'cast', 1.2);
    c.t += over;
  }
}
/** A tap: strike when it bites, pull while reeling, or a little twitch while waiting. */
export function tap(sim) {
  const c = sim.rod; if (!c) return '';
  if (c.at === 'bite' && !c.perfect) { c.perfect = true; c.t = Math.min(c.t, 0.25); return 'perfect'; }
  if (c.at === 'reel') { c.pulls++; c.t -= 0.12; return 'pull'; }
  if (c.at === 'wait' && c.nudges < 5) { c.nudges++; c.t -= 0.35; return 'nudge'; }
  if (c.at === 'show') { c.t = Math.min(c.t, 0.1); return 'next'; } return '';
}
/** Hours away: roll up to 400 casts and scale the rest. */
export function away(sim, sec, rng = Math.random) {
  const s = sim.s, F = s.fishing, sum = Math.min(sec, 12 * 3600), n = Math.floor(sum / (10 / speed(F.up.reel) + 6)), roll = Math.min(400, n), k = roll ? n / roll : 0, out = { seconds: sum, n: 0, pearls: 0, fresh: 0, best: null, gold: D(0) };
  const p0 = F.pearls, g0 = s.gold, x0 = F.xp;
  for (let i = 0; i < roll; i++) { const f = hook(s, rng); if (rng() < slip(s, f)) continue; const r = land(sim, f); out.n++; if (r.fresh) out.fresh++; if (!out.best || r.tier > out.best.tier || (r.tier === out.best.tier && r.pearls > out.best.pearls)) out.best = r; }
  if (k > 1) { const more = Math.floor(out.n * (k - 1)); F.pearls = Math.min(BIG, F.pearls + Math.floor((F.pearls - p0) * (k - 1))); s.gold = s.gold.add(s.gold.sub(g0).mul(k - 1)); F.xp += (F.xp - x0) * (k - 1); F.n += more; s.stats.fish += more; s.craft.mat.fish += more; out.n += more; }
  out.pearls = F.pearls - p0; out.gold = s.gold.sub(g0); sim.rod = bobber(); return out;
}

/* ---------- The Pearl shop. Everything costs more each time. ---------- */
export const WARES = {
  gems:    { name: '50 gems', icon: 'gems', base: 120, up: 1.3, give: (sim) => { sim.s.gems += 50; } },
  treats:  { name: '5 Pet Treats', icon: 'treat', base: 90, up: 1.25, give: (sim) => { sim.s.pets.treats += 5; } },
  comet:   { name: 'Comet Ticket', icon: 'comets', base: 400, up: 1.4, give: (sim) => { sim.s.wish.comets += 1; } },
  bridle:  { name: 'Golden Horseshoe', icon: 'bridles', base: 600, up: 1.45, give: (sim) => { sim.s.mounts.bridles += 1; } },
  egg:     { name: 'Barnacled Egg', icon: 'egg', base: 900, up: 1.5, give: (sim, n, rng) => (addEgg(sim.s, 4 + Math.min(5, n * 0.25) + rng() * 2, rng) ? '' : 'No room for the egg, so it came with treats instead') },
  card:    { name: 'Boss card', icon: 'card', base: 700, up: 1.5, give: (sim, n, rng) => { const c = findCard(sim.s, { ...bossFor(65 + Math.floor(rng() * 4000) * 5), boss: true }, rng); trim(sim.s); sim.recompute(); return `${c.name} Card`; } },
};
export const WARE_KEYS = Object.keys(WARES);
export const wareCost = (s, k) => Math.min(BIG, Math.round(WARES[k].base * WARES[k].up ** (s.fishing.bought[k] || 0)));
export function buy(sim, k, rng = Math.random) { const F = sim.s.fishing, c = wareCost(sim.s, k), n = F.bought[k] || 0; if (F.pearls < c) return null; F.pearls -= c; F.bought[k] = n + 1; return WARES[k].give(sim, n, rng) || WARES[k].name; }

export const found = (s, w) => SLOTS.filter((_, j) => s.fishing.book[`${w}:${j}`]).length;
export const fresh = () => ({ on: false, water: 0, open: 0, xp: 0, pearls: 0, up: { rod: 0, reel: 0, lure: 0, crate: 0 }, book: {}, bought: {}, n: 0 });
export function clean(raw) {
  const f = fresh(); if (!raw || typeof raw !== 'object') return f; const open = int(raw.open, 0, 0, 900);
  return { on: !!raw.on, open, water: int(raw.water, 0, 0, open), xp: num(raw.xp), pearls: num(raw.pearls, 0, 0, BIG), up: Object.fromEntries(TACKLE_KEYS.map((k) => [k, int(raw.up?.[k], 0, 0, 1e5)])), n: int(raw.n),
    book: map(raw.book, (k) => /^\d{1,3}:(\d|1[01])$/.test(k), (v) => (Array.isArray(v) ? [int(v[0], 1, 1), num(v[1], 1, 1, 1e6)] : null)), bought: map(raw.bought, (k) => Object.hasOwn(WARES, k), (v) => int(v, 0, 0, 1e4)) };
}
