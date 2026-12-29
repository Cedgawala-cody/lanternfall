/* guild.js - running your own guild. State lives in s.guild (null until founded). */
import { D, curve } from '../core/bignum.js';
import { CURVE } from '../config/balance.js';
import { PARTY, person } from '../config/people.js';
import { GUILD, EVENTS, LENGTHS, QUESTIONS, character, answer, eventName, nameOf } from '../config/guild.js';
import { newHouse, roomBoost } from './house.js';
import { addBuff, randomBuff } from './kit.js';

export const guildLevel = (g) => 1 + Math.floor((g.xp / 60) ** (1 / 1.6) + 1e-9);
export const guildBoost = (s) => (s.guild ? 1 + guildLevel(s.guild) * GUILD.bonus : 1);
export const roomLeft = (g) => GUILD.room(guildLevel(g)) - g.members.length;
const kills = (s, n) => curve(CURVE.gold, Math.max(1, s.runBest) - 1).mul(n);
const pick = (l, rng) => l[Math.floor(rng() * l.length)];
/** How much someone contributes: grade, training and bond. */
export const might = (m) => PARTY.perLetter ** (m.score - PARTY.neutral) * (1 + m.train * GUILD.trainBonus);

export function note(g, t) { g.log.unshift({ at: Date.now(), t }); if (g.log.length > 40) g.log.length = 40; }
export function found(s, { name, motto, color, emblem }, now = Date.now()) {
  if (s.guild) return false;
  s.guild = { name: name.trim().slice(0, 32) || 'Lantern Bearers', motto: motto.trim().slice(0, 80), color, emblem, xp: 0, founded: now, applicants: [], members: [], events: [], log: [], house: newHouse(), nextWalkIn: now + 60000, paidAt: now };
  note(s.guild, `${s.guild.name} was founded.`); s.league.listed = false;   // online it goes on the public list as well
  // The people around you right now hear about it first; friends and party follow.
  for (const who of [...s.party, ...s.town.tavern, ...s.town.square].slice(0, 4)) apply(s, who, s.party.includes(who) ? 'your party' : 'town');
  return true;
}

/* ---------- Applicants: always people from places you go ---------- */
export function apply(s, who, from) {
  const g = s.guild;
  if (!g || g.applicants.length >= GUILD.waiting || [...g.applicants, ...g.members].some((x) => x.seed === who.seed)) return false;
  g.applicants.push({ seed: who.seed, score: who.score, bond: who.bond || 0, from, asked: [], tested: null });
  return true;
}
/** The crowd is leaving town: some of them ask about your guild on the way out. */
export function crowdLeaves(s, crowd, from, rng = Math.random) {
  for (const who of crowd) if (rng() < GUILD.applyChance + (who.liking >= 2 ? GUILD.likedChance : 0)) apply(s, who, from);
}
export function ask(s, seed, i) {
  const a = s.guild.applicants.find((x) => x.seed === seed), q = QUESTIONS[i];
  if (!a || !q || a.asked.includes(i) || a.asked.length >= GUILD.questions) return null;
  a.asked.push(i);
  return answer(a, q);
}
/** Traits an interview has revealed: { trait: 1-5 }. */
export const learned = (a) => Object.fromEntries((a.asked || []).map((i) => [QUESTIONS[i].trait, character(a).traits[QUESTIONS[i].trait]]));
export function accept(s, seed) {
  const g = s.guild, a = g.applicants.find((x) => x.seed === seed);
  if (!a) return { ok: false };
  if (roomLeft(g) < 1) return { ok: false, says: `The guild hall is full. Reach guild level ${guildLevel(g) + 1} for more room.` };
  g.applicants = g.applicants.filter((x) => x !== a);
  g.members.push({ seed: a.seed, score: a.score, bond: a.bond, train: 0, wins: 0, asked: a.asked, sparAt: 0 });
  g.xp += 10;
  note(g, `${nameOf(a)} joined the guild.`);
  return { ok: true };
}
export function deny(s, seed) { const g = s.guild, a = g.applicants.find((x) => x.seed === seed); if (!a) return; g.applicants = g.applicants.filter((x) => x !== a); note(g, `You turned ${nameOf(a)} away, politely.`); }
export function expel(s, seed) { const g = s.guild, m = g.members.find((x) => x.seed === seed); if (!m || busy(g, seed)) return false; g.members = g.members.filter((x) => x !== m); note(g, `${nameOf(m)} left the guild.`); return true; }

/* ---------- Duels: fought for real by the simulation; this records the result ---------- */
export function duelResult(s, seed, won, now = Date.now()) {
  const g = s.guild, a = g?.applicants.find((x) => x.seed === seed), m = g?.members.find((x) => x.seed === seed);
  if (a) { a.tested = won ? 'lost' : 'won'; note(g, `${nameOf(a)} ${won ? 'lost to you' : 'beat you'} in a duel. Now you know their real grade.`); g.xp += 3; }
  if (m) { m.train += won ? 1 : 2; m.sparAt = now + GUILD.sparMinutes * 60000; if (!won) m.wins++; g.xp += 3; note(g, `${nameOf(m)} sparred with you and gained ${won ? 1 : 2} training.`); }
}

