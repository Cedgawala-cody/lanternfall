/* music.js - quiet background music that never repeats itself. Each land and town gets its own scale,
   tempo and tune, grown from its name; boss fights add a pulse. Everything is made with Web Audio. */
import { picker, hash } from '../features/clean.js';
const SCALES = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 3, 7, 8], [0, 2, 5, 7, 9], [0, 1, 5, 7, 8], [0, 2, 4, 6, 9]], CHORDS = [[0, 2, 4], [3, 5, 7], [4, 6, 8], [2, 4, 6], [5, 7, 9]];
export class Music {
  constructor(where, settings) { this.where = where; this.settings = settings; this.beat = 0; }
  sync() { this.settings().music && !(this.settings().muteHidden && document.hidden) ? this.start() : this.stop(); if (this.out) this.out.gain.setTargetAtTime(this.settings().musicVolume * 0.32, this.ctx.currentTime, 0.2); }
  start() {
    if (this.timer) return;
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (!this.out) { this.out = this.ctx.createGain(); this.soft = this.ctx.createBiquadFilter(); this.soft.type = 'lowpass'; this.soft.frequency.value = 2300; const echo = this.ctx.createDelay(1), wet = this.ctx.createGain(); echo.delayTime.value = 0.36; wet.gain.value = 0.28; this.soft.connect(this.out); this.soft.connect(echo); echo.connect(wet); wet.connect(echo); wet.connect(this.out); this.out.connect(this.ctx.destination); this.out.gain.value = 0; }
      this.ctx.resume?.(); this.next = this.ctx.currentTime + 0.1; this.timer = setInterval(() => this.plan(), 400);
    } catch { this.timer = 0; }
  }
  stop() { clearInterval(this.timer); this.timer = 0; if (this.out) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3); }
  note(semi, at, len, vol, type) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.value = 220 * 2 ** (semi / 12); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + Math.min(0.06, len / 4)); g.gain.exponentialRampToValueAtTime(0.0008, at + len); o.connect(g).connect(this.soft); o.start(at); o.stop(at + len + 0.05); }
  /** Compose half a second or so ahead. A hidden tab gets fewer calls, so look further ahead there. */
  plan() {
    if (this.ctx.state === 'suspended') { this.ctx.resume?.(); this.next = this.ctx.currentTime + 0.1; return; }
    const w = this.where(); if (w.id !== this.id) { this.id = w.id; const { r, pick } = picker(hash(...[...w.id].map((c) => c.charCodeAt(0)))); this.song = { scale: pick(SCALES), key: Math.floor(r() * 7) - 5, step: 0.3 + r() * 0.16, lead: pick(['triangle', 'sine', 'square']), seed: Math.floor(r() * 1e9), walk: [0, 1, 2, 3].map(() => pick(CHORDS)) }; }
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.05;
    const S = this.song, tone = (d) => S.key + S.scale[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5), ahead = document.hidden ? 2.6 : 0.9;
    while (this.next < this.ctx.currentTime + ahead) {
      const b = this.beat++, bar = Math.floor(b / 8), ch = S.walk[bar % 4], { r } = picker(hash(S.seed, b >> 4 & 7, b)), at = this.next, step = S.step * (w.boss ? 0.82 : 1);
      if (b % 8 === 0) for (const d of ch) this.note(tone(d) - 12, at, step * 8.5, 0.1, 'sine');
      if (b % 4 === 0) this.note(tone(ch[0]) - 24, at, step * 3.4, 0.16, 'triangle'); if (w.boss && b % 2 === 0) this.note(tone(ch[0]) - 24, at, step * 0.8, 0.13, 'sawtooth');
      const { r: m } = picker(hash(S.seed, b % 32)); if (m() < (w.calm ? 0.42 : 0.6)) this.note(tone(ch[Math.floor(m() * 3)] + (m() < 0.3 ? 1 : 0) + (r() < 0.12 ? 5 : 0)) + 12, at, step * (1.4 + m() * 2), S.lead === 'square' ? 0.03 : 0.085, S.lead);
      this.next += step;
    }
  }
}
