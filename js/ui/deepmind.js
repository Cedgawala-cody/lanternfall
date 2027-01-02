/* deepmind.js - gives the pilot a real language model, running on the player's own device and free of charge:
   the one that is built into Chrome on computers, or an open model on the graphics card. Nothing typed is sent anywhere.
   The quick mind stays in charge of simple things, and takes over whenever this one is not there. */
import { SCHEMA, messages, obey, system } from '../features/deep.js';
import { setDeeper, plainly, late, called } from '../features/pilot.js';

export const MINDS = {
  chrome: { name: 'Chrome\u2019s own AI', line: 'Built into Chrome on computers. Chrome looks after the download itself.', size: 'Chrome decides, needs 22 GB free' },
  small: { name: 'Big mind', line: 'Qwen3.5 2B, an open model. Understands long sentences and answers freely.', size: '1.1 GB once, about 2.3 GB of graphics memory', f16: 'Qwen3.5-2B-q4f16_1-MLC', f32: 'Qwen3.5-2B-q4f32_1-MLC', pin: 'dd74e9c8a20c4546df85c844103bff87b6dcacad' },
  big: { name: 'Biggest mind', line: 'Qwen3.5 4B, the same family and noticeably smarter. For a strong graphics card.', size: '2.4 GB once, about 3.9 GB of graphics memory', f16: 'Qwen3.5-4B-q4f16_1-MLC', f32: 'Qwen3.5-4B-q4f32_1-MLC', pin: '44b42469f9e192814bfd90440e3b377d89ba7a13' },
};
const KEY = 'lanternfall.mind', REST = 10 * 60e3, PATIENCE = 90e3;
export const mind = { choice: '', state: 'off', progress: 0, words: '', can: null, speed: 0, asked: 0 };
let loading_ = false, worker = null, session = null, calls = {}, n = 0, idle = 0, loading = null, tell = () => {};
const save = () => { try { localStorage.setItem(KEY, mind.choice); } catch { /* only for this visit then */ } };
const set = (state, words = '') => { mind.state = state; mind.words = words; tell(); };

/** What this device can run: { chrome, gpu, f16, why } */
export async function look() {
  if (mind.can) return mind.can; const c = { chrome: 'unavailable', gpu: false, f16: false };
  try { if ('LanguageModel' in self) c.chrome = await LanguageModel.availability({ expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] }); } catch { /* not here */ }
  try { const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); c.gpu = !!a && !a.info?.isFallbackAdapter; c.f16 = !!a?.features.has('shader-f16'); } catch { /* not here */ }
  mind.can = c; tell(); return c;
}
function call(msg, onProgress) { const id = ++n; return new Promise((ok, no) => { calls[id] = { ok, no, onProgress }; worker.postMessage({ id, ...msg }); }); }
function hear({ data: m }) { const c = calls[m.id]; if (!c) return; if (m.error) { delete calls[m.id]; c.no(new Error(m.error)); } else if (m.done) { delete calls[m.id]; c.ok(m); } else c.onProgress?.(m); }
function rest() { clearTimeout(idle); worker?.terminate(); worker = null; session?.destroy?.(); session = null; for (const c of Object.values(calls)) c.no(new Error('stopped')); calls = {}; }
const later = () => { clearTimeout(idle); idle = setTimeout(() => { if (mind.state === 'ready') { rest(); set('asleep'); } }, REST); };

async function wake(g) {
  const k = mind.choice, M = MINDS[k]; if (!M) return; if (mind.state !== 'asleep') { mind.progress = 0; } set('loading', 'Getting ready');
  if (k === 'chrome') session = await LanguageModel.create({ expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }], initialPrompts: [{ role: 'system', content: system(called(g.s)) }], monitor(m) { m.addEventListener('downloadprogress', (e) => { mind.progress = e.loaded; tell(); }); } });
  else {
    const c = await look(); if (!c.gpu) throw new Error('no graphics card'); worker = new Worker(new URL('./deepworker.js', import.meta.url), { type: 'module' }); worker.onmessage = hear; worker.onerror = () => { for (const x of Object.values(calls)) x.no(new Error('could not start')); calls = {}; };
    await call({ load: { id: c.f16 ? M.f16 : M.f32, pin: c.f16 ? M.pin : '' } }, (m) => { mind.progress = m.progress || 0; mind.words = /cache/i.test(m.text) ? 'Waking up' : 'Downloading'; tell(); });
  }
  set('ready'); later();
}
/** Choose a mind. '' goes back to the quick one. */
export async function use(g, k) {
  rest(); mind.choice = MINDS[k] ? k : ''; save(); if (!mind.choice) { set('off'); return; }
  const me = loading = wake(g).catch((e) => { if (loading !== me) return; console.warn('The bigger mind did not start', e); rest(); set('failed', /memory|device|lost|adapter/i.test(e.message) ? 'The graphics card could not hold it. Try the smaller one.' : /fetch|network|load/i.test(e.message) ? 'The download did not get through. Check your internet and try again.' : 'It did not start on this device.'); }); return me;
}
/** Takes the downloaded files off this device again. */
export async function forget(g, k) { if (mind.choice === k) await use(g, ''); const M = MINDS[k]; if (!M?.f16) return; for (const c of await caches.keys()) if (/webllm/.test(c)) { const box = await caches.open(c); for (const r of await box.keys()) if (r.url.includes(M.f16) || r.url.includes(M.f32)) await box.delete(r); } tell(); }
export async function kept(k) { const M = MINDS[k]; if (!M?.f16) return false; try { for (const c of await caches.keys()) if (/webllm\/model/.test(c)) if ((await (await caches.open(c)).keys()).some((r) => r.url.includes(M.f16) || r.url.includes(M.f32))) return true; } catch { /* no storage */ } return false; }

