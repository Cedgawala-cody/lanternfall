/* house.js - the guild house part of the Guild tab: meetings, raids and rooms. */
import { h, icon } from '../dom.js';
import { art } from '../../engine/art.js';
import { D, fmt, duration } from '../../core/bignum.js';
import { CURRENCIES } from '../../config/shops.js';
import { person } from '../../config/people.js';
import { nameOf } from '../../config/guild.js';
import { ROOMS, ROOM_KEYS, TOPICS, MATTERS, RAIDS } from '../../config/house.js';
import { TRAITS } from '../../config/bosses.js';
import * as H from '../../engine/house.js';
import { dialog } from '../overlay.js';

/** Raid results, shown when everyone is back. */
export function raidReport(g, r) {
  const coin = ([c, v]) => (c === 'xp' ? h('span', {}, `+${v} guild experience`) : h('span.coin', { title: CURRENCIES[c].name }, icon(c, 18), fmt(D(v))));
  dialog(r.won ? (r.first ? `Tier ${r.tier} beaten for the first time` : `${RAIDS[r.kind].name} won`) : 'The raid fell short', [
    h('p', { style: { 'margin-bottom': '12px' } }, r.won ? `${r.boss} is down.${r.first ? ` Tier ${r.tier + 1} is open.` : ''}` : `${r.boss} held out. Bring more members, train them, or plan the raid in a meeting first.`),
    h('div.row.gap', {}, r.got.map(coin)), r.title && h('p', { style: { 'margin-top': '12px' } }, 'Title: ', h('b', { style: { color: r.title.color } }, r.title.text)), r.gear?.length && h('p', { style: { 'margin-top': '12px' } }, `Gear: ${r.gear.join(', ')}`)].filter(Boolean), [{ label: 'Good work, everyone', kind: 'go' }]);
}

