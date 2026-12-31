/* practise.js - lets the pilot practise beside the game: every few minutes one round in a worker, never two at once. What it does
   there is in features/practice.js. */
import { take } from '../features/practice.js';
import { thinks } from '../features/mind.js';
import { tell } from '../features/pilot.js';
export const drill = { state: 'waiting', at: 0 };
let worker = null, due = 0;
const EVERY = 5 * 60e3, FIRST = 90e3;
export const may = (g) => thinks(g.sim) && g.s.settings.practice !== false && g.s.bestFloor >= 30 && !!window.Worker;
export function practise(g, now = false) {
  if (worker || !may(g)) return false; drill.state = 'playing'; g.bus.emit('drill'); const end = () => { worker?.terminate(); worker = null; clearTimeout(late); drill.state = 'waiting'; drill.at = Date.now(); due = Date.now() + EVERY; g.bus.emit('drill'); }, late = setTimeout(end, 120e3);
  try { worker = new Worker('js/practice-worker.js', { type: 'module' }); } catch (e) { console.warn('No practice here', e); clearTimeout(late); drill.state = 'none'; return false; }
  worker.onerror = (e) => { console.warn('Practice stopped', e.message); end(); };
  worker.onmessage = (e) => { if (e.data.ok) { const news = take(g.s, e.data.r); if (news) tell(g.sim, news); else if (now) g.toast?.('One idea tried. The way we play now is still better.', { pic: 'auto' }); g.changed(); } else console.warn('Practice', e.data.why); end(); };
  worker.postMessage({ raw: JSON.stringify(g.s), habits: g.s.auto.mind.habits, seed: Math.floor(Math.random() * 1e9) }); return true;
}
export function setupPractice(g) { due = Date.now() + FIRST; setInterval(() => { if (!g.stopped && !g.s.paused && Date.now() >= due && (!['low', 'bare'].includes(g.s.settings.quality) || document.hidden)) { due = Date.now() + EVERY; practise(g); } }, 5000); }
