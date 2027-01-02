/* deepmind.js - gives the pilot a real language model, running on the player's own device and free of charge:
   the one that is built into Chrome on computers, or an open model on the graphics card. Nothing typed is sent anywhere.
   The quick mind stays in charge of simple things, and takes over whenever this one is not there. */
import { SCHEMA, obey, system } from '../features/deep.js';
import { study, exam, mark, keep, asks, acts } from '../features/study.js';
import { setDeeper, plainly, late, called, tidy, answer } from '../features/pilot.js';

export const MINDS = {
  chrome: { name: 'Chrome\u2019s own AI', line: 'Built into Chrome on computers. Chrome looks after the download itself.', size: 'Chrome decides, needs 22 GB free' },
  small: { name: 'Big mind', line: 'Qwen3.5 2B, an open model. Understands long sentences and answers freely.', size: '1.1 GB once, about 2.3 GB of graphics memory', f16: 'Qwen3.5-2B-q4f16_1-MLC', f32: 'Qwen3.5-2B-q4f32_1-MLC', pin: 'dd74e9c8a20c4546df85c844103bff87b6dcacad' },
  big: { name: 'Biggest mind', line: 'Qwen3.5 4B, the same family and noticeably smarter. For a strong graphics card.', size: '2.4 GB once, about 3.9 GB of graphics memory', f16: 'Qwen3.5-4B-q4f16_1-MLC', f32: 'Qwen3.5-4B-q4f32_1-MLC', pin: '44b42469f9e192814bfd90440e3b377d89ba7a13' },
  huge: { name: 'Genius mind', line: 'Qwen3.5 9B, by far the smartest of the three. Only for graphics cards with 8 GB or more.', size: 'About 5 GB once, and 6.5 GB of graphics memory', f16: 'Qwen3.5-9B-q4f16_1-MLC', f32: 'Qwen3.5-9B-q4f32_1-MLC', pin: '' },
};
const KEY = 'lanternfall.mind', REST = 10 * 60e3, QUIET = 75e3, LIMIT = 6 * 60e3;   // it may take its time, but not stand still
export const mind = { choice: '', state: 'off', progress: 0, words: '', can: null, speed: 0, asked: 0, doing: '', room: 0 };
/** What it wrote lately, for whoever wants to look over its shoulder: window.lanternfall.mind */
export const lately = [];
let loading_ = false, worker = null, session = null, calls = {}, n = 0, idle = 0, loading = null, tell = () => {};
const save = () => { try { localStorage.setItem(KEY, mind.choice); } catch { /* only for this visit then */ } };
const set = (state, words = '') => { mind.state = state; mind.words = words; tell(); };

