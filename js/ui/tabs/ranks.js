/* ranks.js - the leaderboards page, and the question about which name to show there. */
import { ranksTurn } from '../../online/ranks.js';
import { h, icon } from '../dom.js';
import { fmt } from '../../core/bignum.js';
import { art } from '../../engine/art.js';
import { personLook, heroLook } from '../../config/cosmetics.js';
import { dialog } from '../overlay.js';
import { btn } from '../page.js';
import { subnav } from '../subnav.js';
import { nameOf, meet } from '../chat.js';
import { plate } from '../titles.js';
import { BOARDS, cleanName } from '../../online/board.js';
import { nameField } from '../rename.js';

const START = 'Lamplighter';
/** Look again every 15 seconds; after ten minutes without a tap, every three minutes, so a forgotten page costs little. */
const QUICK = 15e3, SLOW = 180e3, FORGOTTEN = 600e3;
/** Ask for a name. Joining is a choice, because everyone who plays can see it. */
export function askName(g, done = () => {}, chat = false) {
  const has = g.s.title.name !== START && !!cleanName(g.s.title.name), f = nameField(g, ''); let busy = false;
  const join = async () => { if (busy) return; busy = true; const ok = has || await f.take(); busy = false; if (!ok) return; d.closeNow(); const n = g.s.title.name; if (chat) { g.changed(true); done(); return; } g.s.settings.board = true; g.s.settings.boardAsked = true; g.changed(true); g.cloud.board.send(true).then(done); g.toast(`Welcome to the leaderboards, ${n}`); };
  const d = dialog(chat ? 'Choose your name' : 'Join the leaderboards', h('div', {}, h('p', {}, chat ? 'Everyone in the chat will see this name and how your hero looks. Your Google name and email are never shown.' : has ? `Other players will see you as ${g.s.title.name}, together with your floor, power and how your hero looks. Your Google name and email are never shown.` : 'Pick a name that other players will see, together with your floor, power and how your hero looks. Your Google name and email are never shown.'), !has && f.box, !has && f.note), [{ label: chat ? 'Use this name' : 'Join', kind: 'go', run: () => { join(); return false; } }, { label: 'Not now', run: () => { if (chat) return; g.s.settings.boardAsked = true; g.changed(true); } }]);
  if (!has) { f.box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); join(); } }); setTimeout(() => f.box.focus(), 50); }
}
/** The last step of making an account: a name. There is no way around it, because chat, town and leaderboards all use it. */
export function newPlayer(g) {
  const f = nameField(g, ''), join = h('input', { type: 'checkbox', checked: true }), im = h('img', { alt: '' }); art.hero(im, heroLook(g.s, g.sim.st.cls)); let busy = false;
  const start = async () => { if (busy) return; if (f.name === START) { f.say('Choose a name of your own.'); f.box.focus(); return; } busy = true; const ok = await f.take(); busy = false; if (!ok) return; d.closeNow(); g.s.settings.board = join.checked; g.s.settings.boardAsked = true; g.changed(true); g.cloud.board.send(true); g.cloud.talk?.be(true); g.cloud.push(); g.toast(`Welcome to Lanternfall, ${g.s.title.name}`); };
  const d = dialog('Create your account', h('div.newplayer', {}, im, h('div', {}, h('p', {}, 'Choose a name. Other players see it in the chat, in town and on the leaderboards, and nobody else can have the same one. Better not your real name. This first one is free, changing it later costs Lumens.'), f.box, f.note, !g.cloud.owner && h('label.check', {}, join, 'Show me on the leaderboards'))), [{ label: 'Start playing', kind: 'go', run: () => { start(); return false; } }], { locked: true });
  f.box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); start(); } }); setTimeout(() => f.box.focus(), 50);
}
function face(line) { const im = h('img', { alt: '' }); try { art.hero(im, line.look || personLook(7, 3, { hat: 'hood', arm: 'sword', el: 'light', color: '#5d6b8c' })); } catch { try { art.hero(im, personLook(7, 3, { hat: 'hood', arm: 'sword', el: 'light', color: '#5d6b8c' })); } catch { /* no picture */ } } return im; }

export default {
  id: 'ranks', label: 'Leaderboards', icon: 'crown',
  mount(root, g) {
    let which = 'floor', turn = 0, at = 0, touched = Date.now(), head = '', rows = new Map();
    const body = h('div.ranks'), mine = h('div.rankme'), what = h('p.dim'), nav = subnav(Object.entries(BOARDS).map(([k, b]) => [k, b[0], []]), (k) => { which = k; load(); });
    root.append(nav.el, mine, what, body); root.addEventListener('pointerdown', () => { touched = Date.now(); });
    async function load() {
      const B = g.cloud?.board, me = ++turn, [, , show, about] = BOARDS[which]; at = Date.now(); what.textContent = about;
      if (!B) { head = ''; mine.replaceChildren(); body.replaceChildren(h('p', {}, 'Leaderboards need the online version. Sign in there to compare yourself with others.')); return; }
      const boss = !!g.cloud.owner, on = !boss && g.s.settings.board, now = `${on}|${g.s.title.name}`;
      if (now !== head) { head = now; mine.replaceChildren(h('div', {}, on ? h('b', {}, g.s.title.name) : boss ? 'The admin account is not ranked.' : 'You are not on the leaderboards.', on && h('span.myplace')), h('div.row', {}, on ? btn('Leave', async () => { try { await B.leave(); } catch { g.toast('No connection. Try again later.'); } load(); }, '.slim.quiet') : !boss && btn('Join', () => askName(g, load), '.go.slim'), on && btn('Change name', () => askName(g, load), '.slim'))); }
      if (!body.children.length) body.replaceChildren(h('p.dim', {}, 'Looking everyone up\u2026'));
      let r; try { if (on) await B.send(true); r = B.live(which, await B.top(which)); } catch (e) { console.warn(e); if (me !== turn) return; if (rows.size) what.textContent = `${about} No connection right now, so this is the last list.`; else body.replaceChildren(h('p', {}, 'The leaderboards cannot be reached right now. Check your internet, then open this page again.')); return; }
      if (me !== turn) return;
      const spot = mine.querySelector('.myplace'); if (spot && r.place) spot.textContent = `Place ${fmt(r.place)}`;
      const next = new Map(), row = (x, i) => {
        const key = JSON.stringify([which, i, x, ranksTurn()]), el = rows.get(key) || h('button', { type: 'button', title: `Look at ${x.name}`, onclick: () => meet(g, x), class: `rankrow${x.uid === g.cloud.me.uid ? ' me' : ''}${i < 3 ? ` top${i + 1}` : ''}` }, h('b.no', {}, i < 3 ? icon('crown', 26) : '', String(i + 1)), face(x), h('div', {}, x.me?.title && plate(x.me.title), nameOf(x, 'b', i + 1), h('span.dim.small', {}, `Level ${fmt(x.level)}`)), h('b.val', {}, show(x[which])));
        next.set(key, el); return el;
      };
      const els = r.list.map(row); rows = next;
      if (els.length !== body.children.length || els.some((e, i) => body.children[i] !== e)) body.replaceChildren(...(els.length ? els : [h('p', {}, 'Nobody is here yet. The first place is yours to take.')]));
    }
    return { open() { touched = Date.now(); load(); }, update() { if (!g.dark && !document.hidden && Date.now() - at > (Date.now() - touched > FORGOTTEN ? SLOW : QUICK)) load(); } };
  },
};
