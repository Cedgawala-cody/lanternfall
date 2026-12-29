/* autopilot.js - what runs by itself, and what it did lately. */
import { h, icon } from '../dom.js';
import { page, btn } from '../page.js';
import { subnav } from '../subnav.js';
import { SWITCHES, GROUPS } from '../../features/auto.js';

const ago = (at) => { const m = Math.max(0, Math.round((Date.now() - at) / 60000)); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
export default {
  id: 'autopilot', label: 'Autopilot', icon: 'auto',
  mount(root, g) {
    const jobs = h('div'), report = h('div'), nav = subnav([['jobs', 'Jobs', [jobs]], ['did', 'What it did', [report]]], () => both?.update()); root.append(nav.el, jobs, report);
    const again = () => { g.sim.slowAt = -1e9; g.changed(true); view.update(); }, set = (want) => () => { for (const k in SWITCHES) g.s.auto[k] = want(k); g.s.auto.on = true; again(); };
    const view = page(jobs, g, { stamp: () => { const { did, ...a } = g.s.auto; return JSON.stringify([a, !!g.s.guild]); }, draw: () => {
      const a = g.s.auto, flip = (k) => () => { a[k] = !a[k]; again(); }, n = Object.keys(SWITCHES).filter((k) => a[k]).length;
      const sw = (k, label, note, on, off) => h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(on), class: `switch${off ? ' off' : ''}`, onclick: flip(k) }, h('i'), h('span', {}, h('b', {}, label), h('span.dim.small', {}, note)));
      return [h('section.pilot', {}, icon('auto', 64), h('div', {}, h('h2', {}, a.on ? `Autopilot is on, ${n} of ${Object.keys(SWITCHES).length} jobs` : 'Autopilot is off'), h('p', {}, a.on ? 'You can leave the game alone for days. It keeps going in the background and while it is closed.' : 'Fighting goes on, but the jobs below wait for you.')), sw('on', a.on ? 'On' : 'Off', 'The main switch', a.on)),
        h('div.row.pilotrow', {}, btn('Do everything', set(() => true), '.slim'), btn('The usual', set((k) => SWITCHES[k][2]), '.slim.quiet'), h('label.row', {}, 'Always keep', h('input', { type: 'number', min: '0', step: '500', value: String(a.reserve), style: { width: '110px' }, onchange: (e) => { a.reserve = Math.max(0, Math.floor(Number(e.target.value) || 0)); g.changed(true); } }), 'gems')),
        ...Object.entries(GROUPS).map(([key, name]) => h('section.pilotjobs', {}, h('h3', {}, name), h('div.switches', {}, Object.entries(SWITCHES).filter(([, v]) => v[3] === key).map(([k, [label, note]]) => sw(k, label, k === 'guild' && !g.s.guild ? 'Waits until you found a guild under World.' : note, a[k], !a.on))))),
        h('p.dim.small', { style: { 'margin-top': '14px' } }, 'Wearing better gear and salvaging the rest are in Settings.')];
    } });
    const list = page(report, g, { stamp: () => JSON.stringify([g.s.auto.did[0], g.s.auto.did.length, Math.floor(Date.now() / 60000)]), draw: () => [h('div.didlist', {}, g.s.auto.did.length ? g.s.auto.did.map((d) => h('div', {}, h('span.dim.small', {}, ago(d.at)), h('span', {}, d.t))) : h('p.dim', {}, 'Nothing to report yet. Levelling and forging happen all the time and are not listed.'))] });
    const both = { open() { view.open(); list.open(); }, update() { (nav.open === 'did' ? list : view).update(); } };
    return both;
  },
};
