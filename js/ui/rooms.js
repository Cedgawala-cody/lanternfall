/* rooms.js - houses you can walk around in: your own, another player's, your guild's and your clan's.
   The room fills the screen; the battle goes on by itself meanwhile. Whoever is in the same house sees the others walk and talk. */
import { guildLine, badgeOf } from './crest.js';
import { h, text, show } from './dom.js';
import { btn } from './page.js';
import { art } from '../engine/art.js';
import { mix, css, rgb } from '../engine/art.js';
import { heroLook } from '../config/cosmetics.js';
import { person, line } from '../config/people.js';
import { gradeTier } from './fancy.js';
import { gearScore } from '../engine/items.js';
import { nameOf, meet } from './chat.js';
import { fmt } from '../core/bignum.js';
import * as Home from '../features/home.js';
import { hash } from '../features/clean.js';
import { find, petArt, petInfo } from '../features/pets.js';
import { Q } from './quality.js';

const hex = (c) => `#${rgb(c).slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`, SPEED = 30;
/** A clan's hall furnishes itself as the guild grows. The same clan has the same things for everybody. */
function hall(c) { let seed = hash(...[...c.id].map((x) => x.charCodeAt(0))); const items = Home.SPOTS.map((p) => { let f; do { seed = hash(seed, 7); f = Home.furniture({ seed, score: 3 + Math.min(12, c.level * 0.4) }); } while (f.where !== p.on); return { ...p, x: { 30: 22, 74: 60, 126: 140, 170: 178 }[p.x] || p.x, f }; }); return items.filter((p, i) => [6, 9, 0, 5, 7, 8, 1, 4, 2, 3].indexOf(i) < 3 + c.level); }

