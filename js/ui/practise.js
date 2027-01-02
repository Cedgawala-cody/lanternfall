/* practise.js - lets the pilot practise beside the game: every few minutes one round in a worker, never two at once. What it does
   there is in features/practice.js. */
import { take } from '../features/practice.js';
import { take as takeWords } from '../features/practice-words.js';
import { thinks } from '../features/mind.js';
import { tell } from '../features/pilot.js';
export const drill = { state: 'waiting', at: 0 };
let worker = null, due = 0, said = 0;
const EVERY = 5 * 60e3, FIRST = 90e3;
export const may = (g) => thinks(g.sim) && g.s.settings.practice !== false && g.s.bestFloor >= 30 && !!window.Worker;
export function practise(g, now = false, only = false) {
  if (worker || !may(g)) return false; drill.state = 'playing'; g.bus.emit('drill'); const end = () => { worker?.terminate(); worker = null; clearTimeout(late); drill.state = 'waiting'; drill.at = Date.now(); due = Date.now() + EVERY; g.bus.emit('drill'); }, late = setTimeout(end, 120e3);
  try { worker = new Worker('js/practice-worker.js', { type: 'module' }); } catch (e) { console.warn('No practice here', e); clearTimeout(late); drill.state = 'none'; return false; }
  worker.onerror = (e) => { console.warn('Practice stopped', e.message); end(); };
  worker.onmessage = (e) => { if (e.data.ok && e.data.words) { const r = e.data.words, news = takeWords(g.s, r); if (only) g.toast?.(news || `${r.ok} of ${r.n} new wishes understood. No new words this time.`, { pic: 'auto' }); else if (news && Date.now() - said > 36e5) { said = Date.now(); tell(g.sim, news); } g.changed(); if (!only) { worker.postMessage(play); return; } } else if (e.data.ok) { const news = take(g.s, e.data.r); if (news) tell(g.sim, news); else if (now) g.toast?.('One idea tried. The way we play now is still better.', { pic: 'auto' }); g.changed(); } else console.warn('Practice', e.data.why); end(); };
  /* First new wishes to listen to, then the games against itself. */
  const seed = () => Math.floor(Math.random() * 4e9), play = { raw: JSON.stringify(g.s), habits: g.s.auto.mind.habits, seed: seed() % 1e9 }; worker.postMessage({ words: g.s.auto.mind.school.words, seed: seed() }); return true;
}
export function setupPractice(g) { due = Date.now() + FIRST; setInterval(() => { if (!g.stopped && !g.s.paused && Date.now() >= due && (!['low', 'bare'].includes(g.s.settings.quality) || document.hidden)) { due = Date.now() + EVERY; practise(g); } }, 5000); }
