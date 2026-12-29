/* quests.js - story, contract board, guild rank and the trophy wall. */
import { h, text, bar, disable, toggle, icon, keyed, show, attr } from '../dom.js';
import { art } from '../../engine/art.js';
import { fmt } from '../../core/bignum.js';
import { QUESTS } from '../../config/quests.js';
import { CALAMITIES, CALAMITY_EVERY, CALAMITY_KEYS, bossFor, nextCalamity } from '../../config/bosses.js';
import { story, claimStory, contract, claimContract, swapContract, guildRank, guildGrade, claimQuests, questsReady } from '../../engine/quests.js';
import { readyCount } from '../../engine/progress.js';
import { subnav } from '../subnav.js';
import milestones from './milestones.js';
import { gradeClass } from '../fancy.js';

export default {
  id: 'quests', label: 'Quests', icon: 'scroll',
  mount(root, g) {
    const done = (sound = 'rare') => { g.chimes.play(sound); g.changed(true); view.update(); };

    /* story */
    const sNum = h('p.dim.small'), sTitle = h('h2.story-title'), sText = h('p.story-text'), sBar = bar('var(--accent)', false), sCount = h('p.small.dim');
    const sGems = h('span'), sBtn = h('button.btn', { type: 'button', onclick: () => { const n = claimStory(g.s); if (n) { g.toast(`+${n} gems`); done('legendary'); } } }, icon('gems', 16), sGems);

    /* board */
    const all = h('button.btn.go', { type: 'button', onclick: () => { const r = claimQuests(g.s, g.sim.st); if (r.count) { g.toast(`${r.count} quest${r.count > 1 ? 's' : ''} done, +${fmt(r.gems)} gems`); done('legendary'); } } }, 'Claim all');
    const auto = h('input', { type: 'checkbox', onchange: () => { g.s.settings.autoQuest = auto.checked; g.changed(); } });
    const board = h('div.board');
    const make = (q) => {
      const v = { b: bar('#6a78d1', true) };
      v.btn = h('button.btn.go.slim', { type: 'button', onclick: () => { const c = claimContract(g.s, q.id, g.sim.st); if (c) { g.toast(`${c.title} done. +${c.gems} gems, ${fmt(c.gold)} gold, ${fmt(c.dust)} dust`); done(); } } }, 'Claim');
      v.swap = h('button.btn.slim.quiet', { type: 'button', title: `Replace this contract for ${QUESTS.swapGems} gems`, onclick: () => { if (swapContract(g.s, q.id)) { g.changed(); view.update(); } } }, `Swap (${QUESTS.swapGems})`);
      v.gold = h('span'); v.dust = h('span');
      const c = contract(g.s, q, g.sim.st);
      const el = h('article.contract', {}, h('div.row.spread', {}, h('h3', {}, c.title), h(`b.rank${gradeClass(q.rank / QUESTS.ranksPerLetter)}`, { style: { color: c.grade.color }, title: 'Contract rank' }, c.grade.text)),
        h('p', {}, c.text), v.b, h('div.row.small', {}, h('span.coin', {}, icon('gems', 16), String(c.gems)), h('span.coin', { title: 'Guild Marks' }, icon('marks', 16), String(c.marks)), h('span.coin', {}, icon('gold', 16), v.gold), h('span.coin', {}, icon('dust', 16), v.dust)), h('div.acts.fill', {}, v.btn, v.swap));
      el.v = v;
      return el;
    };

    /* guild */
    const rank = h('span.guild-rank'), rankText = h('p.dim'), rankBar = bar('#6a78d1', true);

    /* trophies */
    const next = h('p.dim'), wall = h('div.wall'), slots = {};
    CALAMITY_KEYS.forEach((id, i) => {
      const c = CALAMITIES[id], im = h('img', { alt: '' }), n = h('span.count'), tale = h('p.dim.small'), bonus = h('b.small');
      art.enemy(im, { ...bossFor((i + 1) * CALAMITY_EVERY), name: c.name });
      const nm = h('h3'), el = h('article.trophy', {}, im, h('div', {}, nm, bonus, tale), n);
      slots[id] = { el, n, nm, tale, bonus }; wall.append(el);
    });

    const metHead = h('p.dim'), zoo = h('div.zoo');

    const top = h('div.cols.quest-top', {},
        h('section.story', {}, sNum, sTitle, sText, sBar, h('div.row.spread', { style: { 'margin-top': '10px' } }, sCount, sBtn)),
        h('section.well', {}, h('div.row.spread', {}, h('h2', {}, 'Adventurer rank'), rank), rankText, rankBar)), boardSect = h('section.sect', {}, h('div.row.spread', { style: { 'margin-bottom': '12px' } }, h('h2', {}, 'Contracts'), h('div.row.gap', {}, h('label.check', {}, auto, 'Claim automatically'), all)), board), trophySect = h('section.sect', {}, h('h2', {}, 'Trophies'), next, wall), zooSect = h('section.sect', {}, h('h2', {}, 'Wanderers'), metHead, zoo);

    const mile = h('section.sect'), mv = milestones.mount(mile, g), nav = subnav([['board', 'Contracts', [top, boardSect]], ['miles', 'Milestones', [mile]], ['trophies', 'Trophies', [trophySect, zooSect]]]);
    root.append(nav.el, top, boardSect, mile, trophySect, zooSect);
    const view = {
      update() {
        mv.update(); nav.badge('board', questsReady(g.s)); nav.badge('miles', readyCount(g.s));
        const { s, sim } = g, q = story(s);
        text(sNum, q.written ? `Story, chapter ${q.number}` : `Story, chapter ${q.number} (the stairs go on)`); text(sTitle, q.title); text(sText, q.text);
        sBar.set(Math.min(1, q.value / q.goal)); text(sCount, `${goalText(q)}: ${fmt(Math.min(q.value, q.goal))} of ${fmt(q.goal)}`);
        text(sGems, q.ready ? `Claim ${q.gems}` : q.gems); disable(sBtn, !q.ready); toggle(sBtn, 'go', q.ready);
        auto.checked = s.settings.autoQuest; disable(all, !questsReady(s));

        keyed(board, s.quests.board, (x) => x.id, make, (el, x) => {
          const c = contract(s, x, sim.st), v = el.v;
          v.b.set(Math.min(1, c.value / c.goal), `${fmt(Math.min(c.value, c.goal))} / ${fmt(c.goal)}`);
          text(v.gold, fmt(c.gold)); text(v.dust, fmt(c.dust)); show(v.btn, c.ready); show(v.swap, !c.ready); disable(v.swap, s.gems < QUESTS.swapGems); toggle(el, 'ready', c.ready);
        });
        const r = guildRank(s), gg = guildGrade(s), part = s.quests.done % QUESTS.contractsPerRank;
        text(rank, gg.text); rank.style.color = gg.color; attr(rank, 'class', 'guild-rank' + gradeClass(r / QUESTS.ranksPerLetter).replaceAll('.', ' '));
        text(rankText, `+${Math.round(r * QUESTS.perRank * 100)}% gold and experience, forever.`);
        rankBar.set(part / QUESTS.contractsPerRank, `${part} of ${QUESTS.contractsPerRank} contracts to the next rank`);

        const met = Object.keys(s.met).filter((id) => g.library.monster(id));
        text(metHead, met.length ? `Strays from other dungeons. You have beaten ${Object.keys(s.met).length} of ${g.library.names.size} kinds.` : 'Strays from other dungeons turn up as their pictures arrive. Each kind you beat is listed here.');
        keyed(zoo, met, (id) => id, (id) => h('figure', {}, h('img', { src: g.library.monster(id), alt: '' }), h('figcaption', {}, g.library.names.get(id))));
        const f = nextCalamity(s.bestCalamity + 1);
        text(next, `A Calamity waits every ${CALAMITY_EVERY} floors. The next trophy is on floor ${f}: ${bossFor(f).name}. Trophies are never lost.`);
        for (const id of CALAMITY_KEYS) {
          const n = s.trophies[id] || 0, v = slots[id];
          text(v.nm, n ? CALAMITIES[id].name : 'Not beaten yet'); text(v.tale, n ? CALAMITIES[id].tale : ''); text(v.bonus, `${CALAMITIES[id].bonus} each`); text(v.n, n ? `\u00d7${n}` : ''); toggle(v.el, 'none', !n);
        }
      },
    };
    return view;
  },
};
function goalText(q) {
  return { best: 'Reach floor', forges: 'Forge', bosses: 'Bosses beaten', pulls: 'Summons', ascend: 'Ascensions', transcend: 'Transcensions', trophies: 'Trophies', grade: `Items graded ${'FEDCBA'[q.arg] || 'S'} or better` }[q.kind] || q.kind;
}