const BROWSER = window.LanternPC ? 'Lanternfall' : /Edg\//.test(navigator.userAgent) ? 'Edge' : /Chrome\//.test(navigator.userAgent) ? 'Chrome' : 'the browser';
/* After a crash of the graphics driver a browser stops handing out the card until it is restarted. It still draws pictures with it. */
const realCard = () => { try { const x = document.createElement('canvas').getContext('webgl'), i = x?.getExtension('WEBGL_debug_renderer_info'), n = i ? x.getParameter(i.UNMASKED_RENDERER_WEBGL) : ''; x?.getExtension('WEBGL_lose_context')?.loseContext(); return !!n && !/swiftshader|basic render|llvmpipe|software/i.test(n); } catch { return false; } };
export const SHUT = `${BROWSER === 'the browser' ? 'The browser' : BROWSER} has switched off AI on the graphics card for now, which happens after a crash. Close every ${BROWSER === 'the browser' ? 'browser' : BROWSER} window, open it again, and it is back.`;
/* A card that gave up once gets less to carry from then on. */
const gentle = () => { try { return localStorage.getItem(`${KEY}-gentle`) === '1'; } catch { return false; } }, spare = (e) => { if (/lost|device|memory/i.test(e.message)) try { localStorage.setItem(`${KEY}-gentle`, '1'); } catch { /* no storage */ } };
const why_ = (e, other) => (spare(e), mind.can?.shut ? SHUT : /memory|device|lost|adapter/i.test(e.message) ? 'The graphics card could not hold it. Try the smaller one.' : /fetch|network|load/i.test(e.message) ? 'The download did not get through. Check your internet and try again.' : other);
/** What this device can run: { chrome, gpu, f16, why } */
/* Looked at once. Again only when a mind is about to wake, never because a page is drawn: each look costs graphics memory. */
const PHONE = /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let looking = null;
export function look(again = false) { if (mind.can && (!again || mind.can.gpu || PHONE)) return Promise.resolve(mind.can); return looking ||= look_().finally(() => { looking = null; }); }
async function look_() {
  const c = { chrome: 'unavailable', gpu: false, f16: false, shut: false, phone: PHONE }; if (PHONE) { mind.can = c; tell(); return c; }
  try { if ('LanguageModel' in self) c.chrome = await LanguageModel.availability({ expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] }); } catch { /* not here */ }
  try { const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); c.gpu = !!a && !a.info?.isFallbackAdapter; c.f16 = !!a?.features.has('shader-f16'); c.shut = !a && !!navigator.gpu && realCard(); } catch { /* not here */ }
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
    const c = await look(true); if (!c.gpu) throw new Error('no graphics card'); worker = new Worker(new URL('./deepworker.js', import.meta.url), { type: 'module' }); worker.onmessage = hear; worker.onerror = () => { for (const x of Object.values(calls)) x.no(new Error('could not start')); calls = {}; };
    const got = await call({ load: { id: c.f16 ? M.f16 : M.f32, pin: c.f16 ? M.pin : '', room: gentle() ? 4096 : 8192 } }, (m) => { mind.progress = m.progress || 0; mind.words = /cache/i.test(m.text) ? 'Waking up' : 'Downloading'; tell(); }); mind.room = got.room || 0;
  }
  set('ready'); later();
}
/** Choose a mind. '' goes back to the quick one. */
export async function use(g, k) {
  rest(); mind.choice = MINDS[k] ? k : ''; save(); if (!mind.choice) { set('off'); return; }
  const me = loading = wake(g).catch((e) => { if (loading !== me) return; console.warn('The bigger mind did not start', e); rest(); set('failed', why_(e, 'It did not start on this device.')); }); return me;
}
/** Takes the downloaded files off this device again. */
export async function forget(g, k) { if (mind.choice === k) await use(g, ''); const M = MINDS[k]; if (!M?.f16) return; for (const c of await caches.keys()) if (/webllm/.test(c)) { const box = await caches.open(c); for (const r of await box.keys()) if (r.url.includes(M.f16) || r.url.includes(M.f32)) await box.delete(r); } tell(); }
export async function kept(k) { const M = MINDS[k]; if (!M?.f16) return false; try { for (const c of await caches.keys()) if (/webllm\/model/.test(c)) if ((await (await caches.open(c)).keys()).some((r) => r.url.includes(M.f16) || r.url.includes(M.f32))) return true; } catch { /* no storage */ } return false; }

