/* board.js - leaderboards. Everyone signed in can read them; each player can only write their own line.
   A line holds a chosen name, a few numbers and how the hero looks. Never the Google name or email. */
import { D, fmt } from '../core/bignum.js';
import { heroLook, PART_KEYS } from '../config/cosmetics.js';
import { tierOf, tierPaint } from '../config/nametier.js';
import { parseSafe } from './armour.js';
import { OWNERS } from '../config/online.js';
import { pack, read, wrap, safeColour } from './profile.js';
import { setBest } from './ranks.js';
import { PACE, most } from '../config/fair.js';

/* How often my line goes up: while playing, and while the game runs in the background. The free Firebase plan allows
   20,000 writes and 50,000 reads a day for everybody together; the published rules allow one line a minute. */
const EVERY = 3 * 60e3, RESTING = 15 * 60e3, GAP = 62e3, FRESH = 25e3, whole = (v, max = 1e9) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
/** key: [name, icon, how to show the number, what it counts] */
export const BOARDS = {
  floor: ['Deepest floor', 'flag', (v) => `Floor ${fmt(v)}`, 'The deepest floor ever reached.'],
  power: ['Power', 'sword', (v) => fmt(D(10).pow(v)), 'How strong the whole team is right now.'],
  tower: ['Tower', 'tower', (v) => `Tower ${fmt(v)}`, 'Highest floor cleared in the Tower of Trials.'],
  climbs: ['Ascensions', 'star', (v) => fmt(v), 'Ascensions of a lifetime, and five for each transcension.'],
  found: ['Collection', 'bag', (v) => fmt(v), 'Heroes, pets, mounts, relics and companions found.'],
};
export const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);

export function myLine(g) {
  const { s, sim } = g, count = (o) => Object.keys(o).length, p = sim.power;
  return { name: cleanName(s.title.name), floor: Math.max(1, whole(s.bestFloor, 1e8)), level: Math.max(1, whole(s.level, 1e8)), power: Math.max(0, Math.round(D(p).max(1).log10() * 1000) / 1000), tower: whole(s.tower.best), climbs: whole(s.stats.ascensions + s.transcensions * 5),
    found: whole(count(s.heroes.own) + s.pets.own.length + count(s.mounts.own) + count(s.relics) + count(s.companions)), look: wrap(heroLook(s, sim.st.cls), tierOf(s), pack(s, sim)) };
}
/** Clothes from outside: only known parts, plain shape names, real colours. */
function clothes(l) {
  const out = {}; for (const k of PART_KEYS) { const p = l[k]; if (p === null) out[k] = null; if (!p || typeof p !== 'object' || !/^[a-z]{2,16}$/i.test(p.shape || '')) continue; const n = (v) => (Number.isFinite(v) ? v : 0); out[k] = { shape: p.shape, ...(Number.isFinite(p.g) ? { g: Math.floor(p.g) } : {}), c: safeColour(p.c) || '#8a4b5c', c2: safeColour(p.c2) || '#f0c46a', shine: Math.max(0, Math.min(99, n(p.shine))), name: cleanName(p.name) }; }
  return Object.keys(out).length ? out : null;
}
/** How somebody looks, and the colours their floor and gear give their name. */
export function readLook(v) { try { const l = parseSafe(v); if (!l || typeof l !== 'object') return { look: null, paint: null, me: null, gear: 0 }; const { tier, me, ...look } = l; return { look: clothes(look), paint: tierPaint(tier), me: read(me), gear: Array.isArray(tier) && Number.isFinite(tier[1]) ? tier[1] : 0 }; } catch { return { look: null, paint: null, me: null, gear: 0 }; } }
/** Other people's lines are only data: check every field before showing it. */
function check(x) {
  const n = (v) => (Number.isFinite(v) ? Math.max(0, v) : 0); const { look, paint, me, gear } = readLook(x.look);
  return { uid: String(x.uid), name: cleanName(x.name) || 'Traveller', owner: OWNERS.includes(x.uid), paint, me, gear, level: n(x.level), look, ...Object.fromEntries(Object.keys(BOARDS).map((k) => [k, n(x[k])])) };
}