export function mountHouse(root, g, saved) {
  const btn = (label, run, kind = '', off = false) => h('button.btn.slim' + kind, { type: 'button', disabled: off, onclick: run }, label);
  const tiers = { guild: 0, dungeon: 0 };
  const staying = new Set();                       // people you told to stay; everyone else comes, new members included
  let team = new Set(), drawn = '', talk = [], timers = [];
  const place = h('section.sect'), meeting = h('div'), raids = h('div.raids'), crew = h('div.row'), crewHead = h('div.row.spread'), rooms = h('div.rooms');
  const raidSect = h('section.sect', {}, h('h2', {}, 'Raids'), h('p.dim', { style: { margin: '-6px 0 12px' } }, 'Fought live on the screen above. Your party always comes; choose who else to call.'), h('div.well', { style: { 'margin-bottom': '12px' } }, crewHead, crew), raids), roomSect = h('section.sect', {}, h('h2', {}, 'Rooms'), rooms);
  root.append(place, meeting, raidSect, roomSect);

  /** The deepest open tier with good odds, so the first one offered is worth trying. */
  const winnable = (k) => { let t = H.topTier(g.s, k); for (let i = 0; t > 1 && i < 60 && H.outlook(g.s, g.sim.st, k, t, [...team]).ratio >= 0.8; i++) t--; return t; };
  /** Lines appear one after another, both here and as speech bubbles. */
  const speak = (lines, after) => {
    timers.forEach(clearTimeout); timers = [];
    lines.forEach((l, i) => timers.push(setTimeout(() => { talk.push([l.seed, l.text]); g.bus.emit('say', l); redraw(); }, 500 + i * 1500)));
    if (after) timers.push(setTimeout(after, 500 + lines.length * 1500));
  };
  const redraw = () => { drawn = ''; view.update(); };
  const call = () => {
    const said = H.callMeeting(g.s);
    if (!said) return;
    talk = []; g.travel('house'); g.chimes.play('summon'); speak(said); saved();
    scrollTo({ top: 0, behavior: 'smooth' });
  };
  const settle = (topic, choice) => {
    const r = H.holdMeeting(g.s, topic, choice);
    if (!r) { g.toast('Not enough gold for that'); return; }
    g.chimes.play('prestige'); saved();
    g.bus.emit('gear');
    speak(r.lines, () => { talk.push([0, `${r.result} You gained ${r.gained.join(', ')}.`.replace(' You gained .', '')]); redraw(); });
    redraw();
  };
  const start = (kind) => {
    if (g.sim.startRaid(kind, tiers[kind], [...team])) { g.toast(`${RAIDS[kind].name}, tier ${tiers[kind]}. Everyone in!`); scrollTo({ top: 0, behavior: 'smooth' }); redraw(); }
  };

  const view = {
    parts: { house: [place, meeting, roomSect], raids: [raidSect] },
    open() { drawn = ''; if (!g.sim.raid) tiers.guild = tiers.dungeon = 0; },
    update() {
      const { s, sim } = g, gu = s.guild, hs = gu.house, now = Date.now(), here = s.place === 'house', free = H.free(s), called = free.filter((m) => !s.party.some((x) => x.seed === m.seed));
      team = new Set(called.map((m) => m.seed).filter((x) => !staying.has(x)));
      for (const k in tiers) tiers[k] = Math.max(1, Math.min(tiers[k] || winnable(k), H.topTier(s, k)));
      const key = JSON.stringify([here, hs, talk.length, tiers, [...team], called.length, s.party.length, !!sim.raid, !!sim.duel, sim.rating.toFixed(2), ROOM_KEYS.map((k) => s.gold.gte(H.roomPrice(s, k))), s.gold.gte(H.feastPrice(s)), Math.floor(now / 5000)]);
      if (key === drawn) return;
      drawn = key;
      const fighting = !!(sim.raid || sim.duel), ready = H.meetingReady(s);

      place.replaceChildren(...[h('div.row.spread', {}, h('div', {}, h('h2', { style: { 'margin-bottom': '2px' } }, 'Guild house'), h('p.dim', {}, here ? 'You are home. The stairs will wait, and you rest while you are here.' : 'A roof, a long table and a fire that never quite goes out.')),
        h('div.row', {}, btn('Walk around inside', () => g.house.guild(), '.go', fighting), btn(here ? 'Back to the stairs' : 'Go to the guild house', () => { g.travel(here ? null : 'house'); redraw(); }, here ? '.go' : '', fighting),
          btn(hs.meeting ? 'Meeting in progress' : ready ? 'Call a meeting' : `Next meeting in ${duration((hs.meetAt - now) / 1000)}`, call, '.go', fighting || !ready || !free.length))),
      !free.length && h('p.dim.small', {}, 'You need at least one member who is not away at an event.')].filter(Boolean));

      if (!hs.meeting && !talk.length) meeting.replaceChildren();
      else {
        const m = H.matter(s), who = [...gu.members, ...s.party];
        meeting.replaceChildren(h('div.well.meetbox', {}, h('div.seats', {}, free.slice(0, 12).map((x) => h('figure', {}, art.hero(h('img', { alt: '' }), person(x).look), nameOf(x)))),
          h('div.interview', {}, talk.map(([seed, t]) => { const x = who.find((y) => y.seed === seed); return h(seed ? 'p.says' : 'p.outcome', {}, x && h('b', {}, `${nameOf(x)}: `), t); })),
          m && [h('p', { style: { margin: '10px 0 8px' } }, 'What is this meeting about?'),
            h('div.topics', {}, Object.entries(TOPICS).filter(([k]) => k !== 'hear').map(([k, t]) => h('button.topic', { type: 'button', disabled: k === 'feast' && s.gold.lt(H.feastPrice(s)), onclick: () => settle(k) }, h('b', {}, t.name, k === 'feast' && h('span.price', {}, icon('gold', 16), fmt(H.feastPrice(s)))), h('span.dim.small', {}, t.text)))),
            h('div.matter', {}, h('p', {}, h('b', {}, 'Or settle this: '), m.text), h('div.row', { style: { 'margin-top': '8px' } }, MATTERS[hs.meeting.matter].pick.map(([label], i) => btn(label, () => settle('hear', i)))))]));
      }

      crewHead.replaceChildren(h('span', {}, called.length ? `${team.size} of ${called.length} free members called` : 'No free members to call yet. Accept people into the guild, or wait for events to finish.'),
        h('span.row', {}, called.length > 0 && btn('Call everyone', () => { staying.clear(); redraw(); }), called.length > 0 && btn('Nobody', () => { called.forEach((m) => staying.add(m.seed)); redraw(); })));
      crew.replaceChildren(...called.map((m) => h('button.crew', { type: 'button', 'aria-pressed': String(team.has(m.seed)), title: person(m).cls.name, onclick: () => { team.has(m.seed) ? staying.add(m.seed) : staying.delete(m.seed); redraw(); } }, art.hero(h('img', { alt: '' }), person(m).look), nameOf(m))));

      raids.replaceChildren(...Object.entries(RAIDS).map(([kind, d]) => {
        const t = tiers[kind], foe = H.raidFoe(kind, t, d.rooms - 1), o = H.outlook(s, sim.st, kind, t, [...team]), ok = H.raidReady(s, kind), step = (n) => () => { tiers[kind] = t + n; redraw(); };
        return h('article.raid', {}, h('div.raidpic', {}, art.apply(h('img', { alt: '' }), 'boss', foe.art, { art: foe.art, color: foe.color, deco: foe.deco })),
          h('div', {}, h('h3', {}, d.name), h('p.dim.small', {}, d.blurb),
            h('div.row', { style: { margin: '8px 0' } }, btn('\u2212', step(-1), '', t <= 1), h('b.tier', {}, `Tier ${t}`), btn('+', step(1), '', t >= H.topTier(s, kind)), h('span.dim.small', {}, hs.best[kind] ? `Best: tier ${hs.best[kind]}` : 'Not beaten yet')),
            h('p.small', {}, h('b', {}, foe.name), foe.traits.length ? `. ${foe.traits.map((x) => TRAITS[x].name).join(', ')}` : '', `. About as hard as floor ${d.floor(t)}.`),
            h('p.small', {}, h('b', { class: o.ratio < 0.8 ? 'good' : o.ratio < 1.05 ? '' : 'bad' }, `${o.word}. `), `Needs about ${duration(o.need)} of the ${duration(d.limit)} you get.${hs.plan ? ' Your plan adds 25% damage.' : ''}`),
            h('p.dim.small', { style: { 'margin-bottom': '8px' } }, `Pays: ${d.pays}.`),
            h('div.acts.fill', {}, btn(sim.raid?.kind === kind ? 'Fighting now' : ok ? `Call the ${d.name.toLowerCase()}` : `Ready in ${duration((hs.raidAt[kind] - now) / 1000)}`, () => start(kind), '.go', fighting || !ok || s.paused))));
      }));

      rooms.replaceChildren(...ROOM_KEYS.map((id) => { const lv = H.room(s, id), c = H.roomPrice(s, id); return h('article.room', {}, h('div', {}, h('b', {}, `${ROOMS[id].name}, level ${lv}`), h('div.dim.small', {}, ROOMS[id].text(Math.round(lv * ROOMS[id].step * 100)))),
        btn(['Upgrade', h('span.price', {}, icon('gold', 16), fmt(c))], () => { if (H.buildRoom(s, id)) { g.chimes.play('forge'); saved(); redraw(); } }, '', s.gold.lt(c))); }));
    },
  };
  return view;
}
