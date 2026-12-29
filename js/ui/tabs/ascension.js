/* ascension.js - prestige, the constellation tree and Transcendence. */
import { h, text, show, disable, toggle, attr } from '../dom.js';
import { fmt } from '../../core/bignum.js';
import { ASCEND, TRANSCEND, CONSTELLATION, rarity, LAST_BASE_TIER } from '../../config/balance.js';
import { shardGain, canAscend, ascend, nodeCost, nodeOpen, nodeMaxed, canBuyNode, buyNode, canTranscend, emberGain, transcend } from '../../engine/progress.js';
import { rank } from '../../engine/stats.js';
import { dialog } from '../overlay.js';

export default {
  id: 'ascension', label: 'Ascension', icon: 'star',
  mount(root, g) {
    let pick = 'wick';
    const nodes = {}, NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    const map = h('div.sky-map', {}, svg);
    for (const [id, n] of Object.entries(CONSTELLATION)) {
      let line = null;
      if (n.req) {
        const a = CONSTELLATION[n.req];
        line = document.createElementNS(NS, 'line');
        for (const [k, v] of Object.entries({ x1: a.x, y1: a.y, x2: n.x, y2: n.y })) line.setAttribute(k, v);
        svg.append(line);
      }
      const lv = h('span'), el = h('button.node', { type: 'button', style: { left: n.x + '%', top: n.y + '%' }, onclick: () => { pick = id; view.update(); }, ondblclick: () => buy(false) }, h('span.orb', {}, lv), n.name);
      nodes[id] = { el, lv, line }; map.append(el);
    }
    const buy = (max) => { if (buyNode(g.s, pick, max)) { g.sim.recompute(); g.chimes.play('forge'); g.gear(true); view.update(); } };
    const nName = h('h3'), nText = h('p'), nInfo = h('p.dim.small');
    const b1 = h('button.btn.go', { type: 'button', onclick: () => buy(false) }), bMax = h('button.btn', { type: 'button', onclick: () => buy(true) }, 'Buy max');

    const aText = h('p'), aBtn = h('button.btn.go', { type: 'button', onclick: askAscend });
    const tText = h('p'), tBtn = h('button.btn.go', { type: 'button', onclick: askTranscend });
    const bonus = h('p.dim.small');

    function askAscend() {
      dialog('Ascend?', [h('p', {}, `You will gain ${fmt(shardGain(g.s))} Soul Shards and a permanent +${ASCEND.perAscension * 100}% attack, life and defense.`),
        h('p', { style: { 'margin-top': '10px' } }, 'This run ends: floor, level, gold, dust, worn gear, bag and forge levels start over, including locked items. Relics, companions, gems and milestones stay.')],
      [{ label: 'Keep going' }, { label: 'Ascend', kind: 'go', run: () => { const n = ascend(g.s); g.sim.restart(); g.chimes.play('prestige'); g.toast(`Ascended with ${fmt(n)} Soul Shards. Spend them in the constellation.`); g.gear(true); } }]);
    }
    function askTranscend() {
      dialog('Transcend?', [h('p', {}, `You will gain ${emberGain(g.s)} Ember${emberGain(g.s) > 1 ? 's' : ''}. Each one multiplies attack, life and defense by ${TRANSCEND.powerPerEmber} forever, and ${rarity(LAST_BASE_TIER + g.s.tierUnlock + 1).name} gear starts dropping.`),
        h('p', { style: { 'margin-top': '10px' } }, 'This resets everything an Ascension resets, plus Soul Shards and the constellation. Relics, companions, gems and milestones stay.')],
      [{ label: 'Not yet' }, { label: 'Transcend', kind: 'go', run: () => { const tier = rarity(LAST_BASE_TIER + g.s.tierUnlock + 1).name, n = transcend(g.s); g.sim.restart(); g.chimes.play('prestige'); g.toast(`Transcended. ${n} Ember${n > 1 ? 's' : ''} gained, ${tier} gear unlocked.`); g.gear(true); } }]);
    }

    root.append(h('div.cols.asc', {},
      h('section', {}, h('h2', { style: { 'margin-bottom': '12px' } }, 'Constellation'), map),
      h('div', {},
        h('section.sect', {}, h('div.well', {}, nName, h('div', { style: { margin: '6px 0 12px' } }, nText, nInfo), h('div.row', {}, b1, bMax))),
        h('section.sect', {}, h('h2', {}, 'Ascend'), aText, h('div', { style: { margin: '12px 0 8px' } }, aBtn), bonus),
        h('section.sect', {}, h('h2', {}, 'Transcend'), tText, h('div', { style: { margin: '12px 0 0' } }, tBtn)))));

    const view = {
      update() {
        const { s } = g;
        for (const [id, v] of Object.entries(nodes)) {
          const lv = rank(s, id), n = CONSTELLATION[id];
          text(v.lv, n.cap === 1 ? (lv ? '\u2713' : '\u2013') : lv);
          toggle(v.el, 'has', lv > 0); toggle(v.el, 'can', canBuyNode(s, id)); toggle(v.el, 'shut', !nodeOpen(s, id)); attr(v.el, 'aria-pressed', id === pick);
          if (v.line) attr(v.line, 'class', lv > 0 ? 'lit' : '');
        }
        const n = CONSTELLATION[pick], lv = rank(s, pick), maxed = nodeMaxed(s, pick), open = nodeOpen(s, pick);
        text(nName, n.name); text(nText, n.text);
        text(nInfo, maxed ? 'Fully lit.' : !open ? `Light ${CONSTELLATION[n.req].name} first.` : `Rank ${lv}${n.cap ? ` of ${n.cap}` : ''}. You have ${fmt(s.shards)} Soul Shards.`);
        text(b1, maxed ? 'Complete' : `Light for ${fmt(nodeCost(s, pick))} shards`); disable(b1, !canBuyNode(s, pick)); disable(bMax, !canBuyNode(s, pick)); show(bMax, n.cap !== 1);
        const ok = canAscend(s);
        text(aText, ok ? `End this run and turn floor ${s.runBest} into Soul Shards. Going deeper first pays more.` : `Reach floor ${ASCEND.minFloor} in one run to ascend. Your best this run is ${s.runBest}.`);
        text(aBtn, ok ? `Ascend for ${fmt(shardGain(s))} shards` : `Ascend at floor ${ASCEND.minFloor}`); disable(aBtn, !ok);
        text(bonus, `Ascended ${s.stats.ascensions} time${s.stats.ascensions === 1 ? '' : 's'}: +${fmt(s.stats.ascensions * ASCEND.perAscension * 100)}% attack, life and defense.`);
        const tk = canTranscend(s);
        text(tText, tk ? 'Leave the constellation behind for a much larger permanent bonus and a new gear rarity.'
          : `Needs floor ${TRANSCEND.minFloor} in one run (best ${s.runBest}) and ${TRANSCEND.minAscensions} Ascensions since the last time (${s.ascensions} so far). Unlocks gear beyond Mythic.`);
        text(tBtn, tk ? `Transcend for ${emberGain(s)} Ember${emberGain(s) > 1 ? 's' : ''}` : 'Not ready'); disable(tBtn, !tk);
      },
    };
    return view;
  },
};
