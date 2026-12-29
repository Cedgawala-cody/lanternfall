/* home.js - your own house. Furniture grows from a seed; comfort gives lasting gold and experience. */
import { curve } from '../core/bignum.js';
import { CURVE } from '../config/balance.js';
import { int, num, list, picker, newSeed } from './clean.js';

/* where: wall pieces hang, floor pieces stand. */
export const KINDS = {
  bed: ['Bed', 'floor'], table: ['Table', 'floor'], shelf: ['Bookshelf', 'floor'], plant: ['Plant', 'floor'], lamp: ['Lamp', 'floor'], chest: ['Chest', 'floor'], statue: ['Statue', 'floor'], tank: ['Fish Tank', 'floor'], stove: ['Stove', 'floor'], sofa: ['Sofa', 'floor'],
  painting: ['Painting', 'wall'], window: ['Window', 'wall'], clock: ['Clock', 'wall'], banner: ['Banner', 'wall'], trophy: ['Trophy Head', 'wall'], shelfie: ['Little Shelf', 'wall'],
};
const KEYS = Object.keys(KINDS);
const ADJ = ['Crooked', 'Velvet', 'Moonlit', 'Grandmother\u2019s', 'Suspicious', 'Royal', 'Mossy', 'Second-Hand', 'Enchanted', 'Humble', 'Clockwork', 'Starry', 'Smuggled', 'Beloved', 'Carved', 'Singing', 'Haunted', 'Sunny'];
/* Six places on the floor, four on the wall, in design pixels of a 200x96 room. */
export const SPOTS = [...[20, 52, 84, 116, 148, 179].map((x) => ({ x, y: 84, on: 'floor' })), ...[30, 74, 126, 170].map((x) => ({ x, y: 26, on: 'wall' }))];
export const HOME = { keep: 60, price: 120 };
export function furniture(f) {
  const { r, pick } = picker(f.seed ^ 0x3c3c), kind = pick(KEYS), hue = r() * 360;
  return { kind, where: KINDS[kind][1], name: `${pick(ADJ)} ${KINDS[kind][0]}`, c: `hsl(${Math.round(hue)} ${Math.round(30 + r() * 35)}% ${Math.round(38 + r() * 22)}%)`, c2: `hsl(${Math.round(hue + 60 + r() * 200)} 55% 62%)`, v: Math.floor(r() * 4), comfort: Math.round((4 + f.score * 1.6) * (0.85 + r() * 0.3)) };
}
export function newFurniture(s, score, rng = Math.random) { const f = { id: s.home.next++, seed: newSeed(rng), score: Math.round(score * 5) / 5 }; s.home.own.push(f); if (s.home.own.length > HOME.keep) dropWorst(s); return furniture(f); }
function dropWorst(s) { const free = s.home.own.filter((f) => !s.home.spots.includes(f.id)).sort((a, b) => a.score - b.score)[0]; if (free) s.home.own = s.home.own.filter((f) => f !== free); }
export const comfort = (s) => Math.round(s.home.own.reduce((t, f) => t + furniture(f).comfort * (s.home.spots.includes(f.id) ? 1 : 0.1), 0));
export const homeBoost = (s) => 1 + comfort(s) * 0.002;
export const price = (s) => curve(CURVE.gold, Math.max(1, s.runBest) - 1).mul(HOME.price).ceil();
export function buy(s, rng = Math.random) { const p = price(s); if (s.gold.lt(p)) return null; s.gold = s.gold.sub(p); return newFurniture(s, 2 + Math.log2(1 + s.bestFloor / 25) + rng() * 2.5, rng); }
/** The nicest piece for every spot, without repeats of the same kind while there is a choice. */
export function decorate(s) {
  const left = [...s.home.own].sort((a, b) => furniture(b).comfort - furniture(a).comfort), seen = new Set(), before = s.home.spots.join();
  s.home.spots = SPOTS.map((p) => { const fit = left.filter((f) => furniture(f).where === p.on), f = fit.find((x) => !seen.has(furniture(x).kind)) || fit[0]; if (!f) return 0; seen.add(furniture(f).kind); left.splice(left.indexOf(f), 1); return f.id; });
  return before !== s.home.spots.join();
}
export function put(s, spot, id) { s.home.spots = s.home.spots.map((x) => (x === id ? 0 : x)); s.home.spots[spot] = id; }
export const WALLS = ['#5b6ea6', '#8a5a78', '#4f8074', '#a07a4a', '#6a5a96', '#8f5050', '#4a6f94', '#77804a'];
export const fresh = () => ({ own: [{ id: 1, seed: 12, score: 3 }, { id: 2, seed: 31, score: 3 }], spots: SPOTS.map(() => 0), next: 3, wall: 0, floor: 3 });
export function clean(raw) {
  if (!raw) return fresh();
  const own = list(raw.own, (f) => f && Number.isFinite(f.seed) && { id: int(f.id, 1, 1), seed: int(f.seed, 1, 1), score: num(f.score, 3, 0, 1e6) }, HOME.keep + 5);
  return { own, spots: SPOTS.map((_, i) => (own.some((f) => f.id === raw.spots?.[i]) ? raw.spots[i] : 0)), next: Math.max(int(raw.next, 1, 1), 1 + Math.max(0, ...own.map((f) => f.id))), wall: int(raw.wall, 0, 0, WALLS.length - 1), floor: int(raw.floor, 3, 0, WALLS.length - 1) };
}
