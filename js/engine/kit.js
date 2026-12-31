/* kit.js - the class altar, class roster and active buffs. */
import { CLASS, rollClassScore, classPrice, specialOf, isSpecial } from '../config/classes.js';
import { BUFF_KEYS, BUFF_SIZES } from '../config/buffs.js';

const newClass = (s, rng) => ({ seed: 1 + Math.floor(rng() * 2147483646), score: rollClassScore(s.bestFloor, rng), kills: 0 });

/** Only a brand-new game gets a set for nothing; after that the altar waits for a roll. */
export function openAltar(s, rng = Math.random) { if (!s.altar.started) { s.altar.started = true; fillAltar(s, rng); } }
function fillAltar(s, rng) { while (s.altar.offers.length < CLASS.offers) s.altar.offers.push(newClass(s, rng)); }
export const altarFree = (s, now = Date.now()) => now >= s.altar.freeAt || s.altar.freeAt > now + CLASS.freeMinutes * 60000;
export const altarPrice = (s) => Math.round(CLASS.rollGems * CLASS.rollGrowth ** s.altar.paid);
export function rollAltar(s, now = Date.now(), rng = Math.random) {
  if (altarFree(s, now)) { s.altar.freeAt = now + CLASS.freeMinutes * 60000; s.altar.paid = 0; }
  else if (s.gems >= altarPrice(s)) { s.gems -= altarPrice(s); s.altar.paid++; }
  else return false;
  s.altar.offers = [];
  fillAltar(s, rng);
  return true;
}
/** Buy an offered class and become it. The old one goes to the roster; a full roster drops its weakest. */
export function takeClass(s, i) {
  const c = s.altar.offers[i];
  if (!c || s.gems < classPrice(c.score)) return false;
  s.gems -= classPrice(c.score);
  s.roster.push(s.cls);
  trim(s);
  s.cls = c;
  s.altar.offers.splice(i, 1);
  return true;
}
const value = (c) => c.score + Math.log10(1 + c.kills) * 0.8 + (c.seed === 0 || isSpecial(c.seed) ? 1e7 : 0);   // the Lamplighter and special classes are never dropped
function trim(s) { while (s.roster.length > CLASS.roster) { let low = -1; s.roster.forEach((b, j) => { if (!isSpecial(b.seed) && (low < 0 || value(b) < value(s.roster[low]))) low = j; }); s.roster.splice(low < 0 ? s.roster.length - 1 : low, 1); } }
/** A special class joins the roster. False when it is already there. */
export function grantClass(s, id) { const c = specialOf(id); if (!c || [s.cls, ...s.roster].some((x) => x.seed === c.seed)) return false; s.roster.unshift({ ...c, kills: 0 }); trim(s); return true; }
export function switchClass(s, i) {
  const c = s.roster[i];
  if (!c) return false;
  s.roster[i] = s.cls; s.cls = c;
  return true;
}

/* ---------- Buffs: one per kind. b = { k, p, until } with until in seconds of play time ---------- */
export const activeBuffs = (s) => s.buffs.filter((b) => b.until > s.stats.playTime);
export function addBuff(s, k, p, minutes) {
  const now = s.stats.playTime, old = s.buffs.find((b) => b.k === k && b.until > now), sec = minutes * 60;
  if (!old) s.buffs = [...s.buffs.filter((b) => b.k !== k), { k, p, until: now + sec }];
  else if (p > old.p) { old.until = now + sec + (old.until - now) * (old.p / p); old.p = p; }   // keep what is left, at a fair rate
  else old.until += sec * (p / old.p);
}
export function randomBuff(rng = Math.random, minSize = 0) {
  const sizes = BUFF_SIZES.slice(minSize); let x = rng() * sizes.reduce((a, b) => a + b.weight, 0), size = sizes[0];
  for (const z of sizes) { size = z; x -= z.weight; if (x < 0) break; }
  return { k: BUFF_KEYS[Math.floor(rng() * BUFF_KEYS.length)], p: size.p };
}
