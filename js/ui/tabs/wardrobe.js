/* wardrobe.js - choose looks part by part, dye them, design new ones, save outfits. */
import { h, text, icon } from '../dom.js';
import { art } from '../../engine/art.js';
import { fmt } from '../../core/bignum.js';
import { PARTS, PART_KEYS, lookOf, heroLook } from '../../config/cosmetics.js';
import { design, designPrice, saveOutfit, wearOutfit } from '../../engine/wardrobe.js';
import { gearScore } from '../../engine/items.js';
import { gradeTier } from '../fancy.js';
import { rarity } from '../../config/balance.js';

const PAGE = 48;
export default {
  id: 'wardrobe', label: 'Wardrobe', icon: 'shirt',
  mount(root, g) {
    let part = 'hat', shown = PAGE, drawn = '';
    const big = h('img', { alt: 'Your hero' }), pickers = h('div.partlist'), grid = h('div.looks'), title = h('h2'), sub = h('p.dim.small');
    const more = h('button.btn', { type: 'button', onclick: () => { shown += PAGE; redraw(); } }, 'Show more');
    const color = h('input', { type: 'color', 'aria-label': 'Dye colour', onchange: () => { g.s.looks.dyes[part] = color.value; changed(); } });
    const undye = h('button.btn.slim', { type: 'button', onclick: () => { delete g.s.looks.dyes[part]; changed(); } }, 'Remove dye');
    const cost = h('span'), make = h('button.btn.go.slim', { type: 'button', onclick: () => { const l = design(g.s, part); if (!l) return; g.s.looks.worn[part] = l; g.chimes.play('summon'); g.toast(`The tailor made: ${lookOf(part, l).name}`); changed(); } }, 'Design a new one', h('span.price', {}, icon('gold', 16), cost));
    const name = h('input', { type: 'text', maxlength: '30', placeholder: 'Outfit name', 'aria-label': 'Outfit name' }), outfits = h('div.row');
    const save = h('button.btn.slim', { type: 'button', onclick: () => { saveOutfit(g.s, name.value.trim() || `Outfit ${g.s.looks.outfits.length + 1}`); name.value = ''; changed(); } }, 'Save outfit');
    const match = h('button.btn.slim', { type: 'button', onclick: () => { g.s.looks.worn = {}; g.s.looks.dyes = {}; changed(); } }, 'Match all to gear');
    const redraw = () => { drawn = ''; view.update(); };
    const changed = () => { g.bus.emit('gear'); g.changed(); redraw(); };
    const wear = (v) => { if (v === null) delete g.s.looks.worn[part]; else g.s.looks.worn[part] = v; changed(); };
    const paint = (im, over = {}) => { const s = g.s, sc = gearScore(s.equipped); return art.hero(im, heroLook({ ...s, looks: { ...s.looks, worn: { ...s.looks.worn, ...over } } }, g.sim.st.cls), gradeTier(sc), Math.floor(sc)); };

    root.append(h('div.cols.wardrobe', {},
      h('section', {}, h('div.mirror', {}, big), h('div.row', { style: { margin: '10px 0 16px' } }, match), h('h3', { style: { 'margin-bottom': '8px' } }, 'Outfits'), h('div.row', {}, name, save), outfits),
      h('section', {}, pickers, h('div.row.spread', { style: { margin: '16px 0 10px' } }, h('div', {}, title, sub), h('div.row', {}, h('label.row', {}, 'Dye', color), undye, make)), grid, h('div.row', { style: { 'justify-content': 'center', 'margin-top': '12px' } }, more))));

    const tile = (label, over, on, click, col) => h('button.look', { type: 'button', 'aria-pressed': String(on), title: label, style: { '--c': col || '#48538a' }, onclick: click }, paint(h('img', { alt: '' }), { [part]: over }), h('span', {}, label));
    const view = {
      open() { drawn = ''; },
      update() {
        const { s } = g, p = PARTS[part], own = s.looks.own[part], worn = s.looks.worn[part];
        text(cost, fmt(designPrice(s))); make.disabled = s.gold.lt(designPrice(s));
        const key = JSON.stringify([part, shown, s.looks.worn, s.looks.dyes, s.looks.outfits.length, own.length, PART_KEYS.map((k) => s.equipped[PARTS[k].from]?.id), s.cls.seed]);
        if (key === drawn) return;
        drawn = key;
        paint(big);
        pickers.replaceChildren(...PART_KEYS.map((k) => h('button.btn.slim' + (k === part ? '.go' : ''), { type: 'button', onclick: () => { part = k; shown = PAGE; redraw(); } }, PARTS[k].name)));
        const now = heroLook(s, g.sim.st.cls)[part];
        text(title, `${p.name}: ${own.length} look${own.length === 1 ? '' : 's'}`); text(sub, `Put on any new ${p.from} and its look is yours for good, or have the tailor invent one.`);
        color.value = s.looks.dyes[part] || now?.c || '#8a4b5c'; undye.disabled = !s.looks.dyes[part];
        const same = (l) => typeof worn === 'object' && worn?.s === l.s;
        grid.replaceChildren(tile('Match my gear', undefined, worn === undefined, () => wear(null)), ...(['hat', 'outfit', 'weapon'].includes(part) ? [tile('Class look', 'class', worn === 'class', () => wear('class'))] : []), ...(p.hide ? [tile('Hidden', 'none', worn === 'none', () => wear('none'))] : []),
          ...own.slice(0, shown).map((l) => tile(lookOf(part, l).name, l, same(l), () => wear(l), rarity(l.r).color)));
        more.hidden = own.length <= shown;
        outfits.replaceChildren(...s.looks.outfits.map((o, i) => h('span.row', { style: { gap: '2px', 'margin-top': '8px' } }, h('button.btn.slim', { type: 'button', onclick: () => { wearOutfit(s, i); changed(); } }, o.name), h('button.btn.slim', { type: 'button', 'aria-label': `Delete ${o.name}`, title: 'Delete', onclick: () => { s.looks.outfits.splice(i, 1); changed(); } }, '\u00d7'))));
      },
    };
    return view;
  },
};
