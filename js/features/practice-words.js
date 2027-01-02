/* practice-words.js - the pilot goes to school: it makes up wishes nobody has typed before (see wishgen.js), listens to each one in a
   make-believe game, and compares what it understood with what was meant. A misspelt word that led it astray is remembered, if
   remembering it helps and the word means nothing else. No clock and no screen, so it runs in a worker or in a test. */
import { Sim } from '../engine/sim.js';
import { Bus } from '../core/events.js';
import { newState, hydrate } from '../core/state.js';
import { D } from '../core/bignum.js';
import * as Pilot from './pilot.js';
import * as Hear from './hear.js';
import { wish, luck } from './wishgen.js';

export const LESSON = { wishes: 240, hard: 0.5, keep: 160 };
let raw = '';
const numbers = (t) => t.replace(/[\d.,]+[KMBTQa-z%]{0,2}\b/g, '#');
function desk() {
  if (!raw) { const s = newState(); s.bestFloor = s.runBest = 160; s.floor = 150; s.level = 120; raw = JSON.stringify(s); }
  const s = hydrate(JSON.parse(raw)), bus = new Bus(); bus.quiet = true; const sim = new Sim(s, bus); sim.plus = true; sim.rng = luck(7); s.gold = D(0); s.gems = 0; s.wish.comets = 0; s.altar.freeAt = Date.now() + 1e7; return sim;
}
/** What the pilot makes of a sentence, as a short text: the same text means the same understanding. */
export function meaning(text, make = desk, words = {}) {
  const sim = (make || desk)(), s = sim.s; s.auto.mind.school.words = words; const r = Pilot.say(sim, text), p = s.auto.pilot; if (r?.deep) return 'deep'; const goals = p.goals.map(({ id, to, ...o }) => JSON.stringify({ ...o, t: Math.floor(o.t || 0) })).join(';'), n = p.now, now = n ? JSON.stringify({ i: n.i, id: n.id, n: String(n.id || '').startsWith('enh:') ? 0 : n.n, floor: n.floor }) : '';
  const t = numbers(String(r?.t || '')).slice(0, 60); return goals || now || (r?.screen ? JSON.stringify(r.screen) : t.startsWith('Done:') ? 'Done' : t);
}
/** One lesson. have: the words learned so far. Returns { n, ok, first, words }, where words are the new ones. */
export function lesson(have = {}, seed = 1, n = LESSON.wishes, hard = LESSON.hard, make) {
  const rng = luck(seed), known = new Map(), words = {}, seen = new Set(); let ok = 0, sample = null;
  const want = (m) => { if (!known.has(m)) known.set(m, meaning(m, make)); return known.get(m); };
  try { for (let i = 0; i < n; i++) {
    const w = wish(rng, hard); if (seen.has(w.say)) { i--; continue; } seen.add(w.say); const right = want(w.means); if (meaning(w.say, make, { ...have, ...words }) === right) { ok++; continue; }
    const a = w.say.toLowerCase().split(' '), b = w.clean.toLowerCase().split(' '); if (a.length !== b.length) continue; const at = a.findIndex((x, j) => x !== b[j]); if (at < 0 || a.filter((x, j) => x !== b[j]).length > 1) continue; const from = a[at].replace(/[^a-z]/g, ''), to = b[at].replace(/[^a-z]/g, '');
    if (from.length < 4 || to.length < 4 || Hear.knows(from) || have[from] || words[from]) continue; if (meaning(w.say, make, { ...have, ...words, [from]: to }) === right) { words[from] = to; sample = { say: w.say, from, to }; }
  } } finally { Hear.learned(have); } return { n, ok, words, sample };
}
/** Puts a lesson into the save. Returns the news, or ''. */
export function take(s, r) {
  const k = s.auto.mind.school, fresh = Object.entries(r.words); k.n += r.n; k.ok += r.ok; k.last = Math.round(r.ok / r.n * 1000) / 10; if (fresh.length) { k.words = Object.fromEntries([...fresh, ...Object.entries(k.words)].slice(0, LESSON.keep)); k.got += fresh.length; } Hear.learned(k.words);
  return fresh.length ? `I practised ${r.n} new wishes and learned ${fresh.length === 1 ? 'a word' : `${fresh.length} words`} people mistype: ${fresh.slice(0, 3).map(([a, b]) => `\u201c${a}\u201d is ${b}`).join(', ')}.` : '';
}
