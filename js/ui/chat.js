/* chat.js - the chat box in the corner, and the banner that crosses the battle for an announcement. */
import { h, text, show, icon } from './dom.js';
import { art } from '../engine/art.js';
import { fmt, D } from '../core/bignum.js';
import { personLook } from '../config/cosmetics.js';
import { PLACES } from '../config/people.js';
import { dialog } from './overlay.js';
import { paintName } from './paint.js';
import { askName } from './tabs/ranks.js';
import { LONGEST } from '../online/talk.js';

const PLAIN = personLook(7, 3, { hat: 'hood', arm: 'sword', el: 'light', color: '#5d6b8c' }), HUES = ['#8fd3ff', '#ffb38a', '#a8e08a', '#e0a8ff', '#ffd880', '#8ff0dc', '#ff9db4', '#b8c0ff'];
export function face(look, cls = '') { const im = h(`img${cls}`, { alt: '' }); try { art.hero(im, look || PLAIN); } catch { try { art.hero(im, PLAIN); } catch { /* no picture */ } } return im; }
export const nameOf = (p, tag = 'b') => { const el = h(`${tag}.who`, {}, p.name); if (p.paint) paintName(el, p.paint); else el.style.color = p.owner ? 'var(--gold)' : HUES[[...p.uid].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length]; return el; };
const clock = (at) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** What you can do with somebody you met. */
export function meet(g, p, message = null) {
  const talk = g.cloud.talk, own = p.uid === g.cloud.me.uid, boss = g.cloud.owner, here = talk.here[p.uid], again = (t) => g.toast(t), fail = () => g.toast('That did not work. Check your internet.');
  if (own && !message) return;
  const facts = here ? `Level ${fmt(D(here.level))}, deepest floor ${fmt(D(here.floor))}. ${here.place ? `At: ${PLACES[here.place].name}.` : 'Climbing the stairs.'}` : own ? 'This is you.' : 'Not here right now.';
  dialog(p.name, h('div.meetcard', {}, face(here?.look || p.look), h('div', {}, nameOf(here || p, 'h3'), here?.title && h('p', { style: here.tc ? { color: here.tc } : {} }, here.title), h('p.dim', {}, facts), message && h('p.says', {}, message.text))), [
    { label: 'Close' }, !own && here && { label: 'Wave', run: () => { talk.wave(p.name); again(`You waved at ${p.name}`); } },
    message && (own || boss) && { label: 'Delete message', kind: 'danger', run: () => { talk.unsay(message.key).catch(fail); } },
    !own && { label: talk.hides(p.uid) ? 'Show their messages' : 'Hide this player', run: () => { const on = !talk.hides(p.uid); talk.hide(p.uid, on); again(on ? `You no longer see what ${p.name} writes` : `You see ${p.name} again`); } },
    !own && boss && { label: 'Mute for everyone', kind: 'danger', run: () => { talk.mute(p.uid, true).then(() => again(`${p.name} can no longer write. Undo it with /unmute ${p.uid}`), fail); } },
  ].filter(Boolean));
}

