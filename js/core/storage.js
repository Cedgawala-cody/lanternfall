/* storage.js - persistence.
   Envelope: { game, schemaVersion, savedAt, checksum, payload }  (payload = JSON string of state)
   Write order: staging key -> verify -> current primary becomes .bak -> primary -> clear staging.
   If localStorage is full or blocked, saves go to IndexedDB instead. */
import { SCHEMA_VERSION, hydrate, migrate } from './state.js';

export const KEY = 'lanternfall.save';
const TMP = KEY + '.tmp', BAK = KEY + '.bak', BROKEN = KEY + '.broken';
const BAK_EVERY = 60_000;        // the backup trails the live save by at least this long
export const AUTOSAVE_MS = 12_000;

/** 53-bit string hash (cyrb53). Detects damage; it is not meant to stop cheating. */
export function checksum(str) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/* Online, every save also carries a seal that belongs to the account, so a save that was edited by hand is noticed. */
let sealOf = null;
export function useSeal(uid) { sealOf = (p) => checksum(`${uid.length}|${p.length}|${uid}|wick|${p}|${checksum(uid + p.slice(-400))}`); }
export function pack(state) {
  const payload = JSON.stringify(state);
  return JSON.stringify({ game: 'lanternfall', schemaVersion: SCHEMA_VERSION, savedAt: Date.now(), checksum: checksum(payload), ...(sealOf ? { seal: sealOf(payload) } : {}), payload });
}

/** Parse, verify, migrate and repair. Throws with a readable message on any problem. */
export function unpack(text) {
  let env;
  try { env = JSON.parse(text); } catch { throw new Error('That is not a readable save'); }
  if (!env || typeof env.payload !== 'string') throw new Error('That is not a Lanternfall save');
  if (checksum(env.payload) !== env.checksum) throw new Error('The save is damaged (checksum mismatch)');
  let raw;
  try { raw = JSON.parse(env.payload); } catch { throw new Error('The save is damaged (unreadable contents)'); }
  return { state: hydrate(migrate(raw, env.schemaVersion)), savedAt: Number(env.savedAt) || 0, schemaVersion: env.schemaVersion, sealed: env.seal !== undefined, sealOk: !!sealOf && env.seal === sealOf(env.payload) };
}

/* ---------- Base64 that survives non-ASCII text ---------- */
export function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
export function fromBase64(b64) {
  return new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s+/g, '')), (c) => c.charCodeAt(0)));
}
/** Accepts either the Base64 string or the raw JSON file. */
export function parseImport(text) {
  text = text.trim();
  if (!text) throw new Error('Paste a save or choose a file first');
  if (text[0] !== '{') {
    try { text = fromBase64(text); } catch { throw new Error('That is not a readable save'); }
  }
  return unpack(text);
}

/* ---------- IndexedDB fallback ---------- */
function idb() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open('lanternfall', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
async function idbDo(mode, fn) {
  const db = await idb();
  try {
    return await new Promise((res, rej) => {
      const tx = db.transaction('kv', mode), rq = fn(tx.objectStore('kv'));
      tx.oncomplete = () => res(rq.result);
      tx.onerror = tx.onabort = () => rej(tx.error);
    });
  } finally { db.close(); }
}
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* storage blocked */ } },
};

export class SaveManager {
  /** getState: () => state.  onStatus: ({ kind, at, text }) => void */
  constructor(getState, onStatus = () => {}) {
    this.getState = getState; this.onStatus = onStatus;
    this.rev = 0; this.savedRev = -1; this.lastBak = 0; this.savedAt = 0;
    this.enabled = false; this.backend = 'localStorage';
  }

  /** Mark state as changed; autosave skips writes when nothing was marked. */
  touch() { this.rev++; }

