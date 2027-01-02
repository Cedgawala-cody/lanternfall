/* progress.js - Ascension, the constellation tree, Transcendence and milestones. */
import { D, Decimal } from '../core/bignum.js';
import { ASCEND, TRANSCEND, CONSTELLATION, MILESTONES, SLOT_KEYS } from '../config/balance.js';
import { rank } from './stats.js';
import { resetLevels } from '../features/heroes.js';

export const shardGain = (s) => (s.runBest < ASCEND.minFloor ? D(0)
  : ASCEND.shards(s.runBest).mul(1 + 0.2 * rank(s, 'tally')).floor());
export const canAscend = (s) => s.runBest >= ASCEND.minFloor;

/** What every reset clears. Weapons are for good: the one you hold, how far it is forged, and those in the bag. Relics, companions, gems and milestones always stay. */
function resetRun(s) {
  s.level = 1; s.xp = D(0); s.gold = D(0);
  s.floor = 1; s.kills = 0; s.runBest = 1; s.retry = null; s.autoAdvance = true;
  s.inventory = s.inventory.filter((it) => it.slot === 'weapon'); resetLevels(s);
  for (const k in s.shops) s.shops[k] = { at: 0, lv: 1, rolls: 0, stock: [] };   // shops restock for the new level
  for (const k of SLOT_KEYS) if (k !== 'weapon') { s.equipped[k] = null; s.forge[k] = 0; }
}

export function ascend(s) {
  if (!canAscend(s)) return null;
  const gain = shardGain(s);
  s.shards = s.shards.add(gain);
  s.ascensions++; s.stats.ascensions++;
  resetRun(s);
  return gain;
}

export const nodeCost = (s, id) => Decimal.pow(CONSTELLATION[id].growth, rank(s, id)).mul(CONSTELLATION[id].cost).floor();
export const nodeOpen = (s, id) => !CONSTELLATION[id].req || rank(s, CONSTELLATION[id].req) > 0;
export const nodeMaxed = (s, id) => CONSTELLATION[id].cap > 0 && rank(s, id) >= CONSTELLATION[id].cap;
export const canBuyNode = (s, id) => nodeOpen(s, id) && !nodeMaxed(s, id) && s.shards.gte(nodeCost(s, id));
export function buyNode(s, id, max = false) {
  let n = 0;
  while (canBuyNode(s, id) && (max || n < 1)) {
    s.shards = s.shards.sub(nodeCost(s, id));
    s.constellation[id] = rank(s, id) + 1;
    n++;
  }
  return n;
}

export const canTranscend = (s) => s.runBest >= TRANSCEND.minFloor && s.ascensions >= TRANSCEND.minAscensions;
export const emberGain = (s) => (s.runBest < TRANSCEND.minFloor ? 0 : TRANSCEND.embers(s.runBest));
export function transcend(s) {
  if (!canTranscend(s)) return null;
  const gain = emberGain(s);
  s.embers += gain; s.emberTotal += gain;
  s.transcensions++; s.tierUnlock++;                    // one new rarity tier each time
  s.gems += Math.min(100, gain) * TRANSCEND.gemsPerEmber;
  s.shards = D(0); s.constellation = {}; s.ascensions = 0;
  s.relicSlots = s.relicSlots.slice(0, 3); s.companionSlots = s.companionSlots.slice(0, 2);
  resetRun(s);
  return gain;
}

export function milestone(s, id) {
  const m = MILESTONES[id], tier = s.milestones[id] || 0, goal = m.goal(tier), value = m.value(s);
  return { tier, goal, value, gems: m.gems(tier), ready: value >= goal, text: m.text(goal), name: m.name };
}
export function claimMilestone(s, id) {
  const m = milestone(s, id);
  if (!m.ready) return 0;
  s.milestones[id] = m.tier + 1; s.gems += m.gems;
  return m.gems;
}
export const readyCount = (s) => Object.keys(MILESTONES).reduce((n, id) => n + (milestone(s, id).ready ? 1 : 0), 0);
export function claimAll(s) {
  let total = 0;
  for (const id of Object.keys(MILESTONES)) for (let g; (g = claimMilestone(s, id));) total += g;
  return total;
}