export function setupChat(g, talk) {
  const badge = h('span.dot', { hidden: true }), btn = h('button.chatbtn', { type: 'button', 'aria-label': 'Open chat', 'aria-expanded': 'false', onclick: () => toggle() }, h('span.chatglyph'), badge);
  const count = h('span.dim.small'), log = h('div.chatlog', { role: 'log', 'aria-label': 'Messages', tabindex: '0' }), note = h('p.chatnote.small', { role: 'status' }), box = h('input', { type: 'text', maxlength: String(LONGEST), placeholder: 'Say something', 'aria-label': 'Message', autocomplete: 'off', enterkeyhint: 'send' });
  const form = h('form.chatform', { onsubmit: (e) => { e.preventDefault(); send(); } }, box, h('button.btn.go.slim', { type: 'submit' }, 'Send'));
  const panel = h('section.chatbox', { hidden: true, 'aria-label': 'Chat with everyone' }, h('header.row.spread', {}, h('div', {}, h('b', {}, 'Everyone '), count), h('button.btn.slim.quiet', { type: 'button', onclick: () => toggle(false) }, 'Close')), log, note, form);
  document.body.append(btn, panel); let isOpen = false, unread = 0, timer = 0;
  const say = (t, ms = 5000) => { text(note, t); clearTimeout(timer); if (ms) timer = setTimeout(() => text(note, ''), ms); };
  const row = (m) => { const b = h('button.chatname', { type: 'button', onclick: () => meet(g, m, m) }, nameOf(m)); return h(`div.chatrow${m.news ? '.isnews' : ''}`, {}, face(m.look, '.chatface'), h('div', {}, h('div.chattop', {}, b, m.owner && icon('crown', 16), h('span.dim', {}, clock(m.at))), h('p', {}, m.text))); };
  function draw() {
    if (!isOpen) return; const low = log.scrollHeight - log.scrollTop - log.clientHeight < 60, list = talk.list.filter((m) => !talk.hides(m.uid));
    log.replaceChildren(...(list.length ? list.map(row) : [h('p.dim', {}, 'Nobody has said anything today. Be the first.')])); if (low) log.scrollTop = log.scrollHeight;
  }
  function heads() { const n = Object.keys(talk.here).length; text(count, !talk.online ? 'Connecting\u2026' : n ? `${n} online` : ''); }
  function toggle(on = !isOpen) {
    isOpen = on; show(panel, on); btn.hidden = on; btn.setAttribute('aria-expanded', String(on)); talk.looking = on; talk.watch();
    if (on) { unread = 0; show(badge, false); draw(); heads(); log.scrollTop = log.scrollHeight; if (matchMedia('(pointer: fine)').matches) box.focus(); if (!talk.list.length) say('Be kind, and keep your real name, address and passwords to yourself.', 12000); } else if (document.activeElement === document.body) btn.focus();
  }
  async function send() {
    const t = box.value; if (!t.trim()) return; box.value = '';
    const r = await talk.say(t); if (r === 'ok') { log.scrollTop = log.scrollHeight; return; }
    if (!box.value) box.value = t;
    if (r === 'name') askName(g, () => { talk.be(true); send(); }, true);
    else say({ slow: 'One moment, that was quick. Try again.', offline: 'No connection right now.', refused: 'That was not sent. You may have been muted, or your connection dropped.' }[r] || '');
  }
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); toggle(false); } });
  g.bus.on('chat', (m) => { if (m && !isOpen) { unread++; show(badge, true); text(badge, unread > 99 ? '99+' : unread); } draw(); }); g.bus.on('here', heads);

  /* ---------- Announcements ---------- */
  const queue = []; let up = null;
  function next() {
    if (up || !queue.length) return; if (g.dark || document.hidden || document.querySelector('.cinema, .newplayer')) { setTimeout(next, 3000); return; }
    const n = queue.shift(); up = banner(n, g.s.settings.reducedMotion); document.getElementById('arena-scene').append(up.el); up.start(); n.seen(); g.chimes.play('prestige'); setTimeout(() => { up.el.classList.add('leave'); setTimeout(() => { up.el.remove(); up = null; next(); }, 450); }, up.ms);
  }
  g.bus.on('news', (n) => { queue.push(n); next(); });
}

/** The strip from side to side: a picture in its frame, the name in its colours, then the words. */
export function banner(n, still = false) {
  const words = h('span.newstext', {}, nameOf(n, 'b'), h('b.newscolon', {}, ': '), h('span', {}, n.text)), lane = h('div.newslane', {}, words), el = h('div.newsbar', { role: 'alert' }, h('div.newsstrip', {}, lane), h('div.newsface', {}, face(n.look)));
  const out = { el, ms: Math.max(10e3, 5000 + n.text.length * 110), start() { const over = words.offsetWidth - lane.clientWidth; if (over > 0) { if (still) { el.classList.add('wrap'); return; } const sec = Math.max(8, (words.offsetWidth + lane.clientWidth) / 110); words.style.setProperty('--run', `${lane.clientWidth}px`); words.style.setProperty('--sec', `${sec}s`); el.classList.add('run'); out.ms = sec * 1000 + 300; } } };
  if (n.paint?.list.length) { el.style.setProperty('--edge', n.paint.list[0]); el.style.setProperty('--edge2', n.paint.list.at(-1)); }
  return out;
}