async function think(g, text) {
  if (mind.state === 'asleep') { const me = loading = wake(g); await me; } else if (mind.state === 'loading') await loading; const t0 = performance.now();
  for (const brief of [false, true]) { try { const r = await once(g, text, brief); if (r) return { ...r, by: `${MINDS[mind.choice]?.name || 'Big mind'}, ${Math.max(1, Math.round((performance.now() - t0) / 1000))} s` }; } catch (e) { if (brief || /lost|stopped|device/i.test(e.message)) throw e; console.warn('Once more, with less to read', e); } } throw new Error('made no sense');
}
async function once(g, text, brief) {
  const m = messages(g.sim, text, brief); let out;
  if (session) { const one = await session.clone(); try { out = await one.prompt(m[1].content, { responseConstraint: SCHEMA, omitResponseConstraintInput: true }); } finally { one.destroy?.(); } }
  else { const r = await call({ ask: m, schema: JSON.stringify(SCHEMA) }); mind.speed = r.speed || 0; out = r.text; } mind.asked++; later(); return obey(g.sim, out, `${m[1].content} ${g.sim.s.auto.pilot.notes.join(' ')}`, text);
}
/** Wakes it while the player is still typing. */
export function warm(g) { if (mind.state !== 'asleep' || loading_) return; loading_ = true; const me = loading = wake(g).catch((e) => { console.warn('The bigger mind did not wake up', e); rest(); set('failed', /memory|device|lost|adapter/i.test(e.message) ? 'The graphics card could not hold it.' : 'It did not start this time.'); }).finally(() => { loading_ = false; }); return me; }
/** One line about who is thinking, or ''. */
export const status = () => { const N = MINDS[mind.choice]?.name; return !N ? '' : mind.state === 'ready' ? `${N} is awake` : mind.state === 'asleep' ? `${N} wakes up when you write` : mind.state === 'loading' ? `${N} is waking up${mind.progress > 0 && mind.progress < 1 ? `, ${Math.round(mind.progress * 100)}%` : ''}. Your message waits for it.` : mind.state === 'failed' ? `${N} is not running: ${mind.words} The quick mind answers.` : `${N} is not on this device yet. See Mind.`; };
/** Lets the bigger mind answer. Always comes back with something: the quick mind steps in when it takes too long or makes no sense. */
export async function ponder(g, text) {
  let timer, why = 'it gave no useful answer'; try { const r = await Promise.race([think(g, text), new Promise((_, no) => { timer = setTimeout(() => no(new Error('too slow')), PATIENCE); })]); if (r) return late(g.sim, r); } catch (e) { why = /slow/.test(e.message) ? 'the big one took too long' : /lost|device|memory/i.test(e.message) ? 'the graphics card stopped' : /made no sense/.test(e.message) ? 'the big one made no sense' : 'the big one did not start'; console.warn('The quick mind answers instead', e); if (/lost|stopped|too slow/i.test(e.message)) { rest(); set('asleep'); } } finally { clearTimeout(timer); }
  const r = plainly(g.sim, text), last = g.s.auto.pilot.log.at(-1); if (last?.w === 'it') last.by = `Quick mind, because ${why}`; return r;
}
export function setupDeep(g) {
  tell = () => g.bus.emit('mind'); setDeeper(() => ['ready', 'asleep'].includes(mind.state) || (loading_ && mind.state === 'loading'));
  let k = ''; try { k = localStorage.getItem(KEY) || ''; } catch { /* none */ } if (!MINDS[k] || k === 'chrome' && !('LanguageModel' in self) || k !== 'chrome' && !navigator.gpu) return;
  /* It wakes up when it is first needed, not with the game. */
  mind.choice = k; if (k === 'chrome') LanguageModel.availability().then((a) => set(a === 'available' ? 'asleep' : 'off')).catch(() => {}); else kept(k).then((yes) => set(yes ? 'asleep' : 'off'));
}
