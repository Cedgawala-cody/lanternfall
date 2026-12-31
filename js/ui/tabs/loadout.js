/* loadout.js - worn gear, forging, the bag and item details. */
import { h, text, show, disable, toggle, keyed, icon, attr } from '../dom.js';
import { art } from '../../engine/art.js';
import { fmt } from '../../core/bignum.js';
import { SLOTS, SLOT_KEYS, AFFIXES, SETS, ELEMENTS, rarity, LOOT, MYTHIC } from '../../config/balance.js';
import { itemName, mainStat, salvageValue, grade, gradeOf, gradeScore, gearScore, rollQuality } from '../../engine/items.js';
import { forgeCost } from '../../engine/stats.js';
import { PARTS, PART_KEYS, gearLook, lookOf, heroLook } from '../../config/cosmetics.js';
import { showGear, covered } from '../../engine/wardrobe.js';
import { gradeTier, rarityTier, gradeClass, luxClass, setLux } from '../fancy.js';

const STAT = { atk: 'attack', hp: 'life', def: 'defense' };
export const fxText = (fx) => Object.entries(fx).map(([k, v]) => `+${Math.round(v * 10) / 10}% ${AFFIXES[k].name.toLowerCase()}`).join(', ');

export default {
  id: 'loadout', label: 'Loadout', icon: 'bag',
  mount(root, g) {
    let pick = { slot: 'weapon' };                                 // { slot } for worn gear, { id } for the bag
    let sort = 'power', stale = true;

    /* ----- worn gear ----- */
    const gear = {}, gearBox = h('div.gear.gearbox');
    for (const slot of SLOT_KEYS) {
      const im = h('img.art', { alt: '' }), plus = h('span.pl'), lk = icon('lock'); lk.classList.add('lk');
      const tile = h('button.tile.sm', { type: 'button', 'aria-label': SLOTS[slot].name, onclick: () => { pick = { slot }; stale = true; view.update(); } }, im, plus, lk);
      const nm = h('div.nm'), gr = h('b.grade'), sub = h('span'), subRow = h('div.dim.small', {}, gr, ' ', sub);
      const cg = h('span'), cd = h('span');
      const btn = h('button.btn.slim', { type: 'button', onclick: (e) => { if (g.sim.forge(slot, e.shiftKey ? 10 : 1)) { g.chimes.play('forge'); g.changed(); } } }, 'Forge');
      const row = h('div.gear-row', {}, tile, h('div', {}, nm, subRow), h('div.forge.no-forge', {}, btn, h('div.cost', {}, h('span', {}, icon('gold'), cg), h('span', {}, icon('dust'), cd))));
      gear[slot] = { row, im, plus, lk, tile, nm, sub, gr, cg, cd, btn };
      gearBox.append(row);
    }
    const overall = h('span', { title: 'Average grade of all eight slots' });
    const forgeAll = h('button.btn.go.no-forge', { type: 'button', onclick: () => { const n = g.sim.forgeAll(); if (n) { g.chimes.play('forge'); g.toast(`Forged ${n} time${n > 1 ? 's' : ''}`); g.changed(); } } }, 'Forge evenly');

    /* ----- the hero, dressed in it ----- */
    const you = h('img', { alt: 'Your hero wearing this gear' }), coverText = h('span.small'), cover = h('div', {}, coverText, h('button.btn.slim', { type: 'button', style: { 'margin-top': '6px' }, onclick: () => { showGear(g.s); g.gear(); } }, 'Show my gear'));

    /* ----- bag ----- */
    const count = h('span.dim.small'), bag = h('div.tiles'), empty = h('p.dim', {}, 'Your bag is empty. Kept items land here.');
    const sorter = h('select', { 'aria-label': 'Sort bag', onchange: () => { sort = sorter.value; stale = true; view.update(); } },
      h('option', { value: 'power' }, 'Best first'), h('option', { value: 'grade' }, 'By grade'), h('option', { value: 'rarity' }, 'By rarity'), h('option', { value: 'slot' }, 'By slot'), h('option', { value: 'new' }, 'Newest'));
    const best = h('button.btn.slim', { type: 'button', onclick: () => { const n = g.sim.equipBest(); g.toast(n ? `Equipped ${n} upgrade${n > 1 ? 's' : ''}` : 'You are already wearing your best gear'); g.gear(); } }, 'Equip best');
    const junk = h('button.btn.slim', { type: 'button', onclick: () => { const n = g.sim.salvageAll(2); g.toast(n ? `Salvaged ${n} item${n > 1 ? 's' : ''}` : 'Nothing at Rare or below to salvage'); g.changed(); } }, 'Salvage Rare and below');

    const detail = h('div.detail.well');
    root.append(h('div.cols.loadout', {},
      h('section', {}, h('div.row.spread', { style: { 'margin-bottom': '12px' } }, h('h2', {}, 'Worn gear ', overall), h('span.autonote.if-forge', {}, icon('auto', 18), 'Autopilot does the forging'), h('button.btn.slim', { type: 'button', onclick: () => g.renderer.open('grind', false, 'enh') }, 'Enhance'), forgeAll), h('div.dressed', {}, you, h('div', {}, h('p', {}, 'What you equip is what you wear.'), cover)), gearBox,
        h('p.dim.small', { style: { 'margin-top': '10px' } }, 'Weapons stay with you through every ascension and transcension, forge level included. Forge levels belong to the slot, so new gear keeps them. Shift-click forges 10 times. Grades run F, E, D, C, B, A, S, SS, SSS, SSX, SXX, XXX and beyond, each from \u2212\u2212 to ++. They rate rarity and rolls, not item level.')),
      h('section', {}, h('div.row.spread', { style: { 'margin-bottom': '12px' } }, h('h2', {}, 'Bag ', count), sorter), h('div.row', { style: { 'margin-bottom': '12px' } }, best, junk), empty, bag),
      h('section.detail-col', {}, h('h2', { style: { 'margin-bottom': '12px' } }, 'Details'), detail)));

    const find = () => (pick?.slot ? g.s.equipped[pick.slot] : pick?.id ? g.s.inventory.find((x) => x.id === pick.id) : null);

    /** Every piece of gear has its own look; show the hero wearing it. */
    function lookPreview(it) {
      const part = PART_KEYS.find((k) => PARTS[k].from === it.slot), l = gearLook(it), sc = gearScore(g.s.equipped);
      const im = art.hero(h('img', { alt: '' }), heroLook({ ...g.s, looks: { ...g.s.looks, dyes: {}, worn: { ...g.s.looks.worn, [part]: l } } }, g.sim.st.cls), gradeTier(sc), Math.floor(sc));
      return h('div.itemlook', {}, im, h('div', {}, h('div.dim.small', {}, `${PARTS[part].name} look`), h('b', {}, lookOf(part, l).name), h('div.dim.small', {}, 'Exactly what your hero wears')));
    }
    function drawDetail() {
      const it = find();
      if (!it) { detail.style.removeProperty('--c'); detail.replaceChildren(h('p.dim', {}, pick?.slot ? `Nothing worn in the ${SLOTS[pick.slot].name.toLowerCase()} slot yet.` : 'Pick an item to see its stats.')); return; }
      const worn = !!pick.slot, r = rarity(it.rar), forge = g.s.forge[it.slot], set = it.set && SETS[it.set], have = set ? g.sim.st.sets[it.set] || 0 : 0;
      const delta = worn ? 0 : g.sim.compare(it), change = Math.round((10 ** delta - 1) * 100);
      detail.style.setProperty('--c', r.color);
      detail.replaceChildren(...[
        h('div.badges', {}, h('span.gradebig' + gradeClass(gradeScore(it)), { style: { color: grade(it).color } }, grade(it).text), h('div', {}, h('div.rarname' + luxClass(rarityTier(it.rar)), {}, r.name), h('div.dim.small', {}, `Rolled ${Math.round(rollQuality(it) * 100)}% of its best`))),
        h('div.title' + luxClass(rarityTier(it.rar)), {}, itemName(it) + (worn && forge ? ` +${forge}` : '')),
        h('p.dim.small', {}, `${SLOTS[it.slot].name}, item level ${it.ilvl}${it.el ? `, ${ELEMENTS[it.el].name}` : ''}`),
        h('p', { style: { 'font-size': '19px', 'font-weight': '700', 'margin-top': '10px' } }, `+${fmt(mainStat(it, forge))} ${STAT[SLOTS[it.slot].stat]}`),
        !worn && h(change >= 0 ? 'p.good' : 'p.bad', {}, change === 0 ? 'About as strong as what you wear' : `${change > 0 ? '+' : '\u2212'}${Math.abs(change)}% power if equipped`),
        h('div.acts.fill', {},
          !worn && h('button.btn.go.slim', { type: 'button', onclick: () => { g.sim.wear(it); pick = { slot: it.slot }; g.gear(it.rar >= MYTHIC); } }, 'Equip'),
          h('button.btn.slim', { type: 'button', onclick: () => { it.lock = !it.lock; g.sim.dirty.inventory = true; g.changed(it.rar >= MYTHIC); view.update(); } }, it.lock ? 'Unlock' : 'Lock'),
          !worn && !it.lock && h('button.btn.slim', { type: 'button', onclick: () => { g.sim.salvage(it.id); pick = null; g.changed(); view.update(); } }, [icon('dust', 16), `Salvage +${fmt(salvageValue(it, g.s.runBest).ceil())}`])),
        h('ul', {}, it.affixes.map((a) => h('li', {}, `+${a.v}% ${AFFIXES[a.k].name.toLowerCase()}`))),
        set && h('div.setbox', {}, h('b', { style: { color: set.color } }, `${set.name} set, ${have} worn`),
          h('div', { class: have >= 2 ? '' : 'off' }, `2 pieces: ${fxText(set.two)}`), h('div', { class: have >= 4 ? '' : 'off' }, `4 pieces: ${fxText(set.four)}`)),
        lookPreview(it),
        it.lock && h('p.dim.small', { style: { 'margin-top': '8px' } }, worn ? 'Locked: auto-equip will not replace it.' : 'Locked: it cannot be salvaged.')].filter(Boolean));
    }

    function drawBag() {
      const inv = g.s.inventory, delta = new Map(inv.map((it) => [it.id, g.sim.compare(it)]));
      const by = { power: (a, b) => delta.get(b.id) - delta.get(a.id), grade: (a, b) => gradeScore(b) - gradeScore(a) || b.ilvl - a.ilvl, rarity: (a, b) => b.rar - a.rar || b.ilvl - a.ilvl, slot: (a, b) => SLOT_KEYS.indexOf(a.slot) - SLOT_KEYS.indexOf(b.slot) || b.rar - a.rar, new: (a, b) => b.id - a.id }[sort];
      keyed(bag, [...inv].sort(by), (it) => it.id, (it) => {
        const im = h('img.art', { alt: '' }), up = h('span.up', { title: 'Upgrade' }, '\u25b2'), lk = icon('lock'); lk.classList.add('lk');
        art.item(im, it);
        const el = h('button.tile', { type: 'button', 'aria-label': `${rarity(it.rar).name} ${itemName(it)}, grade ${grade(it).text}`, title: `${itemName(it)}\n${rarity(it.rar).name}, grade ${grade(it).text}, item level ${it.ilvl}`, onclick: () => { pick = { id: it.id }; stale = true; view.update(); }, style: { '--c': rarity(it.rar).color } },
          im, up, lk, h('span.gr', {}, h('b' + gradeClass(gradeScore(it)), { style: { color: grade(it).color } }, grade(it).text)), it.set && h('span.st', { style: { '--set': SETS[it.set].color } }));
        if (it.rar >= 4) el.classList.add('high');
        el.dataset.shine = rarityTier(it.rar);
        el.up = up; el.lk = lk;
        return el;
      }, (el, it) => { show(el.up, delta.get(it.id) > 0.002); show(el.lk, it.lock); attr(el, 'aria-pressed', pick?.id === it.id); });
      text(count, `${inv.length} of ${LOOT.inventoryCap}`); show(empty, !inv.length);
    }

    const view = {
      open() { stale = true; },
      update() {
        const { s, sim } = g;
        for (const slot of SLOT_KEYS) {                // costs change every tick, art only when gear does
          const v = gear[slot], c = forgeCost(s, slot);
          text(v.cg, fmt(c.gold)); text(v.cd, fmt(c.dust)); toggle(v.cg, 'no', s.gold.lt(c.gold)); toggle(v.cd, 'no', s.dust.lt(c.dust)); disable(v.btn, !sim.canForge(slot));
        }
        disable(forgeAll, !SLOT_KEYS.some((k) => sim.canForge(k)));
        if (!sim.dirty.inventory && !stale) return;
        sim.dirty.inventory = false; stale = false;
        for (const slot of SLOT_KEYS) {
          const v = gear[slot], it = s.equipped[slot], f = s.forge[slot];
          show(v.im, it); show(v.lk, it?.lock); text(v.plus, f ? `+${f}` : ''); attr(v.tile, 'aria-pressed', pick?.slot === slot);
          text(v.nm, it ? itemName(it) : 'Empty'); const gd = it && grade(it); show(v.gr, it); if (it) { text(v.gr, gd.text); v.gr.style.color = gd.color; setLux(v.gr, gradeTier(gradeScore(it))); }
          setLux(v.nm, it ? rarityTier(it.rar) : 0); v.tile.dataset.shine = it ? rarityTier(it.rar) : 0;
          text(v.sub, it ? `${rarity(it.rar).name}, +${fmt(mainStat(it, f))} ${STAT[SLOTS[slot].stat]}` : SLOTS[slot].name);
          if (it) { art.item(v.im, it); v.row.style.setProperty('--c', rarity(it.rar).color); } else v.row.style.removeProperty('--c');
        }
        const sc = gearScore(s.equipped), hid = covered(s); art.hero(you, heroLook(s, sim.st.cls), gradeTier(sc), Math.floor(sc));
        show(cover, hid); text(coverText, `Your wardrobe covers ${hid} piece${hid === 1 ? '' : 's'}. `);
        const og = gradeOf(gearScore(s.equipped)); text(overall, og.text); overall.style.color = og.color; setLux(overall, gradeTier(gearScore(s.equipped)));
        drawBag(); drawDetail();
      },
    };
    return view;
  },
};