export function setupRooms(g) {
  let room = null; const talk = () => g.cloud?.talk, chat = () => document.querySelector('.chatbtn');
  const enter = (o) => { if (g.mode.el && !room) g.mode.stop(); if (room) leave(false); room = create(o); };
  function leave(tell = true) { if (!room) return; const r = room; room = null; r.close(); g.room = null; g.walkTo = null; document.body.classList.remove('inmode'); document.getElementById('full').inert = false; const c = chat(); if (c && r.el.contains(c)) (document.querySelector('.topright') || document.body).prepend(c); g.eventView?.(null); r.el.remove(); g.renderer.layoutChanged(); if (tell) { talk()?.watch(); talk()?.be(); } }
  const bed = (o) => art.procedural('room', 'room', o), petsOf = (l) => l.filter(Boolean).map((p) => ({ pet: petArt(p), name: petInfo(p).name }));
  g.house = {
    get in() { return room; }, leave,
    mine() { const s = g.s, H = s.home, items = Home.SPOTS.map((p, i) => { const f = H.own.find((x) => x.id === H.spots[i]); return f && { ...p, f: Home.furniture(f) }; }).filter(Boolean), pals = [s.pets.pal, ...s.pets.own.map((p) => p.id).filter((id) => id !== s.pets.pal)].slice(0, 3).map((id) => find(s, id)); enter({ id: g.cloud?.me ? `h:${g.cloud.me.uid}` : '', title: 'My house', sub: () => `Comfort ${fmt(Home.comfort(s))}, ${fmt(s.league.visits.likes || 0)} hearts`, url: bed({ wall: Home.WALLS[H.wall], floor: Home.WALLS[H.floor], items }), folk: petsOf(pals), acts: [['Decorate', () => { leave(); g.renderer.open('home'); }]] }); },
    /** p: { uid, name, me? } */
    async visit(p) {
      if (p.uid === g.cloud?.me?.uid) return g.house.mine(); let v; try { v = await g.cloud.hub.visit(p.uid); } catch (e) { g.toast(e.code ? 'That did not work. Try again in a moment.' : e.message, { color: '#ff8b8b' }); return false; } if (!v) { g.toast(`${p.name} has not opened their house yet.`); return false; }
      const hub = g.cloud.hub, me = p.me || talk().here[p.uid]?.me || (await g.cloud.board?.one(p.uid).catch(() => null))?.me;
      enter({ id: `h:${p.uid}`, title: `The house of ${v.name}`, sub: () => `Comfort ${fmt(v.comfort)}, ${fmt(v.likes + (hub.liked(p.uid) ? 1 : 0))} hearts`, url: bed({ wall: v.wall, floor: v.floor, items: v.items }), folk: petsOf([me?.pal, me?.ride]), acts: [!hub.liked(p.uid) && ['Leave a heart', async (b) => { b.disabled = true; try { if (await hub.like(p.uid)) { g.toast('You left a heart: +5 gems', { color: 'var(--gold)' }); g.chimes.play('rare'); } b.remove(); } catch (e) { b.disabled = false; g.toast('That did not work. Try again in a moment.'); console.warn(e); } }]] }); return true;
    },
    clan() { const c = g.cloud?.hub?.clan; if (!c) return; enter({ id: `c:${c.id}`, title: `${c.name}: guild house`, sub: () => `Guild level ${c.level}. Better furniture comes as the guild grows.`, url: bed({ wall: hex(mix(c.color, '#3a3358', 0.55)), floor: '#8a6a48', items: hall(c) }), crest: art.procedural('crest', c.emblem, { color: c.color }), folk: [], acts: [] }); },
    guild() { const gu = g.s.guild; if (!gu) return; enter({ id: '', title: gu.name, sub: () => `Guild house, ${gu.members.length} members`, url: art.procedural('place', 'house', { color: gu.color, emblem: gu.emblem }), w: 320, h: 80, top: 69, bottom: 79, folk: gu.members.slice(0, 9).map((m) => ({ m, p: person(m) })), acts: [] }); },
  };

  function create(o) {
    const w = o.w || 200, hh = o.h || 96, top = o.top || 72, bottom = o.bottom || 93, bg = new Image(), crest = o.crest && new Image(), who = h('b', {}, o.title), sub = h('span.small'), chatSpot = h('span.fmchat'), tags = h('div.fmtags'), hint = h('p.fmhint', {}, 'Tap the floor to walk'); bg.src = o.url; if (crest) crest.src = o.crest;
    const cv = h('canvas.fmcv', { role: 'img', 'aria-label': o.title }), c = cv.getContext('2d'), acts = h('div.roomacts', {}, o.acts.filter(Boolean).map(([l, run]) => { const b = btn(l, () => run(b), '.go'); return b; }));
    const el = h('div.fmode.fmroom', { role: 'region', 'aria-label': o.title }, cv, tags, h('header.fmtop', {}, h('div.fmname', {}, who, sub), chatSpot, btn('Leave', () => leave(), '.fmout')), hint, acts);
    let u = 4, W = 0, H = 0, oy = 0, cam = 0, last = 0, raf = 0, closed = false, tell = 0, wore = ''; const real = new Map(), far = (a) => Math.hypot(a.tx - a.x, a.ty - a.y);
    const actor = (x, y, more) => ({ x, y, tx: x, ty: y, left: false, wait: Math.random() * 3, im: new Image(), ...more }), me = actor(w * 0.5, (top + bottom) / 2 + 2, { me: true });
    const tag = (a, name, onclick) => { a.tag = h(onclick ? 'button.fmtag' : 'span.fmtag', onclick ? { type: 'button', onclick: (e) => { e.stopPropagation(); onclick(); } } : {}, name); a.say = h('span.roomsay', { hidden: true }); a.gl = h('div'); a.box = h('div.roomtag', {}, a.say, a.tag, a.gl); tags.append(a.box); };
    const says = (a, words) => { text(a.say, words); show(a.say, true); clearTimeout(a.quiet); a.quiet = setTimeout(() => show(a.say, false), 2600 + words.length * 45); };
    tag(me, g.s.title.name || 'You'); me.gl.replaceChildren(...[guildLine(badgeOf(g))].filter(Boolean)); const folk = o.folk.map((f, i) => { const a = actor(w * (0.16 + (i * 0.37) % 0.7), top + 2 + (i * 7) % (bottom - top - 2), { npc: true, ...f }); if (f.pet) { art.pet(a.im, f.pet); a.half = true; tag(a, f.name); a.tag.classList.add('soft'); } else { art.hero(a.im, f.p.look); tag(a, f.p.name, () => says(a, line(f.p, Math.random() < 0.5 ? 'idle' : 'talk'))); } return a; });
    g.room = { id: o.id }; g.walkTo = { x: 50, y: 5 };
    const clear = () => { const l = [me, ...folk, ...real.values()]; l.forEach((a) => clearTimeout(a.quiet)); };
    /** The other players in this house. */
    function players() {
      const l = o.id && talk() ? talk().inside(o.id).slice(0, 12) : [], ids = new Set(l.map((p) => p.uid)); for (const [k, a] of real) if (!ids.has(k)) { a.box.remove(); real.delete(k); }
      for (const p of l) { const x = (p.me.x ?? 50) / 100 * w, y = bottom - (p.me.y || 0) / 12 * (bottom - top); let a = real.get(p.uid); if (!a) { a = actor(x, y, { uid: p.uid }); tag(a, nameOf(p), () => meet(g, a.p)); real.set(p.uid, a); } a.p = p; const gu = p.me?.guild, gk = gu ? gu.name + gu.color + gu.emblem : ''; if (a.gk !== gk) { a.gk = gk; a.gl.replaceChildren(...[guildLine(gu)].filter(Boolean)); } a.tx = x; a.ty = y; const id = JSON.stringify([p.look, p.gear]); if (a.id !== id) { a.id = id; try { art.hero(a.im, p.look || {}, gradeTier(p.gear || 0), Math.floor(p.gear || 0)); } catch { art.hero(a.im, {}); } } }
      text(sub, real.size ? `${real.size + 1} players here. ${o.sub()}` : o.sub());
    }
    function dress() { const L = heroLook(g.s, g.sim.st.cls), sc = gearScore(g.s.equipped), id = JSON.stringify([L, sc]); if (id !== wore) { wore = id; art.hero(me.im, L, gradeTier(sc), Math.floor(sc)); } }
    function fit() { const cw = el.clientWidth, ch = el.clientHeight, nu = Math.max(1.5, Math.min(ch * 0.94 / hh, Math.max(cw / w, cw / 96))), nw = Math.ceil(cw / nu), nh = Math.ceil(ch / nu); if (nu === u && nw === W && nh === H) return; u = nu; W = nw; H = nh; cv.width = W * 4; cv.height = H * 4; oy = Math.round((H - hh) * 0.5); }
    function step(a, dt) { const d = far(a), s = SPEED * dt * (a.pet ? 0.6 : a.npc ? 0.7 : 1); if (d > 0.5) { if (Math.abs(a.tx - a.x) > 0.5) a.left = a.tx < a.x; const k = Math.min(1, s / d); a.x += (a.tx - a.x) * k; a.y += (a.ty - a.y) * k; a.go = true; } else { a.go = false; if (a.npc && (a.wait -= dt) < 0) { a.wait = 2 + Math.random() * 6; a.tx = w * (0.08 + Math.random() * 0.84); a.ty = top + Math.random() * (bottom - top); } } }
    function draw(a, t) {
      const im = a.im; if (!im.complete || !im.naturalWidth) return; const k = a.half ? 1 / 4 : 1 / 2, iw = im.naturalWidth * k, ih = im.naturalHeight * k, x = a.x - cam, y = a.y + oy, hop = a.go ? Math.abs(Math.sin(t * 9 + a.x * 0.05)) * 2 : 0; c.fillStyle = 'rgba(15,10,35,.35)'; const sw = a.half ? 5 : 6; c.fillRect(x - sw, y - 1, sw * 2, 3); c.fillRect(x - sw + 2, y - 2, sw * 2 - 4, 5);
      c.save(); c.translate(x, y); if (a.left !== !!a.half) c.scale(-1, 1); c.drawImage(im, -iw / 2, -ih + (a.half ? 1 : 2) - hop, iw, ih); c.restore(); const tx = `translate(${Math.round(Math.max(50, Math.min(el.clientWidth - 50, x * u)))}px, ${Math.round((y - (a.half ? ih : 19) - hop) * u)}px) translate(-50%, -100%)`; if (a.at !== tx) { a.at = tx; a.box.style.transform = tx; }
    }
    function frame(now) {
      if (closed) return; raf = requestAnimationFrame(frame); if (g.dark || document.hidden || now - last < Math.max(33, Math.min(Q.frame, 120)) - 4) return; const dt = Math.min(0.2, (now - last) / 1000), all = [me, ...folk, ...real.values()]; last = now; fit(); if (!W) return; for (const a of all) step(a, dt);
      const want = W >= w ? (w - W) / 2 : Math.max(0, Math.min(w - W, me.x - W / 2)); cam = Math.abs(want - cam) > W ? want : cam + (want - cam) * Math.min(1, dt * 5); c.setTransform(4, 0, 0, 4, 0, 0); c.imageSmoothingEnabled = false; c.fillStyle = '#15122a'; c.fillRect(0, 0, W, H); if (bg.complete && bg.naturalWidth) c.drawImage(bg, -cam, oy, w, hh); if (crest?.complete && crest.naturalWidth) c.drawImage(crest, w / 2 - 14 - cam, oy + 14, 28, 28);
      all.sort((a, b) => a.y - b.y).forEach((a, i) => { draw(a, now / 1000); if (a.z !== i) { a.z = i; a.box.style.zIndex = i; } });
    }
    cv.addEventListener('pointerdown', (e) => {
      if (e.button) return; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / u + cam, y = (e.clientY - r.top) / u - oy, hit = [...folk, ...real.values()].filter((a) => Math.abs(a.x - x) < (a.half ? 9 : 8) && y < a.y + 2 && y > a.y - (a.half ? 16 : 25)).sort((a, b) => b.y - a.y)[0];
      if (hit) { if (hit.uid) meet(g, hit.p); else if (hit.p) says(hit, line(hit.p, Math.random() < 0.5 ? 'idle' : 'talk')); else { says(hit, '\u2665'); g.chimes.play('rare'); } return; }
      show(hint, false); me.tx = Math.max(6, Math.min(w - 6, x)); me.ty = Math.max(top, Math.min(bottom, y)); g.walkTo = { x: Math.round(me.tx / w * 1000) / 10, y: Math.round((bottom - me.ty) / (bottom - top) * 120) / 10 }; clearTimeout(tell); if (o.id) tell = setTimeout(() => talk()?.be(), 700);
    });
    const off = g.bus.on('say', ({ seed, text: t }) => { const id = String(seed || '').replace(/^u:/, ''), a = id === g.cloud?.me?.uid ? me : real.get(id); if (a) says(a, t); }), beat = setInterval(() => { if (g.dark || document.hidden) return; dress(); players(); talk()?.watch(); if (!chatSpot.firstChild && chat()) chatSpot.append(chat()); }, 400);
    const out = { el, close() { closed = true; cancelAnimationFrame(raf); clearInterval(beat); clearTimeout(tell); clear(); off(); } };
    document.body.append(el); document.body.classList.add('inmode'); document.getElementById('full').inert = true; if (chat()) chatSpot.append(chat()); g.roomEl = el; dress(); fit(); text(sub, o.sub()); raf = requestAnimationFrame(frame); setTimeout(() => show(hint, false), 6000); setTimeout(() => { if (room === out) { g.eventView?.(el); g.renderer.layoutChanged(); } }); talk()?.watch(); talk()?.be(); return out;
  }
  addEventListener('keydown', (e) => { if (room && e.key === 'Escape' && !document.querySelector('dialog[open], #admin')) { e.stopPropagation(); leave(); } }, true);
}
