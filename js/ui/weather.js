/* weather.js - rain, snow, petals, fireworks and the light of the day, drawn on a small canvas
   over the battle scene about twelve times a second, and only while the scene is on screen. */
import { Q } from './quality.js';
import { h } from './dom.js';
import { festivalAt } from '../features/season.js';

const SKY = { mosswood: ['fireflies', 'rain', 'clear'], saltglass: ['rain', 'snow', 'clear'], default: ['clear', 'dust', 'rain'] };
const BY_EL = { fire: ['ash', 'dust', 'clear'], frost: ['snow', 'rain', 'clear'], storm: ['rain', 'storm', 'clear'], venom: ['fireflies', 'rain', 'leaves'], light: ['clear', 'petals', 'dust'], shadow: ['fog', 'fireflies', 'rain'] };
export const WEATHER_NAMES = { clear: 'Clear', rain: 'Rain', storm: 'Thunderstorm', snow: 'Snow', leaves: 'Falling leaves', petals: 'Petals', fireflies: 'Fireflies', ash: 'Drifting ash', dust: 'Dusty light', fog: 'Fog', bubbles: 'Bubbles', ghosts: 'Friendly ghosts', fireworks: 'Fireworks', goldrain: 'Golden rain', crystals: 'Falling crystals', starfall: 'Falling stars' };
const DAY = 24 * 60e3;                               // one day in the stairs lasts 24 real minutes
/** Set by hand from outside; null means the real thing. */
export const force = { sky: null, hour: null, event: null };
export const hourNow = (now = Date.now()) => force.hour ?? (now % DAY) / DAY * 24;
export const timeName = (t = hourNow()) => (t < 5 || t >= 21 ? 'Night' : t < 8 ? 'Dawn' : t < 17 ? 'Day' : 'Dusk');
/** Weather changes every six minutes. During a festival, half of it is festive. */
export function weatherNow(biome, now = Date.now()) {
  if (force.sky || force.event) return force.sky || force.event;
  const n = Math.floor(now / 360e3), f = festivalAt(now), list = SKY[biome.id] || BY_EL[biome.el] || SKY.default;
  return f && n % 2 === 0 ? f.sky : list[(n * 7 + biome.index) % list.length];
}
/** [colour, strength] laid over the scene. */
export function tint(t = hourNow()) { const s = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a))); const night = t < 12 ? 1 - s(4, 7, t) : s(18.5, 21.5, t), dusk = Math.max(0, 1 - Math.abs(t - 18.5) / 2.4), dawn = Math.max(0, 1 - Math.abs(t - 6.2) / 1.6); return night > 0.02 && night >= dusk * 0.7 ? [`20,22,74`, night * 0.34] : dusk > dawn ? ['255,120,60', dusk * 0.24] : ['255,170,150', dawn * 0.2]; }

