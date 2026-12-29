/* craft.js - gathering that goes on by itself, and a workshop that turns it into useful things. */
import { int, num, map } from './clean.js';
import { BUFFS, BUFF_SIZES, buffName } from '../config/buffs.js';
import { randomBuff } from '../engine/kit.js';
import { addEgg } from './pets.js';
import { newFurniture } from './home.js';
import { findCard, trim } from './skills.js';
import { bossFor } from '../config/bosses.js';

export const JOBS = {
  ore:  { name: 'Mining',      mat: 'Star Ore',     verb: 'Mining' },
  wood: { name: 'Woodcutting', mat: 'Lantern Wood', verb: 'Chopping' },
  herb: { name: 'Foraging',    mat: 'Moon Herbs',   verb: 'Foraging' },
  fish: { name: 'Fishing',     mat: 'Silver Fish',  verb: 'Fishing' },
};
export const JOB_KEYS = Object.keys(JOBS);
export const CRAFT = { perMinute: 0.5, perLevel: 0.06, xp: 240 };
export const jobLevel = (xp) => 1 + Math.floor(Math.sqrt(xp / CRAFT.xp));
export const jobXpAt = (lv) => CRAFT.xp * (lv - 1) ** 2;
/** Hands available: you, your party, a few friends and some of the guild. */
export const hands = (s) => 2 + s.party.length + Math.floor(s.friends.length / 5) + Math.floor((s.guild?.members.length || 0) / 3);
export function crew(s) { const n = hands(s), out = Object.fromEntries(JOB_KEYS.map((k) => [k, Math.floor(n / 4)])); let left = n % 4; for (const k of [s.craft.focus, ...JOB_KEYS]) if (left > 0 && out[k] !== undefined) { out[k]++; left--; } if (JOBS[s.craft.focus]) for (const k of JOB_KEYS) if (k !== s.craft.focus && out[k] > 0) { out[k]--; out[s.craft.focus]++; } return out; }
export const rate = (s, k, n = crew(s)[k]) => n * CRAFT.perMinute * (1 + jobLevel(s.craft.job[k]) * CRAFT.perLevel);
export function gather(s, sec) { const c = crew(s); for (const k of JOB_KEYS) { s.craft.mat[k] += rate(s, k, c[k]) * sec / 60; s.craft.job[k] += sec * Math.max(0.25, c[k] / 2); } }

/* cost grows gently with how often you have made something; so does the result. */
export const RECIPES = {
  stew:   { name: 'Traveller\u2019s Stew', icon: 'mug',   cost: { fish: 12, herb: 6 },  text: 'Rested for 20 minutes: \u00d71.5 gold and experience' },
  tonic:  { name: 'Brewed Tonic',          icon: 'herb',  cost: { herb: 24, ore: 6 },   text: 'A random buff for 20 minutes, never a small one' },
  treat:  { name: 'Pet Treats',            icon: 'treat', cost: { fish: 14, wood: 4 },  text: 'Four treats for your pets' },
  gift:   { name: 'Wrapped Gift',          icon: 'gift',  cost: { wood: 14, herb: 10 }, text: 'Give it to a hero or a friend' },
  arms:   { name: 'Commissioned Gear',     icon: 'sword', cost: { ore: 40, wood: 15 },  text: 'One Epic or better item, made for your depth' },
  card:   { name: 'Painted Card',          icon: 'card',  cost: { herb: 30, wood: 25 }, text: 'A boss card' },
  chair:  { name: 'Something for the House', icon: 'home', cost: { wood: 45, ore: 10 }, text: 'A piece of furniture nobody else has' },
  egg:    { name: 'Warm Nest',             icon: 'egg',   cost: { wood: 40, herb: 40, fish: 30 }, text: 'Calls an egg to it' },
};
export const RECIPE_KEYS = Object.keys(RECIPES);
export const madeLevel = (s, k) => Math.floor(Math.sqrt(s.craft.made[k] || 0));
export const costOf = (s, k) => Object.fromEntries(Object.entries(RECIPES[k].cost).map(([m, n]) => [m, Math.round(n * (1 + madeLevel(s, k) * 0.05))]));
export const canCraft = (s, k) => Object.entries(costOf(s, k)).every(([m, n]) => s.craft.mat[m] >= n);
/** sim gives access to gear and buffs. Returns a short description of what came out. */
export function craft(sim, k, rng = Math.random) {
  const s = sim.s; if (!canCraft(s, k)) return null;
  for (const [m, n] of Object.entries(costOf(s, k))) s.craft.mat[m] -= n;
  s.craft.made[k] = (s.craft.made[k] || 0) + 1; s.stats.crafts++;
  const lv = madeLevel(s, k);
  if (k === 'stew') { s.rested = Math.min(7200 + lv * 600, s.rested + 1200 + lv * 60); sim.recompute(); return 'Rested. Gold and experience \u00d71.5'; }
  if (k === 'tonic') { const b = randomBuff(rng, 1); sim.gainBuff(b.k, b.p, 20 + lv, 'You brewed'); return buffName(b); }
  if (k === 'treat') { s.pets.treats += 4 + Math.floor(lv / 3); return `${4 + Math.floor(lv / 3)} Pet Treats`; }
  if (k === 'gift') { s.gifts += 1 + Math.floor(lv / 8); return 'Wrapped Gift'; }
  if (k === 'arms') return sim.giveGear(s.floor + 2 + Math.floor(lv / 4), 3);
  if (k === 'card') { const f = 65 + Math.floor(rng() * 4000) * 5, b = bossFor(f), c = findCard(s, { ...b, boss: true }, rng); trim(s); return `${c.name} Card`; }
  if (k === 'chair') return newFurniture(s, 3 + lv * 0.3 + rng() * 3, rng).name;
  if (k === 'egg') return addEgg(s, 3 + lv * 0.3 + rng() * 3, rng) ? 'An egg' : 'No room for the egg, so it came with treats instead';
}
export const fresh = () => ({ mat: { ore: 20, wood: 20, herb: 20, fish: 20 }, job: { ore: 0, wood: 0, herb: 0, fish: 0 }, made: {}, focus: '' });
export function clean(raw) {
  if (!raw) return fresh();
  return { mat: Object.fromEntries(JOB_KEYS.map((k) => [k, num(raw.mat?.[k])])), job: Object.fromEntries(JOB_KEYS.map((k) => [k, num(raw.job?.[k])])), made: map(raw.made, (k) => RECIPES[k], (v) => int(v)), focus: JOBS[raw.focus] ? raw.focus : '' };
}
