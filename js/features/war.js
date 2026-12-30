/* war.js - rival guilds and a weekly war over nineteen lands. Fought by your members, hour after hour. */
import { guildName, EMBLEMS } from '../config/guild.js';
import { seeded } from '../config/bosses.js';
import { person } from '../config/people.js';
import { might, guildLevel } from '../engine/guild.js';
import { int, num, list, str, hash, weekOf, picker, prowess } from './clean.js';

export const WAR = { rivals: 5, tick: 20 * 60e3, gems: [600, 420, 300, 220, 160, 120], comets: [5, 3, 2, 1, 1, 1], marks: [60, 40, 30, 20, 15, 10] };
/* Nineteen hexes: rows of 3, 4, 5, 4, 3. */
export const LANDS = [[-2, 3], [-1, 4], [0, 5], [1, 4], [2, 3]].flatMap(([y, n]) => Array.from({ length: n }, (_, i) => ({ x: i - (n - 1) / 2, y })));
export const NEAR = LANDS.map((a, i) => LANDS.map((b, j) => j).filter((j) => j !== i && Math.hypot(a.x - LANDS[j].x, (a.y - LANDS[j].y) * 0.87) < 1.1));
const N1 = ['Candle', 'Wolf', 'Salt', 'Crow', 'Glass', 'Rust', 'Honey', 'Fog', 'King', 'Bone', 'Fern', 'Star', 'Mill', 'Ink', 'Pearl', 'Ash', 'Bell', 'Thorn', 'Moon'], N2 = ['ford', 'reach', 'hollow', 'cross', 'moor', 'spire', 'field', 'gate', 'fen', 'rest'];
export const landName = (week, i) => { const { r, pick } = picker(hash(week, i, 77)); return N1[(i + week) % N1.length] + pick(N2); };
const START = [[8, 13], [0, 3], [2, 6], [16, 12], [18, 15], [9, 4]];          // you begin in the south-west
const HUE = [0, 210, 130, 290, 28, 170];
export function rivalOf(s, n) {
  const seed = hash(s.war.week, n, 41), r = seeded(seed), leader = { seed: hash(seed, 3), score: Math.max(2, Math.round(prowess(s) + n * 0.6)) };
  return { n, name: guildName(r), emblem: EMBLEMS[Math.floor(r() * EMBLEMS.length)], color: `hsl(${HUE[n]} 78% 56%)`, leader: person(leader), ref: leader, might: s.war.might[n] };
}
export const colorOf = (s, n) => (n === 0 ? s.guild.color : `hsl(${HUE[n]} 78% 56%)`);
/** Your side: members, training, guild level, and you at the front. */
export const myMight = (s) => (3 + s.guild.members.reduce((t, m) => t + might(m), 0)) * (1 + guildLevel(s.guild) * 0.04) * (1 + prowess(s) * 0.05);
export const held = (s) => Array.from({ length: WAR.rivals + 1 }, (_, n) => s.war.land.filter((o) => o === n).length);
export const place = (s) => { const h = held(s); return 1 + h.filter((x, i) => i && x > h[0]).length; };

function begin(s, now) {
  const me = myMight(s), week = weekOf(now), land = LANDS.map(() => -1); START.forEach((l, n) => l.forEach((i) => { land[i] = n; }));
  // Each won season makes the next set of rivals a little bolder. There is no last season.
  const nerve = 0.75 + Math.min(1.2, s.war.titles * 0.05);
  s.war = { ...s.war, week, land, might: [0, ...Array.from({ length: WAR.rivals }, (_, i) => me * nerve * (0.7 + ((hash(week, i, 5) % 100) / 100) * 0.6))], at: now, goal: -1, news: [] };
}
export function endWeek(s) {
  const p = place(s), i = Math.min(p, WAR.gems.length) - 1, got = { place: p, lands: held(s)[0], gems: WAR.gems[i], comets: WAR.comets[i], marks: WAR.marks[i] };
  s.gems += got.gems; s.wish.comets += got.comets; s.marks += got.marks; s.war.seasons++; if (p === 1) s.war.titles++; s.war.last = got;
  return got;
}
/** Catch up on every battle since the last look. Returns the week's result if one ended. */
export function tickWar(s, now = Date.now(), rng = Math.random) {
  if (!s.guild) return null;
  let done = null;
  if (s.war.week !== weekOf(now)) { if (s.war.week && s.war.land.length) done = endWeek(s); begin(s, now); return done; }
  if (s.war.at > now) s.war.at = now;
  for (let n = 0; s.war.at + WAR.tick <= now && n < 520; n++) { s.war.at += WAR.tick; battle(s, rng); }
  return null;
}
function battle(s, rng) {
  const W = s.war, day = 0.9 + rng() * 0.2, me = myMight(s) * day;
  const edge = (n) => LANDS.map((_, i) => i).filter((i) => W.land[i] !== n && NEAR[i].some((j) => W.land[j] === n));
  for (let n = 0; n <= WAR.rivals; n++) {
    if (!W.land.includes(n)) { if (rng() < 0.3) { const free = W.land.map((o, i) => [o, i]).filter(([o]) => o !== n); W.land[free[Math.floor(rng() * free.length)][1]] = n; } continue; }   // a beaten guild sneaks back
    if (n && rng() < 0.45) continue;
    const e = edge(n); if (!e.length) continue;
    const want = n === 0 && e.includes(W.goal) ? W.goal : e.find((i) => W.land[i] < 0) ?? e[Math.floor(rng() * e.length)], foe = W.land[want], a = n ? W.might[n] : me, hold = W.land.filter((x) => x === n).length;
    const d = foe < 0 ? a * 0.25 : (foe ? W.might[foe] : me) * 1.15, chance = a / (a + d) * (hold > 8 ? 0.75 : 1);
    if (rng() < chance) { W.land[want] = n; if (n === 0 || foe === 0) { W.news.unshift({ at: W.at, land: want, by: n, from: foe }); if (W.news.length > 12) W.news.length = 12; } if (want === W.goal && n === 0) W.goal = -1; }
  }
}
export const fresh = () => ({ week: 0, land: [], might: [], at: 0, goal: -1, news: [], seasons: 0, titles: 0, last: null });
export function clean(raw) {
  if (!raw) return fresh();
  const ok = Array.isArray(raw.land) && raw.land.length === LANDS.length && Array.isArray(raw.might) && raw.might.length === WAR.rivals + 1;
  return { week: ok ? int(raw.week) : 0, land: ok ? raw.land.map((x) => int(x, -1, -1, WAR.rivals)) : [], might: ok ? raw.might.map((x) => num(x)) : [], at: num(raw.at), goal: int(raw.goal, -1, -1, LANDS.length - 1), seasons: int(raw.seasons), titles: int(raw.titles),
    news: list(raw.news, (x) => x && { at: num(x.at), land: int(x.land, 0, 0, LANDS.length - 1), by: int(x.by, 0, 0, WAR.rivals), from: int(x.from, -1, -1, WAR.rivals) }, 12), last: raw.last ? { place: int(raw.last.place, 1), lands: int(raw.last.lands), gems: int(raw.last.gems), comets: int(raw.last.comets), marks: int(raw.last.marks) } : null };
}