export function createWeather(root, unit, where, on) {
  const cv = h('canvas.weather', { 'aria-hidden': 'true' }), c = cv.getContext('2d'); root.append(cv);
  let parts = [], kind = '', timer = 0, W = 0, H = 0;
  const rnd = (a, b) => a + Math.random() * (b - a), HUES = ['#ff7a9c', '#ffd257', '#8ff0e0', '#8fa8ff', '#c98bff'];
  function step() {
    const u = unit(); W = Math.max(1, Math.ceil((cv.clientWidth || root.clientWidth) / u)); H = Math.max(1, Math.ceil(root.clientHeight / u)); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    c.clearRect(0, 0, W, H); const o = on();
    if (o.light) { const [rgb, a] = tint(); if (a > 0.01) { c.fillStyle = `rgba(${rgb},${a})`; c.fillRect(0, 0, W, H); } }
    if (!o.weather) { parts = []; return; }
    const k = where(); if (k !== kind) { kind = k; parts = []; }
    const max = Q.weather * ({ rain: 46, storm: 64, snow: 40, leaves: 12, petals: 16, fireflies: 12, ash: 22, dust: 16, fog: 5, bubbles: 14, ghosts: 3, fireworks: 4, goldrain: 40, crystals: 20, starfall: 9 }[kind] || 0);
    if (parts.length < max) parts.push({ x: kind === 'starfall' ? rnd(W * 0.15, W * 1.5) : rnd(-10, W), y: ['fireflies', 'dust', 'fog', 'ghosts'].includes(kind) ? rnd(8, H) : kind === 'bubbles' ? H : kind === 'fireworks' ? rnd(8, H * 0.45) : -4, s: Math.random(), t: rnd(0, 6), l: kind === 'fireworks' ? -rnd(0, 26) : 0, h: HUES[Math.floor(Math.random() * 5)] });
    const dot = (x, y, w, hh, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, hh); };
    parts = parts.filter((p) => {
      p.t += 0.09;
      if (kind === 'rain' || kind === 'storm') { p.y += 9 + p.s * 3; p.x -= 2.4; dot(p.x, p.y, 1, 4, 'rgba(170,205,255,.55)'); }
      else if (kind === 'goldrain') { p.y += 3 + p.s * 2.4; const flat = Math.sin(p.t * 5 + p.s * 9) > 0; dot(p.x, p.y, flat ? 3 : 1, 3, p.s > 0.6 ? '#fff0a8' : '#ffc53d'); }
      else if (kind === 'crystals') { p.y += 1.8 + p.s * 1.6; const l = p.s > 0.5 ? '#9fe4ff' : '#c9a8ff'; dot(p.x, p.y, 1, 5, l); dot(p.x - 1, p.y + 1, 3, 3, l); dot(p.x, p.y + 1, 1, 2, '#ffffff'); }
      else if (kind === 'starfall') { p.y += 3.4 + p.s * 2; p.x -= 4.4 + p.s * 2; for (let i = 0; i < 7; i++) dot(p.x + i * 2.2, p.y - i * 1.7, i ? 1 : 2, i ? 1 : 2, i ? `rgba(224,190,255,${0.75 - i * 0.1})` : '#ffffff'); }
      else if (kind === 'snow') { p.y += 0.8 + p.s; p.x += Math.sin(p.t) * 0.5 - 0.2; dot(p.x, p.y, 1 + (p.s > 0.6), 1 + (p.s > 0.6), 'rgba(255,255,255,.85)'); }
      else if (kind === 'leaves' || kind === 'petals') { p.y += 0.9 + p.s * 0.7; p.x += Math.sin(p.t) * 1.2 - 0.6; dot(p.x, p.y, 2, Math.sin(p.t * 2) > 0 ? 2 : 1, kind === 'petals' ? '#ffc2d8' : p.s > 0.5 ? '#e8a04d' : '#c9622f'); }
      else if (kind === 'fireflies') { p.x += Math.sin(p.t + p.s * 9) * 0.6; p.y += Math.cos(p.t * 0.8 + p.s * 5) * 0.4; const a = 0.5 + Math.sin(p.t * 3) * 0.5; dot(p.x - 1, p.y, 3, 1, `rgba(240,255,140,${a * 0.4})`); dot(p.x, p.y, 1, 1, `rgba(255,255,190,${a})`); }
      else if (kind === 'ash') { p.y += 0.7 + p.s * 0.6; p.x += Math.sin(p.t) * 0.7; dot(p.x, p.y, 1, 1, p.s > 0.6 ? '#ff9a5c' : 'rgba(190,180,190,.8)'); }
      else if (kind === 'dust') { p.x += 0.35; p.y += Math.sin(p.t) * 0.2; dot(p.x, p.y, 1, 1, 'rgba(255,238,180,.5)'); if (p.x > W) p.x = 0; }
      else if (kind === 'fog') { p.x += 0.25 + p.s * 0.3; if (p.x > W) p.x = -90; c.fillStyle = 'rgba(200,205,235,.09)'; for (let i = 0; i < 4; i++) c.fillRect(Math.round(p.x + i * 6), Math.round(H * 0.5 + p.s * H * 0.35 + i * 3), 90 - i * 14, 5); }
      else if (kind === 'bubbles') { p.y -= 0.8 + p.s; p.x += Math.sin(p.t) * 0.5; c.strokeStyle = 'rgba(190,240,255,.8)'; c.strokeRect(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, 2 + (p.s > 0.5), 2 + (p.s > 0.5)); return p.y > -4; }
      else if (kind === 'ghosts') { p.x += 0.4; const y = p.y * 0.6 + Math.sin(p.t) * 3; if (p.x > W + 8) p.x = -10; c.globalAlpha = 0.5; dot(p.x, y, 6, 6, '#f0ecff'); dot(p.x + 1, y - 1, 4, 1, '#f0ecff'); dot(p.x, y + 6, 2, 1, '#f0ecff'); dot(p.x + 4, y + 6, 2, 1, '#f0ecff'); dot(p.x + 2, y + 2, 1, 2, '#2a2140'); dot(p.x + 4, y + 2, 1, 2, '#2a2140'); c.globalAlpha = 1; }
      else if (kind === 'fireworks') { p.l++; if (p.l < 0) return true; if (p.l < 10) dot(p.x, H - (H - p.y) * p.l / 10, 1, 3, '#fff3c4'); else { const a = p.l - 10, n = 18; c.globalAlpha = Math.max(0, 1 - a / 16); for (let i = 0; i < n; i++) { const q = i / n * 6.283, d = (3 + p.s * 3) * Math.sqrt(a); dot(p.x + Math.cos(q) * d, p.y + Math.sin(q) * d * 0.9 + a * a * 0.03, 1 + (a < 5), 1, i % 3 ? p.h : '#ffffff'); } c.globalAlpha = 1; } return p.l < 27; }
      return p.y < H + 6 && p.x > -100;
    });
    if (kind === 'storm' && Math.random() < 0.012) { c.fillStyle = 'rgba(230,235,255,.5)'; c.fillRect(0, 0, W, H); }
  }
  let win = window;
  return { play() { if (!timer && (Q.weather || Q.light)) { win = root.ownerDocument.defaultView || window; timer = win.setInterval(step, 85); } step(); }, stop() { win.clearInterval(timer); timer = 0; } };
}
