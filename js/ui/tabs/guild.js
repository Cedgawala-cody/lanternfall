/* guild.js - your own guild: founding, applicants, interviews, duels, members and events. */
import { h, text, bar, disable, icon, show } from '../dom.js';
import { art } from '../../engine/art.js';
import { D, fmt, duration } from '../../core/bignum.js';
import { AFFIXES } from '../../config/balance.js';
import { PARTY, partySize, ROLES, person, line, bondLevel } from '../../config/people.js';
import { GUILD, TRAITS, QUESTIONS, EVENTS, EVENT_KEYS, LENGTHS, EMBLEMS, answer, claimed, eventName, guildName } from '../../config/guild.js';
import { BUFFS } from '../../config/buffs.js';
import { CURRENCIES } from '../../config/shops.js';
import * as G from '../../engine/guild.js';
import { invite } from '../../engine/town.js';
import { gradeOf } from '../../engine/items.js';
import { gradeClass } from '../fancy.js';
import { subnav } from '../subnav.js';
import { mountHouse } from './house.js';
import { mountClans } from '../clanpage.js';
import warPage from './war.js';
import { dialog } from '../overlay.js';

export default {
  id: 'guild', label: 'Guild', icon: 'banner',
  mount(root, g) {
    const btn = (label, run, kind = '', off = false) => h('button.btn.slim' + kind, { type: 'button', disabled: off, onclick: run }, label);
    const crest = (gu, size) => { const im = art.apply(h('img', { alt: '' }), 'crest', gu.emblem, { color: gu.color }); im.style.width = size + 'px'; return im; };
    const grade = (score) => { const q = gradeOf(score); return h('b.gr' + gradeClass(score), { style: { color: q.color } }, q.text); };
    const pips = (known) => { const e = Object.entries(known); return e.length ? h('div.small', {}, e.map(([k, v]) => h('span.trait', {}, `${TRAITS[k]} `, h('span.good', {}, '\u25cf'.repeat(v)), h('span.dim', {}, '\u25cb'.repeat(5 - v))))) : null; };
    const save = () => { g.sim.recompute(); g.gear(true); drawn = ''; view.update(); };

    /* ---------- Founding ---------- */
    const nm = h('input', { type: 'text', maxlength: '32', 'aria-label': 'Guild name', value: guildName() }), motto = h('input', { type: 'text', maxlength: '80', 'aria-label': 'Motto', placeholder: 'Nobody drinks alone' });
    const color = h('input', { type: 'color', value: '#b5483f', 'aria-label': 'Banner colour', oninput: () => drawCrest() }); let emblem = 'lantern';
    const preview = h('div'), emblems = h('div.row');
    const drawCrest = () => { preview.replaceChildren(crest({ emblem, color: color.value }, 128)); emblems.replaceChildren(...EMBLEMS.map((e) => h('button.pickart', { type: 'button', 'aria-label': e, 'aria-pressed': String(e === emblem), onclick: () => { emblem = e; drawCrest(); } }, crest({ emblem: e, color: color.value }, 44)))); };
    drawCrest();
    const start = h('section.cols.foundg', {}, preview, h('div', {}, h('h2', {}, 'Found your own guild'), h('p.dim', { style: { margin: '6px 0 16px' } }, 'People you meet in town and on the stairs will hear about it and ask to join. They are characters in the game. When you play online your guild also goes on the list of guilds, so real players can join you.'),
      h('div.row', {}, h('label.row', {}, 'Name', nm), btn('Another idea', () => { nm.value = guildName(); }), h('label.row', {}, 'Motto', motto), h('label.row', {}, 'Colour', color)), h('div', { style: { margin: '14px 0' } }, emblems),
      h('button.btn.go', { type: 'button', onclick: () => { if (G.found(g.s, { name: nm.value, motto: motto.value, color: color.value, emblem })) { g.chimes.play('prestige'); g.toast(`${g.s.guild.name} is open`); save(); } } }, 'Found the guild')));

    /* ---------- Hall ---------- */
    const head = h('div.row.gap'), level = bar('#6a78d1', true), perks = h('p.dim.small');
    const appHead = h('h2'), apps = h('div.people'), appNone = h('p.dim', {}, 'Nobody is waiting. Spend time in the tavern or the town square; people who like you apply more often.');
    const memHead = h('h2'), mems = h('div.people'), memNone = h('p.dim', {}, 'No members yet. Accept an applicant to get started.');
    const evNow = h('div.board'), log = h('ol.log');

    const kind = h('select', { 'aria-label': 'Event type', onchange: () => { evName.value = eventName(kind.value); odds(); } }, EVENT_KEYS.map((k) => h('option', { value: k }, EVENTS[k].name)));
    const evName = h('input', { type: 'text', maxlength: '48', 'aria-label': 'Event name', value: eventName(EVENT_KEYS[0]), style: { width: '250px' } });
    const len = h('select', { 'aria-label': 'Length' }, LENGTHS.map(([m, t]) => h('option', { value: String(m) }, t))), rep = h('input', { type: 'checkbox' });
    let team = new Set();
    const crew = h('div.row'), oddsText = h('p.small'), go = h('button.btn.go', { type: 'button', onclick: () => {
      if (G.hold(g.s, { kind: kind.value, name: evName.value, minutes: Number(len.value), team: [...team], repeat: rep.checked })) { g.chimes.play('summon'); g.toast(`${evName.value} has begun`); team = new Set(); evName.value = eventName(kind.value); save(); }
    } }, 'Start the event');
    const odds = () => { const gu = g.s.guild; if (!gu) return; const d = EVENTS[kind.value], running = gu.events.filter((e) => !e.result).length, slots = GUILD.eventSlots(G.guildLevel(gu)); text(oddsText, `Pays: ${d.text.toLowerCase()}. ${TRAITS[d.trait]} matters most. ${team.size ? `Chance of success: ${Math.round(G.chance(gu, kind.value, [...team]) * 100)}%.` : 'Choose who takes part.'} ${running} of ${slots} events running.`); disable(go, !team.size || running >= slots); };
    const houseBox = h('div'), warBox = h('div'); let house = null, war = null;
    const appSect = h('section.sect', {}, appHead, appNone, apps), navBox = h('div'); let nav = null;
    const evSect = h('section.sect', {}, h('h2', {}, 'Events'), h('div.well', {}, h('div.row.gap', {}, kind, evName, len, h('label.check', {}, rep, 'Repeat')), crew, h('div.row.spread', {}, oddsText, go)), evNow);
    const memSect = h('section.sect', {}, memHead, memNone, mems), logSect = h('section.sect', {}, h('h2', {}, 'Guild log'), log);
    const hall = h('div', {}, h('section.guildhead', {}, head, h('div', {}, level, perks)), navBox, houseBox, warBox, appSect, memSect, evSect, logSect);
    const realBox = h('div'), real = mountClans(realBox, g), ownHead = h('p.dim', { style: { margin: '12px 0' } }, 'Your own band of imaginary adventurers. They earn gold, go on raids and fight guild wars for you. Real players who join you are under Guilds of players.'), sides = subnav([['real', 'Guilds of players', [realBox]], ['own', 'My adventurers', [ownHead, start, hall]]], () => view?.update()); root.append(sides.el, realBox, ownHead, start, hall);

    /* ---------- Interview ---------- */
    function interview(a) {
      const p = person(a), talk = h('div.interview'), left = h('p.dim.small'), qs = h('div', { style: { display: 'grid', gap: '6px', 'justify-items': 'start' } }), found = h('div');
      const say = (who, t) => talk.append(h('p.' + (who ? 'says' : 'asks'), {}, t));
      say(true, line(p, 'greet')); for (const i of a.asked) { say(false, QUESTIONS[i].ask); say(true, answer(a, QUESTIONS[i])); }
      const order = QUESTIONS.map((_, i) => i).sort((x, y) => ((x * 7 + a.seed) % 10) - ((y * 7 + a.seed) % 10)).slice(0, 6);
      const redraw = () => {
        const n = GUILD.questions - a.asked.length; text(left, n ? `You can ask ${n} more question${n > 1 ? 's' : ''}.` : 'The interview is over. Time to decide.');
        qs.replaceChildren(...(n ? order.filter((i) => !a.asked.includes(i)).map((i) => btn(QUESTIONS[i].ask, () => { const t = G.ask(g.s, a.seed, i); say(false, QUESTIONS[i].ask); say(true, t); talk.scrollTop = 1e6; g.changed(); redraw(); })) : []));
        found.replaceChildren(pips(G.learned(a)) || '');
      };
      redraw();
      dialog(`Interview: ${p.name}`, [h('div.row.gap', { style: { 'flex-wrap': 'nowrap', 'align-items': 'start' } }, art.hero(h('img', { alt: '', width: 120 }), p.look), h('div', { style: { flex: 1 } }, h('p.small', {}, `${p.cls.name}, ${ROLES[p.role].name}. Claims to be grade `, grade(a.tested ? a.score : claimed(a)), '.'), talk)), left, qs, found],
        [{ label: 'Decide later', run: () => { drawn = ''; view.update(); } }, { label: 'Deny', kind: 'danger', run: () => { G.deny(g.s, a.seed); save(); } }, { label: 'Accept', kind: 'go', run: () => take(a) }]);
    }
    const take = (a) => { const r = G.accept(g.s, a.seed); if (r.ok) { g.chimes.play('legendary'); g.toast(`${person(a).name}: \u201c${line(person(a), 'join')}\u201d`); } else if (r.says) g.toast(r.says); save(); };
    const duel = (ref) => { if (g.sim.startDuel(ref)) { g.toast(`Duel with ${person(ref).name}!`); scrollTo({ top: 0, behavior: 'smooth' }); drawn = ''; view.update(); } };

    let drawn = '';
    const view = {
      open() { drawn = ''; house?.open(); war?.open(); real.open(); },
      show(id) { sides.pick(id === 'real' ? 'real' : 'own'); if (nav && !['real', 'own'].includes(id)) nav.pick(id); view.update(); },
      update() {
        const { s, sim } = g, gu = s.guild, now = Date.now(); sides.badge('own', gu?.applicants.length || 0); if (sides.open === 'real') { real.update(); return; }
        show(start, !gu); show(hall, gu);
        if (!gu) return;
        if (!house) {
          house = mountHouse(houseBox, g, save);
          nav = subnav([['house', 'House', house.parts.house], ['raids', 'Raids', house.parts.raids], ['war', 'War', [warBox]], ['people', 'People', [appSect, memSect]], ['events', 'Events', [evSect, logSect]]], () => view.update()); war = warPage.mount(warBox, g);
          navBox.append(nav.el);
        }
        house.update(); if (nav.open === 'war') war.update(); nav.badge('people', gu.applicants.length); nav.badge('events', gu.events.filter((e) => !e.result).length);
        const lv = G.guildLevel(gu), a = GUILD.need(lv), b = GUILD.need(lv + 1);
        level.set((gu.xp - a) / (b - a), `Guild level ${lv}: ${fmt(gu.xp - a)} / ${fmt(b - a)}`);
        text(perks, `+${Math.round(lv * GUILD.bonus * 100)}% gold and experience. Members earn gold for you around the clock. Room for ${GUILD.room(lv)} members, one more every level.`);
        const live = gu.events.filter((e) => !e.result);
        const key = JSON.stringify([gu.name, lv, gu.applicants, gu.members.map((m) => [m.seed, m.train, m.sparAt > now, bondLevel(m.bond)]), gu.events.map((e) => [e.id, !!e.result]), gu.log[0]?.at, !!sim.duel, !!sim.raid, [...team], s.party.length, Math.floor(now / 15000)]);
        if (key === drawn) return;
        drawn = key;
        head.replaceChildren(crest(gu, 72), h('div', {}, h('h2', { style: { 'font-size': '36px' } }, gu.name), gu.motto && h('p.dim', {}, `\u201c${gu.motto}\u201d`)));
        text(appHead, `Applicants (${gu.applicants.length})`); show(appNone, !gu.applicants.length);
        apps.replaceChildren(...gu.applicants.map((x) => { const p = person(x); return h('article.person', {}, art.hero(h('img', { alt: '' }), p.look), h('div', {}, h('div.row', {}, h('h3', {}, p.name), grade(x.tested ? x.score : claimed(x)), h('span.small.dim', {}, x.tested ? 'proven' : 'claimed')), h('div.dim.small', {}, `${p.cls.name}, ${ROLES[p.role].name}, ${p.mood}. Met through ${x.from}.`), pips(G.learned(x)),
          x.tested && h('div.small', {}, x.tested === 'won' ? 'Beat you in a duel.' : 'You won the duel.'),
          h('div.acts', {}, btn('Interview', () => interview(x)), btn('Duel', () => duel(x), '', !!sim.duel || !!sim.raid || !!x.tested), btn('Deny', () => { G.deny(s, x.seed); save(); }, '.quiet'), btn('Accept', () => take(x), '.go')))); }));
        text(memHead, `Members (${gu.members.length} of ${GUILD.room(lv)})`); show(memNone, !gu.members.length);
        mems.replaceChildren(...gu.members.map((m) => { const p = person(m), away = G.busy(gu, m.seed), mine = s.party.some((x) => x.seed === m.seed); return h('article.person', {}, art.hero(h('img', { alt: '' }), p.look), h('div', {}, h('div.row', {}, h('h3', {}, p.name), grade(m.score)), h('div.dim.small', {}, `${p.cls.name}, ${ROLES[p.role].name}, ${p.mood}`), h('div.small', {}, `Training ${m.train}: +${Math.round(m.train * GUILD.trainBonus * 100)}% guild work. ${Object.entries(p.fx).map(([k, v]) => `+${v}% ${AFFIXES[k].name.toLowerCase()}`).join(', ')} in your party.`), pips(G.learned(m)),
          h('div.acts', {}, btn(m.sparAt > now ? `Spar in ${duration((m.sparAt - now) / 1000)}` : 'Spar', () => duel(m), '', !!sim.duel || !!sim.raid || m.sparAt > now || away), btn(mine ? 'In your party' : 'Invite to party', () => { const r = invite(s, m, { force: true }); g.toast(r.ok ? `${p.name} joined your party` : r.says); save(); }, '', mine || s.party.length >= partySize(s)), btn('Remove', () => dialog(`Remove ${p.name}?`, h('p', {}, 'They leave the guild for good, training included.'), [{ label: 'Keep' }, { label: 'Remove', kind: 'danger', run: () => { G.expel(s, m.seed); save(); } }]), '.quiet', away)))); }));
        team = new Set([...team].filter((x) => gu.members.some((m) => m.seed === x) && !G.busy(gu, x)));
        crew.replaceChildren(...gu.members.filter((m) => !G.busy(gu, m.seed)).map((m) => h('button.crew', { type: 'button', 'aria-pressed': String(team.has(m.seed)), title: person(m).cls.name, onclick: () => { team.has(m.seed) ? team.delete(m.seed) : team.add(m.seed); drawn = ''; view.update(); } }, art.hero(h('img', { alt: '' }), person(m).look), person(m).name)));
        odds();
        evNow.replaceChildren(...[...live, ...gu.events.filter((e) => e.result)].map((e) => {
          const b = bar(e.result ? (e.result.ok ? '#6fd38a' : '#ff8b8b') : '#6a78d1', true); b.set(e.result ? 1 : (now - e.start) / (e.end - e.start), e.result ? (e.result.ok ? 'Success' : 'It went badly') : `${duration((e.end - now) / 1000)} left`);
          return h('article.contract', {}, h('h3', {}, e.name), h('p.dim.small', {}, `${EVENTS[e.kind].name}${e.repeat ? ', repeating' : ''}: ${gu.members.filter((m) => e.team.includes(m.seed)).map((m) => person(m).name).join(', ')}`), b, e.result && h('p.small', {}, e.result.text),
            e.result && h('div.row.small', {}, e.result.got.map(([c, v]) => (c === 'buff' ? h('span', {}, BUFFS[v].name) : h('span.coin', { title: CURRENCIES[c].name }, icon(c, 16), fmt(D(v)))))), !e.result && e.repeat && btn('Stop repeating', () => { e.repeat = false; save(); }));
        }));
        log.replaceChildren(...gu.log.slice(0, 14).map((l) => h('li', {}, h('time', {}, new Date(l.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })), h('span', {}, l.t))));
      },
    };
    return view;
  },
};
