/* squadpage.js - the online squad: who is in it, what it gives, invitations. Shown as a part of the Town page. */
import { h, text } from './dom.js';
import { fmt, D } from '../core/bignum.js';
import { dialog } from './overlay.js';
import { face, nameOf, meet } from './chat.js';
import { plate } from './titles.js';
import { SQUAD } from '../online/squad.js';

export async function invite(g, p) {
  const r = await g.cloud.squad.invite(p.uid);
  g.toast({ ok: `Invitation sent to ${p.name}`, here: `${p.name} is already in your squad`, full: 'Your squad is full: four players is the most', again: `${p.name} already has an invitation from you`, failed: 'That did not work. Check your internet.' }[r]);
}
const accept = async (g, x) => { g.toast((await g.cloud.squad.accept(x.id)) ? `You climb with ${x.name} now` : 'That squad is full or gone'); };
export function watchInvites(g) {
  g.bus.on('squadInvite', (x) => {
    if (!g.s.settings.invites) { g.cloud.squad.decline(x.id); return; }
    if (g.dark || document.hidden || document.querySelector('dialog[open], .cinema, #admin')) { g.toast(`${x.name} invites you to their squad. See World > Town > Online squad.`, { kind: 'players', color: 'var(--gold)', ms: 12000 }); return; }
    dialog(`${x.name} invites you to their squad`, h('p', {}, g.cloud.squad.on ? 'Climb the stairs together. Joining means leaving the squad you are in now.' : 'Climb the stairs together: you are both stronger while you play at the same time, and you help each other with bosses by yourselves.'), [{ label: 'Not now', run: () => { g.cloud.squad.decline(x.id); } }, { label: 'Join', kind: 'go', run: () => { accept(g, x); } }]);
  });
}
export function squadPart(g) {
  const el = h('section.sect'), btn = (label, run, kind = '') => h(`button.btn.slim${kind}`, { type: 'button', onclick: run }, label); let drawn = '';
  const how = () => h('ul.squadhow', {}, h('li', {}, 'Each mate who is online gives you 10% to 40% more attack and life. Deeper mates give more.'), h('li', {}, `Whoever is not the deepest gets ${Math.round((SQUAD.behind - 1) * 100)}% more gold and experience.`), h('li', {}, `When a boss stops you, your mates strike it for ${SQUAD.strike * 100}% of its life by themselves, and earn ${SQUAD.reward} gems for it.`));
  return { el, update() {
    const q = g.cloud?.squad, talk = g.cloud?.talk; if (!q) { if (drawn !== 'off') { drawn = 'off'; el.replaceChildren(h('h2', {}, 'Online squad'), h('p', {}, 'Playing together needs the online version of the game.')); } return; }
    const all = q.on ? q.all() : [], b = q.bonus(), free = Object.values(talk.here).filter((p) => p.uid !== g.cloud.me.uid && !q.has(p.uid) && !talk.hides(p.uid)).sort((a, c) => c.floor - a.floor).slice(0, 30);
    const key = JSON.stringify([q.on, q.lead, talk.online, g.s.settings.helpOut, g.s.title.name, all.map((x) => [x.uid, x.card?.floor, x.card?.level, x.card?.at]), b.atk.toFixed(2), b.gain, q.invites, free.map((p) => [p.uid, p.name, p.floor])]); if (key === drawn) return; drawn = key;
    const seat = (x) => { const c = x.card, look = x.me ? null : c?.look; return h(`article.squadseat${c || x.me ? '' : '.offline'}`, {}, h('button.squadface', { type: 'button', disabled: x.me, 'aria-label': `Look at ${x.name}`, onclick: () => meet(g, c || { uid: x.uid, name: x.name }) }, x.me ? face(talk.myLook(), '', talk.myGear()) : face(look, '', c?.gear)), h('div', {}, c?.me?.title && plate(c.me.title), c ? nameOf(c) : h('b', {}, x.name), h('div.dim.small', {}, x.me ? `You${x.lead ? ', the leader' : ''}` : `${c ? `Floor ${fmt(D(c.floor))}, level ${fmt(D(c.level))}` : 'Not playing now'}${x.lead ? ', the leader' : ''}`)), !x.me && q.lead === g.cloud.me.uid && btn('Remove', () => dialog(`Remove ${x.name}?`, h('p', {}, 'They can come back if you invite them again.'), [{ label: 'Keep' }, { label: 'Remove', kind: 'danger', run: () => { q.remove(x.uid); } }]), '.quiet')); };
    const open = Array.from({ length: Math.max(0, SQUAD.size - all.length) }, () => h('article.squadseat.empty', {}, h('span.dim', {}, 'Free place')));
    const tick = h('input', { type: 'checkbox', checked: g.s.settings.helpOut, onchange: () => { g.s.settings.helpOut = tick.checked; g.changed(true); } });
    el.replaceChildren(...[h('h2', { style: { 'margin-bottom': '4px' } }, 'Online squad'), h('p.dim.small', { style: { 'margin-bottom': '12px' } }, 'Up to four real players who climb the stairs together.'),
      ...q.invites.map((x) => h('div.well.squadask', {}, h('b', {}, `${x.name} invites you`), h('div.row', {}, btn('Join', () => accept(g, x), '.go'), btn('Not now', () => q.decline(x.id))))),
      q.on ? h('div.squadseats', {}, all.map(seat), open) : h('div.row', { style: { margin: '10px 0' } }, btn('Start a squad', async () => { if (!(await q.start())) g.toast('That did not work. Check your internet.'); }, '.go')),
      q.on && h('p.squadnow', {}, b.n ? h('b', {}, `Right now: +${Math.round((b.atk - 1) * 100)}% attack and life${b.gain > 1 ? `, +${Math.round((b.gain - 1) * 100)}% gold and experience` : ''}`) : 'No mate is online right now. The help starts as soon as one is.'), how(),
      h('label.check', {}, tick, 'Help my mates with bosses by myself'), q.on && h('div.row', { style: { 'margin-top': '10px' } }, btn('Leave the squad', () => dialog('Leave the squad?', h('p', {}, 'The others keep climbing without you.'), [{ label: 'Stay' }, { label: 'Leave', kind: 'danger', run: () => { q.leave(); } }]), '.quiet')),
      !q.on || !q.full() ? h('div', {}, h('h3', { style: { margin: '18px 0 8px' } }, 'Playing now'), free.length ? h('div.squadfree', {}, free.map((p) => h('div.squadseat', {}, h('button.squadface', { type: 'button', 'aria-label': `Look at ${p.name}`, onclick: () => meet(g, p) }, face(p.look, '', p.gear)), h('div', {}, nameOf(p), h('div.dim.small', {}, `Floor ${fmt(D(p.floor))}`)), btn('Invite', () => invite(g, p), '.go')))) : h('p.dim', {}, talk.online ? 'Nobody else is playing right now. Share the link with a friend.' : 'Connecting\u2026')) : null].filter(Boolean));
  } };
}
