/* puppets.js - puts the frames from pose.js on screen. Each figure has a small canvas over its picture.
   One clock per scene; a canvas is only redrawn when its frame changes, and frames are kept once made. */
import { Q } from './quality.js';
import { FW, FH, MOVES, BEATS, RESTS, rig, posed, bent, sizeOf, kindOf, frameAt, movesFor, strikeAt } from '../engine/pose.js';

const rigs = new Map(), frames = new Map(), sources = new Map();
const keep = (map, key, make, max) => { let v = map.get(key); if (v !== undefined) { map.delete(key); map.set(key, v); return v; } v = make(); map.set(key, v); if (map.size > max) map.delete(map.keys().next().value); return v; };
function sheet(d, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.buffer), w, h), 0, 0); return c; }
/** Reads a picture into pixels once. Null while loading, false if it cannot be read. */
function source(url) {
  if (sources.has(url)) return sources.get(url);
  if (sources.size > 90) sources.delete(sources.keys().next().value);
  sources.set(url, null); const im = new Image();
  im.onload = () => { try { const c = document.createElement('canvas'), w = c.width = im.naturalWidth, h = c.height = im.naturalHeight, g = c.getContext('2d', { willReadFrequently: true }); if (!w || w > 260 || h > 260) throw 0; g.drawImage(im, 0, 0); sources.set(url, { w, h, d: new Uint32Array(g.getImageData(0, 0, w, h).data.buffer) }); } catch { sources.set(url, false); } };
  im.onerror = () => sources.set(url, false); im.src = url; return null;
}

export function createPuppets(root, enabled) {
  const all = []; let raf = 0, on = false, last = 0;
  const view = () => root.ownerDocument.defaultView || window, now = () => performance.now();
  const ro = new ResizeObserver((es) => es.forEach((e) => place(all.find((f) => f.img === e.target))));

  function add(img, { person = false } = {}) {
    const cv = document.createElement('canvas'); cv.className = 'fig'; cv.setAttribute('aria-hidden', 'true'); img.after(cv);
    const f = { img, cv, g: cv.getContext('2d'), person, state: '', t0: 0, off: Math.random() * 1600, look: null, key: '', drawn: '', live: false, moves: ['chop'], n: Math.floor(Math.random() * 5), base: 'idle' };
    f.play = (name, delay = 0) => { if (!f.live) return; f.state = name; f.t0 = now() + delay; };
    f.attack = (name) => { if (!f.live) return 0; const t = now() - f.t0; if (f.state in MOVES && f.state !== 'hurt' && f.state !== 'cheer' && t < strikeAt(f.state) + 90) return Math.max(0, strikeAt(f.state) - t); const m = name || f.moves[f.n++ % f.moves.length]; f.play(m); return strikeAt(m); };
    all.push(f); ro.observe(img); return f;
  }
  /** Line the canvas up with the picture it stands in for, whatever the stylesheet does to that picture. */
  function place(f) {
    if (!f) return; const w = f.img.offsetWidth; f.w = w; if (!w || !f.size) return;
    const [iw, W, H] = f.size, k = w / iw, cs = getComputedStyle(f.img);
    Object.assign(f.cv.style, { width: `${W * k}px`, height: `${H * k}px`, left: `${f.img.offsetLeft + w / 2 - W * k / 2}px`, top: `${f.img.offsetTop + f.img.offsetHeight - H * k}px`, scale: cs.scale, translate: cs.translate, transform: cs.transform, zIndex: cs.zIndex });
  }
  const live = (f, yes) => { if (f.live === yes) return; f.live = yes; f.img.classList.toggle('rigged', yes); f.cv.hidden = !yes; if (yes) place(f); };
  const paint = (f, key, size, make) => { if (f.drawn === key) return; f.drawn = key; if (f.cv.width !== size[1] || f.cv.height !== size[2]) { f.cv.width = size[1]; f.cv.height = size[2]; } f.size = size; f.g.clearRect(0, 0, size[1], size[2]); f.frame = keep(frames, key, make, 1100); f.g.drawImage(f.frame, 0, 0); };

  let budget = 0;
  function draw(f, t) {
    if (!f.w || f.img.parentElement.hidden || f.img.hidden) { if (f.img.hidden) f.cv.hidden = true; return; }
    if (f.live && f.cv.hidden) f.cv.hidden = false;
    if (f.person) {
      if (!f.look || (f.img.src && !f.img.src.startsWith('data:'))) return live(f, false);
      let r = rigs.get(f.key); if (!r) { if (budget-- <= 0) return; r = keep(rigs, f.key, () => rig(f.look, f.tier, f.glow), 60); }
      let name = f.state || f.base, i = frameAt(name, t - f.t0, false); if (t < f.t0) i = -1; if (!f.state || i < 0) { if (t >= f.t0) f.state = ''; name = f.base; i = frameAt(name, t + f.off, true); }
      const key = `${f.key}|${name}|${i}`; if (!frames.has(key) && f.drawn && budget-- <= 0) return;
      paint(f, key, [48, FW, FH], () => sheet(posed(r, name, i), FW, FH)); if (!f.live) { f.size = [48, FW, FH]; live(f, true); } return;
    }
    const url = f.reel ? new URL(f.reel[Math.floor((t + f.off) / 150) % f.reel.length], document.baseURI).href : f.img.src, src = url && source(url); if (src === false) return live(f, false); if (!src) { if (f.reel) f.reel.forEach(source); return; }
    let name = f.state, i = name ? frameAt(name, t - f.t0, false, BEATS) : -1; if (t < f.t0) i = -1;
    if (i < 0) { if (t >= f.t0) f.state = ''; name = f.base === 'walk' ? 'walk' : 'idle'; i = name === 'walk' ? frameAt('walk', t + f.off, true, BEATS) : Math.floor((t + f.off) / (f.pace || 110)) % RESTS; }
    const kind = f.kind || 'stomp', [W, H] = sizeOf(src.w, src.h), key = `${url.length > 200 ? hash(url) : url}|${kind}|${name}|${i}`, fresh = !f.size || f.size[0] !== src.w || f.size[2] !== H;
    paint(f, key, [src.w, W, H], () => sheet(bent(src, kind, name, i), W, H)); if (!f.live) live(f, true); else if (fresh) place(f);
  }
  const hashes = new Map(); const hash = (s) => keep(hashes, s, () => { let a = 7; for (let i = 0; i < s.length; i++) a = (Math.imul(a, 31) + s.charCodeAt(i)) | 0; return `${a}:${s.length}`; }, 200);

  function frame() {
    raf = 0; if (!on) return; raf = view().requestAnimationFrame(frame);
    const t = now(); if (t - last < Q.gap) return; last = t; budget = 6;
    if (!enabled()) { all.forEach((f) => live(f, false)); return; }
    for (const f of all) draw(f, t);
  }
  return {
    add, place: () => all.forEach(place), get awake() { return on && now() - last < 2500; },
    /** Dress a person: the look, and the colour of their trails and glows. */
    wear(f, look, tier = 0, glow = [255, 244, 200]) { const key = `${JSON.stringify(look)}|${tier}|${glow}`; if (key === f.key) return; f.key = key; f.look = look; f.tier = tier; f.glow = glow; f.drawn = ''; f.moves = movesFor(look.weapon?.shape); f.magic = f.moves[0] === 'cast'; },
    kind(f, art) { f.kind = kindOf(art); },
    play() { on = true; if (raf) view().cancelAnimationFrame(raf); raf = view().requestAnimationFrame(frame); }, stop() { on = false; },
  };
}
