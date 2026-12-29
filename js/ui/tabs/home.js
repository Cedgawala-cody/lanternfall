/* home.js - your house. */
import { h, icon } from '../dom.js';
import { art } from '../../engine/art.js';
import { page, btn } from '../page.js';
import { fmt } from '../../core/bignum.js';
import * as M from '../../features/home.js';
import { find, petArt, petInfo } from '../../features/pets.js';
import { heroLook } from '../../config/cosmetics.js';
import { gradeOf } from '../../engine/items.js';

export default {
  id: 'home', label: 'My house', icon: 'home',
  mount(root, g) {
    let spot = -1, paint = false;
    const saved = () => { g.sim.recompute(); g.changed(true); view.update(); };
    const view = page(root, g, { stamp: () => JSON.stringify([spot, g.s.home, g.s.pets.pal, g.s.pets.own.length, g.s.looks.worn]), draw: ({ t, can }) => {
      const { s } = g, H = s.home, item = (id) => H.own.find((f) => f.id === id), items = M.SPOTS.map((p, i) => ({ ...p, f: item(H.spots[i]) && M.furniture(item(H.spots[i])) })).filter((x) => x.f);
      const im = h('img.roompic', { alt: 'Your room' }); art.apply(im, 'room', 'room', { wall: M.WALLS[H.wall], floor: M.WALLS[H.floor], items });
      const pals = [s.pets.pal, ...s.pets.own.map((p) => p.id).filter((id) => id !== s.pets.pal)].slice(0, 3).map((id) => find(s, id)).filter(Boolean), at = M.SPOTS[spot], list = H.own.map((f) => ({ f, d: M.furniture(f) })).filter(({ d }) => !at || d.where === at.on).sort((a, b) => b.d.comfort - a.d.comfort);
      return [h('div.headrow', {}, h('div', {}, h('h2', {}, `Comfort ${fmt(M.comfort(s))}`), h('p.dim.small', {}, `+${(M.comfort(s) * 0.2).toFixed(1)}% gold and experience, for good. Pieces in storage count for a tenth.`)), h('div.row', {}, btn('Walk around inside', () => g.house.mine(), '.go.slim'), btn('Decorate for me', () => { M.decorate(s); spot = -1; saved(); }, '.slim'), can(btn(['Buy furniture, ', icon('gold', 16), t(() => fmt(M.price(s)))], () => { const d = M.buy(s); if (d) { g.toast(`The carpenter brings: ${d.name}`); g.chimes.play('rare'); saved(); } }, '.go.slim'), () => s.gold.gte(M.price(s))))),
        h('div.room', {}, im, art.hero(h('img.roomhero', { alt: '' }), heroLook(s, g.sim.st.cls), 0), pals.map((p, i) => art.pet(h('img.roompet', { alt: petInfo(p).name, title: petInfo(p).name, style: { left: `${[56, 23, 74][i]}%`, bottom: `${[2, 4, 5][i]}%`, 'animation-delay': `${i * -1.3}s` } }), petArt(p))), M.SPOTS.map((p, i) => h('button.spot', { type: 'button', class: `spot${i === spot ? ' on' : ''}${H.spots[i] ? '' : ' free'}`, 'aria-label': `${p.on === 'wall' ? 'Wall' : 'Floor'} place ${i + 1}: ${item(H.spots[i]) ? M.furniture(item(H.spots[i])).name : 'empty'}`, style: { left: `${(p.x - 16) / 2}%`, top: `${p.on === 'wall' ? 10 : 54}%`, height: `${p.on === 'wall' ? 34 : 36}%` }, onclick: () => { spot = spot === i ? -1 : i; view.update(); } }))),
        h('details.fold', { open: paint, ontoggle: (e) => { paint = e.target.open; } }, h('summary', {}, 'Paint the room'), h('div.row.spread', { style: { margin: '10px 0' } }, h('div.swatches', {}, 'Walls ', M.WALLS.map((c, i) => h('button', { type: 'button', 'aria-label': `Wall colour ${i + 1}`, 'aria-pressed': String(H.wall === i), style: { background: c }, onclick: () => { H.wall = i; saved(); } }))), h('div.swatches', {}, 'Floor ', M.WALLS.map((c, i) => h('button', { type: 'button', 'aria-label': `Floor colour ${i + 1}`, 'aria-pressed': String(H.floor === i), style: { background: c }, onclick: () => { H.floor = i; saved(); } }))))),
        h('section.sect', {}, h('div.headrow', {}, h('div', {}, h('h2', {}, at ? `For this place on the ${at.on}` : `Storage: ${H.own.length} of ${M.HOME.keep}`), h('p.dim.small', {}, at ? 'Choose a piece.' : 'Click a place in the room first, then a piece. The workshop makes furniture too.')), at && H.spots[spot] > 0 && btn('Clear this place', () => { H.spots[spot] = 0; saved(); }, '.slim')), h('div.stable', {}, list.map(({ f, d }) => { const gr = gradeOf(f.score); return h('button.petcard', { type: 'button', disabled: !at, 'aria-pressed': String(H.spots.includes(f.id)), onclick: () => { M.put(s, spot, f.id); saved(); } }, art.apply(h('img', { alt: '' }), 'piece', d.kind, d), h('b', {}, d.name), h('span.small', {}, h('b', { style: { color: gr.color } }, gr.text), ` comfort ${d.comfort}`), H.spots.includes(f.id) && h('em', {}, 'In the room')); })))];
    } });
    return { open() { view.open(); }, update: view.update };
  },
};
