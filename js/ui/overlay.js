/* overlay.js - toasts and dialogs. */
import { h, icon } from './dom.js';

/* Which picture goes with a message that did not bring its own. The first match counts. */
const PICS = [[/did not work|could not|no connection|check your internet|not enough|no longer|not allow|finish the/i, 'bell'], [/^autopilot/i, 'auto'], [/world boss|has fallen|got away/i, 'sword'], [/tower/i, 'tower'], [/title|leaderboard|promoted|season/i, 'crown'], [/guild|crest|war is over/i, 'banner'], [/party|squad|climb/i, 'party'], [/raid|duel|beat|lost to|rival/i, 'sword'],
  [/hatch|pet|egg|grew/i, 'paw'], [/invit|joined|welcome/i, 'mug'], [/treasure|trophy|quest/i, 'chest'], [/gift|market|delivered|bought|tailor|carpenter/i, 'gift'], [/heart|liked|house/i, 'home'], [/water/i, 'fish'], [/layer/i, 'pick'], [/clover|crop|garden/i, 'clover'], [/forged|upgrade|gear|build|dungeon/i, 'gear'], [/shard/i, 'shards'], [/ember/i, 'embers'], [/gems?\b/i, 'gems'], [/enemies|floor/i, 'flag']];
/* Two at a time. The rest wait their turn, and very old news is dropped. */
const queue = [], most = () => rules().toastMax || 2;
/* Every message that comes by itself has a kind, and each kind can be switched off in Settings. Answers to a click have none and always show. */
let rules = () => ({}), outside = null;
export const KINDS = { fight: 'nFight', progress: 'nProgress', pilot: 'nPilot', players: 'nPlayers', world: 'nWorld', story: 'nStory' };
export const TIMES = { short: 0.6, normal: 1, long: 1.8 };
export function tuneToasts(settings, tellOutside) { rules = settings; outside = tellOutside; }
export const wants = (kind) => { const o = rules(); return !kind || (o.notices !== false && o[KINDS[kind]] !== false); };
const nextUp = () => { const box = document.getElementById('toasts'); while (queue.length && [...box.children].filter((x) => x.said).length < most()) { const q = queue.shift(); toast(q.m, q.o); } };
/** pic: an icon's name, or a finished picture. The same message twice in a row is counted, not repeated. */
export function toast(message, { color, ms = 4500, pic, kind, again, run } = {}) {
  if (!wants(kind)) return; if (kind && document.hidden && !again) outside?.(kind, String(message)); if (!again) ms *= TIMES[rules().toastTime] || 1;
  const box = document.getElementById('toasts'), said = String(message), same = [...box.children].find((x) => x.said === said);
  if (same) { same.times = (same.times || 1) + 1; same.badge.textContent = `\u00d7${same.times}`; same.badge.hidden = false; clearTimeout(same.off); same.off = setTimeout(() => { same.remove(); nextUp(); }, ms); return; }
  const waiting = queue.find((q) => q.m === said); if (waiting) return;
  if ([...box.children].filter((x) => x.said).length >= most()) { queue.push({ m: said, o: { color, ms: run ? ms : Math.min(ms, 9000), pic, kind, run, again: true } }); if (queue.length > 6) queue.shift(); return; }
  pic ??= PICS.find(([re]) => re.test(said))?.[1] || 'lantern';
  const cut = /^(.{3,44}?)(: |\. |! )(?=\S)(.+)$/s.exec(said), image = typeof pic === 'string' ? (pic === 'lantern' ? h('img', { src: 'assets/app/icon-192.png', alt: '' }) : icon(pic)) : pic, badge = h('i.tn', { hidden: true });
  const el = h('div.toast', { style: { ...(color ? { '--c': color } : {}), '--ms': `${ms}ms` }, onclick: () => { el.remove(); nextUp(); run?.(); } }, h('span.tp', {}, image), h('div.tt', {}, cut ? [h('b', {}, cut[1] + (cut[2] === '! ' ? '!' : '')), h('span', {}, cut[3])] : h('span', {}, said)), badge);
  el.said = said; el.badge = badge; box.append(el);
  el.off = setTimeout(() => { el.remove(); nextUp(); }, ms);
}

/** buttons: [{ label, kind, run }]. A button closes the dialog unless run returns false. */
export function dialog(title, body, buttons = [{ label: 'Close', kind: 'go' }], { locked = false } = {}) {
  const box = h('dialog', { 'aria-label': title });
  const close = () => { box.close(); box.remove(); };
  box.append(h('h2', {}, title), ...[].concat(body), h('div.foot', {}, buttons.map((b) =>
    h('button.btn' + (b.kind ? '.' + b.kind : ''), { type: 'button', onclick: () => { if (b.run?.() !== false) close(); } }, b.label))));
  box.addEventListener('cancel', (e) => { e.preventDefault(); if (!locked) close(); });
  document.body.append(box);
  box.showModal(); box.scrollTop = 0;
  box.closeNow = close;
  return box;
}
