/* classes.js - your class, its skills, the altar of new classes and the roster. */
import { h, text, bar, disable, icon, show } from '../dom.js';
import { art } from '../../engine/art.js';
import { fmt, duration } from '../../core/bignum.js';
import { ELEMENTS, AFFIXES } from '../../config/balance.js';
import { CLASS, SHAPES, classFor, rollClassScore, classPrice, classRarity, masteryLevel, masteryNeed } from '../../config/classes.js';
import { takeClass, switchClass, rollAltar, altarFree, altarPrice } from '../../engine/kit.js';
import { classLook } from '../../config/cosmetics.js';
import { gradeOf } from '../../engine/items.js';
import { subnav } from '../subnav.js';
import { gradeClass, gradeTier } from '../fancy.js';

const times = (v) => `\u00d7${v >= 100 ? fmt(v) : Math.round(v * 100) / 100}`;
const VERDICT = [[1.5, 'Hopeless'], [3, 'Underpowered'], [5, 'Fair'], [6, 'Strong'], [8, 'Overpowered'], [11, 'Broken'], [14, 'Absurd']];
const verdict = (score) => VERDICT.find(([max]) => score < max)?.[1] || 'Should not exist';

export default {
  id: 'class', label: 'Class', icon: 'hat',
  mount(root, g) {
    const portrait = (c, size) => { const im = h('img', { alt: '' }); im.style.width = size + 'px'; return art.hero(im, classLook(c)); };
    const line = ([k, v]) => h('li', { class: v < 0 ? 'bad' : '' }, `${v > 0 ? '+' : '\u2212'}${Math.abs(v)}% ${AFFIXES[k].name.toLowerCase()}`);
    const skillRow = (k, c) => h('div.skillrow', {}, art.apply(h('img', { alt: '' }), 'skill', k.shape, { color: ELEMENTS[k.el].color }),
      h('div', {}, h('b', { style: { color: ELEMENTS[k.el].color } }, k.name), h('div.dim.small', {}, `${SHAPES[k.shape].text}. ${Math.round(k.power * 100)}% attack${k.heal ? `, heals ${Math.round(k.heal * 100)}% life` : ''}, every ${k.cd}s`)),
      h('button.playbtn', { type: 'button', title: 'Watch this skill', 'aria-label': `Watch ${k.name}`, onclick: () => { g.renderer.scene.preview(k, gradeTier(c.score)); scrollTo({ top: 0, behavior: 'smooth' }); } }, '\u25b6'));
    const card = (ref, buttons, cls = '') => {
      const c = classFor(ref), gr = gradeOf(ref.score);
      return h('article.classcard' + cls, { style: { '--c': gr.color } },
        h('div.row.gap', { style: { 'flex-wrap': 'nowrap' } }, portrait(c, 84), h('div', {}, h('div.gradebig' + gradeClass(ref.score), { style: { color: gr.color } }, gr.text), h('h3', {}, c.name), h('div.dim.small', {}, c.note ? [h('b', { style: { color: 'var(--gold)' } }, 'Exclusive'), '. '] : ref.seed !== 0 && [h('b', { style: { color: classRarity(ref.score).color } }, classRarity(ref.score).name), '. '], `${verdict(ref.score)}. ${ELEMENTS[c.el].name}`))),
        h('ul.small', {}, h('li', {}, h('b', {}, `Attack ${times(c.atk)}, life ${times(c.hp)}`)), Object.entries(c.fx).map(line)),
        c.skills.map((k) => skillRow(k, c)), buttons.length > 0 && h('div.acts.fill', {}, buttons));
    };
    const mine = h('div'), mastery = bar('#6a78d1', true), mText = h('p.dim.small'), offers = h('div.classes.altar3'), roster = h('div.classes'), none = h('p.dim', {}, 'Classes you leave behind are kept here, mastery included.');
    const price = h('span'), oddsLine = h('p.dim.small');
    let oddsFor = 0;
    const gem = h('span.price', {}, icon('gems', 18), price), free = h('span.dim.small');
    const roll = h('button.btn.go', { type: 'button', onclick: () => { if (rollAltar(g.s)) { g.chimes.play('summon'); drawn = ''; g.changed(true); view.update(); } } }, 'Roll three new classes', gem);
    const change = (msg) => { g.sim.recompute(); g.chimes.play('prestige'); g.toast(msg); drawn = ''; g.gear(true); view.update(); };

    const altar = h('div', {}, h('div.headrow', {}, h('div', {}, h('h2', {}, 'Altar'), free), roll), h('p.dim.small', {}, 'No two rolls are alike, and there is no last class. Rolling shows you three; becoming one costs gems, and rarer classes cost more. The deeper you have been, the better they get.'), oddsLine, offers);
    const kept = h('div', {}, h('div.headrow', {}, h('div', {}, h('h2', {}, 'Your other classes'), h('span.dim.small', {}, 'Already yours. Switching is free.'))), none, roster), nav = subnav([['altar', 'Altar', [altar]], ['kept', 'Your classes', [kept]]]);
    root.append(h('div.cols.classtop', {},
      h('section', {}, h('h2', { style: { 'margin-bottom': '12px' } }, 'Your class'), mine, h('div.well', { style: { 'margin-top': '10px' } }, mText, mastery)),
      h('section', {}, nav.el, altar, kept)));
    let drawn = '';
    const view = {
      update() {
        const { s } = g, isFree = altarFree(s), lv = masteryLevel(s.cls.kills), a = masteryNeed(lv), b = masteryNeed(lv + 1);
        text(mText, `Mastery ${lv}: +${Math.round(lv * CLASS.masteryBonus * 100)}% attack, life and defense. Fight as this class to raise it, without limit.`);
        mastery.set((s.cls.kills - a) / (b - a), `${fmt(s.cls.kills)} / ${fmt(b)} kills`);
        show(gem, !isFree); disable(roll, !isFree && s.gems < altarPrice(s)); text(free, isFree ? 'Free roll ready' : `Free in ${duration((s.altar.freeAt - Date.now()) / 1000)}`);
        text(price, fmt(altarPrice(s)));
        if (oddsFor !== s.bestFloor) {               // measured, so it stays true if the odds are changed
          oddsFor = s.bestFloor; let hits = 0; for (let i = 0; i < 20000; i++) if (rollClassScore(s.bestFloor) >= 6) hits++;
          text(oddsLine, `Chance of an S or better: about ${hits < 10 ? 'one in thousands' : `1 in ${fmt(Math.round(20000 / hits))}`} per class. One free roll a day; paid rolls cost more each time until the next free one.`);
        }
        nav.badge('altar', isFree ? 'Free' : 0); nav.badge('kept', s.roster.length);
        const key = JSON.stringify([s.altar.offers.map((c) => s.gems >= classPrice(c.score)), s.cls.seed, s.altar.offers.map((c) => c.seed), s.roster.map((c) => c.seed)]);
        if (key === drawn) return;
        drawn = key;
        mine.replaceChildren(card(s.cls, [], '.mine'));
        offers.replaceChildren(...(s.altar.offers.length ? [] : [h('p.dim', {}, 'The altar is empty until the next roll.')]), ...s.altar.offers.map((c, i) => { const cost = classPrice(c.score), b = h('button.btn.go', { type: 'button', onclick: () => { const n = classFor(c).name; if (takeClass(s, i)) change(`You are now a ${n}`); } }, 'Become this', h('span.price', {}, icon('gems', 18), fmt(cost))); b.disabled = s.gems < cost; b.title = b.disabled ? `You need ${fmt(cost)} gems` : ''; return card(c, [b]); }));
        roster.replaceChildren(...s.roster.map((c, i) => card(c, [h('button.btn.slim', { type: 'button', onclick: () => { if (switchClass(s, i)) change(`Back to ${classFor(c).name}`); } }, 'Switch'), h('span.dim.small', {}, `Mastery ${masteryLevel(c.kills)}`)])));
        none.hidden = s.roster.length > 0;
      },
    };
    return view;
  },
};
