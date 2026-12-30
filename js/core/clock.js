/* clock.js - the time, from the web server instead of the device, for the online game.
   Setting the clock of the phone or computer forward would otherwise give free rewards. The device clock is compared
   with the timer that has run since the page opened; when they drift apart (sleep, or somebody changed the clock) the
   time stands still until the server has been asked again. A clock that is simply wrong is corrected quietly. */
const real = Date.now.bind(Date), perf = () => performance.now(), SLACK = 90e3, KEPT = 'lanternfall.time';
let skew = 0, d0 = 0, p0 = 0, hold = null;
async function ask() {
  const a = perf(), stop = new AbortController(), t = setTimeout(() => stop.abort(), 4000);
  try { const r = await fetch(`index.html?time=${Math.random().toString(36).slice(2)}`, { method: 'HEAD', cache: 'no-store', signal: stop.signal }), at = Date.parse(r.headers.get('date')); return Number.isFinite(at) ? at + 500 + (perf() - a) / 2 : null; } catch { return null; } finally { clearTimeout(t); }
}
function anchor(t) { d0 = real(); p0 = perf(); skew = Math.abs(t - d0) > SLACK ? t - d0 : 0; hold = null; try { localStorage.setItem(KEPT, String(Math.round(t))); } catch { /* storage blocked */ } }
function stand(at) { hold = { at, p: perf() }; const again = async () => { const t = await ask(); if (t === null) setTimeout(again, 5000); else anchor(t); }; again(); }
function now() {
  const p = perf(); if (hold) return Math.round(hold.at + p - hold.p);
  const d = real(); if (Math.abs(d - d0 - (p - p0)) > SLACK) { stand(d0 + skew + (p - p0)); return now(); }
  return Math.round(d + skew);
}
/** From here on Date.now() is the server's time. */
export async function trustTime() {
  const t = await ask(); if (t !== null) anchor(t); else { let kept = 0; try { kept = Number(localStorage.getItem(KEPT)) || 0; } catch { /* storage blocked */ } stand(kept || real()); }
  Date.now = now; setInterval(() => { const n = now(); if (!hold) try { localStorage.setItem(KEPT, String(n)); } catch { /* storage blocked */ } }, 20e3);
}