/* The ten deepest are looked up every quarter of an hour, eleven reads each time, and remembered over a reload. */
const CROWN = 15 * 60e3, KEEP = 'lanternfall-top10';
export function createBoard(g, link) {
  let crownAt = 0; const crown = (l) => { crownAt = Date.now(); if (setBest(l)) for (const e of ['ranks', 'chat', 'here']) g.bus.emit(e); try { localStorage.setItem(KEEP, JSON.stringify({ at: crownAt, l: l.slice(0, 10) })); } catch { /* then not */ } };
  try { const k = JSON.parse(localStorage.getItem(KEEP)); if (Array.isArray(k?.l) && k.at <= Date.now()) { setBest(k.l); crownAt = k.at; } } catch { /* first time */ }
  const best = async () => { if (g.stopped || g.dark || document.hidden || Date.now() - crownAt < CROWN) return; crownAt = Date.now() - CROWN + 120e3; try { crown((await link.api.top('floor', 10 + OWNERS.length)).map((x) => String(x.uid)).filter((u) => !OWNERS.includes(u))); } catch { /* again in two minutes */ } };
  setTimeout(best, 2500); setInterval(best, 30e3);
  const { api, me } = link, seen = {}; let sent = 0, last = '', was;      // was = my line as the server has it: { line, at }
  const ms = (t) => t?.toMillis?.() ?? (Number(t) || Date.now());
  /** Never more than the rules accept. Returns true when something had to wait. */
  async function pace(line) { if (was === undefined) { const x = await api.line?.(me.uid); was = x ? { line: x, at: ms(x.at) } : null; } let cut = false; for (const k in PACE) { const top = most(PACE[k], was && { v: Number(was.line[k]) || 0, at: was.at }, Date.now()), max = k === 'power' ? Math.floor(top * 1000) / 1000 : Math.floor(top); if (line[k] > max) { line[k] = max; cut = true; } } return cut; }
  const board = {
    /** Put my line up, if I want to be there and something changed. */
    async send(force = false) {
      const s = g.s; if (link.owner || link.banned || !s.settings.board || !cleanName(s.title.name)) return false;
      const line = myLine(g), key = JSON.stringify(line); if (key === last || (!force && Date.now() - sent < (g.dark || document.hidden ? RESTING : EVERY)) || Date.now() - sent < GAP) return false;
      sent = Date.now(); try { const cut = await pace(line); await api.putLine(me.uid, line); was = { line, at: Date.now() }; if (!cut) last = key; for (const k in seen) delete seen[k]; return true; } catch (e) { was = undefined; console.warn('Leaderboard line not sent', e); return false; }
    },
    async leave() { g.s.settings.board = false; g.changed(true); last = ''; sent = 0; was = undefined; for (const k in seen) delete seen[k]; await api.dropLine(me.uid); },
    /** One player's line, for looking at somebody who is not here now. */
    async one(uid) { const x = await api.line?.(uid); return x ? check({ ...x, uid }) : null; },
    /** The best fifty, and where I stand. Kept for a moment, so flipping between boards costs nothing. */
    async top(k) {
      if (seen[k] && Date.now() - seen[k].at < FRESH) return seen[k];
      const list = (await api.top(k, 50 + OWNERS.length)).filter((x) => !OWNERS.includes(x.uid)).slice(0, 50).map(check), here = list.findIndex((x) => x.uid === me.uid); let place = here + 1;
      if (here < 0 && g.s.settings.board && !link.owner) place = (await api.above(k, myLine(g)[k])) + 1;
      if (k === 'floor') crown(list.map((x) => x.uid)); return (seen[k] = { at: Date.now(), list, place });
    },
    /** The same list with my own line as it is this second, so my place moves without waiting for the internet. */
    live(k, { list, place }) {
      if (link.owner || !g.s.settings.board || !cleanName(g.s.title.name)) return { list, place: link.owner ? 0 : place };
      const mine = check({ ...myLine(g), uid: me.uid }), here = list.some((x) => x.uid === me.uid);
      const all = (here ? list.map((x) => (x.uid === me.uid ? mine : x)) : [...list, mine]).sort((a, b) => b[k] - a[k]), at = all.findIndex((x) => x.uid === me.uid);
      return { list: all.slice(0, 50), place: at < 50 && (here || at < list.length || list.length < 50) ? at + 1 : place };
    },
  };
  if (link.owner) api.dropLine(me.uid).catch(() => {});             // the admin does not compete
  return board;
}
