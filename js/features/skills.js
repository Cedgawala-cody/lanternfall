/* skills.js - the skill tree, choosing which skills to use, and monster cards. */
import { classFor } from '../config/classes.js';
import { SLOT_KEYS, ELEMENTS } from '../config/balance.js';
import { int, num, list, str, map, hash, picker } from './clean.js';

/* add: flat stat points per rank. Everything without a cap goes on for ever. */
export const TREE = {
  edge:   { name: 'Sharp Mind',     x: 50, y: 88, req: null,    text: '+8% skill damage' },
  quick:  { name: 'Quick Hands',    x: 30, y: 74, req: 'edge',  cap: 15, text: 'Skills return 2% sooner' },
  tap:    { name: 'Heavy Finger',   x: 70, y: 74, req: 'edge',  text: '+25% damage when you tap' },
  keen:   { name: 'Weak Points',    x: 50, y: 66, req: 'edge',  text: '+8% crit damage', add: { critDmg: 8 } },
  fourth: { name: 'Fourth Page',    x: 14, y: 58, req: 'quick', need: 5, cap: 1, cost: 10, text: 'One more skill slot' },
  squad:  { name: 'Captain',        x: 34, y: 50, req: 'keen',  text: '+6% squad damage' },
  spark:  { name: 'Kindling',       x: 66, y: 50, req: 'keen',  cap: 15, text: 'Squad bursts charge 2% faster' },
  ward:   { name: 'Thick Coat',     x: 86, y: 58, req: 'tap',   text: '+5% life and defense', add: { hpPct: 5, defPct: 5 } },
  beast:  { name: 'Animal Friend',  x: 20, y: 34, req: 'squad', text: '+5% to everything pets give' },
  cards:  { name: 'Card Sharp',     x: 50, y: 34, req: 'spark', text: '+5% to everything cards give' },
  purse:  { name: 'Deep Pockets',   x: 80, y: 34, req: 'ward',  text: '+6% gold', add: { gold: 6 } },
  hunt:   { name: 'Giant Hunter',   x: 34, y: 16, req: 'beast', text: '+6% boss damage', add: { boss: 6 } },
  might:  { name: 'Endless Flame',  x: 66, y: 16, req: 'cards', text: '+5% attack', add: { atkPct: 5 } },
};
export const NODES = Object.keys(TREE);
export const rankOf = (s, k) => s.skills.pts[k] || 0;
export const nodeCost = (s, k) => TREE[k].cost || 1 + Math.floor(rankOf(s, k) / 10);
export const nodeOpen = (s, k) => !TREE[k].req || rankOf(s, TREE[k].req) >= (TREE[k].need || 1);
export const totalPoints = (s) => Math.floor(s.bestFloor / 2) + s.stats.ascensions * 2 + s.stats.levels / 100 | 0;
const spentOn = (k, n) => { if (TREE[k].cost) return TREE[k].cost * n; let t = 0; for (let i = 0; i < n; i++) t += 1 + Math.floor(i / 10); return t; };
export const spent = (s) => NODES.reduce((t, k) => t + spentOn(k, rankOf(s, k)), 0);
export const pointsLeft = (s) => totalPoints(s) - spent(s);
export function learn(s, k, times = 1) { let n = 0; while (n < times && nodeOpen(s, k) && !(TREE[k].cap && rankOf(s, k) >= TREE[k].cap) && pointsLeft(s) >= nodeCost(s, k)) { s.skills.pts[k] = rankOf(s, k) + 1; n++; } return n; }
export const unlearn = (s) => { s.skills.pts = {}; };
/** Autopilot: always the cheapest open node, the fourth slot as soon as it can be had. */
export function learnAll(s) {
  let n = 0, left = pointsLeft(s);
  while (n < 300) {
    const open = NODES.filter((k) => nodeOpen(s, k) && !(TREE[k].cap && rankOf(s, k) >= TREE[k].cap) && k !== 'fourth');
    if (nodeOpen(s, 'fourth') && !rankOf(s, 'fourth')) { if (left < 10) break; s.skills.pts.fourth = 1; left -= 10; n++; continue; }
    const k = open.reduce((a, b) => (rankOf(s, b) < rankOf(s, a) ? b : a)), c = nodeCost(s, k);
    if (c > left) break;
    s.skills.pts[k] = rankOf(s, k) + 1; left -= c; n++;
  }
  return n;
}
export function treeFx(s) { const out = []; for (const k in s.skills.pts) if (TREE[k]?.add) out.push([TREE[k].add, s.skills.pts[k]]); return out; }

