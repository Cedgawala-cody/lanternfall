/* war.js - the weekly war map. */
import { h, icon, vec } from '../dom.js';
import { art } from '../../engine/art.js';
import { page, btn } from '../page.js';
import { duration } from '../../core/bignum.js';
import { weekEnds } from '../../features/clean.js';
import * as W from '../../features/war.js';

const hex = (x, y, r) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i + Math.PI / 6; return `${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
export default {
  id: 'war', label: 'Guild war', icon: 'flag',
  mount(root, g) {
    let at = -1;
    const view = page(root, g, { stamp: () => (g.s.guild ? JSON.stringify([at, g.s.war.week, g.s.war.land, g.s.war.goal, g.s.guild.color, g.s.guild.members.length]) : 'none'), draw: ({ t }) => {
      const { s } = g;
      if (!s.guild) return h('section.sect', {}, h('h2', {}, 'No guild, no war'), h('p', {}, 'Found your own guild first. Then five rival guilds will be waiting for you every Monday.'), h('div.acts', {}, btn('Go to the guild page', () => g.renderer.open('guild'), '.go')));
      if (s.war.week === 0 || !s.war.land.length) W.tickWar(s);
      const held = W.held(s), sides = [{ n: 0, name: s.guild.name, color: s.guild.color, emblem: s.guild.emblem, might: W.myMight(s) }, ...Array.from({ length: W.WAR.rivals }, (_, i) => W.rivalOf(s, i + 1))].map((x) => ({ ...x, lands: held[x.n] })).sort((a, b) => b.lands - a.lands), nameOf = (n) => (n < 0 ? 'nobody' : n === 0 ? 'you' : sides.find((x) => x.n === n).name), R = 27, X = (l) => 150 + l.x * 48, Y = (l) => 128 + l.y * 42;
      const reach = (i) => W.NEAR[i].some((j) => s.war.land[j] === 0) && s.war.land[i] !== 0, svg = h('div.warmap', {}, vec('svg', { viewBox: '0 0 300 256', role: 'group', 'aria-label': 'War map' }, W.LANDS.map((l, i) => vec('g', { 'data-i': i, class: `${i === at ? 'on' : ''}${s.war.goal === i ? ' goal' : ''}` },
        vec('polygon', { points: hex(X(l), Y(l), R - 1), fill: s.war.land[i] < 0 ? '#39406a' : W.colorOf(s, s.war.land[i]) }), vec('text', { x: X(l), y: Y(l) + 3, 'text-anchor': 'middle' }, W.landName(s.war.week, i)), s.war.goal === i && vec('path', { d: `M${X(l) - 1} ${Y(l) - 6}v-12l9 4-9 4`, class: 'flagmark' })))));
      svg.querySelectorAll('g').forEach((x) => { x.addEventListener('click', () => { at = Number(x.dataset.i); view.update(); }); });
      const P = W.place(s);
      return [h('div.headrow', {}, h('div', {}, h('h2', {}, `Place ${P} of ${W.WAR.rivals + 1}`), h('p.dim', {}, t(() => `This war ends in ${duration(weekEnds() / 1000)}. Next battles in ${duration(Math.max(0, (s.war.at + W.WAR.tick - Date.now()) / 1000))}.`))), h('div', {}, `Seasons won: ${s.war.titles}`)),
        h('div.warpage', {}, svg, h('div', {}, at >= 0 ? h('div.well', {}, h('h3', {}, W.landName(s.war.week, at)), h('p', {}, `Held by ${nameOf(s.war.land[at])}.`), s.war.land[at] === 0 ? h('p.dim', {}, 'Yours. Your members watch over it.') : reach(at) ? btn(s.war.goal === at ? 'Your people are on it' : 'Attack here next', () => { s.war.goal = at; g.changed(true); view.update(); }, '.go.slim') : h('p.dim', {}, 'Too far away. Take a neighbouring land first.')) : h('p.dim', {}, 'Your members fight on their own, day and night. Click a land beside yours to choose what they go for next.'),
          h('div.stack', { style: { 'margin-top': '14px' } }, sides.map((x) => h('div.rowcard', { style: { '--e': x.color } }, h('i.chip', { style: { background: x.color } }), h('div', {}, h('b', {}, x.n ? x.name : `${x.name} (you)`), h('div.dim.small', {}, x.n ? `Led by ${x.leader.name}, might ${x.might.toFixed(1)}` : `Might ${x.might.toFixed(1)}`)), h('b', {}, `${x.lands} lands`)))))),
        h('div.cols.c2', {}, h('section.sect', {}, h('h2', {}, 'News from the front'), s.war.news.length ? h('ul.plain', {}, s.war.news.map((n) => h('li', {}, n.by === 0 ? `You took ${W.landName(s.war.week, n.land)} from ${nameOf(n.from)}` : `${nameOf(n.by)} took ${W.landName(s.war.week, n.land)} from you`))) : h('p.dim', {}, 'Quiet, for now.')), h('section.sect', {}, h('h2', {}, 'At the end of the week'), h('ul.plain', {}, W.WAR.gems.map((v, i) => h('li', { class: i + 1 === P ? 'good' : '' }, `Place ${i + 1}: ${v} gems, ${W.WAR.comets[i]} Comet Ticket${W.WAR.comets[i] > 1 ? 's' : ''}, ${W.WAR.marks[i]} Guild Marks`)))))];
    } });
    return view;
  },
};
