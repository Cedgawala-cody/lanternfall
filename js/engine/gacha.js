/* gacha.js - two banners, soft and hard pity, duplicate copies merging into stars.
   Gems are only ever earned by playing. */
import { GACHA, RELICS, COMPANIONS } from '../config/balance.js';
import { COLLECT, info, makeId, worth } from '../config/collect.js';
import { rollScore } from '../config/classes.js';
import { relicSlotCount, companionSlotCount } from './stats.js';
import { hash, weekOf } from '../features/clean.js';

/* Every week each banner features one Mythic and two Legendaries. Half of all Mythics (and Legendaries)
   are the featured ones; miss the featured Mythic and the next Mythic is certain to be it. */
export const FEATURED = { coin: 0.5, mythic: 8, legend: 7 };
export function featured(banner, week = weekOf()) {
  const n = banner === 'relics' ? 61 : 62, id = (tier, k, score) => `g${tier}-${hash(week, n, k)}-${score * 5}`;
  return { mythic: id(3, 1, FEATURED.mythic), legends: [id(2, 2, FEATURED.legend), id(2, 3, FEATURED.legend)] };
}

export const TABLE = { relics: RELICS, companions: COMPANIONS };
export const slotKey = { relics: 'relicSlots', companions: 'companionSlots' };
export const slotCount = { relics: relicSlotCount, companions: companionSlotCount };

/** Current odds [rare, epic, legendary, mythic] including pity. */
export function odds(pity) {
  const [, epic, legend, mythic] = GACHA.rates;
  if (pity.mythic + 1 >= GACHA.mythicPity) return [0, 0, 0, 1];
  let l = legend + Math.max(0, pity.legend + 1 - GACHA.legendSoft) * GACHA.legendSoftStep;
  if (pity.legend + 1 >= GACHA.legendPity) return [0, 0, 1 - mythic, mythic];
  l = Math.min(1 - mythic, l);
  let e = Math.min(epic, 1 - mythic - l);
  if (pity.epic + 1 >= GACHA.epicPity) e = 1 - mythic - l;
  return [Math.max(0, 1 - mythic - l - e), e, l, mythic];
}

const KEEP = 1200;
export const cost = (n) => (n === 10 ? GACHA.cost10 : GACHA.cost1 * n);
/** How the next summon is paid for: Comet Tickets first when there are enough, otherwise gems. */
export const payment = (s, banner, n) => (s.wish.comets >= n ? { currency: 'comets', amount: n } : { currency: 'gems', amount: cost(n) });
export const canPull = (s, banner, n) => { const p = payment(s, banner, n); return p.currency === 'comets' || s.gems >= p.amount; };

export function pull(s, banner, n, rng = Math.random) {
  if (!canPull(s, banner, n)) return null;
  const pay = payment(s, banner, n);
  if (pay.currency === 'comets') s.wish.comets -= pay.amount; else s.gems -= pay.amount;
  const pity = s.pity[banner], results = [];
  for (let i = 0; i < n; i++) {
    const o = odds(pity);
    let x = rng(), tier = 0;
    for (let t = 3; t > 0; t--) { x -= o[t]; if (x < 0) { tier = t; break; } }
    if (tier === 0 && o[0] === 0) tier = 1;
    pity.epic = tier >= 1 ? 0 : pity.epic + 1;
    pity.legend = tier === 2 ? 0 : pity.legend + 1;
    pity.mythic = tier === 3 ? 0 : pity.mythic + 1;
    // Most summons bring someone new. The rest come from the hand-made ones and those
    // you already own, so duplicates still turn up and merge into stars.
    let id; const F = featured(banner); let won = null;
    if (tier === 3) { won = !!pity.sure || rng() < FEATURED.coin; pity.sure = won ? 0 : 1; }
    if (won) id = F.mythic;
    else if (tier === 2 && rng() < FEATURED.coin) id = F.legends[rng() < 0.5 ? 0 : 1];
    else if (rng() < COLLECT.freshChance) id = makeId(tier, rollScore(s.bestFloor, rng), rng);
    else {
      const ids = [...new Set([...Object.keys(TABLE[banner]), ...Object.keys(s[banner])])].filter((x) => info(banner, x).tier === tier);
      id = ids[Math.floor(rng() * ids.length)];
    }
    results.push({ ...grant(s, banner, id), won });
  }
  s.stats.pulls += n;
  return results;
}

export function grant(s, banner, id) {
  const tier = info(banner, id).tier, own = s[banner][id];
  if (!own) {
    s[banner][id] = { stars: 0, copies: 0 };
    const slots = s[slotKey[banner]];
    if (slots.length < slotCount[banner](s)) slots.push(id);     // fill empty slots automatically
    if (Object.keys(s[banner]).length > KEEP) for (const x of ranked(s, banner).slice(Math.floor(KEEP * 0.85))) if (x !== id && !slots.includes(x)) { s.gems += COLLECT.releaseGems[info(banner, x).tier]; delete s[banner][x]; }      // the weakest leave, paid as usual
    return { id, tier, isNew: true, stars: 0 };
  }
  if (own.stars >= GACHA.maxStars) {
    s.gems += GACHA.overflowGems[tier];
    return { id, tier, stars: own.stars, refund: GACHA.overflowGems[tier] };
  }
  own.copies++;
  let up = false;
  if (own.copies >= GACHA.copiesForStar(own.stars)) { own.copies -= GACHA.copiesForStar(own.stars); own.stars++; up = true; }
  return { id, tier, stars: own.stars, starUp: up };
}

const strength = (s, banner, id) => worth(banner, id, GACHA.starPower(s[banner][id].stars));
export const ranked = (s, banner) => Object.keys(s[banner]).map((id) => [id, strength(s, banner, id)]).sort((a, b) => b[1] - a[1]).map(([id]) => id);
/** The strongest first, but nothing below the tier the player asked for while there is enough above it. */
export function chosen(s, banner) { const l = ranked(s, banner), t = s.auto?.pilot?.want?.[banner] || 0; if (!t) return l; const ok = (id) => info(banner, id).tier >= t; return [...l.filter(ok), ...l.filter((id) => !ok(id))]; }
export function slotStrongest(s, banner) { s[slotKey[banner]] = chosen(s, banner).slice(0, slotCount[banner](s)); }
/** Let go of everything unslotted, without stars, that is weaker than all slotted ones. */
export function weakOnes(s, banner) {
  const slots = s[slotKey[banner]];
  if (!slots.length) return [];
  const floor = Math.min(...slots.map((id) => strength(s, banner, id)));
  return Object.keys(s[banner]).filter((id) => !slots.includes(id) && !s[banner][id].stars && !s[banner][id].copies && strength(s, banner, id) < floor * 0.6);
}
export function release(s, banner, ids) {
  let gems = 0;
  for (const id of ids) { if (!s[banner][id] || s[slotKey[banner]].includes(id)) continue; gems += COLLECT.releaseGems[info(banner, id).tier]; delete s[banner][id]; }
  s.gems += gems;
  return gems;
}

/** Slot or unslot. When full, the newcomer replaces the oldest slotted one. */
export function toggleSlot(s, banner, id) {
  const slots = s[slotKey[banner]], i = slots.indexOf(id);
  if (!s[banner][id]) return false;
  if (i >= 0) slots.splice(i, 1);
  else {
    while (slots.length >= slotCount[banner](s)) slots.shift();
    slots.push(id);
  }
  return true;
}