/* ---------- Events ---------- */
export const busy = (g, seed) => g.events.some((e) => !e.result && e.team.includes(seed));
export function chance(g, kind, team) {
  const list = g.members.filter((m) => team.includes(m.seed));
  if (!list.length) return 0;
  const t = list.reduce((n, m) => n + character(m).traits[EVENTS[kind].trait], 0) / list.length;
  return Math.min(0.95, 0.3 + t * 0.1 + Math.min(0.2, list.length * 0.04));
}
export function hold(s, { kind, name, minutes, team, repeat = false }, now = Date.now()) {
  const g = s.guild;
  team = team.filter((x) => g.members.some((m) => m.seed === x) && !busy(g, x));
  if (!EVENTS[kind] || !team.length || !LENGTHS.some(([m]) => m === minutes) || g.events.filter((e) => !e.result).length >= GUILD.eventSlots(guildLevel(g))) return false;
  g.events.unshift({ id: s.nextId++, kind, name: name.trim().slice(0, 48) || eventName(kind), minutes, team, repeat, start: now, end: now + minutes * 60000, result: null });
  return true;
}
function finish(s, e, rng) {
  const g = s.guild, crew = g.members.filter((m) => e.team.includes(m.seed)), d = EVENTS[e.kind], ok = rng() < chance(g, e.kind, e.team), pays = d.pays;
  if (!crew.length) { e.result = { ok: false, text: 'Nobody was left to hold it.', got: [] }; return; }
  // Longer events pay a little less per minute than several short ones, but need no attention.
  const size = (e.minutes ** 0.9) * crew.reduce((n, m) => n + might(m), 0) ** 0.7 * (ok ? 1 : 0.3), got = [];
  const give = (cur, v) => { if (typeof s[cur] === 'number') { v = Math.max(1, Math.round(v)); s[cur] += v; got.push([cur, v]); } else { v = D(v).ceil(); s[cur] = s[cur].add(v); got.push([cur, v.toString()]); } };
  if (pays.gold) give('gold', kills(s, pays.gold * size));
  if (pays.dust) give('dust', curve(CURVE.dust, s.runBest - 1).mul(pays.dust * size * 0.4));
  if (pays.marks) give('marks', pays.marks * size * 0.08);
  if (pays.gems) give('gems', pays.gems * size * 0.25);
  if (pays.token && ok) give(rng() < 0.5 ? 'keys' : 'chimes', 1 + size * 0.03);
  if (pays.train) for (const m of crew) m.train += ok ? Math.max(1, Math.round(e.minutes / 30)) : 1;
  if (pays.bond) for (const m of crew) m.bond += e.minutes * 30;
  if (pays.buff && ok) { const b = randomBuff(rng, 1); addBuff(s, b.k, b.p, Math.min(120, 10 + e.minutes / 4)); got.push(['buff', b.k]); }
  g.xp += (6 + e.minutes * 0.25 * (pays.xp || 1)) * (ok ? 1 : 0.4) * Math.sqrt(crew.length);
  const star = [...crew].sort((a, b) => might(b) - might(a))[0], other = crew.length > 1 ? pick(crew.filter((m) => m !== star), rng) : star;
  e.result = { ok, text: pick(ok ? d.win : d.lose, rng).replaceAll('{a}', nameOf(star)).replaceAll('{b}', nameOf(other)), got };
  note(g, `${e.name}: ${ok ? 'a success' : 'it went badly'}. ${e.result.text}`);
}
/** Wages, walk-ins and finished events. Safe to call as often as you like; time comes from the clock. */
export function tickGuild(s, now = Date.now(), rng = Math.random) {
  const g = s.guild;
  if (!g) return [];
  const done = [];
  if (now < g.paidAt) g.paidAt = now;
  const min = Math.min(7 * 1440, (now - g.paidAt) / 60000);
  if (min >= 1) {
    const work = g.members.reduce((n, m) => n + might(m) * character(m).traits.diligence / 3, 0);
    if (work) s.gold = s.gold.add(kills(s, GUILD.wageKills * min * work ** 0.8 * roomBoost(s, 'vault')).ceil());
    g.paidAt = now;
  }
  if (now >= g.nextWalkIn || g.nextWalkIn > now + 3600e3) {
    g.nextWalkIn = now + GUILD.walkInMinutes * 60000;
    const crowd = [...s.town.tavern.map((w) => [w, 'the tavern']), ...s.town.square.map((w) => [w, 'the town square']), ...s.friends.map((w) => [w, 'your friends'])].filter(([w]) => ![...g.applicants, ...g.members].some((x) => x.seed === w.seed));
    if (crowd.length) { const [w, from] = pick(crowd, rng); if (apply(s, w, from)) done.push({ applied: w }); }
  }
  for (const e of [...g.events]) if (!e.result && now >= e.end) {
    finish(s, e, rng); done.push({ event: e });
    if (e.repeat) hold(s, { ...e }, now);
  }
  const past = g.events.filter((e) => e.result);
  if (past.length > 8) g.events = g.events.filter((e) => !e.result || past.indexOf(e) < 8);
  return done;
}
