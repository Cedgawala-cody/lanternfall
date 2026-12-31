/* press.js - Autopilot+ uses the screen for you: opens pages, sets switches, and presses the buttons that features/buttons.js
   names. It presses what you could press yourself and nothing else. Buttons that spend or cannot be taken back are only shown. */
import { openWallet } from './wallet.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms)), plain = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u2018\u2019']/g, '').replace(/[^a-z0-9+ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const seen = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
/** The visible button whose words begin with, or else hold, the label. */
function search(box, label) {
  const k = plain(label), l = [...(box?.querySelectorAll('button, a.menuitem, a.btn') || [])].filter((b) => seen(b) && !b.closest('.plog, .pchips, .pform, .toast, [data-owner]')), say = (b) => plain(b.textContent || b.getAttribute('aria-label') || '');
  return l.find((b) => say(b) === k) || l.find((b) => say(b).startsWith(k)) || l.find((b) => plain(b.getAttribute('aria-label') || b.title || '').startsWith(k)) || (k.length > 3 && l.find((b) => say(b).includes(k))) || null;
}
function glow(el, ms) { el.scrollIntoView({ block: 'center', inline: 'nearest' }); el.classList.add('pointed'); setTimeout(() => el.classList.remove('pointed'), ms); }
/** One place and one button. Returns what went wrong, if anything did. */
async function visit(g, w) {
  const R = g.renderer;
  if (w.page === 'hide') { R.focus(true); return ''; } if (w.page === 'pages') { R.focus(false); return ''; } if (w.page === 'purse') { openWallet(g); return ''; }
  if (w.page === 'chat') { const b = document.querySelector('.chatbtn'); if (!b || b.hidden || g.s.settings.chatShow === false) return 'The chat is not here. It needs you to be signed in, and \u201cShow the chat\u201d has to be on under Settings, Online.'; if (b.getAttribute('aria-expanded') !== 'true') b.click(); return ''; }
  let box = document.body; if (w.page === 'menu') { R.menu(true); box = R.menuBox; }
  else if (w.page) { const t = R.tabs[w.page]; if (!t || (t.def.when && !t.def.when(g))) return 'That page is not open to us yet.'; R.open(w.page, false, w.page === 'guild' && w.part === 'war' ? 'war' : null); box = t.page; if (w.part) box.querySelector(`[data-sub="${w.part}"]`)?.click(); t.view?.update?.(); }
  if (!w.press) return ''; let b = null; for (let i = 0; i < 8 && !b; i++) { await wait(i ? 180 : 60); b = search(box, w.press); }
  if (!b) { const back = [...box.querySelectorAll('button')].find((x) => seen(x) && /^Back to (?:the|all)\b/.test(x.textContent)); if (back) { back.click(); for (let i = 0; i < 5 && !b; i++) { await wait(200); b = search(box, w.press); } } }          // a form was still open there
  /* While Autopilot does a job itself, the button for it is put away. The player asked for it now, so it still counts. */
  if (!b && box !== document.body && w.page !== 'menu' && !w.point) { const put = [...box.querySelectorAll('button[class*="no-"], [class*="no-"] button')].find((x) => plain(x.textContent).startsWith(plain(w.press)) && !x.closest('[hidden], .sub-off')); if (put) { if (put.disabled) return `\u201c${w.press}\u201d has nothing to do right now. I keep up with it by myself.`; put.click(); return ''; } }
  if (!b) { if (w.page === 'menu') R.menu(false); return `There is no \u201c${w.press}\u201d button ${w.page ? 'there' : 'on the screen'} right now${w.page ? ', so there is nothing for it to do' : ''}.`; }
  if (w.point) { glow(b, 5000); return b.disabled ? `\u201c${w.press}\u201d is grey right now, so there is nothing it could do.` : ''; }
  if (b.disabled) { glow(b, 2600); return `\u201c${w.press}\u201d is grey right now, so there is nothing for it to do.`; }
  if (w.page !== 'menu') { glow(b, 700); await wait(g.s.settings.reducedMotion ? 60 : 380); } if (!b.isConnected) b = search(box, w.press); b?.click(); if (w.page === 'menu') R.menu(false); return '';
}
/** What the pilot answered may ask for a switch, a pause or something on the screen. */
export async function carryOut(g, x, tell) {
  if (!x || typeof x !== 'object') return;
  if (x.set) { const o = g.s.settings; for (const [k, v] of Object.entries(x.set)) if (Object.hasOwn(o, k)) o[k] = v; g.applySettings(); if ('music' in x.set) g.music.sync(); if (x.set.webArt) g.library.start(); if (x.set.sound) g.chimes.play('rare'); g.renderer.tabs.settings.view?.open?.(); g.changed(true); }
  if (x.pause !== undefined) { g.s.paused = x.pause; g.changed(true); g.renderer.frame(performance.now(), true); }
  if (x.screen) for (const w of [x.screen].flat()) { if (g.dark || g.mode?.el) return; const bad = await visit(g, w); if (bad) { tell(bad); g.toast(bad, { pic: 'auto' }); } if (Array.isArray(x.screen)) await wait(900); }
}
