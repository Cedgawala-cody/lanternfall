/* vigils.js - Vigils, earned by being here. Ten minutes with the game open and online are one Vigil, up to thirty a day, and
   ten Vigils become five Lumens. Both the count and the day are kept in the database. Its rules allow one more only when ten
   minutes have passed on the server's own clock and the player is really connected, so neither a changed clock nor a changed
   save makes any. */
export const VIGIL = { every: 10 * 60e3, day: 30, give: 10, get: 5 };
const ZONE = 8 * 36e5, KEEP = 'lanternfall-vigil', dayOf = (t) => Math.floor((t + ZONE) / 864e5);                  // a new day begins at midnight in Manila
export function createVigils(g, link, live) {
  const uid = link.me.uid, v = { n: 0, ready: false, ms: 0 }; let row = null, last = Date.now(), wait = 0, busy = false, told = false;
  try { const k = JSON.parse(localStorage.getItem(KEEP)); if (k?.uid === uid) v.ms = Math.max(0, Math.min(VIGIL.every, Number(k.ms) || 0)); } catch { /* starts at nothing */ }
  const tell = () => g.bus.emit('till'), keep = () => { try { localStorage.setItem(KEEP, JSON.stringify({ uid, ms: v.ms })); } catch { /* only this visit then */ } };
  live.on(`vigils/${uid}`, (x) => { row = x && Number.isFinite(x.n) ? x : null; v.n = row ? Math.max(0, Math.floor(row.n)) : 0; v.ready = true; tell(); });
  const today = () => (row && row.d === dayOf(live.time()) ? row.t : 0), here = () => link.talk.online && !document.hidden && !g.dark && !g.stopped && !link.banned;
  Object.defineProperties(v, { today: { get: today }, full: { get: () => today() >= VIGIL.day }, here: { get: here }, left: { get: () => Math.max(0, VIGIL.every - v.ms) } });
  const step = async () => {
    const now = Date.now(), dt = Math.max(0, Math.min(20e3, now - last)); last = now; if (!here() || !v.ready || v.full) return; v.ms = Math.min(VIGIL.every, v.ms + dt); keep();
    if (v.ms < VIGIL.every || busy || now < wait || (row && live.time() - row.at < VIGIL.every)) return; busy = true; const t = today();
    try { await live.patch({ [`vigils/${uid}`]: { n: v.n + 1, at: live.now(), d: dayOf(live.time()), t: t + 1 } }); v.ms = 0; keep(); if (!told) { told = true; g.toast('You earned a Vigil. Every ten minutes online bring one, and they become Lumens in the Store.', { color: '#8fe3ff', pic: 'vigils', kind: 'progress' }); } if (t + 1 >= VIGIL.day) g.toast('All 30 Vigils of today are yours. More tomorrow!', { color: '#8fe3ff', pic: 'vigils', kind: 'progress' }); }
    catch (e) { console.warn('No Vigil this time', e.code || e); wait = Date.now() + 60e3; } finally { busy = false; }
  };
  setInterval(step, 10e3);
  /** Turn Vigils into Lumens. n is a number of Vigils; only full tens go. */
  v.swap = async (n) => {
    const give = Math.floor(Math.min(n, v.n) / VIGIL.give) * VIGIL.give, get = (give / VIGIL.give) * VIGIL.get; if (link.banned) throw new Error('Online play is closed for this account.'); if (!link.talk.online) throw new Error('No connection right now. Try again in a moment.'); if (give < VIGIL.give) throw new Error(`You need ${VIGIL.give} Vigils.`); if (busy) throw new Error('One moment, then try again.');
    busy = true; try { await live.patch({ [`vigils/${uid}/n`]: v.n - give, [`purse/${uid}/n`]: link.till.lumens + get }); return get; } catch (e) { console.warn(e); throw new Error('That did not go through. Nothing was used. Try again.'); } finally { busy = false; }
  };
  return v;
}
