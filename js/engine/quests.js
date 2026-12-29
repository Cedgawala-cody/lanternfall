/* quests.js - story progress and the three-contract board. */
import { D, curve } from '../core/bignum.js';
import { CURVE } from '../config/balance.js';
import { STORY, storyStep, COUNTERS, CONTRACTS, QUESTS } from '../config/quests.js';
import { DROPS } from '../config/shops.js';
import { gradeOf } from './items.js';

export const guildRank = (s) => Math.floor(s.quests.done / QUESTS.contractsPerRank);
export const guildGrade = (s) => gradeOf(guildRank(s) / QUESTS.ranksPerLetter);
export const guildBonus = (s) => 1 + guildRank(s) * QUESTS.perRank;

/* ---------- Story ---------- */
export function story(s) {
  const step = storyStep(s.quests.story, s.bestFloor), [kind, a, b] = step.goal;
  const arg = b === undefined ? null : a, goal = b === undefined ? a : b, value = COUNTERS[kind](s, arg);
  return { ...step, kind, arg, goal, value, ready: value >= goal, number: s.quests.story + 1, written: s.quests.story < STORY.length };
}
export function claimStory(s) {
  const q = story(s);
  if (!q.ready) return 0;
  s.quests.story++; s.gems += q.gems;
  return q.gems;
}

/* ---------- Contracts ---------- */
export function fillBoard(s, rng = Math.random) {
  const board = s.quests.board;
  while (board.length < QUESTS.board) {
    const used = board.map((q) => q.kind), pool = CONTRACTS.filter((c) => !used.includes(c.kind) && (c.kind !== 'grade' || s.stats.items >= 30));
    const c = pool[Math.floor(rng() * pool.length)], rank = guildRank(s), arg = c.arg ? c.arg(s, rng) : null;
    board.push({ id: s.nextId++, kind: c.kind, name: Math.floor(rng() * c.names.length), arg, goal: Math.max(1, c.amount(rank)), from: COUNTERS[c.kind](s, arg), rank });
  }
}
export function contract(s, q, st) {
  const def = CONTRACTS.find((c) => c.kind === q.kind), value = Math.max(0, COUNTERS[q.kind](s, q.arg) - q.from);
  return {
    ...q, title: def.names[q.name % def.names.length], text: def.text(q.goal, q.arg), value, ready: value >= q.goal, grade: gradeOf(q.rank / QUESTS.ranksPerLetter),
    gems: QUESTS.gems(q.rank), marks: DROPS.marks(q.rank),
    gold: curve(CURVE.gold, s.runBest - 1).mul(st ? st.gold : D(1)).mul(QUESTS.lootKills).ceil(),
    dust: curve(CURVE.dust, s.runBest - 1).mul(QUESTS.lootKills / 4).ceil(),
  };
}
export function claimContract(s, id, st) {
  const q = s.quests.board.find((x) => x.id === id);
  if (!q) return null;
  const c = contract(s, q, st);
  if (!c.ready) return null;
  s.gems += c.gems; s.marks += c.marks; s.gold = s.gold.add(c.gold); s.dust = s.dust.add(c.dust);
  s.quests.done++;
  s.quests.board = s.quests.board.filter((x) => x.id !== id);
  fillBoard(s);
  return c;
}
export function swapContract(s, id) {
  if (s.gems < QUESTS.swapGems || !s.quests.board.some((q) => q.id === id)) return false;
  s.gems -= QUESTS.swapGems;
  s.quests.board = s.quests.board.filter((q) => q.id !== id);
  fillBoard(s);
  return true;
}
export const questsReady = (s) => (story(s).ready ? 1 : 0) + s.quests.board.filter((q) => COUNTERS[q.kind](s, q.arg) - q.from >= q.goal).length;
/** Claim everything that is finished. Returns { count, gems }. */
export function claimQuests(s, st) {
  let count = 0, gems = 0;
  for (let g; count < 50 && (g = claimStory(s)); count++) gems += g;
  for (const q of [...s.quests.board]) { const c = claimContract(s, q.id, st); if (c) { count++; gems += c.gems; } }
  return { count, gems };
}
