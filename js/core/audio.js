/* audio.js - tiny Web Audio chimes. Silent until switched on in Settings. */
const TUNES = {                       // [semitones from A4, start, length]
  hit:       [[-24, 0, 0.05]],
  rare:      [[3, 0, 0.12], [7, 0.08, 0.2]],
  legendary: [[3, 0, 0.14], [7, 0.1, 0.14], [10, 0.2, 0.14], [15, 0.3, 0.5]],
  level:     [[0, 0, 0.1], [5, 0.09, 0.1], [9, 0.18, 0.25]],
  boss:      [[-19, 0, 0.3], [-20, 0.25, 0.5]],
  fail:      [[-5, 0, 0.2], [-9, 0.18, 0.35]],
  summon:    [[12, 0, 0.1], [15, 0.07, 0.1], [19, 0.14, 0.1], [24, 0.21, 0.5]],
  skill:     [[7, 0, 0.08], [14, 0.05, 0.16]],
  forge:     [[19, 0, 0.06], [12, 0.02, 0.18]],
  prestige:  [[-12, 0, 0.9], [-5, 0.15, 0.9], [0, 0.3, 0.9], [4, 0.45, 0.9], [12, 0.6, 1.4]],
};

const SORT = { hit: 'chimeHits', skill: 'chimeHits', rare: 'chimeLoot', legendary: 'chimeLoot', level: 'chimeLoot', prestige: 'chimeAlerts', boss: 'chimeAlerts', fail: 'chimeAlerts' };
export class Chimes {
  constructor(settings) { this.settings = settings; this.ctx = null; this.last = {}; }

  play(name) {
    const o = this.settings(); if (!o.sound || !TUNES[name] || o[SORT[name]] === false || (o.muteHidden && document.hidden)) return;
    const now = performance.now();
    if (now - (this.last[name] || -1e9) < 120) return;   // no machine-gun repeats
    this.last[name] = now;
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const t0 = this.ctx.currentTime + 0.01, vol = this.settings().volume * 0.25;
      for (const [semi, at, len] of TUNES[name]) {
        const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = name === 'boss' || name === 'fail' ? 'triangle' : 'sine';
        osc.frequency.value = 440 * 2 ** (semi / 12);
        gain.gain.setValueAtTime(0, t0 + at);
        gain.gain.linearRampToValueAtTime(vol, t0 + at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t0 + at); osc.stop(t0 + at + len + 0.02);
      }
    } catch { /* audio is a nicety; never break the game over it */ }
  }
}