const awake = async (g) => { if (mind.state === 'asleep') { const me = loading = wake(g); await me; } else if (mind.state === 'loading') await loading; if (mind.state !== 'ready') throw new Error('did not start'); };
/** One question to the model. It may take long, as long as words keep coming. */
async function ask(m, o = {}) {
  let timer, alive; const quiet = new Promise((_, no) => { alive = () => { clearTimeout(timer); timer = setTimeout(() => no(new Error('too slow')), QUIET); }; }); alive();
  const work = session ? (async () => { const one = await session.clone(); try { const sys = m[0].content === system(called(g_.s)) ? '' : `${m[0].content}\n\n`; return await one.prompt(sys + m.slice(1).map((x) => (x.role === 'assistant' ? `Your plan was:\n${x.content}` : x.content)).join('\n\n'), o.json ? { responseConstraint: SCHEMA, omitResponseConstraintInput: true } : {}); } finally { one.destroy?.(); } })()
    : call({ ask: m, max: o.max, json: o.json, heat: o.heat }, alive).then((r) => { mind.speed = r.speed || 0; return r.text; });
  try { const out = await Promise.race([work, quiet]); lately.unshift({ at: new Date().toISOString().slice(11, 19), label: o.label, sent: m.at(-1).content.slice(-700), out }); lately.length = Math.min(lately.length, 24); return out; } finally { clearTimeout(timer); mind.asked++; later(); }
}
let g_ = null, before_ = null;
const doing = (w) => { mind.doing = w; tell(); };
async function think(g, text) {
  g_ = g; await awake(g); const t0 = performance.now(), r = await study(g.sim, text, ask, doing, () => performance.now() - t0 > LIMIT); doing('');
  if (!r || (r.score < 0.4 && !r.plan.say)) throw new Error('made no sense'); const o = obey(g.sim, r.plan, `${text} ${JSON.stringify(r.plan)} ${g.sim.s.auto.pilot.notes.join(' ')} ${Object.values(r.notes || '').join('')}`, text); if (!o) throw new Error('made no sense');
  /* "No, I meant..." after a misunderstanding: the first message gets the right plan, and is remembered as an example. */
  if (before_ && Date.now() - before_.at < 3e5 && /^(?:no\b|nope|mali|hindi|wrong|not that|that.?s not|i (?:said|meant|mean)|ibig kong)/i.test(tidy(text)) && r.plan.do.length + r.plan.rules.length && !r.bad.length) keep(g.s, before_.text, r.plan); before_ = { text, at: Date.now() };
  return { ...o, by: `${MINDS[mind.choice]?.name || 'Big mind'}, ${Math.max(1, Math.round((performance.now() - t0) / 1000))} s${r.tries.length > 1 ? `, corrected ${r.tries.length - 1 === 1 ? 'once' : 'twice'}` : ''}` };
}
/* ---------- Training ---------- */
export const train = { on: false, text: '', marks: [], note: '' };
/** Exams on messages nobody has written before. What it gets wrong becomes a worked example that it sees the next time. */
export async function teach(g, rounds = 10) {
  if (train.on || !mind.choice) return; g_ = g; Object.assign(train, { on: true, marks: [], note: 'Waking up' }); tell();
  try { await awake(g); for (let i = 0; i < rounds && train.on; i++) { const m = exam(Math.random, 1 + (i % 4)); train.text = m.text; train.note = `Message ${i + 1} of ${rounds}`; tell(); const r = await study(g.sim, m.text, ask, doing), v = r ? mark(g.sim, r.plan, m.plan) : 0, k = g.s.auto.mind.deep; train.marks.push(v); k.n++; k.sum += v; k.marks = [...k.marks, Math.round(v * 100) / 100].slice(-60); if (v < 0.99) keep(g.s, m.text, m.plan); g.changed(); tell(); } train.note = train.on ? 'Done' : 'Stopped'; }
  catch (e) { console.warn('Training stopped', e); spare(e); train.note = `Stopped: ${/slow/.test(e.message) ? 'it stood still for too long' : /lost|device|memory/i.test(e.message) ? 'the graphics card stopped' : e.message}`; if (/lost|stopped|too slow/i.test(e.message)) { rest(); set('asleep'); } } finally { train.on = false; doing(''); }
}
export const stopTraining = () => { train.on = false; tell(); };
/** Wakes it while the player is still typing. */
let tried = 0;
export function warm(g) { if (!(mind.state === 'asleep' || mind.state === 'failed' && Date.now() - tried > 6e4) || loading_) return; tried = Date.now(); loading_ = true; const me = loading = wake(g).catch((e) => { console.warn('The bigger mind did not wake up', e); rest(); set('failed', why_(e, 'It did not start this time.')); }).finally(() => { loading_ = false; }); return me; }
/** One line about who is thinking, or ''. */
export const status = () => { const N = MINDS[mind.choice]?.name; return !N ? '' : mind.doing ? `${N}: ${mind.doing}\u2026` : mind.state === 'ready' ? `${N} is awake` : mind.state === 'asleep' ? `${N} wakes up when you write` : mind.state === 'loading' ? `${N} is waking up${mind.progress > 0 && mind.progress < 1 ? `, ${Math.round(mind.progress * 100)}%` : ''}. Your message waits for it.` : mind.state === 'failed' ? `${N} is not running: ${mind.words} The quick mind answers.` : `${N} is not on this device yet. See Mind.`; };
/** Lets the bigger mind answer. Always comes back with something: the quick mind steps in when it takes too long or makes no sense. */
export async function ponder(g, text) {
  let why = 'it gave no useful answer'; if (train.on) why = 'the big one is in training'; else try { const r = await think(g, text); if (r) return late(g.sim, r); } catch (e) { why = /slow/.test(e.message) ? 'the big one stood still for too long' : /lost|device|memory/i.test(e.message) ? 'the graphics card stopped' : /made no sense/.test(e.message) ? 'the big one made no sense' : 'the big one did not start'; console.warn('The quick mind answers instead', e); spare(e); if (/lost|stopped|too slow/i.test(e.message)) { rest(); set('asleep'); } } finally { doing(''); }
  /* A question must never turn into an order because the quick mind heard a word it knows. */
  const r = asks(text) && acts(g.sim, text) ? late(g.sim, { t: `I could not think this one through just now, because ${why}. I changed nothing. What I can say for sure:\n${answer(g.sim, 'helps').t || answer(g.sim, 'helps')}` }) : plainly(g.sim, text), last = g.s.auto.pilot.log.at(-1); if (last?.w === 'it') last.by = `Quick mind, because ${why}`; return r;
}
export function setupDeep(g) {
  tell = () => g.bus.emit('mind'); setDeeper(() => ['ready', 'asleep'].includes(mind.state) || (loading_ && mind.state === 'loading'));
  let k = ''; try { k = localStorage.getItem(KEY) || ''; } catch { /* none */ } if (PHONE || !MINDS[k] || k === 'chrome' && !('LanguageModel' in self) || k !== 'chrome' && !navigator.gpu) return;
  /* It wakes up when it is first needed, not with the game. */
  mind.choice = k; if (k === 'chrome') LanguageModel.availability().then((a) => set(a === 'available' ? 'asleep' : 'off')).catch(() => {}); else kept(k).then((yes) => set(yes ? 'asleep' : 'off'));
}
