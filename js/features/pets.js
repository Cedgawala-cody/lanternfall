/* pets.js - eggs hatch into pets, pets grow into mounts, and growth never ends.
   A pet is { seed, score, xp }. Its body, colours and gifts grow from the seed. */
import { ELEMENT_KEYS } from '../config/balance.js';
import { int, num, list, picker, newSeed } from './clean.js';

export const PETS = { eggs: 12, stable: 60, hatch: [20, 45, 90, 180], bossEgg: 0.05, eliteEgg: 0.012, treatXp: 40, ride: 25, evolve: 50, perLevel: 0.05, keep: 0.4, neutral: 4, perLetter: 1.2 };
export const BODIES = ['wolf', 'bird', 'drake', 'boar', 'deer', 'cat', 'turtle', 'horse', 'raptor', 'fox'];
const BODY = { wolf: 'Wolf', bird: 'Strider', drake: 'Drake', boar: 'Boar', deer: 'Stag', cat: 'Cat', turtle: 'Tortoise', horse: 'Pony', raptor: 'Raptor', fox: 'Fox' };
const ADJ = ['Ember', 'Moss', 'Cloud', 'River', 'Star', 'Thorn', 'Honey', 'Frost', 'Dusk', 'Copper', 'Ghost', 'Sugar', 'Storm', 'Velvet', 'Lantern', 'Coral', 'Midnight', 'Clover'];
const NAMES = ['Biscuit', 'Mochi', 'Pip', 'Toast', 'Waffles', 'Bean', 'Noodle', 'Pickle', 'Dumpling', 'Turnip', 'Button', 'Pepper', 'Marble', 'Tofu', 'Rusty', 'Olive', 'Comet', 'Gravy', 'Sprout', 'Domino', 'Peaches', 'Bramble', 'Nugget', 'Ube', 'Taro', 'Pandan'];
const FX = { atkPct: 14, hpPct: 18, gold: 24, xp: 18, luck: 12, critDmg: 22, boss: 18, elem: 14, haste: 6 };
const KEYS = Object.keys(FX), cache = new Map();
/** Two pets, one egg. The little one takes after both: a seed is looked for whose pet has the body, colours and marks of its parents. */
export const BREED = { level: 10, treats: 30 };
export const breedPrice = (s) => Math.min(1e6, Math.round(BREED.treats * 1.12 ** (s.pets.bred || 0)));
export const canBreed = (s, a, b) => !!a && !!b && a !== b && levelOf(a) >= BREED.level && levelOf(b) >= BREED.level && s.pets.treats >= breedPrice(s) && s.pets.eggs.length < PETS.eggs;
export function breed(s, a, b, rng = Math.random) {
  if (!canBreed(s, a, b)) return null; const A = petInfo(a), B = petInfo(b), hue = (x) => Number(/hsl\((-?\d+)/.exec(x)?.[1] || 0), one = (x, y) => (rng() < 0.5 ? x : y), rare = rng() < 0.1, want = { body: one(A.body, B.body), h: hue(one(A, B).art.c), h2: hue(one(A, B).art.c2), mark: one(A, B).art.mark, horn: one(A, B).art.horn };
  let best = 0, top = -1; const off = (x, y) => { const d = Math.abs(x - y) % 360; return Math.min(d, 360 - d) / 180; };
  for (let i = 0; i < 2500; i++) { const seed = newSeed(rng), x = grown({ seed, score: 4 }), v = (x.body === want.body ? 3 : 0) + (rare ? 0 : 1.6 * (1 - off(hue(x.art.c), want.h)) + (1 - off(hue(x.art.c2), want.h2))) + (x.art.mark === want.mark ? 0.7 : 0) + (rare ? (x.art.horn === 'crest' ? 2 : 0) : x.art.horn === want.horn ? 0.7 : 0); if (v > top) { top = v; best = seed; } }
  s.pets.treats -= breedPrice(s); s.pets.bred = (s.pets.bred || 0) + 1; const score = Math.round(((a.score + b.score) / 2 + 0.2 + rng() * 0.6 + (rare ? 1.8 : 0)) * 10) / 10, sec = 45 * 60; s.pets.eggs.push({ id: s.pets.next++, seed: best, score, left: sec, of: sec }); return { rare, score };
}
export function petInfo(p) {
  const key = `${p.seed}|${p.score}`; let d = cache.get(key); if (d) return d;
  if (cache.size > 2000) cache.clear(); d = grown(p); cache.set(key, d); return d;
}
function grown(p) {
  const { r, pick } = picker(p.seed ^ 0x77a1), body = pick(BODIES), hue = r() * 360, el = pick(ELEMENT_KEYS), a = pick(KEYS), b = pick(KEYS.filter((k) => k !== a)), m = PETS.perLetter ** (p.score - PETS.neutral), fx = {};
  for (const k of [a, b]) fx[k] = Math.round(FX[k] * m * (0.8 + r() * 0.4) * 10) / 10;
  return { name: pick(NAMES), kind: `${pick(ADJ)} ${BODY[body]}`, el, fx, body, art: { body, c: `hsl(${Math.round(hue)} ${Math.round(28 + r() * 50)}% ${Math.round(42 + r() * 28)}%)`, c2: `hsl(${Math.round(hue + 120 + r() * 120)} 60% 68%)`, horn: r() < 0.35 ? pick(['one', 'two', 'crest']) : null, mark: pick(['none', 'spots', 'stripes', 'belly', 'socks']) } };
}
export const levelOf = (p) => 1 + Math.floor((p.xp / 8) ** (1 / 1.7));
export const xpAt = (lv) => 8 * (lv - 1) ** 1.7;
/** 0 baby, 1 grown and rideable, then one more form every 50 levels, without end. */
export const stageOf = (p) => { const l = levelOf(p); return l < PETS.ride ? 0 : 1 + Math.floor(l / PETS.evolve); };
export const petPower = (p) => (1 + levelOf(p) * PETS.perLevel) * (1 + stageOf(p) * 0.15);
export const petArt = (p) => ({ ...petInfo(p).art, stage: Math.min(6, stageOf(p)), turn: Math.max(0, stageOf(p) - 6) * 40 % 360 });
export const worth = (p) => PETS.perLetter ** p.score * petPower(p);

export const fresh = () => ({ eggs: [{ id: 1, seed: 4021, score: 4, left: 180, of: 180 }], own: [], next: 2, pal: 0, ride: 0, treats: 5, hatched: 0, bred: 0 });
export function clean(raw) {
  if (!raw) return fresh();
  const own = list(raw.own, (p) => p && Number.isFinite(p.seed) && Number.isFinite(p.id) && { id: int(p.id, 1, 1), seed: int(p.seed, 1, 1), score: num(p.score, 4, 0, 1e6), xp: num(p.xp) }, 400);
  const eggs = list(raw.eggs, (e) => e && Number.isFinite(e.seed) && { id: int(e.id, 1, 1), seed: int(e.seed, 1, 1), score: num(e.score, 4, 0, 1e6), left: num(e.left), of: num(e.of, 60, 1) }, PETS.eggs);
  const has = (id) => (own.some((p) => p.id === id) ? id : 0);
  return { own, eggs, next: Math.max(int(raw.next, 1, 1), 1 + Math.max(0, ...own.map((p) => p.id), ...eggs.map((p) => p.id))), pal: has(raw.pal), ride: has(raw.ride), treats: int(raw.treats), hatched: int(raw.hatched), bred: int(raw.bred) };
}
export const find = (s, id) => s.pets.own.find((p) => p.id === id);
export function addEgg(s, score, rng = Math.random) {
  if (s.pets.eggs.length >= PETS.eggs) { s.pets.treats += 5; return false; }
  const min = PETS.hatch[Math.min(3, Math.floor(score / 3))] * 60;
  s.pets.eggs.push({ id: s.pets.next++, seed: newSeed(rng), score, left: min, of: min }); return true;
}
/** The first three eggs stay warm at once. Returns what hatched. */
export function warm(s, sec) {
  const out = [];
  for (const e of s.pets.eggs.slice(0, 3)) { e.left -= sec; if (e.left <= 0) { out.push(hatch(s, e)); } }
  return out;
}
export function hatch(s, e) {
  s.pets.eggs = s.pets.eggs.filter((x) => x !== e); s.pets.hatched++;
  const p = { id: e.id, seed: e.seed, score: e.score, xp: 0 };
  s.pets.own.push(p); if (!s.pets.pal) s.pets.pal = p.id;
  return p;
}
export function feed(s, id, n = 1) { const p = find(s, id); n = Math.min(n, s.pets.treats); if (!p || n < 1) return 0; const was = stageOf(p); s.pets.treats -= n; p.xp += n * PETS.treatXp; return stageOf(p) > was ? 2 : 1; }
/** Send one home. What it learned stays: part of its experience goes to your pet. */
export function letGo(s, id) { const p = find(s, id); if (!p || id === s.pets.pal || id === s.pets.ride) return false; const to = find(s, s.pets.pal); s.pets.own = s.pets.own.filter((x) => x !== p); if (to) to.xp += p.xp * PETS.keep; s.pets.treats += 2 + Math.floor(p.score / 2); return true; }
export function petFx(s, boost = 1) {
  const out = [], pal = find(s, s.pets.pal), ride = s.mounts?.ride ? null : find(s, s.pets.ride);           // one saddle at a time
  if (pal) out.push([petInfo(pal).fx, petPower(pal) * boost]);
  if (ride && stageOf(ride) > 0 && ride !== pal) out.push([petInfo(ride).fx, petPower(ride) * 0.7 * boost]);
  if (ride && stageOf(ride) > 0) out.push([{ haste: 8 }, 1]);
  if (s.pets.own.length > 1) out.push([{ hpPct: 1, gold: 1 }, s.pets.own.length - 1]);
  return out;
}
/** Autopilot: best two walk and carry, treats go to the one with most promise, the weakest go home. */
export function tend(s) {
  const P = s.pets; if (!P.own.length) return false;
  const best = [...P.own].sort((a, b) => worth(b) - worth(a)), was = `${P.pal}|${P.ride}`;
  P.pal = best[0].id; P.ride = best.find((p) => p.id !== P.pal && stageOf(p) > 0)?.id || (stageOf(best[0]) > 0 ? best[0].id : 0);
  let changed = was !== `${P.pal}|${P.ride}`;
  if (P.treats) { feed(s, best[1] && levelOf(best[1]) < PETS.ride ? best[1].id : P.pal, P.treats); changed = true; }
  if (P.own.length > PETS.stable) { for (const p of best.slice(PETS.stable)) letGo(s, p.id); changed = true; }
  return changed;
}
