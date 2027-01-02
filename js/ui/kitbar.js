/* kitbar.js - the row of skill cooldowns and running buffs. */
import { h, text, keyed, attr, icon } from './dom.js';
import { art } from '../engine/art.js';
import { BUFFS, buffName } from '../config/buffs.js';
import { ELEMENTS } from '../config/balance.js';
import { ROLES, person, line } from '../config/people.js';
import { invite } from '../engine/town.js';
import { gradeOf } from '../engine/items.js';

export function createKitBar(g, compact = false) {
  const skills = h('div.skills'), buffs = h('div.buffs');
  const count = h('span'), fold = !compact && h('details.boosts', {}, h('summary', {}, icon('mug', 18), count), buffs);
  const el = h('div.kit' + (compact ? '.compact' : ''), {}, skills, fold || buffs);
  let many = 0;
  return {
    el,
    update() {
      const { s, sim } = g, row = !compact && el.querySelector('.rounds'), n = row ? row.querySelectorAll('.skill, .round:not([hidden])').length : 0;
      if (n !== many) { many = n; row.style.setProperty('--n', n); }          // the small window sizes the circles so that all of them fit
      keyed(skills, sim.st.skills, (k) => `${s.cls.seed}|${k.name}`, (k) => {
        const im = art.apply(h('img', { alt: '' }), 'skill', k.shape, { color: ELEMENTS[k.el].color }), cool = h('i');
        const n = h('div.skill', { style: { '--e': ELEMENTS[k.el].color }, title: `${k.name}: ${Math.round(k.power * 100)}% attack every ${k.cd}s` }, h('span.ic', {}, im, cool), !compact && h('span', {}, k.name));
        n.cool = cool; if (!compact) n.append(n.secs = h('b.secs')); return n;
      }, (n, k) => { const left = Math.max(0, 1 - (sim.skillTimers[k.i] || 0) / k.cd); n.cool.style.transform = `scaleY(${Math.round(left * 20) / 20})`; n.classList.toggle('up', left <= 0.02); if (n.secs) { n.style.setProperty('--f', `${Math.round((1 - left) * 50) * 2}%`); text(n.secs, Math.ceil(left * k.cd)); } });
      const on = s.buffs.filter((b) => b.until > s.stats.playTime);
      if (s.rested > 0) on.unshift({ rest: true, k: 'rested', p: 1, until: s.stats.playTime + s.rested });
      keyed(buffs, on, (b) => `${b.k}|${b.p}`, (b) => {
        if (b.rest) { const t = h('b'), n = h('div.buff', { style: { '--c': '#7fdcf5' }, title: 'Rested: \u00d71.5 gold and experience' }, art.apply(h('img', { alt: '' }), 'icon', 'mug'), !compact && h('span', {}, 'Rested'), t); n.t = t; return n; }
        const im = art.apply(h('img', { alt: '' }), 'potion', b.k, { color: BUFFS[b.k].color }), t = h('b');
        const n = h('div.buff', { style: { '--c': BUFFS[b.k].color }, title: `${buffName(b)}: ${BUFFS[b.k].text(b.p)}` }, im, !compact && h('span', {}, buffName(b)), t);
        n.t = t; return n;
      }, (n, b) => { const left = b.until - s.stats.playTime; text(n.t, left > 60 ? `${Math.ceil(left / 60)}m` : `${Math.max(0, Math.ceil(left))}s`); });
      if (fold) { fold.hidden = !on.length; text(count, `${on.length} boost${on.length === 1 ? '' : 's'} running`); }
      attr(el, 'data-n', on.length);
    },
  };
}

/** The bar that appears when someone on the stairs is going your way. */
export function createMeeting(g) {
  const im = h('img', { alt: '' }), words = h('div'), el = h('div.meeting', { hidden: true }, im, words,
    h('button.btn.go.slim', { type: 'button', onclick: () => { const e = g.s.encounter; if (!e) return; const r = invite(g.s, e, { force: true }); if (r.ok) { g.toast(`${person(e).name}: \u201c${r.says}\u201d`); g.chimes.play('summon'); g.sim.recompute(); g.gear(true); } else g.toast(r.says); } }, 'Invite'),
    h('button.btn.slim', { type: 'button', onclick: () => { g.s.encounter = null; g.changed(); } }, 'Wave goodbye'));
  let shown = 0;
  return {
    el,
    update() {
      const e = g.s.encounter && g.s.encounter.until > g.s.stats.playTime && !g.s.place ? g.s.encounter : null;
      if ((e?.seed || 0) === shown) return;
      shown = e?.seed || 0; el.hidden = !e;
      if (!e) return;
      const p = person(e), gr = gradeOf(e.score);
      art.hero(im, p.look);
      words.replaceChildren(h('b', {}, `${p.name} is going your way. `), h('span.dim', {}, `${p.cls.name}, ${ROLES[p.role].name}, grade `), h('b', { style: { color: gr.color } }, gr.text), h('div.small', {}, `\u201c${line(p, 'greet')}\u201d`));
    },
  };
}
