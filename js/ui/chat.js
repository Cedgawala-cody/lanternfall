/* chat.js - the chat box in the corner, and the banner that crosses the battle for an announcement. */
import { h, text, show, icon } from './dom.js';
import { art } from '../engine/art.js';
import { fmt, D } from '../core/bignum.js';
import { personLook } from '../config/cosmetics.js';
import { PLACES } from '../config/people.js';
import { dialog } from './overlay.js';
import { paintName } from './paint.js';
import { plates } from './titles.js';
import { gradeTier } from './fancy.js';
import { ELEMENTS, GACHA_TIERS, rarity } from '../config/balance.js';
import { info } from '../config/collect.js';
import { gradeOf } from '../engine/items.js';
import { seatOf } from '../engine/beast.js';
import { steedSeat as seat } from './scene.js';
import { heroInfo } from '../features/heroes.js';
import { petInfo, petArt } from '../features/pets.js';
import { invite } from './squadpage.js';
import { askName } from './tabs/ranks.js';
import { LONGEST } from '../online/talk.js';
import { ROLES, roleOf, setRole } from '../online/staff.js';

const PLAIN = personLook(7, 3, { hat: 'hood', arm: 'sword', el: 'light', color: '#5d6b8c' }), HUES = ['#8fd3ff', '#ffb38a', '#a8e08a', '#e0a8ff', '#ffd880', '#8ff0dc', '#ff9db4', '#b8c0ff'];
export function face(look, cls = '', gear = 0) { const im = h(`img${cls}`, { alt: '' }); try { art.hero(im, look || PLAIN, gradeTier(gear), Math.floor(gear)); } catch { try { art.hero(im, PLAIN); } catch { /* no picture */ } } return im; }
export const nameOf = (p, tag = 'b') => { const el = h(`${tag}.who`, {}, p.name); if (p.paint) paintName(el, p.paint); else el.style.color = p.owner ? 'var(--gold)' : HUES[[...p.uid].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length]; return el; };
/** The sign of the people who look after the game. Nothing for everybody else. */
export const badge = (uid) => { const r = roleOf(uid); return r ? h(`span.staff.${r}`, { title: ROLES[r][1] }, ROLES[r][0]) : null; };
const clock = (at) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Everything there is to see of a player. p needs name, uid, look; me is their public profile, when we have it. */
export function profile(p) {
  const m = p.me, fig = h('div.pfig'), hero = face(p.look, '.pfhero', p.gear), rows = [];
  if (m?.mount || m?.ride) { const im = h('img.pfride', { alt: '' }); if (m.mount) art.mount(im, m.mount.id); else art.pet(im, petArt(m.ride), true); fig.append(im); fig.classList.add('up'); fig.style.setProperty('--sit', String(m.mount ? m.mount.sit || seat(m.mount.id) : seatOf(petInfo(m.ride).body))); if (!m.mount) fig.classList.add('onpet'); }
  fig.append(hero); if (m?.pal) fig.append(art.pet(h('img.pfpet', { alt: '' }), petArt(m.pal)));
  const kv = (k, v) => { if (v) rows.push(h('dt', {}, k), h('dd', {}, v)); }, n = (x) => fmt(D(x));
  if (p.level !== undefined) kv('Level', n(p.level)); if (p.floor !== undefined) kv('Deepest floor', n(p.floor));
  if (m) {
    const gr = gradeOf(m.score); kv('Power', fmt(D(10).pow(m.power))); kv('Class', m.cls && h('span', { style: { color: ELEMENTS[m.cls.el].color } }, m.cls.name)); kv('Gear', m.gear.length && h('b', { style: { color: gr.color } }, gr.text)); kv('Tower', m.deeds.tower && `Floor ${n(m.deeds.tower)}`); kv('Ascensions', m.deeds.ascensions && n(m.deeds.ascensions)); kv('Transcensions', m.deeds.transcensions && n(m.deeds.transcensions));
    kv('Enemies defeated', n(m.deeds.kills)); kv('Bosses defeated', n(m.deeds.bosses)); kv('Mount', m.mount?.name); kv('Pet', m.pal && petInfo(m.pal).name); kv('Time played', m.deeds.hours && `${n(m.deeds.hours)} hours`);
  }
  const small = (title, items) => items.length > 0 && h('section', {}, h('h4', {}, title), h('div.pficons', {}, items)), F = m?.found;
  return h('div.profile', {}, h('div.pfside', {}, badge(p.uid), m?.title && plates([m.title, ...(m.more || [])]), fig, nameOf(p, 'h3'), m?.guild && h('div.pfguild', {}, art.apply(h('img', { alt: '' }), 'crest', m.guild.emblem, { color: m.guild.color }), h('span', {}, m.guild.name, h('span.dim.small', {}, ` level ${n(m.guild.level)}`)))),
    h('div.pfmain', {}, h('dl.kv', {}, rows),
      m && small('Squad', m.line.map((id) => { const d = heroInfo(id); return h('span', { title: `${d.name}, ${d.stars} stars` }, art.bust(h('img', { alt: d.name }), d)); })),
      m && small('Relics and companions', [...m.relics.map((id) => ['relics', id]), ...m.companions.map((id) => ['companions', id])].map(([b, id]) => { const d = info(b, id); return h('span', { title: d.name, style: { '--c': GACHA_TIERS[d.tier].color } }, art.own(h('img', { alt: d.name }), b, id)); })),
      m?.gear.length ? h('section', {}, h('h4', {}, 'Wearing'), h('ul.pfgear', {}, m.gear.map((e) => { const gr = gradeOf(e.score); return h('li', {}, h('span', { style: { color: rarity(e.rar).color } }, e.name), h('b', { style: { color: gr.color } }, gr.text)); }))) : null,
      F && h('p.dim.small', {}, `Collected: ${n(F.heroes)} heroes, ${n(F.pets)} pets, ${n(F.mounts)} mounts, ${n(F.relics)} relics, ${n(F.companions)} companions.`)));
}

