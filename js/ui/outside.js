/* outside.js - messages outside the game: the small notices of the computer itself, while another window is in front.
   Off at first. The browser asks the player before the first one, and nothing is sent through any server. */
const last = {}, LABEL = { fight: 'Fights', progress: 'Lanternfall', pilot: 'Autopilot', players: 'Other players', world: 'World', story: 'Story' };
export const canTell = () => 'Notification' in window && !window.LanternApp;
/** Asks for permission. true when notices may be shown. */
export async function askToTell() { if (!canTell()) return false; try { return (Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()) === 'granted'; } catch { return false; } }
export async function tellOutside(kind, words) {
  if (!canTell() || Notification.permission !== 'granted' || Date.now() - (last[kind] || 0) < 30e3) return; last[kind] = Date.now();
  const o = { body: words, icon: 'assets/app/icon-192.png', tag: `lanternfall-${kind}`, silent: true };
  try { const reg = await navigator.serviceWorker?.getRegistration?.(); if (reg) await reg.showNotification(LABEL[kind], o); else { const n = new Notification(LABEL[kind], o); n.onclick = () => { focus(); n.close(); }; } } catch { /* some phones refuse; the message still waits in the game */ }
}
