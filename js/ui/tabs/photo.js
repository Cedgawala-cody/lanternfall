/* photo.js - pose, pick a place, save the picture. Also emotes and how you make an entrance. */
import { giveFile } from '../phone.js';
import { h, icon } from '../dom.js';
import { art } from '../../engine/art.js';
import { btn } from '../page.js';
import { BIOMES, ELEMENTS, ELEMENT_KEYS } from '../../config/balance.js';
import { PLACES, person } from '../../config/people.js';
import { heroLook } from '../../config/cosmetics.js';
import { worn } from '../../config/titles.js';
import { SHAPES } from '../../config/classes.js';
import { heroInfo } from '../../features/heroes.js';
import { find, petArt, petInfo, stageOf } from '../../features/pets.js';
import { seatOf } from '../../engine/beast.js';
import { gearScore } from '../../engine/items.js';
import { gradeTier } from '../fancy.js';
import { riding as mountOf, mountArt } from '../../features/mounts.js';
import { steed } from '../../engine/steeds.js';

const EMOTES = [['hearts', false, 'Love'], ['star', true, 'Proud'], ['note', true, 'Singing'], ['bolt', false, 'Angry'], ['mug', false, 'Thirsty'], ['egg', false, 'Curious'], ['gift', false, 'Generous'], ['party', false, 'Celebrate']];
export default {
  id: 'photo', label: 'Photo and emotes', icon: 'camera',
  mount(root, g) {
    const K = 4, W = 320, H = 180, cv = h('canvas.photo', { width: W * K, height: H * K, role: 'img', 'aria-label': 'Your photo' }), c = cv.getContext('2d');
    const opt = (label, list, val) => { const s = h('select', { 'aria-label': label, onchange: draw }, list.map(([v, t]) => h('option', { value: v }, t))); s.value = val; return s; };
    const where = opt('Background', [...BIOMES.map((b, i) => [`b${i}`, b.name]), ...Object.entries(PLACES).filter(([k]) => k !== 'house').map(([k, p]) => [k, p.name])], 'b0'), pose = opt('Pose', [['line', 'In a line'], ['group', 'Close together'], ['jump', 'Everyone jumps'], ['solo', 'Just me']], 'group'), mood = opt('Light', [['day', 'Day'], ['dusk', 'Sunset'], ['night', 'Night'], ['old', 'Old photo']], 'day'), frame = opt('Frame', [['none', 'No frame'], ['white', 'White'], ['gold', 'Gold']], 'white');
    const flip = h('input', { type: 'checkbox', onchange: draw }), names = h('input', { type: 'checkbox', checked: true, onchange: draw });
    const load = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
    const pic = async (fill) => { const im = new Image(); fill(im); return im.src ? load(im.src) : null; };
    let turn = 0;
    async function draw() {
      const me = ++turn, { s, sim } = g, v = where.value, solo = pose.value === 'solo', jump = pose.value === 'jump', close = pose.value !== 'line';
      const bg = v[0] === 'b' && !isNaN(v[1]) ? await Promise.all(['sky', 'far', 'mid', 'ground'].map((l) => load(art.procedural('background', 'x', { index: +v.slice(1), cycle: 0, layer: l })))) : [await load(art.procedural('place', v, {}))];
      const steedy = mountOf(s), ride = steedy ? null : find(s, s.pets.ride), up = steedy || (ride && stageOf(ride) > 0), pal = find(s, s.pets.pal), cast = [];
      if (!solo) { for (const m of s.party) cast.push([await pic((im) => art.hero(im, person(m).look)), 48]); for (const id of s.heroes.line) cast.push([await pic((im) => art.fighter(im, heroInfo(id))), 48]); }
      const hero = await pic((im) => art.hero(im, heroLook(s, sim.st.cls), gradeTier(gearScore(s.equipped)), Math.floor(gearScore(s.equipped)))), mount = up && await pic((im) => (steedy ? art.mount(im, steedy.id) : art.pet(im, petArt(ride), true))), walk = pal && !(up && pal === ride) && !solo && await pic((im) => art.pet(im, petArt(pal)));
      if (me !== turn) return;
      c.imageSmoothingEnabled = false; c.setTransform(K, 0, 0, K, 0, 0); c.fillStyle = '#16323a'; c.fillRect(0, 0, W, H);
      const Z = 2.25; for (const im of bg) if (im) c.drawImage(im, 0, H - 80 * Z, im.naturalWidth * Z, im.naturalHeight * Z);
      const ground = H - 12 * Z, z = 1.7, mid = W / 2, gap = close ? 27 : 36, n = cast.length;
      cast.forEach(([im, w], i) => { if (!im) return; const side = i % 2 ? 1 : -1, k = Math.floor(i / 2) + 1, x = mid + side * (16 + k * gap), y = ground - (k % 2 ? 12 : 4) - (jump ? 10 + (i * 7) % 13 : 0); c.save(); c.translate(x, y); if (side > 0) c.scale(-1, 1); c.drawImage(im, -w * z / 2, -w * z, w * z, w * z); c.restore(); });
      const hz = 2.2, lift = steedy ? ((steedy.sit || steed(mountArt(steedy)).seat + 4) * 0.86 - 10) * hz * 0.9 : up ? (seatOf(petInfo(ride).body) - 4) * hz * 0.8 : 0, jy = jump ? 16 : 0; c.save(); c.translate(mid, ground + 4 - jy); if (flip.checked) c.scale(-1, 1);
      if (mount && steedy) c.drawImage(mount, -60 * hz * 0.86, -74 * hz * 0.86, 120 * hz * 0.86, 80 * hz * 0.86); else if (mount) c.drawImage(mount, -28 * hz, -45 * hz, 56 * hz, 48 * hz); if (hero) c.drawImage(hero, -24 * hz, -48 * hz - lift, 48 * hz, 48 * hz); c.restore();
      if (walk) c.drawImage(walk, mid + 52, ground - 45 * 1.3 + 8, 56 * 1.3, 48 * 1.3);
      if (mood.value === 'dusk') { c.fillStyle = 'rgba(255,120,60,.22)'; c.fillRect(0, 0, W, H); } if (mood.value === 'night') { c.fillStyle = 'rgba(20,22,74,.45)'; c.fillRect(0, 0, W, H); }
      if (mood.value === 'old') { const d = c.getImageData(0, 0, W * K, H * K), a = d.data; for (let i = 0; i < a.length; i += 4) { const l = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11; a[i] = Math.min(255, l * 1.08 + 26); a[i + 1] = l * 0.95 + 14; a[i + 2] = l * 0.74; } c.putImageData(d, 0, 0); }
      if (names.checked) { await document.fonts.load("20px 'Jersey 15'"); if (me !== turn) return; const t = worn(s); c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#120e22'; c.lineJoin = 'round'; const y = Math.max(36, ground - 48 * hz - lift - jy + 8); if (t) { c.font = "16px 'Jersey 15'"; c.strokeText(t.text, mid, y - 9); c.fillStyle = t.color; c.fillText(t.text, mid, y - 9); } c.font = "13px 'Jersey 15'"; c.strokeText(s.title.name, mid, y + 2); c.fillStyle = '#ffffff'; c.fillText(s.title.name, mid, y + 2); }
      if (frame.value !== 'none') { c.strokeStyle = frame.value === 'gold' ? '#ffd257' : '#fff8ec'; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10); if (frame.value === 'gold') { c.strokeStyle = '#a8762a'; c.lineWidth = 1.5; c.strokeRect(10.5, 10.5, W - 21, H - 21); } }
    }
    const save = () => giveFile(`lanternfall-photo-${new Date().toISOString().slice(0, 10)}.png`, cv.toDataURL('image/png'), 'image/png');
    const ent = opt('Entrance', [['none', 'Just walk in'], ...Object.keys(SHAPES).map((k) => [k, SHAPES[k].names[0]])], g.s.entry.shape), eel = opt('Element', ELEMENT_KEYS.map((k) => [k, ELEMENTS[k].name]), g.s.entry.el), setE = () => { g.s.entry = { shape: ent.value, el: eel.value }; g.changed(true); g.bus.emit('arrive'); }; ent.onchange = setE; eel.onchange = setE;
    const feel = h('input', { type: 'checkbox', checked: g.s.emote, onchange: () => { g.s.emote = feel.checked; g.changed(); } });
    root.append(h('div.headrow', {}, h('div', {}, h('h2', {}, 'Photo'), h('p.dim.small', {}, 'You, your mount, squad, party and pet, exactly as you look now.')), btn([icon('camera', 20), 'Save picture'], save, '.go')), cv,
      h('div.row.photoopts', {}, h('label', {}, 'Place', where), h('label', {}, 'Pose', pose), h('label', {}, 'Light', mood), h('label', {}, 'Frame', frame), h('label.check', {}, flip, 'Face the other way'), h('label.check', {}, names, 'Name and title')),
      h('div.cols.c2', {}, h('section.sect', {}, h('h2', {}, 'Emotes'), h('div.emotes', {}, EMOTES.map(([k, m, t]) => h('button', { type: 'button', onclick: () => g.bus.emit('emote', [k, m]) }, art.apply(h('img', { alt: '' }), m ? 'mote' : 'icon', k, m ? { color: '#ff7a9c' } : {}), t))), h('label.check', {}, feel, 'Also show feelings by myself, after bosses and hatchings')),
        h('section.sect', {}, h('h2', {}, 'Your entrance'), h('p.dim', {}, 'Plays when you reach a new land or get back on your feet.'), h('div.row', { style: { 'margin-top': '10px' } }, ent, eel, btn('Show me', () => g.bus.emit('arrive'), '.slim')))));
    return { open() { draw(); }, update() {} };
  },
};
