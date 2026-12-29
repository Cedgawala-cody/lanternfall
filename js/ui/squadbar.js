/* squadbar.js - the squad's bursts as round buttons beside your own skills. */
import { h, keyed, show, text } from './dom.js';
import { art } from '../engine/art.js';
import { ELEMENTS } from '../config/balance.js';
import { heroInfo, HERO_RULES } from '../features/heroes.js';

export function createSquadBar(g) {
  const list = h('div.mates'), empty = h('button.round.more', { type: 'button', title: 'Summon someone for the empty place', onclick: () => g.renderer.open('summon') }, '+'), el = h('div.squadbar', {}, list, empty);
  return { el, update() {
    const { s, sim } = g;
    show(empty, s.heroes.line.length < HERO_RULES.size);
    keyed(list, s.heroes.line, (id) => id, (id) => {
      const d = heroInfo(id), n = h('button.round', { type: 'button', style: { '--e': ELEMENTS[d.el].color }, title: `${d.name}: ${d.burst.name}`, onclick: () => g.renderer.open('squad') }, h('span.face', {}, art.bust(h('img', { alt: '' }), d)), h('b.secs'));
      n.secs = n.lastChild; return n;
    }, (n, id) => { const b = sim.st.bursts.find((x) => x.id === id), t = sim.burstTimers[id] || 0, f = b ? Math.min(1, t / b.cd) : 0; n.style.setProperty('--f', `${Math.round(f * 50) * 2}%`); text(n.secs, b ? Math.max(0, Math.ceil(b.cd - t)) : ''); });
  } };
}
