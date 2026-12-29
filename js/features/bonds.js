/* bonds.js - gifts, a rival who will not leave you alone, and the personal stories of your party. */
import { person } from '../config/people.js';
import { hash, int, num, map, newSeed, picker } from './clean.js';
import { heroInfo } from './heroes.js';

export const BONDS = { giftBond: 1800, giftLiking: 3, tale: 120, taleBond: 900 };
export function giveGift(s, to) {
  if (s.gifts < 1) return null;
  const own = s.heroes.own[to];
  if (own) { s.gifts--; own.bond += BONDS.giftBond; return `${heroInfo(to).name} loves it`; }
  const all = [...s.party, ...s.friends].filter((p) => p.seed === to); if (!all.length) return null;
  s.gifts--; for (const p of all) { p.bond += BONDS.giftBond; p.liking += BONDS.giftLiking; }
  return `${person(all[0]).name} loves it`;
}

/* ---------- Personal stories: chapter after chapter, for as long as you travel together ---------- */
const WHAT = ['a lost violin', 'the letter their brother never opened', 'a debt that keeps moving house', 'the name of a song', 'a cat with somebody else\u2019s eyes', 'their old captain\u2019s boots', 'a recipe with one page missing', 'the door from their dream', 'a borrowed star', 'an apology, forty years late'];
const STEP = [(n, w) => `${n} is looking for ${w}, and finally says so.`, (n, w) => `A merchant swears they saw ${w} two floors down. ${n} does not sleep.`, (n, w) => `It was a trap. ${n} laughs about it, eventually.`, (n, w) => `${n} finds half of ${w}. The other half is worse.`, (n, w) => `${n} lets go of ${w}, or it lets go of them. Either way there is soup.`];
export function tale(s, m) {
  const t = s.tales[m.seed] || { ch: 0, from: s.stats.kills }, p = person(m), book = Math.floor(t.ch / 5), { pick } = picker(hash(m.seed, book)), need = BONDS.tale * (1 + Math.floor(t.ch * 0.5));
  return { ch: t.ch, title: `Chapter ${t.ch + 1}`, text: STEP[t.ch % 5](p.name, pick(WHAT)), need, have: Math.min(need, s.stats.kills - t.from), ready: s.stats.kills - t.from >= need, gems: 20 + Math.min(80, t.ch * 4) };
}
export function claimTale(s, m) { const t = tale(s, m); if (!t.ready) return null; s.gems += t.gems; m.bond += BONDS.taleBond; s.stats.tales++; s.tales[m.seed] = { ch: t.ch + 1, from: s.stats.kills }; return t; }
/** People new to the party start their story now, not at some old kill count. */
export function openTales(s) { for (const m of s.party) if (!s.tales[m.seed]) s.tales[m.seed] = { ch: 0, from: s.stats.kills }; const keys = Object.keys(s.tales); if (keys.length > 80) for (const k of keys) if (keys.length > 60 && ![...s.party, ...s.friends].some((p) => String(p.seed) === k)) { delete s.tales[k]; keys.pop(); } }

/* ---------- The rival ---------- */
const AHEAD = ['Slow today? I left you a nice view of my back.', 'I would wait, but I do not want to.', 'You may use my footprints. No charge.', 'I waved. You were busy losing to a mushroom.'], BEHIND = ['You passed me? I was tying my boot. For an hour.', 'Fine. Best of nine hundred.', 'Enjoy it. I am already on the next step.', 'I let you. Write that down.'];
export const rivalRef = (s) => ({ seed: s.rival.seed, score: Math.round((3 + s.rival.beaten * 0.25) * 5) / 5 });
export const rivalLine = (s) => (s.rival.floor > s.bestFloor ? AHEAD : BEHIND)[s.rival.beaten % 4];
/** They climb at about your pace. Pass them and they come back further ahead. Returns gems when passed. */
export function chase(s, sec) {
  const r = s.rival;
  if (r.floor <= s.bestFloor) { r.beaten++; r.floor = s.bestFloor + 4 + Math.floor(Math.min(30, r.beaten * 0.5) + (hash(r.seed, r.beaten) % 6)); const gems = 30 + Math.min(120, r.beaten * 3); s.gems += gems; return { gems, line: BEHIND[r.beaten % 4] }; }
  r.floor += sec / 5400; return null;
}
export const freshRival = (rng = Math.random) => ({ seed: newSeed(rng), floor: 8, beaten: 0 });
export const cleanRival = (raw, best) => (raw && Number.isFinite(raw.seed) ? { seed: int(raw.seed, 1, 1), floor: num(raw.floor, best + 5, 1), beaten: int(raw.beaten) } : { ...freshRival(), floor: best + 6 });
export const cleanTales = (raw) => map(raw, (k) => /^\d+$/.test(k), (v) => (v ? { ch: int(v.ch), from: int(v.from) } : null));
