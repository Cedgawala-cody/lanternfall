/* phone.js - everything that is different on a phone: the layout switch, installing, the back button,
   saving files from inside the Android app, and keeping the screen awake while it is black. */
const app = () => window.LanternApp || null;                 // provided by the Android app, see mobile/android
export const isPhone = () => document.body.classList.contains('phone');

/** Hand a file to the player. data is text, or a data: URL for pictures. */
export async function giveFile(name, data, type = 'text/plain') {
  const url = data.startsWith('data:') ? data : null;
  if (app()) { app().save(name, type, url ? url.slice(url.indexOf(',') + 1) : data, !!url); return true; }
  const blob = url ? await (await fetch(url)).blob() : new Blob([data], { type }), file = window.File && new File([blob], name, { type });
  // On iPhones a home-screen app cannot download, but it can share to Files.
  if (matchMedia('(display-mode: standalone)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { return e.name === 'AbortError'; } }
  const href = URL.createObjectURL(blob), a = document.createElement('a'); a.href = href; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 10000); return true;
}

export function setupPhone(g) {
  const small = matchMedia('(max-width: 999px)'), dress = () => {
    const on = small.matches && !g.taskbar.mini, was = isPhone(); document.body.classList.toggle('phone', on);
    if (on && !was) g.renderer.focus(true);                  // the battle first; pages slide up when asked for
    g.renderer.scene.fit?.();
  };
  small.addEventListener('change', dress); dress(); g.phoneLayout = dress;

  /* The black screen on a phone: stay awake, or the system would put the game to sleep. */
  let lock = null;
  g.awake = async (on) => {
    if (app()) { app().black(on); return; }
    if (!on) { lock?.release?.(); lock = null; return; }
    try { lock = await navigator.wakeLock?.request('screen'); } catch { lock = null; }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && g.dark) g.awake(true); g.stayAwake(); });
  /* The same while playing, if the player asked for it in Settings. */
  let day = null; g.stayAwake = async () => {
    if (app()) return; if (!g.s.settings.awake || document.hidden) { day?.release?.(); day = null; return; } if (day && !day.released) return;
    try { day = await navigator.wakeLock?.request('screen'); } catch { day = null; }
  }; g.stayAwake();

  /** Android's back button. Closes whatever is on top; false means there was nothing to close. */
  window.lanternBack = () => {
    if (g.dark) return true;
    const admin = document.getElementById('admin'), film = document.querySelector('.cinema'), box = [...document.querySelectorAll('dialog[open]')].pop();
    if (film) { film.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; }
    if (box) { if (box.dispatchEvent(new Event('cancel', { cancelable: true }))) box.close(); return true; }
    if (admin) { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return true; }
    if (!g.renderer.menuBox.hidden) { g.renderer.menu(false); return true; }
    if (isPhone() && !g.renderer.focused) { g.renderer.focus(true); return true; }
    return false;
  };

  /* Keep a copy of the game on the phone, so it opens without internet. Not on localhost, where files change. */
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !app() && !window.LanternPC && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch(() => {});            // ask the browser not to clear the save when space runs low
}
