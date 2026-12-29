/* milestones.js - endless goals that pay gems. */
import { h, text, bar, disable, toggle, icon } from '../dom.js';
import { fmt } from '../../core/bignum.js';
import { MILESTONES } from '../../config/balance.js';
import { milestone, claimMilestone, claimAll, readyCount } from '../../engine/progress.js';

export default {
  id: 'milestones', label: 'Milestones', icon: 'flag',
  mount(root, g) {
    const all = h('button.btn.go', { type: 'button', onclick: () => { const n = claimAll(g.s); if (n) { g.chimes.play('rare'); g.toast(`+${fmt(n)} gems`); g.changed(true); view.update(); } } });
    const cards = {}, grid = h('div.miles');
    for (const id of Object.keys(MILESTONES)) {
      const goal = h('p.dim.small'), b = bar('#6a78d1', true);
      const gems = h('span'), btn = h('button.btn.slim', { type: 'button', onclick: () => { const n = claimMilestone(g.s, id); if (n) { g.chimes.play('rare'); g.toast(`+${n} gems`); g.changed(true); view.update(); } } }, icon('gems', 16), gems);
      cards[id] = { goal, b, gems, btn };
      grid.append(h('article.mile', {}, h('div.headrow', {}, h('div', {}, h('h3', {}, MILESTONES[id].name), goal), btn), b));
    }
    root.append(h('div.headrow', {}, h('h2', {}, 'Milestones'), all), grid);
    const view = {
      update() {
        for (const [id, v] of Object.entries(cards)) {
          const m = milestone(g.s, id);
          text(v.goal, m.text); v.b.set(Math.min(1, m.value / m.goal), `${fmt(Math.min(m.value, m.goal))} / ${fmt(m.goal)}`);
          text(v.gems, m.ready ? `Claim ${m.gems}` : m.gems); disable(v.btn, !m.ready); toggle(v.btn, 'go', m.ready);
        }
        const n = readyCount(g.s);
        text(all, n ? `Claim all (${n})` : 'Nothing to claim'); disable(all, !n);
      },
    };
    return view;
  },
};
