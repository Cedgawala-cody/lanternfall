/* autopilot.js - what runs by itself, and what it did lately. */
import { h, icon } from '../dom.js';
import { createTalk } from '../pilot.js';
import { createOverview, createMinds } from '../cockpit.js';
import { page, btn } from '../page.js';
import { subnav } from '../subnav.js';
import { SWITCHES, GROUPS } from '../../features/auto.js';
import { words, advice, thinks } from '../../features/mind.js';
import { PLUS } from '../../config/plus.js';
import { isOpen, wareSheet } from './topup.js';
import { openCodes } from '../codes.js';

const ago = (at) => { const m = Math.max(0, Math.round((Date.now() - at) / 60000)); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
export default {
  id: 'autopilot', label: 'Autopilot', icon: 'auto',
  mount(root, g) {
    const plus = () => !!g.sim.plus, talkBox = h('div.ptalk'), overBox = h('div'), mindBox = h('div'), jobs = h('div'), report = h('div'), nav = subnav([['over', 'Overview', [overBox]], ['talk', 'Talk', [talkBox]], ['mind', 'Mind', [mindBox]], ['jobs', 'Jobs', [jobs]], ['did', 'What it did', [report]]], () => both?.update()); root.append(nav.el, overBox, mindBox, talkBox, jobs, report); let talk = null;
    const again = () => { g.sim.slowAt = -1e9; g.changed(true); view.update(); }, set = (want) => () => { for (const k in SWITCHES) g.s.auto[k] = want(k); g.s.auto.on = true; again(); };
    const brain = h('div'), mind = page(brain, g, { stamp: () => { if (!g.sim.plus) return `shop${!!g.cloud?.api}${isOpen(g)}`; const w = thinks(g.sim) && words(g.sim); return JSON.stringify([g.s.auto.on, g.s.auto.think, w, w && advice(g.sim)]); }, draw: () => {
      const a = g.s.auto, key = () => openCodes(g);
      if (!g.sim.plus) return g.cloud?.api ? [h('section.brain.sell', {}, h('div.brainhead', {}, icon('auto', 56), h('div', {}, h('h2', {}, PLUS.name), h('p', {}, 'The normal Autopilot does your chores. This one thinks about them.'))),
        h('ul', {}, h('li', {}, 'Say what you want to have, such as five 5-star heroes, and it works on it until you have it'), h('li', {}, 'You can talk to it: give it rules and priorities in your own words, or ask it why you are stuck'), h('li', {}, 'Gets better by itself: it practises on copies of your game and keeps what works'), h('li', {}, 'Works out every boss fight before it starts, and waits until it can win'), h('li', {}, 'Spends gold on what is really holding you back: damage or life'), h('li', {}, 'Tries relics, companions, heroes and skills on paper, and wears what beats the next boss'), h('li', {}, 'Picks the right moment to ascend, and learns from every close fight')),
        h('p.dim.small', {}, 'In our test runs with every job switched on it reached about twice as many floors in the first 3 hours, and about a quarter more after a day. With ascending switched off the difference is small.'),
        h('div.row', {}, isOpen(g) ? btn(`Get ${PLUS.name}`, () => wareSheet(g, 'plus'), '.go') : h('span.dim', {}, 'Not on sale yet.'), btn('I have a key', key)))] : [];
      const flip = h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(a.think), onclick: () => { a.think = !a.think; again(); } }, h('i'), h('span', {}, h('b', {}, a.think ? 'Thinking' : 'Not thinking'), h('span.dim.small', {}, 'Autopilot+'))), w = thinks(g.sim) && words(g.sim);
      if (!w) return [h('section.brain', {}, h('div.brainhead', {}, icon('auto', 56), h('div', {}, h('h2', {}, PLUS.name), h('p', {}, !a.on ? 'Autopilot is off, so it is resting.' : a.think ? 'Looking around\u2026' : 'Switched off. The normal Autopilot does the chores.')), flip))];
      return [h('section.brain', {}, h('div.brainhead', {}, icon('auto', 56), h('div', {}, h('h2', {}, w.doing), h('p', {}, w.why)), flip),
        h('div.odds', {}, h('span', {}, `Chance against ${w.target}`), h('b', {}, `${w.chance}%`), h('div.oddsbar', {}, h('i', { style: { width: `${w.chance}%` } }))), h('p.dim.small', {}, w.learned),
        advice(g.sim).map(([k, t]) => h('div.tip', {}, h('span', {}, t), btn('Do it for me', () => { a[k] = true; again(); }, '.slim.go'))))];
    } }); jobs.before(brain);
    const view = page(jobs, g, { stamp: () => { const { did, ...a } = g.s.auto; return JSON.stringify([{ ...a, mind: 0 }, !!g.s.guild, !!g.sim.plus]); }, draw: () => {
      const a = g.s.auto, flip = (k) => () => { a[k] = !a[k]; again(); }, n = Object.keys(SWITCHES).filter((k) => a[k]).length;
      const sw = (k, label, note, on, off) => h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(on), class: `switch${off ? ' off' : ''}`, onclick: flip(k) }, h('i'), h('span', {}, h('b', {}, label), h('span.dim.small', {}, note)));
      return [h('section.pilot', {}, icon('auto', 64), h('div', {}, h('h2', {}, a.on ? `Autopilot is on, ${n} of ${Object.keys(SWITCHES).length} jobs` : 'Autopilot is off'), h('p', {}, a.on ? 'You can leave the game alone for days. It keeps going in the background and while it is closed.' : 'Fighting goes on, but the jobs below wait for you.')), sw('on', a.on ? 'On' : 'Off', 'The main switch', a.on)),
        h('div.row.pilotrow', {}, btn('Do everything', set(() => true), '.slim'), btn('The usual', set((k) => SWITCHES[k][2]), '.slim.quiet'), h('label.row', {}, 'Always keep', h('input', { type: 'number', min: '0', step: '500', value: a.reserve >= 1e14 ? '' : String(a.reserve), placeholder: a.reserve >= 1e14 ? 'all' : '0', style: { width: '110px' }, onchange: (e) => { a.reserve = Math.max(0, Math.floor(Number(e.target.value) || 0)); g.changed(true); } }), 'gems')),
        ...Object.entries(GROUPS).map(([key, name]) => h('section.pilotjobs', {}, h('h3', {}, name), h('div.switches', {}, Object.entries(SWITCHES).filter(([, v]) => v[3] === key).map(([k, [label, note]]) => sw(k, label, k === 'guild' && !g.s.guild ? 'Waits until you found a guild under World.' : note, a[k], !a.on))))),
        h('p.dim.small', { style: { 'margin-top': '14px' } }, 'Wearing better gear and salvaging the rest are in Settings.')];
    } });
    const list = page(report, g, { stamp: () => JSON.stringify([g.s.auto.did[0], g.s.auto.did.length, Math.floor(Date.now() / 60000)]), draw: () => [h('div.didlist', {}, g.s.auto.did.length ? g.s.auto.did.map((d) => h('div', {}, h('span.dim.small', {}, ago(d.at)), h('span', {}, d.t))) : h('p.dim', {}, 'Nothing to report yet. Levelling and forging happen all the time and are not listed.'))] });
    const over = createOverview(overBox, g, (id) => nav.pick(id)), minds = createMinds(mindBox, g), only = () => { for (const k of ['over', 'mind']) nav.el.querySelector(`[data-sub=${k}]`).hidden = !plus(); };
    const both = { show: (id) => nav.pick(id), open() { only(); over.open(); minds.open(); mind.open(); view.open(); list.open(); talk?.open(); }, update() {
      if (plus() && !talk) { talkBox.replaceChildren(); talk = createTalk(talkBox, g); talk.open(); }                    // the key was just bought
      if (!plus() && !talkBox.firstChild) talkBox.append(h('p', { style: { margin: '14px 0' } }, 'Talking to your pilot is part of Autopilot+. You tell it what you want in your own words, and it does it, also while you are away.'), h('div.row.gap', {}, isOpen(g) ? btn('Look at Autopilot+', () => wareSheet(g, 'plus'), '.go') : h('span.dim', {}, 'Not on sale yet.'), btn('I have a key', () => openCodes(g))));
      only(); if (!plus() && ['over', 'mind'].includes(nav.open)) nav.pick('talk'); brain.hidden = nav.open !== 'jobs' || plus(); if (plus() && nav.open === 'over') { over.update(); return; } if (nav.open === 'mind') { minds.update(); return; } if (nav.open === 'talk') talk?.update(); else if (nav.open === 'did') list.update(); else { mind.update(); view.update(); } } };
    nav.pick(plus() ? 'over' : 'jobs'); return both;
  },
};
