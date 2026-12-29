/* town.js - your party, travelling to town, and what each place offers. */
import { subnav } from '../subnav.js';
import { h, text, show, disable, icon, bar } from '../dom.js';
import { art } from '../../engine/art.js';
import { fmt, duration } from '../../core/bignum.js';
import { AFFIXES } from '../../config/balance.js';
import { SHAPES } from '../../config/classes.js';
import { BUFFS, BUFF_KEYS, buffName } from '../../config/buffs.js';
import { CURRENCIES } from '../../config/shops.js';
import { PARTY, partySize, REST, PLACES, PLACE_KEYS, FOODS, ROLES, person, line, bondLevel, cityOf } from '../../config/people.js';
import { apply } from '../../engine/guild.js';
import * as T from '../../engine/town.js';
import { gradeOf } from '../../engine/items.js';
import { gradeClass } from '../fancy.js';
import { face, nameOf, meet } from '../chat.js';
import { plate } from '../titles.js';
import { squadPart } from '../squadpage.js';

export default {
  id: 'town', label: 'Town', icon: 'mug',
  mount(root, g) {
    const portrait = (p) => art.hero(h('img', { alt: '' }), p.look);
    const says = new Map();                          // seed -> last thing said here
    const redraw = () => { drawn = ''; view.update(); };
    const done = () => { g.sim.recompute(); g.gear(true); redraw(); };

    function card(who, actions, extra = null) {
      const p = person(who), gr = gradeOf(who.score), fx = Object.entries(p.fx).map(([k, v]) => `+${v}% ${AFFIXES[k].name.toLowerCase()}`).join(', ');
      return h('article.person', { style: { '--c': gr.color } }, portrait(p),
        h('div', {}, h('div.row', {}, h('h3', {}, p.name), h('b.gr' + gradeClass(who.score), { style: { color: gr.color } }, gr.text)),
          h('div.dim.small', {}, `${p.cls.name}, ${ROLES[p.role].name}, ${p.mood}`), h('div.small', {}, `${fx}. Casts ${p.skill.name}.`),
          says.has(who.seed) && h('p.says', {}, `\u201c${says.get(who.seed)}\u201d`), extra, h('div.row', { style: { 'margin-top': '8px' } }, actions)));
    }
    const btn = (label, run, kind = '', off = false) => h('button.btn.slim' + kind, { type: 'button', disabled: off, onclick: run }, label);
    const speak = (who, t) => { says.set(who.seed, t); g.bus.emit('say', { seed: who.seed, text: t }); };
    const tryInvite = (who, fn = T.invite) => { const r = fn(g.s, who); speak(who, r.says); if (r.ok) { g.chimes.play('summon'); g.toast(`${person(who).name} joined your party`); done(); } else { if (r.full) g.toast(r.says); redraw(); } };

    /* ---------- fixed parts ---------- */
    const party = h('div.people'), partyNone = h('p.dim', {}, 'Nobody yet. Meet people in the tavern or the town square, or on the stairs, and invite them along.');
    const restBar = bar('#7fdcf5', true), restText = h('p.dim.small'), where = h('h2'), blurb = h('p.dim'), body = h('div');
    const back = h('button.btn.go', { type: 'button', onclick: () => { g.travel(null); redraw(); } }, 'Back to the stairs');
    const auto = h('input', { type: 'checkbox', onchange: () => { g.s.settings.autoReturn = auto.checked; g.changed(); } });
    const go = Object.fromEntries(PLACE_KEYS.map((id) => {
      const im = h('span.postcard'); art.resolve('place', id, id === 'house' && g.s.guild ? { color: g.s.guild.color, emblem: g.s.guild.emblem } : {}, (u) => { im.style.backgroundImage = `url("${u}")`; });
      return [id, h('button.place', { type: 'button', onclick: () => { if (id === 'harbor' || id === 'mine' || id === 'farm') { g.mode.start(id); return; } g.travel(id); redraw(); } }, im, h('b', {}, PLACES[id].name), h('span.small.dim', {}, PLACES[id].blurb))];
    }));
    const friends = h('div.people'), friendsHead = h('h2', {}, 'Friends');
    const real = h('div.realfolk'), realHead = h('h2', { style: { 'margin-bottom': '4px' } }), realNote = h('p.dim.small', { style: { 'margin-bottom': '10px' } }), realBox = h('section.sect', { hidden: true, style: { 'margin-top': '22px' } }, realHead, realNote, real);
    const placeBox = h('div', {}, h('div.places', {}, Object.values(go)),
      h('div.well.rest', {}, restText, restBar, h('label.check', {}, auto, 'Head back by ourselves once fully rested')), realBox, body);
    const partyNote = h('p.dim.small', { style: { 'margin-bottom': '12px' } });
    const partySect = h('section.sect', {}, h('h2', { style: { 'margin-bottom': '4px' } }, 'Your party'), partyNote, partyNone, party), friendSect = h('section.sect', { style: { 'margin-top': '26px' } }, friendsHead, friends);
    const squad = squadPart(g); const nav = subnav([['places', 'Places', [placeBox]], ['squad', 'Online squad', [squad.el]], ['party', 'Party and friends', [partySect, friendSect]]]);
    root.append(nav.el, h('div.headrow', {}, h('div', {}, where, blurb), back), placeBox, squad.el, partySect, friendSect);

    /* ---------- what each place offers ---------- */
    let line2 = '';
    const activity = {
      people() {
        const s = g.s, list = T.crowd(s), square = s.place === 'square';
        return [h('h2', { style: { margin: '22px 0 4px' } }, square ? 'Passing through' : 'At the tables'), h('p.dim.small', { style: { 'margin-bottom': '12px' } }, `Talk, or share a drink, until they like you enough to come along. New faces in ${duration((s.town.at - Date.now()) / 1000)}.`),
          list.length ? h('div.people', {}, list.map((who) => { const p = person(who); return card(who, [
            btn('Talk', () => { speak(who, T.talk(s, who)); g.changed(); redraw(); }), btn(['Buy a drink', h('span.price', {}, icon('gold', 16), fmt(T.drinkPrice(s)))], () => { if (T.drink(s, who)) { speak(who, 'Cheers! To strangers.'); g.chimes.play('rare'); g.changed(); redraw(); } }, '', s.gold.lt(T.drinkPrice(s))),
            btn('Invite', () => tryInvite(who), '.go'), s.guild && btn(s.guild.applicants.some((a) => a.seed === who.seed) ? 'Applied to guild' : 'Suggest guild', () => { if (apply(s, who, s.place === 'tavern' ? 'the tavern' : 'the town square')) { speak(who, 'A guild? I will write you an application.'); g.changed(true); } else g.toast('They cannot apply right now'); redraw(); }, '', [...s.guild.applicants, ...s.guild.members].some((a) => a.seed === who.seed)), square && btn(['Hire', h('span.price', {}, icon('marks', 16), PARTY.hireMarks)], () => tryInvite(who, T.hire), '', s.marks < PARTY.hireMarks)],
          h('div.hearts', { title: 'How much they like you' }, '\u2665'.repeat(Math.min(who.liking, p.needs)), h('span.dim', {}, '\u2661'.repeat(Math.max(0, p.needs - who.liking))))); })) : h('p.dim', {}, 'Everyone here has joined you or gone home. New faces soon.')];
      },
      market() {
        const s = g.s, c = T.foodPrice(s);
        return [h('h2', { style: { margin: '22px 0 12px' } }, 'Tonight\u2019s stalls'), h('div.offers', {}, s.town.food.map((f, i) => { const [name, k] = FOODS[f.dish]; return h('article.offer' + (f.eaten ? '.sold' : ''), { style: { '--c': BUFFS[k].color } }, h('div.tile', {}, art.apply(h('img.art', { alt: '' }), 'potion', k, { color: BUFFS[k].color })), h('div', {}, h('b.nm', {}, name), h('div', {}, BUFFS[k].text(f.p)), h('div.dim.small', {}, 'For 20 minutes of fighting')),
          btn(f.eaten ? 'Eaten' : [icon('gold', 18), fmt(c)], () => { const r = T.eat(s, i); if (r) { g.sim.gainBuff(r.k, r.p, r.minutes, `${r.name}:`); g.toast(`${r.name}: ${buffName(r)}`); g.changed(true); redraw(); } }, '.go', f.eaten || s.gold.lt(c))); }))];
      },
      spring: () => [h('p', { style: { 'margin-top': '20px' } }, g.s.party.length ? `${g.s.party.map((m) => person(m).name).join(', ')} ${g.s.party.length > 1 ? 'are' : 'is'} in the water already.` : 'The water is warm. Nobody is asking you for anything.')],
      shrine() {
        const s = g.s, ready = T.fortuneReady(s);
        return [h('div.row.gap', { style: { 'margin-top': '20px' } }, btn('Draw a fortune', () => { const f = T.fortune(s); if (!f) return; if (f.p) { const k = BUFF_KEYS[Math.floor(Math.random() * BUFF_KEYS.length)]; g.sim.gainBuff(k, f.p, 30, 'Your fortune:'); line2 = `${f.title}. ${f.text} (${buffName({ k, p: f.p })}, 30 minutes)`; } else line2 = `${f.title}. ${f.text}`; g.chimes.play(f.p ? 'prestige' : 'fail'); g.changed(true); redraw(); }, '.go', !ready), h('span.dim.small', {}, ready ? 'Free, once every two hours.' : `Again in ${duration((s.town.fortuneAt - Date.now()) / 1000)}.`)), line2 && h('p.says', {}, line2)];
      },
      harbor: () => [h('div.row.gap', { style: { 'margin-top': '20px' } }, btn('Go fishing', () => g.mode.start('harbor'), '.go'), h('span.dim', {}, `${fmt(g.s.stats.fish)} fish caught so far.`))],
      farm: () => [h('div.row.gap', { style: { 'margin-top': '20px' } }, btn('Go to the garden', () => g.mode.start('farm'), '.go'))],
      mine: () => [h('div.row.gap', { style: { 'margin-top': '20px' } }, btn('Go mining', () => g.mode.start('mine'), '.go'), h('span.dim', {}, `Deepest so far: ${fmt(g.s.mining.best)} m`))],
    };
    activity.house = () => [h('div.row.gap', { style: { 'margin-top': '20px' } }, btn('Walk around inside', () => g.house.guild(), '.go'), btn('Open the guild page', () => g.renderer.open('guild')), h('span.dim', {}, 'Call a meeting or a raid there.'))];
    activity.tavern = activity.square = activity.people;

    /* Real people who are playing at this moment. */
    let met = null;
    function players() {
      const talk = g.cloud?.talk, list = talk ? Object.values(talk.here).filter((p) => p.uid !== g.cloud.me.uid && !talk.hides(p.uid)) : [], at = g.s.place, near = (p) => at && at !== 'house' && p.place === at;
      list.sort((a, b) => near(b) - near(a) || !!b.place - !!a.place || b.floor - a.floor); show(realBox, talk); if (!talk) return;
      const key = JSON.stringify([at, talk.online, list.map((p) => [p.uid, p.name, p.place, p.level, p.at])]); if (key === met) return; met = key;
      text(realHead, 'Other players'); text(realNote, !talk.online ? 'Connecting\u2026' : list.length ? 'Real people who are playing right now. Go to the same place to stand together, and use the chat to talk.' : 'Nobody else is playing right now. When someone is, you can meet them here.');
      real.replaceChildren(...list.slice(0, 60).map((p) => h('button.realone', { type: 'button', onclick: () => meet(g, p) }, face(p.look, '', p.gear), h('span', {}, p.me?.title && plate(p.me.title), nameOf(p), h('span.small.dim', {}, near(p) ? 'Right here' : p.place ? `At: ${PLACES[p.place].name}` : `Floor ${fmt(p.floor)}`)))));
    }

    let drawn = '';
    const view = {
      open() { drawn = ''; met = null; if (g.cloud?.talk) g.cloud.talk.watch(); },
      update() {
        players(); squad.update(); nav.badge('squad', g.cloud?.squad?.invites.length || 0); const { s } = g; auto.checked = s.settings.autoReturn;
        text(where, s.place ? `${PLACES[s.place].name}, ${s.town.city}` : cityOf(s.runBest)); text(blurb, s.place ? PLACES[s.place].blurb : 'The nearest town. Travel there whenever you want a break; the stairs will wait.');
        show(back, s.place);
        restBar.set(s.rested / (REST.cap * 60), s.rested >= 1 ? `${duration(s.rested)} rested` : 'Not rested');
        text(restText, `Time in town makes you rested: \u00d7${REST.bonus} gold and experience once you are fighting again. Up to ${REST.cap / 60} hours is stored.`);
        const key = JSON.stringify([s.place, s.seats, !!s.guild, s.town.at, s.party.map((m) => [m.seed, bondLevel(m.bond)]), s.friends.length, s.town.tavern.length, s.town.square.length, s.gold.gte(T.drinkPrice(s)), s.gold.gte(T.foodPrice(s))]);
        if (key === drawn) return;
        drawn = key;
        show(go.house, s.guild);
        for (const id of PLACE_KEYS) go[id].setAttribute('aria-pressed', s.place === id);
        body.replaceChildren(...(s.place ? activity[s.place]() : []).filter(Boolean));
        text(partyNote, `${s.party.length} of ${partySize(s)} places taken by imaginary adventurers who fight beside you. More places are for sale in Shops. Bonds grow the longer you travel together.`);
        show(partyNone, !s.party.length);
        party.replaceChildren(...s.party.map((m) => card(m, [btn('Talk', () => { speak(m, line(person(m), s.place ? 'rest' : Math.random() < 0.5 ? 'talk' : 'idle')); redraw(); }), btn('Send home', () => { T.sendHome(s, m.seed); g.toast(`${person(m).name} went home. You can invite them back any time.`); done(); })],
          h('div.small', {}, `Bond ${bondLevel(m.bond)}: +${Math.round(bondLevel(m.bond) * PARTY.bondBonus * 100)}% to everything they do. ${SHAPES[person(m).skill.shape].text}.`))));
        show(friendsHead, s.friends.length);
        friends.replaceChildren(...s.friends.slice(0, 12).map((m) => card(m, [btn('Invite back', () => tryInvite({ ...m, liking: 99 }), '.go', s.party.length >= partySize(s))], h('div.small.dim', {}, `Bond ${bondLevel(m.bond)}`))));
      },
    };
    return view;
  },
};