/* ---------- Which skills to use: any skill of any class you own ---------- */
export const slots = (s) => 3 + rankOf(s, 'fourth');
export const skillKey = (c, i) => `${c.seed}|${c.score}|${i}`;
export function book(s) { return [s.cls, ...s.roster].flatMap((c) => { const d = classFor(c); return d.skills.map((k, i) => ({ ...k, key: skillKey(c, i), from: d.name })); }); }
export function skillsInUse(s) {
  const all = book(s), picked = s.skills.pick.map((k) => all.find((x) => x.key === k)).filter(Boolean).slice(0, slots(s));
  for (const x of all) { if (picked.length >= slots(s)) break; if (!picked.some((y) => y.key === x.key)) picked.push(x); }
  return picked;
}
export function pickSkill(s, key) { const now = skillsInUse(s).map((k) => k.key); s.skills.pick = now.includes(key) ? [...now.filter((k) => k !== key)] : [key, ...now].slice(0, slots(s)); }

/* ---------- Monster cards ---------- */
export const CARDS = { drop: 1 / 160, boss: 0.05, keep: 40, neutral: 4, perLetter: 1.18 };
const CARD_FX = { slime: { hpPct: 9 }, bat: { haste: 3 }, mushroom: { regen: 0.4 }, beetle: { defPct: 12 }, skull: { critDmg: 11 }, wisp: { elem: 7 }, golem: { defPct: 9, hpPct: 5 }, crab: { gold: 12 }, serpent: { crit: 2, critDmg: 5 }, eye: { luck: 7 }, book: { xp: 10 }, fox: { luck: 7 }, owl: { xp: 10 }, moth: { comp: 10 }, toad: { gold: 12 }, dragon: { atkPct: 9 }, kraken: { hpPct: 9 }, treant: { regen: 0.4 }, hydra: { elem: 7 }, knight: { boss: 9 }, moon: { luck: 9 } };
export const cardFx = (c) => { const m = CARDS.perLetter ** (c.score - CARDS.neutral) * (c.boss ? 2.4 : 1), base = CARD_FX[c.art] || { atkPct: 7 }; return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, Math.round(v * m * 10) / 10])); };
const W = { atkPct: 1, elem: 1, critDmg: 0.6, haste: 1.6, crit: 2, hpPct: 0.7, defPct: 0.4, boss: 0.7, regen: 10, gold: 0.4, xp: 0.4, luck: 0.5, comp: 0.5 };
export const cardWorth = (c) => Object.entries(cardFx(c)).reduce((t, [k, v]) => t + v * (W[k] || 0.4), 0);
export function findCard(s, e, rng = Math.random) {
  const c = { id: s.nextId++, art: e.art, name: e.name.replace(/^Elite /, ''), el: e.el, color: e.color, boss: !!e.boss, score: Math.floor((rng() * 4 + Math.log2(1 + s.bestFloor / 20) * 1.3 - Math.log(1 - rng())) * 5) / 5 };
  s.cards.own.push(c); s.cards.found++; return c;
}
export const onSlot = (s, slot) => s.cards.own.find((c) => c.id === s.cards.on[slot]);
export const slotCard = (s, slot, id) => { for (const k in s.cards.on) if (s.cards.on[k] === id) delete s.cards.on[k]; if (id) s.cards.on[slot] = id; else delete s.cards.on[slot]; };
/** Best eight go in, and anything past the limit is sold for gold. Returns how many were ground up. */
export function sortCards(s) {
  const best = [...s.cards.own].sort((a, b) => cardWorth(b) - cardWorth(a)); s.cards.on = {};
  SLOT_KEYS.forEach((slot, i) => { if (best[i]) s.cards.on[slot] = best[i].id; });
  return trim(s);
}
export function trim(s) {
  if (s.cards.own.length <= CARDS.keep) return 0;
  const on = new Set(Object.values(s.cards.on)), best = [...s.cards.own].sort((a, b) => on.has(b.id) - on.has(a.id) || cardWorth(b) - cardWorth(a)), gone = best.length - CARDS.keep;
  s.cards.own = best.slice(0, CARDS.keep); return gone;
}
export const cardsFx = (s, boost = 1) => Object.values(s.cards.on).map((id) => s.cards.own.find((c) => c.id === id)).filter(Boolean).map((c) => [cardFx(c), boost]);

export const fresh = () => ({ pick: [], pts: {} });
export const clean = (raw) => (raw ? { pick: list(raw.pick, (k) => typeof k === 'string' && k.slice(0, 60), 4), pts: map(raw.pts, (k) => TREE[k], (v) => int(v, 0, 0, 1e6)) } : fresh());
export const freshCards = () => ({ own: [], on: {}, found: 0 });
export function cleanCards(raw) {
  if (!raw) return freshCards();
  const own = list(raw.own, (c) => c && Number.isFinite(c.id) && { id: int(c.id, 1, 1), art: str(c.art, 20), name: str(c.name, 60), el: ELEMENTS[c.el] ? c.el : 'fire', color: /^(#[0-9a-f]{6}|hsl\([\d.% ]+\))$/i.test(c.color) ? c.color : '#9aa6bd', boss: !!c.boss, score: num(c.score, 4, 0, 1e6) }, CARDS.keep + 60);
  return { own, on: map(raw.on, (k) => SLOT_KEYS.includes(k), (v) => (own.some((c) => c.id === v) ? v : null)), found: int(raw.found) };
}
