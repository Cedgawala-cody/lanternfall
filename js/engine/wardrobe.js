/* wardrobe.js - collecting, designing and wearing looks. Purely cosmetic. */
import { curve } from '../core/bignum.js';
import { CURVE } from '../config/balance.js';
import { SHAPES, gearLook, partOf } from '../config/cosmetics.js';
import { rollRarity } from './items.js';

const LOOKS = 500;                            // per part; the oldest plain ones make room, bought and festival looks never do
/** Wearing a piece of gear adds its look to the wardrobe for good. */
export function unlockLook(s, it) {
  const list = s.looks.own[partOf(it.slot)], l = gearLook(it);
  if (!list.some((x) => x.s === l.s)) { list.unshift(l); if (list.length > LOOKS) { const on = s.looks.worn[partOf(it.slot)]?.s; for (let i = list.length - 1, n = LOOKS / 5; i > 0 && n > 0; i--) if (!list[i].x && list[i].s !== on) { list.splice(i, 1); n--; } } }
}
/** Stop covering a slot, so the gear in it shows. No slot = every part. */
export function showGear(s, slot = null) {
  if (!slot) { s.looks.worn = {}; s.looks.dyes = {}; return; }
  delete s.looks.worn[partOf(slot)]; delete s.looks.dyes[partOf(slot)];
}
export const covered = (s) => Object.keys(s.equipped).filter((k) => s.equipped[k] && (s.looks.worn[partOf(k)] || s.looks.dyes[partOf(k)])).length;
export const designPrice = (s) => curve(CURVE.gold, Math.max(1, s.runBest) - 1).mul(60).ceil();
/** The tailor invents something new for one part. */
export function design(s, part, rng = Math.random) {
  const c = designPrice(s);
  if (s.gold.lt(c)) return null;
  s.gold = s.gold.sub(c);
  const l = { s: Math.floor(rng() * 4294967295), r: rollRarity(Math.max(40, s.bestFloor), 300, s.tierUnlock, rng), f: Math.floor(rng() * SHAPES[part].length), n: 1 };
  s.looks.own[part].unshift(l);
  return l;
}
export function saveOutfit(s, name) { s.looks.outfits.push({ name, worn: { ...s.looks.worn }, dyes: { ...s.looks.dyes } }); }
export function wearOutfit(s, i) { const o = s.looks.outfits[i]; if (o) { s.looks.worn = { ...o.worn }; s.looks.dyes = { ...o.dyes }; } }