/** A player's profile, and what you can do with them. */
export function meet(g, p, message = null) {
  const talk = g.cloud.talk, own = p.uid === g.cloud.me.uid, boss = g.cloud.owner, here = talk?.here[p.uid], again = (t) => g.toast(t), fail = () => g.toast('That did not work. Check your internet.');
  const best = here || p, body = h('div', {}, profile(best)), where = h('p.dim', {}, here ? (here.place ? `Here now, at: ${PLACES[here.place].name}.` : here.me?.h ? 'Here now, inside a house.' : 'Here now, climbing the stairs.') : own ? 'This is you, as others see you.' : 'Not here right now.');
  if (!best.me) g.cloud.board?.one(p.uid).then((x) => { if (x && body.isConnected) body.replaceChildren(profile({ ...x, name: p.name, paint: p.paint || x.paint, owner: p.owner })); }).catch(() => {});
  /* The owner gives and takes the signs right here. */
  const signs = () => { const box = h('div.row.gap.giverole', {}, h('span', {}, 'Chat sign')), now = roleOf(p.uid); for (const [r, t] of [['', 'None'], ['mod', 'Moderator'], ['support', 'Support']]) box.append(h('button.btn.slim', { type: 'button', 'aria-pressed': String(now === r), onclick: () => { setRole(g.cloud.live, p.uid, r).then(() => { d.closeNow(); again(r ? `${p.name} has the ${t} sign now` : `${p.name} has no sign any more`); }, fail); } }, t)); return box; };
  const d = dialog('', [h('div.meetcard', {}, message && h('p.says', {}, message.text), body, where, !own && boss && talk && signs())], [
    { label: 'Close' }, !own && g.cloud.hub && { label: 'Visit house', run: () => { g.house.visit({ ...best, uid: p.uid, name: p.name }); } }, !own && here && { label: 'Wave', run: () => { talk.wave(p.name); again(`You waved at ${p.name}`); } },
    !own && here && g.cloud.squad && !g.cloud.squad.has(p.uid) && { label: 'Invite to squad', kind: 'go', run: () => { invite(g, best); } },
    message && (own || boss) && { label: 'Delete message', kind: 'danger', run: () => { talk.unsay(message.key).catch(fail); } },
    !own && talk && { label: talk.hides(p.uid) ? 'Show their messages' : 'Hide this player', run: () => { const on = !talk.hides(p.uid); talk.hide(p.uid, on); again(on ? `You no longer see what ${p.name} writes` : `You see ${p.name} again`); } },
    !own && boss && talk && { label: 'Mute for everyone', kind: 'danger', run: () => { talk.mute(p.uid, true).then(() => again(`${p.name} can no longer write. Undo it with /unmute ${p.uid}`), fail); } },
  ].filter(Boolean)); d.setAttribute('aria-label', p.name); d.classList.add('wide'); d.scrollTop = 0;
}

