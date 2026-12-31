/* practice.js - how the pilot gets better by itself. It plays the player's own game against itself: two copies of the save run
   for a few hours of game time, one with its habits as they are and one with a habit changed a little. When the changed one
   clearly gets further over several games, the change is kept. No other players are needed, and nothing leaves the device.
   This part has no clock and no screen, so it can run in a worker (see practice-worker.js) or in a test. */
import { Sim } from '../engine/sim.js';
import { Bus } from '../core/events.js';
import { hydrate } from '../core/state.js';
import { D } from '../core/bignum.js';
import { HABITS } from './mind.js';
export const ROUND = { hours: 4, step: 120, games: 5, margin: 0.004 };
/** Always the same luck for the same number, so that both copies meet the same chances. */
export const luck = (n) => { let a = n >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const deep = (s) => Math.log(s.bestFloor) + 0.35 * Math.log(Math.max(1, s.runBest)) + 0.02 * D(s.shardsTotal || s.shards).max(1).log10();
/** Plays one copy. Returns how far it got, as one number. */
export function play(raw, habits, seed, hours = ROUND.hours) {
  const s = hydrate(JSON.parse(raw)), was = Math.random, clock = Date.now; let now = clock();
  s.auto.on = s.auto.think = true; s.auto.ascend = true; s.auto.mind.habits = { ...habits }; s.auto.pilot.now = null; s.auto.pilot.queue = []; s.auto.pilot.rules = []; s.auto.pilot.goals = []; s.auto.pilot.farm = 0; s.auto.pilot.hold = false; s.auto.dailies = false; s.place = null; s.fishing.on = s.mining.on = s.farm.on = false; s.autoAdvance = true;
  Math.random = luck(seed); Date.now = () => now; try { const bus = new Bus(); bus.quiet = true; const sim = new Sim(s, bus); sim.plus = true; sim.rng = luck(seed + 1); for (let t = 0; t < hours * 3600; t += ROUND.step) { now += ROUND.step * 1000; sim.advance(ROUND.step); sim.chores(); } return { v: deep(s) + 0.01 * D(sim.power).max(1).log10(), floor: s.bestFloor }; } finally { Math.random = was; Date.now = clock; }
}
/** One question to itself: would a little more or less of something be better? */
export function idea(habits, rng = Math.random) {
  const ks = Object.keys(HABITS), k = ks[Math.floor(rng() * ks.length)], [, lo, hi] = HABITS[k], up = rng() < 0.5, f = Math.exp((0.15 + rng() * 0.45) * (up ? 1 : -1)), v = Math.round(Math.max(lo, Math.min(hi, habits[k] * f)) * 100) / 100; return { k, up: v > habits[k], habits: { ...habits, [k]: v }, same: v === habits[k] };
}
/** A round: the same hours with both habits, again and again with other luck. A change has to win clearly, not once by chance. */
export function round(raw, habits, seed, rng) {
  const x = idea(habits, rng), d = []; if (x.same) return { ...x, win: false, gain: 0 };
  for (let i = 0; i < ROUND.games; i++) { d.push(play(raw, x.habits, seed + i * 77).v - play(raw, habits, seed + i * 77).v); if (i === 1 && d[0] + d[1] <= 0) return { ...x, win: false, gain: 0 }; }
  const n = d.length, gain = d.reduce((a, b) => a + b, 0) / n, wide = Math.sqrt(d.reduce((a, b) => a + (b - gain) ** 2, 0) / (n - 1) / n); return { ...x, win: gain >= ROUND.margin && gain > wide * 1.6, gain };
}
/** Puts what was learned into the save. Returns the news, or ''. */
export function take(s, r) {
  const m = s.auto.mind; m.tries++; if (!r.win) return ''; m.wins++; m.habits = { ...m.habits, [r.k]: r.habits[r.k] }; m.better = Math.min(100, m.better + r.gain * 100); return (m.news = `I practised against myself and learned: ${r.up ? 'more' : 'less'} care for ${HABITS[r.k][0]} takes us further.`);
}