  start() {
    this.enabled = true;
    this.timer = setInterval(() => this.save(), AUTOSAVE_MS);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(true); });
    addEventListener('pagehide', () => this.save(true));
    addEventListener('beforeunload', () => this.save(true));
  }

  /** Save soon after a valuable action; several in a row collapse into one write. */
  soon() {
    this.touch();
    clearTimeout(this.soonTimer);
    this.soonTimer = setTimeout(() => this.save(true), 250);
  }

  save(force = false) {
    if (!this.enabled || (!force && this.rev === this.savedRev)) return false;
    const rev = this.rev;
    this.onStatus({ kind: 'saving' });
    let text;
    try { text = pack(this.getState()); } catch (e) { this.onStatus({ kind: 'error', text: e.message }); return false; }
    try {
      localStorage.setItem(TMP, text);
      if (localStorage.getItem(TMP) !== text) throw new Error('Staged save did not verify');
      const now = Date.now(), current = localStorage.getItem(KEY);
      if (current && (now - this.lastBak > BAK_EVERY || !localStorage.getItem(BAK))) {
        localStorage.setItem(BAK, current);
        this.lastBak = now;
      }
      localStorage.setItem(KEY, text);
      localStorage.removeItem(TMP);
      this.backend = 'localStorage';
      this.done(rev);
    } catch {
      ls.del(TMP);
      idbDo('readwrite', (st) => st.put(text, KEY))
        .then(() => { this.backend = 'IndexedDB'; this.done(rev); })
        .catch(() => this.onStatus({ kind: 'error', text: 'Could not save. Export a copy from Settings.' }));
    }
    return true;
  }
  done(rev) { this.savedRev = rev; this.savedAt = Date.now(); this.onStatus({ kind: 'saved', at: this.savedAt }); }

  /** Returns { state, savedAt, source, warning }. state is null for a brand-new game. */
  async load() {
    const slots = [['primary', ls.get(KEY)], ['staged', ls.get(TMP)], ['backup', ls.get(BAK)]];
    try { slots.push(['IndexedDB', await idbDo('readonly', (st) => st.get(KEY))]); } catch { /* not available */ }
    const good = [], bad = [];
    let newer = null;
    for (const [source, text] of slots) {
      if (!text) continue;
      try { good.push({ source, ...unpack(text) }); } catch (e) { bad.push(source); if (e.newer) newer = e; }
    }
    // Never overwrite a save from a newer build: refuse to run instead of losing it.
    if (newer) return { state: null, blocked: newer.message };
    if (bad.includes('primary')) {
      try { localStorage.setItem(BROKEN, ls.get(KEY)); } catch { /* no room to keep it */ }
      ls.del(KEY); // so the damaged text is never rotated over the good backup
    }
    good.sort((a, b) => b.savedAt - a.savedAt);
    const best = good[0];
    if (best) {
      const restored = bad.includes('primary') && best.source !== 'primary';
      return { ...best, warning: restored ? 'Your last save was damaged, so the most recent backup was restored.' : null, restored };
    }
    return { state: null, warning: bad.length ? 'Your save and its backup were both unreadable. A copy was kept and a new game started.' : null };
  }

  packed() { return pack(this.getState()); }
  /* For the online save (js/online/cloud.js). */
  /** The best save in this browser, without starting anything. Null if there is none. */
  async peek() { const r = await this.load(); return r.state ? r : null; }
  /** Put this save, or no save at all, in place of whatever this browser has. */
  async adopt(text) { this.stop(); for (const k of [KEY, TMP, BAK]) ls.del(k); try { await idbDo('readwrite', (st) => st.delete(KEY)); } catch { /* not available */ } if (text) try { localStorage.setItem(KEY, text); } catch { await idbDo('readwrite', (st) => st.put(text, KEY)); } }
  /** Move the current save out of the way, but keep it. */
  async setAside(key) { const now = ls.get(KEY) || ls.get(BAK); if (now) try { localStorage.setItem(key, now); } catch { /* full */ } await this.adopt(null); }

  exportText() { return toBase64(pack(this.getState())); }

  /** Keep the save being replaced as the backup before an import. */
  keepBackup() { try { localStorage.setItem(BAK, pack(this.getState())); this.lastBak = Date.now(); } catch { /* full */ } }

  /** Stop writing (another tab took over, or a reset is in progress). */
  stop() { this.enabled = false; clearInterval(this.timer); clearTimeout(this.soonTimer); }
  resume() { this.enabled = true; this.timer = setInterval(() => this.save(), AUTOSAVE_MS); }

  async wipe() {
    this.stop();
    [KEY, TMP, BAK, BROKEN].forEach(ls.del);
    try { await idbDo('readwrite', (st) => st.delete(KEY)); } catch { /* not available */ }
  }
}