export function setupChat(g, talk) {
  const unseen = h('span.dot', { hidden: true }), btn = h('button.chatbtn', { type: 'button', 'aria-label': 'Open chat', 'aria-expanded': 'false', onclick: () => toggle() }, h('span.chatglyph'), unseen);
  const count = h('span.dim.small'), log = h('div.chatlog', { role: 'log', 'aria-label': 'Messages', tabindex: '0' }), note = h('p.chatnote.small', { role: 'status' }), box = h('input', { type: 'text', maxlength: String(LONGEST), placeholder: 'Say something', 'aria-label': 'Message', autocomplete: 'off', enterkeyhint: 'send' });
  const form = h('form.chatform', { onsubmit: (e) => { e.preventDefault(); send(); } }, box, h('button.btn.go.slim', { type: 'submit' }, 'Send'));
  const panel = h('section.chatbox', { hidden: true, 'aria-label': 'Chat with everyone' }, h('header.row.spread', {}, h('div', {}, h('b', {}, 'Everyone '), count), h('button.btn.slim.quiet', { type: 'button', onclick: () => toggle(false) }, 'Close')), log, note, form);
  (document.querySelector('.topright') || document.body).prepend(btn); document.body.append(panel); let isOpen = false, unread = 0, timer = 0;
  const say = (t, ms = 5000) => { text(note, t); clearTimeout(timer); if (ms) timer = setTimeout(() => text(note, ''), ms); };
  const row = (m) => { const b = h('button.chatname', { type: 'button', onclick: () => meet(g, m, m) }, nameOf(m)); return h(`div.chatrow${m.news ? '.isnews' : ''}`, {}, face(m.look, '.chatface', m.gear), h('div', {}, h('div.chattop', {}, badge(m.uid), b, h('span.dim', {}, clock(m.at))), h('p', {}, m.text))); };
  function draw() {
    if (!isOpen) return; const low = log.scrollHeight - log.scrollTop - log.clientHeight < 60, list = talk.list.filter((m) => !talk.hides(m.uid));
    log.replaceChildren(...(list.length ? list.map(row) : [h('p.dim', {}, 'Nobody has said anything today. Be the first.')])); if (low) log.scrollTop = log.scrollHeight;
  }
  function heads() { const n = Object.keys(talk.here).length; text(count, !talk.online ? 'Connecting\u2026' : n ? `${n} online` : ''); }
  function toggle(on = !isOpen) {
    isOpen = on; show(panel, on); btn.setAttribute('aria-expanded', String(on)); talk.looking = on; talk.watch();
    if (on) { unread = 0; show(unseen, false); draw(); heads(); log.scrollTop = log.scrollHeight; if (matchMedia('(pointer: fine)').matches) box.focus(); if (!talk.list.length) say('Be kind, and keep your real name, address and passwords to yourself.', 12000); } else if (document.activeElement === document.body) btn.focus();
  }
  async function send() {
    const t = box.value; if (!t.trim()) return; box.value = '';
    const r = await talk.say(t); if (r === 'ok') { log.scrollTop = log.scrollHeight; return; }
    if (!box.value) box.value = t;
    if (r === 'name') askName(g, () => { talk.be(true); send(); }, true);
    else say({ slow: 'One moment, that was quick. Try again.', offline: 'No connection right now.', refused: 'That was not sent. You may have been muted, or your connection dropped.' }[r] || '');
  }
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); toggle(false); } });
  g.bus.on('chat', (m) => { if (m && !isOpen) { unread++; show(unseen, true); text(unseen, unread > 99 ? '99+' : unread); } draw(); }); g.bus.on('here', heads);

  /* ---------- Announcements ---------- */
  const queue = []; let up = null;
  function next() {
    while (queue.length && Date.now() > queue[0].until) queue.shift();
    if (up || !queue.length) return; if (g.dark || document.hidden || document.querySelector('.cinema, .newplayer')) { setTimeout(next, 3000); return; }
    const n = queue.shift(); const now = up = banner(n); (g.mode?.el || document.getElementById('arena-scene')).append(up.el); up.start(); g.chimes.play('prestige'); setTimeout(() => { now.el.classList.add('leave'); setTimeout(() => { now.el.remove(); up = null; next(); }, 450); }, now.ms);
  }
  g.bus.on('news', (n) => { queue.push(n); next(); });
}

/** The strip from side to side: a picture in its frame, the name in its colours, then the words. */
export function banner(n) {
  const words = h('span.newstext', {}, nameOf(n, 'b'), h('b.newscolon', {}, ': '), h('span', {}, n.text)), lane = h('div.newslane', {}, words), el = h('div.newsbar', { role: 'alert' }, h('div.newsstrip', {}, h(`div.newsface${n.icon ? '.newsicon' : ''}`, {}, n.icon ? icon(n.icon) : face(n.look, '', n.gear)), lane));
  const out = { el, ms: Math.min(5000, 4000 + n.text.length * 12), start() { if (words.offsetWidth - lane.clientWidth > 1) el.classList.add('wrap'); } };           // long ones break into lines, so all of it can be read at once
  if (n.paint?.list.length) { el.style.setProperty('--edge', n.paint.list[0]); el.style.setProperty('--edge2', n.paint.list.at(-1)); }
  return out;
}
