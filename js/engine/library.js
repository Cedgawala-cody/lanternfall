/* library.js - quietly collects public-domain pictures while you play.
   Each picture is downloaded once, kept by the browser for offline use, and restyled
   to match the game. Wanderers only appear once their picture is ready. Gear
   uses the built-in icons until then, so nothing ever waits on the network. */
import { PACKS, LIBRARY } from '../config/library.js';
import { rarity } from '../config/balance.js';
import { restyle } from './art.js';

const STORE = 'lanternfall-art-v1';
const hash = (n) => { let x = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1); x ^= x >>> 15; x = Math.imul(x, 0x85ebca6b); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

export class Library {
  constructor(settings) {
    this.settings = settings;
    this.raw = new Map();            // path -> { data, w, h }
    this.made = new Map();           // path + glow -> finished picture
    this.ready = [];                 // wanderers whose picture has arrived
    this.names = new Map();
    this.jobs = [];
    for (const pack of PACKS) {
      for (const [file, name] of pack.monsters) { this.names.set(`mon/${file}`, name); this.jobs.push({ url: pack.base, path: `mon/${file}`, mon: true }); }
    }
    this.total = this.jobs.length;
    for (let i = this.jobs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.jobs[i], this.jobs[j]] = [this.jobs[j], this.jobs[i]]; }
  }
  get on() { return this.settings().webArt; }
  get count() { return this.raw.size; }

  async start() {
    if (this.running) return;
    this.running = true;
    try { this.cache = await caches.open(STORE); } catch { this.cache = null; }
    if (this.cache) {                // pictures from earlier sessions first
      const have = new Set((await this.cache.keys()).map((r) => r.url));
      this.jobs.sort((a, b) => have.has(this.address(b)) - have.has(this.address(a)));
      this.stored = have.size;
    }
    this.next(0);
  }
  address(job) { return new URL(`${job.url}${job.path}.png`).href; }
  next(wait) { clearTimeout(this.timer); this.timer = setTimeout(() => this.work(), wait); }

  async work() {
    if (!this.on || !this.jobs.length) { this.running = false; return; }
    const job = this.jobs[0], url = this.address(job);
    let wait;
    try {
      let res = await this.cache?.match(url);
      const stored = !!res;
      if (!res) {
        if (navigator.onLine === false) throw new Error('offline');
        res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (res.status === 404) { this.jobs.shift(); return this.next(LIBRARY.every); }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await this.cache?.put(url, res.clone()).catch(() => {});
      }
      const bmp = await createImageBitmap(await res.blob());
      if (bmp.width > 64 || bmp.height > 64) throw new Error('unexpected size');
      const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
      const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(bmp, 0, 0);
      this.raw.set(job.path, { data: c.getImageData(0, 0, cv.width, cv.height).data, w: cv.width, h: cv.height });
      if (job.mon) this.ready.push({ id: job.path, name: this.names.get(job.path) });
      this.jobs.shift(); this.failed = false;
      wait = stored ? 30 : this.count < LIBRARY.burst ? LIBRARY.burstEvery : LIBRARY.every;
    } catch {
      this.failed = true; this.jobs.push(this.jobs.shift());         // try another one later
      wait = LIBRARY.retry;
    }
    this.next(wait);
  }

  picture(path, glow = null) {
    const key = `${path}|${glow || ''}`;
    if (this.made.has(key)) return this.made.get(key);
    const r = this.raw.get(path);
    if (!r) return null;
    const url = restyle(r.data, r.w, r.h, glow);
    this.made.set(key, url);
    return url;
  }
  monster(id) { return this.picture(id); }
  /** A wandering enemy for the simulation, or null to use a native one. */
  wanderer(elite, rng) {
    if (!this.on || !this.ready.length || rng() >= (elite ? LIBRARY.wandererElite : LIBRARY.wandererChance)) return null;
    return this.ready[Math.floor(rng() * this.ready.length)];
  }
  status() {
    if (!this.on) return 'Off. Only the built-in art is used.';
    if (this.failed && !this.count) return 'Could not reach the art library yet. Using built-in art and trying again soon.';
    return `${this.count} of ${this.total} pictures collected${this.failed ? ' (paused, will retry)' : ''}.`;
  }
}
