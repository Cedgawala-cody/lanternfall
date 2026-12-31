/* items.js - procedural loot: rolling, naming, main stats and salvage value. */
import { Decimal, curve } from '../core/bignum.js';
import {
  CURVE, SLOTS, SLOT_KEYS, AFFIXES, AFFIX_KEYS, affixStrength, SETS, SET_KEYS, SET_CHANCE, SET_MIN_RARITY,
  rarity, LAST_BASE_TIER, ELEMENT_KEYS, GRADES, GRADE_STEPS, GRADE,
} from '../config/balance.js';

import { gearNoun } from '../config/cosmetics.js';

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

export function rollRarity(floor, luckPct, tierUnlock, rng = Math.random, minimum = 0) {
  const top = LAST_BASE_TIER + tierUnlock;
  const luck = 1 + luckPct / 100;
  const weights = [];
  let total = 0;
  for (let i = 0; i <= top; i++) {
    const r = rarity(i);
    // Luck multiplies the odds of everything above Uncommon.
    const w = floor < r.minFloor || i < minimum ? 0 : r.weight * (i >= 2 ? luck : 1);
    weights.push(w); total += w;
  }
  let x = rng() * total;
  for (let i = 0; i < weights.length; i++) { x -= weights[i]; if (x < 0 && weights[i]) return i; }
  return Math.max(0, minimum);
}

export function makeItem(id, { floor, rar, slot, rng = Math.random }) {
  slot ??= pick(SLOT_KEYS, rng);
  const pool = [...AFFIX_KEYS], affixes = [];
  for (let i = 0; i < rarity(rar).affixes; i++) {
    const k = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    affixes.push({ k, v: Math.round(AFFIXES[k].base * affixStrength(rar) * (0.7 + rng() * 0.6) * 10) / 10 });
  }
  return {
    id, slot, base: Math.floor(rng() * SLOTS[slot].bases.length), rar,
    ilvl: Math.max(1, floor + Math.floor(rng() * 3) - 1),
    q: Math.round((0.85 + rng() * 0.3) * 1000) / 1000,
    affixes,
    set: rar >= SET_MIN_RARITY && rng() < SET_CHANCE ? pick(SET_KEYS, rng) : null,
    el: slot === 'weapon' ? pick(ELEMENT_KEYS, rng) : null,
    lock: false,
  };
}

/** Could this item have been found in the game? Better rolls than the best possible (a masterwork from the shops is a quarter better) give it away. */
export function plausible(it) { return it.q <= 1.151 && it.affixes.length <= rarity(it.rar).affixes && new Set(it.affixes.map((a) => a.k)).size === it.affixes.length && it.affixes.every((a) => a.v <= AFFIXES[a.k].base * affixStrength(it.rar) * 1.3 * 1.25 + 0.2); }
/** Names come from the first two affixes: "Savage Angel Wings of the Hawk". */
export function itemName(it) {
  const base = gearNoun(it, SLOTS[it.slot].bases[it.base]);
  if (it.set) return `${SETS[it.set].name} ${base}`;
  const [a, b] = it.affixes;
  return `${a ? AFFIXES[a.k].prefix + ' ' : ''}${base}${b ? ' ' + AFFIXES[b.k].suffix : ''}`;
}

/** 0..1: how close the main stat and affixes rolled to their maximum. */
export function rollQuality(it) {
  const main = (it.q - 0.85) / 0.3;
  const aff = it.affixes.map((a) => (a.v / (AFFIXES[a.k].base * affixStrength(it.rar)) - 0.7) / 0.6);
  const avg = aff.length ? aff.reduce((x, y) => x + y, 0) / aff.length : main;
  return Math.max(0, Math.min(1, main * 0.5 + avg * 0.5));
}
/** Grade as a number: 0 = F--, 1 = E--, 6 = S-- and so on, in steps of 0.2. */
export const gradeScore = (it) =>
  Math.max(0, Math.floor((GRADE.base + it.rar * GRADE.perRarity + (rollQuality(it) - 0.5) * GRADE.rollSpread) * 5 + 1e-6) / 5);
/** { text: 'B+', color } for a score. */
export function gradeOf(score) {
  const steps = Math.floor(score * 5 + 1e-6), letter = Math.floor(steps / 5), last = GRADES.length - 1;
  const [name, color] = GRADES[Math.min(letter, last)];
  return { text: name + (letter > last ? letter - last + 1 : '') + GRADE_STEPS[steps % 5], color };
}
export const grade = (it) => gradeOf(gradeScore(it));
/** Average grade across every slot; an empty slot counts as the bottom. */
export const gearScore = (equipped) => SLOT_KEYS.reduce((n, k) => n + (equipped[k] ? gradeScore(equipped[k]) : 0), 0) / SLOT_KEYS.length;

export const mainStat = (it, forge = 0) =>
  curve(CURVE.gear, it.ilvl - 1).mul(SLOTS[it.slot].base * it.q * rarity(it.rar).mult).mul(Decimal.pow(CURVE.forge.growth, forge));

/** top: the deepest floor of this run. A weapon brought along from a deeper run melts down to no more than one found now. */
export const salvageValue = (it, top = Infinity) => curve(CURVE.salvage, Math.min(it.ilvl, top + 12) - 1).mul((1 + it.rar) * rarity(it.rar).mult);
