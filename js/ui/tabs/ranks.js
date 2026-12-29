/* ranks.js - the leaderboards page, and the question about which name to show there. */
import { h, icon } from '../dom.js';
import { fmt } from '../../core/bignum.js';
import { art } from '../../engine/art.js';
import { personLook } from '../../config/cosmetics.js';
import { dialog } from '../overlay.js';
import { btn } from '../page.js';
import { subnav } from '../subnav.js';
import { BOARDS, cleanName } from '../../online/board.js';

const START = 'Lamplighter';
/** Ask for a name. Joining is a choice, because everyone who plays can see it. */
export function askName(g, done = () => {}) {
  const now = g.s.title.name === START ? '' : g.s.title.name, box = h('input.nameask', { type: 'text', maxlength: '20', placeholder: 'Your name in the game', 'aria-label': 'Your name in the game', value: now, autocomplete: 'off' }), note = h('p.small.bad', { role: 'status' });
  const join = () => { const n = cleanName(box.value); if (!n) { note.textContent = 'Type a name first.'; box.focus(); return false; } g.s.title.name = n; g.s.settings.board = true; g.s.settings.boardAsked = true; g.changed(true); g.cloud.board.send(true).then(done); g.toast(`Welcome to the leaderboards, ${n}`); return true; };
  const d = dialog('Join the leaderboards', h('div', {}, h('p', {}, 'Pick a name that other players will see, together with your floor, power and how your hero looks. Your Google name and email are never shown.'), box, note), [{ label: 'Join', kind: 'go', run: join }, { label: 'Not now', run: () => { g.s.settings.boardAsked = true; g.changed(true); } }]);
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (join()) d?.closeNow?.(); } }); setTimeout(() => box.focus(), 50);
}
function face(line) { const im = h('img', { alt: '' }); try { art.hero(im, line.look || personLook(7, 3, { hat: 'hood', arm: 'sword', el: 'light', color: '#5d6b8c' })); } catch { try { art.hero(im, personLook(7, 3, { hat: 'hood', arm: 'sword', el: 'light', color: '#5d6b8c' })); } catch { /* no picture */ } } return im; }

export default {
  id: 'ranks', label: 'Leaderboards', icon: 'crown',
  mount(root, g) {
    let which = 'floor', turn = 0, at = 0;
    const body = h('div.ranks'), mine = h('div.rankme'), what = h('p.dim'), nav = subnav(Object.entries(BOARDS).map(([k, b]) => [k, b[0], []]), (k) => { which = k; load(); });
    root.append(nav.el, mine, what, body);
    async function load() {
      const B = g.cloud?.board, me = ++turn, [, , show, about] = BOARDS[which]; at = Date.now(); what.textContent = about;
      if (!B) { mine.replaceChildren(); body.replaceChildren(h('p', {}, 'Leaderboards need the online version. Sign in there to compare yourself with others.')); return; }
      const on = g.s.settings.board;
      mine.replaceChildren(h('div', {}, on ? h('b', {}, g.s.title.name) : 'You are not on the leaderboards.', on && h('span.myplace')), h('div.row', {}, on ? btn('Leave', async () => { try { await B.leave(); } catch { g.toast('No connection. Try again later.'); } load(); }, '.slim.quiet') : btn('Join', () => askName(g, load), '.go.slim'), on && btn('Change name', () => askName(g, load), '.slim')));
      if (!body.children.length) body.replaceChildren(h('p.dim', {}, 'Looking everyone up\u2026'));
      let r; try { if (on) await B.send(); r = await B.top(which); } catch (e) { console.warn(e); if (me === turn) body.replaceChildren(h('p', {}, 'The leaderboards cannot be reached right now. Check your internet, then open this page again.')); return; }
      if (me !== turn) return;
      const spot = mine.querySelector('.myplace'); if (spot && r.place) spot.textContent = `Place ${fmt(r.place)}`;
      body.replaceChildren(...(r.list.length ? r.list.map((x, i) => h('div.rankrow', { class: `rankrow${x.uid === g.cloud.me.uid ? ' me' : ''}${i < 3 ? ` top${i + 1}` : ''}` }, h('b.no', {}, i < 3 ? icon('crown', 26) : '', String(i + 1)), face(x), h('div', {}, h('b', {}, x.name), h('span.dim.small', {}, `Level ${fmt(x.level)}`)), h('b.val', {}, show(x[which])))) : [h('p', {}, 'Nobody is here yet. The first place is yours to take.')]));
    }
    return { open() { load(); }, update() { if (Date.now() - at > 125e3) load(); } };
  },
};
