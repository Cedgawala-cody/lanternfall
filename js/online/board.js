/* board.js - leaderboards. Everyone signed in can read them; each player can only write their own line.
   A line holds a chosen name, a few numbers and how the hero looks. Never the Google name or email. */
import { D, fmt } from '../core/bignum.js';
import { heroLook } from '../config/cosmetics.js';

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
    found: whole(count(s.heroes.own) + s.pets.own.length + count(s.mounts.own) + count(s.relics) + count(s.companions)), look: JSON.stringify(heroLook(s, sim.st.cls)).slice(0, 4000) };
}
/** Other people's lines are only data: check every field before showing it. */
function check(x) {
  const n = (v) => (Number.isFinite(v) ? Math.max(0, v) : 0); let look = null; try { look = JSON.parse(x.look); if (!look || typeof look !== 'object') look = null; } catch { /* drawn as a plain hero */ }
  return { uid: String(x.uid), name: cleanName(x.name) || 'Traveller', level: n(x.level), look, ...Object.fromEntries(Object.keys(BOARDS).map((k) => [k, n(x[k])])) };
}

export function createBoard(g, link) {
  const { api, me } = link, seen = {}; let sent = 0, last = '';
  const board = {
    /** Put my line up, if I want to be there and something changed. */
    async send(force = false) {
      const s = g.s; if (!s.settings.board || !cleanName(s.title.name)) return false;
      const line = myLine(g), key = JSON.stringify(line); if (key === last || (!force && Date.now() - sent < (g.dark || document.hidden ? RESTING : EVERY)) || Date.now() - sent < GAP) return false;
      sent = Date.now(); try { await api.putLine(me.uid, line); last = key; for (const k in seen) delete seen[k]; return true; } catch (e) { console.warn('Leaderboard line not sent', e); return false; }
    },
    async leave() { g.s.settings.board = false; g.changed(true); last = ''; sent = 0; for (const k in seen) delete seen[k]; await api.dropLine(me.uid); },
    /** The best fifty, and where I stand. Kept for a moment, so flipping between boards costs nothing. */
    async top(k) {
      if (seen[k] && Date.now() - seen[k].at < FRESH) return seen[k];
      const list = (await api.top(k, 50)).map(check), here = list.findIndex((x) => x.uid === me.uid); let place = here + 1;
      if (here < 0 && g.s.settings.board) place = (await api.above(k, myLine(g)[k])) + 1;
      return (seen[k] = { at: Date.now(), list, place });
    },
    /** The same list with my own line as it is this second, so my place moves without waiting for the internet. */
    live(k, { list, place }) {
      if (!g.s.settings.board || !cleanName(g.s.title.name)) return { list, place };
      const mine = check({ ...myLine(g), uid: me.uid }), here = list.some((x) => x.uid === me.uid);
      const all = (here ? list.map((x) => (x.uid === me.uid ? mine : x)) : [...list, mine]).sort((a, b) => b[k] - a[k]), at = all.findIndex((x) => x.uid === me.uid);
      return { list: all.slice(0, 50), place: at < 50 && (here || at < list.length || list.length < 50) ? at + 1 : place };
    },
  };
  return board;
}
