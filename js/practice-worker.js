/* practice-worker.js - the pilot practises here, beside the game, so the game itself never stutters. */
let P = null;
self.onmessage = async (e) => { try { self.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; P ??= await import('./features/practice.js'); self.postMessage({ ok: true, r: P.round(e.data.raw, e.data.habits, e.data.seed) }); } catch (x) { self.postMessage({ ok: false, why: String(x?.message || x) }); } };
