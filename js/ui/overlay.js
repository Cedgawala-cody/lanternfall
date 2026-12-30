/* overlay.js - toasts and dialogs. */
import { h, icon } from './dom.js';
import { fmt, duration } from '../core/bignum.js';

/* Which picture goes with a message that did not bring its own. The first match counts. */
const PICS = [[/did not work|could not|no connection|check your internet|not enough|no longer|not allow|finish the/i, 'bell'], [/^autopilot/i, 'auto'], [/world boss|has fallen|got away/i, 'sword'], [/tower/i, 'tower'], [/title|leaderboard|promoted|season/i, 'crown'], [/guild|crest|war is over/i, 'banner'], [/party|squad|climb/i, 'party'], [/raid|duel|beat|lost to|rival/i, 'sword'],
  [/hatch|pet|egg|grew/i, 'paw'], [/invit|joined|welcome/i, 'mug'], [/treasure|trophy|quest/i, 'chest'], [/gift|market|delivered|bought|tailor|carpenter/i, 'gift'], [/heart|liked|house/i, 'home'], [/water/i, 'fish'], [/layer/i, 'pick'], [/clover|crop|garden/i, 'clover'], [/forged|upgrade|gear|build|dungeon/i, 'gear'], [/shard/i, 'shards'], [/ember/i, 'embers'], [/gems?\b/i, 'gems'], [/enemies|floor/i, 'flag']];
/* Two at a time. The rest wait their turn, and very old news is dropped. */
const LIMIT = 2, queue = [];
const nextUp = () => { const box = document.getElementById('toasts'); while (queue.length && [...box.children].filter((x) => x.said).length < LIMIT) { const q = queue.shift(); toast(q.m, q.o); } };
/** pic: an icon's name, or a finished picture. The same message twice in a row is counted, not repeated. */
export function toast(message, { color, ms = 4500, pic } = {}) {
  const box = document.getElementById('toasts'), said = String(message), same = [...box.children].find((x) => x.said === said);
  if (same) { same.times = (same.times || 1) + 1; same.badge.textContent = `\u00d7${same.times}`; same.badge.hidden = false; clearTimeout(same.off); same.off = setTimeout(() => { same.remove(); nextUp(); }, ms); return; }
  const waiting = queue.find((q) => q.m === said); if (waiting) return;
  if ([...box.children].filter((x) => x.said).length >= LIMIT) { queue.push({ m: said, o: { color, ms: Math.min(ms, 5000), pic } }); if (queue.length > 6) queue.shift(); return; }
  pic ??= PICS.find(([re]) => re.test(said))?.[1] || 'lantern';
  const cut = /^(.{3,44}?)(: |\. |! )(?=\S)(.+)$/s.exec(said), image = typeof pic === 'string' ? (pic === 'lantern' ? h('img', { src: 'assets/app/icon-192.png', alt: '' }) : icon(pic)) : pic, badge = h('i.tn', { hidden: true });
  const el = h('div.toast', { style: { ...(color ? { '--c': color } : {}), '--ms': `${ms}ms` }, onclick: () => { el.remove(); nextUp(); } }, h('span.tp', {}, image), h('div.tt', {}, cut ? [h('b', {}, cut[1] + (cut[2] === '! ' ? '!' : '')), h('span', {}, cut[3])] : h('span', {}, said)), badge);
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
  box.showModal();
  box.closeNow = close;
  return box;
}

export function awaySummary(r) {
  const rows = [
    ['Enemies defeated', fmt(r.kills)], ['Bosses defeated', fmt(r.bosses)], ['Floors gained', r.floors > 0 ? `+${r.floors}` : '0'],
    ['Levels gained', r.levels > 0 ? `+${r.levels}` : '0'], ['Gold earned', fmt(r.gold)], ['Items found', fmt(r.items)],
    ['Legendary or better', fmt(r.legendaries)], ['Gems', `+${fmt(Math.max(0, r.gems))}`],
  ];
  return [h('p.dim', { style: { 'margin-bottom': '14px' } }, `You were away for ${duration(r.seconds)}. The lantern stayed lit.`),
    h('dl.kv', {}, rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))];
}
