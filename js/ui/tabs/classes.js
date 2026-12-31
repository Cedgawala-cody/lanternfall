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
    const chip = ([k, v]) => h(`span.boon${v < 0 ? '.bane' : ''}`, {}, h('b', {}, `${v > 0 ? '+' : '\u2212'}${Math.abs(v)}%`), ` ${AFFIXES[k].name.toLowerCase()}`);
    const skillRow = (k, c) => { const E = ELEMENTS[k.el].color, does = `${SHAPES[k.shape].text}. ${Math.round(k.power * 100)}% attack${k.heal ? `, heals ${Math.round(k.heal * 100)}% life` : ''}, every ${k.cd}s`;
      return h('button.cskill', { type: 'button', style: { '--e': E }, title: `Watch ${k.name}`, 'aria-label': `Watch ${k.name}. ${does}`, onclick: () => { g.renderer.scene.preview(k, gradeTier(c.score)); scrollTo({ top: 0, behavior: 'smooth' }); } }, art.apply(h('img', { alt: '' }), 'skill', k.shape, { color: E }), h('span', {}, h('b', {}, k.name), h('small', {}, does)), h('i', {}, '\u25b6')); };
    /** A number next to the same one of the class you are now. */
    const stat = (pic, label, v, now) => h('div.cstat', {}, icon(pic, 24), h('span', {}, h('b', {}, times(v)), h('small', {}, label)), now !== undefined && Math.abs(v / now - 1) > 0.005 && h(`em${v > now ? '.up' : ''}`, { title: 'Compared with your class now' }, `${v > now ? '\u25b2' : '\u25bc'} ${v / now >= 10 ? times(v / now) : `${Math.round(Math.abs(v / now - 1) * 100)}%`}`));
    const card = (ref, buttons, cls = '') => {
      const c = classFor(ref), gr = gradeOf(ref.score), E = ELEMENTS[c.el], me = cls === '.mine', now = me ? null : classFor(g.s.cls), rare = c.note ? ['Exclusive', 'var(--gold)'] : ref.seed !== 0 ? [classRarity(ref.score).name, classRarity(ref.score).color] : ['First class', '#c9d0e6'];
      return h('article.ccard' + cls, { style: { '--c': gr.color, '--e': E.color } },
        h('div.cstage', {}, h('div.cgrade', {}, h('span' + gradeClass(ref.score), { style: { color: gr.color } }, gr.text)), portrait(c, me ? 190 : 118)),
        h('div.cbody', {}, h('div.cname', {}, h(me ? 'h2' : 'h3', {}, c.name), h('div.ctags', {}, h('span', { style: { '--t': rare[1] } }, rare[0]), h('span', { style: { '--t': E.color } }, E.name), h('span', { style: { '--t': '#8f8fe0' } }, verdict(ref.score)))),
          h('div.cstats', {}, stat('sword', 'Attack', c.atk, now?.atk), stat('heart', 'Life', c.hp, now?.hp)), h('div.boons', {}, Object.entries(c.fx).map(chip)),
          h('div.cskills', {}, c.skills.map((k) => skillRow(k, c))), me && h('div.cmastery', {}, mText, mastery), buttons.length > 0 && h('div.acts.fill', {}, buttons)));
    };
    const mine = h('div'), mastery = bar('#6a78d1', true), mText = h('p'), offers = h('div.ccards.fit'), roster = h('div.ccards'), none = h('p.dim', {}, 'Classes you leave behind are kept here, mastery included.');
    const price = h('span'), oddsLine = h('p.dim.small');
    let oddsFor = 0;
    const gem = h('span.price', {}, icon('gems', 18), price), free = h('b.freeline');
    const roll = h('button.btn.go', { type: 'button', onclick: () => { if (rollAltar(g.s)) { g.chimes.play('summon'); drawn = ''; g.changed(true); view.update(); } } }, 'Roll three new classes', gem);
    const change = (msg) => { g.sim.recompute(); g.chimes.play('prestige'); g.toast(msg); drawn = ''; g.gear(true); view.update(); };

    const altar = h('div', {}, h('section.altarhead', {}, icon('glimmer', 54), h('div', {}, h('h2', {}, 'The Altar'), free, h('p.small', {}, 'Every roll shows three classes nobody has seen before. The deeper you have been, the better they get.')), roll), offers, oddsLine);
    const kept = h('div', {}, h('p.small', { style: { margin: '10px 0' } }, 'Already yours, mastery included. Switching is free.'), none, roster), nav = subnav([['altar', 'Altar', [altar]], ['kept', 'Your classes', [kept]]]);
    root.append(mine, nav.el, altar, kept);
    let drawn = '';
    const view = {
      update() {
        const { s } = g, isFree = altarFree(s), lv = masteryLevel(s.cls.kills), a = masteryNeed(lv), b = masteryNeed(lv + 1);
        text(mText, `Mastery ${lv}: +${Math.round(lv * CLASS.masteryBonus * 100)}% attack, life and defense. It grows with every fight, without limit.`);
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
        mine.replaceChildren(card(s.cls, [h('button.btn.slim', { type: 'button', onclick: () => g.renderer.open('grind', false, ['enh', 'class']) }, 'Enhance this class')], '.mine'));
        offers.replaceChildren(...(s.altar.offers.length ? [] : [h('p.dim', {}, 'The altar is empty until the next roll.')]), ...s.altar.offers.map((c, i) => { const cost = classPrice(c.score), b = h('button.btn.go', { type: 'button', onclick: () => { const n = classFor(c).name; if (takeClass(s, i)) change(`You are now a ${n}`); } }, 'Become this', h('span.price', {}, icon('gems', 18), fmt(cost))); b.disabled = s.gems < cost; b.title = b.disabled ? `You need ${fmt(cost)} gems` : ''; return card(c, [b]); }));
        roster.replaceChildren(...s.roster.map((c, i) => card(c, [h('button.btn.slim', { type: 'button', onclick: () => { if (switchClass(s, i)) change(`Back to ${classFor(c).name}`); } }, 'Switch'), h('span.small', {}, `Mastery ${masteryLevel(c.kills)}`)])));
        none.hidden = s.roster.length > 0;
      },
    };
    return view;
  },
};
