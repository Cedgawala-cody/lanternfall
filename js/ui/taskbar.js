/* taskbar.js - compact strip, the pop-out window with the whole battle in it, and live document.title. */
import { dressPage } from './quality.js';
import { h, text, bar, icon, cssVar } from './dom.js';
import { createScene } from './scene.js';
import { PLACES } from '../config/people.js';
import { createKitBar } from './kitbar.js';
import { fmt, ratio } from '../core/bignum.js';
import { xpNeed } from '../engine/stats.js';
import { itemName, grade } from '../engine/items.js';
import { rarityTier, setLux } from './fancy.js';
import { rarity } from '../config/balance.js';
import { mapOf } from '../config/maps.js';
import { toast } from './overlay.js';

export class Taskbar {
  constructor(g) {
    this.g = g;
    this.dock = document.getElementById('dock');
    this.scene = createScene(g, h('div'));
    this.kit = createKitBar(g, true); 
    this.where = h('span'); this.foe = h('span.dim');
    this.hp = bar('var(--hp)', true); this.xp = bar('var(--xp)', false, 'xpb');
    this.coins = Object.fromEntries(['gold', 'gems', 'comets'].map((k) => [k, h('span')]));
    this.ticker = h('div.ticker', {}, 'Rare finds show up here');
    this.popBtn = h('button.btn.slim', { type: 'button', title: 'Put the battle in a small window on top of your other work', onclick: () => this.popOut() }, 'Pop out');
    this.dock.append(h('div.strip', {},
      this.scene.el, this.kit.el,
      h('div.info', {}, h('div.where', {}, this.where, this.foe), this.hp, this.xp),
      h('div.purse', {}, Object.entries(this.coins).map(([k, el]) => h('span.coin', { title: k }, icon(k), el))),
      this.ticker,
      h('div.acts', {}, this.pinBtn = h('button.btn.slim', { type: 'button', hidden: !window.LanternPC?.dock, onclick: () => this.pin(!this.g.s.settings.stripLock) }), this.wideBtn = h('button.btn.slim', { type: 'button', hidden: !window.LanternPC?.dock, title: 'Make the strip wider or narrower', onclick: () => { const S = this.g.s.settings; S.stripWide = { 1: 0.66, 0.66: 0.45 }[S.stripWide] || 1; this.g.changed(); this.sendDock(); } }, 'Width'), this.popBtn, h('button.btn.go.slim', { type: 'button', title: 'Back to the full view (M)', onclick: () => this.setMini(false) }, 'Expand'))));
    g.bus.on('drop', ({ item, fate }) => {
      if (item.rar < 2) return;
      const r = rarity(item.rar);
      cssVar(this.ticker, '--c', r.color); setLux(this.ticker, rarityTier(item.rar));
      text(this.ticker, `[${grade(item).text}] ${r.name}: ${itemName(item)}${fate === 'equipped' ? ' (equipped)' : ''}`);
    });
    this.applyDock(); this.pin(g.s.settings.stripLock !== false, false);
    /* In the Windows game the strip is the whole window. Unlocked, it can be dragged by any empty spot. */
    this.dock.addEventListener('pointerdown', (e) => { if (this.docked && !this.g.s.settings.stripLock && !e.target.closest('button')) window.LanternPC.dock({ drag: true }); });
    addEventListener('resize', () => { this.autoMini(); if (this.docked) this.sendDock(); }); addEventListener('pagehide', () => this.win?.close());
    this.autoMini();
    if (g.s.settings.mini) this.setMini(true);
  }

  get popped() { return !!this.win && !this.win.closed; }
  get mini() { return document.body.classList.contains('mini'); }

  applyDock() { this.dock.classList.toggle('bottom', this.g.s.settings.stripDock === 'bottom'); this.dock.classList.toggle('corner', this.g.s.settings.stripDock === 'corner'); }

  /** A very short window becomes the strip by itself, and goes back when enlarged. */
  autoMini() {
    if (innerHeight < 260 && !this.mini && !matchMedia('(pointer: coarse)').matches) { this.auto = true; this.setMini(true, false); }
    else if (innerHeight >= 260 && this.auto) { this.auto = false; this.setMini(false, false); }
  }
  setMini(on, remember = true) {
    if (remember) { this.g.s.settings.mini = on; this.g.changed(); this.auto = false; }
    document.body.classList.toggle('mini', on && !this.popped);
    this.dock.hidden = !on || this.popped;
    this.g.phoneLayout?.(); this.g.renderer?.layoutChanged();
    if (window.LanternPC?.dock && !this.auto) { const put = on && !this.popped; if (put !== !!this.docked) { this.docked = put; document.body.classList.toggle('docked', put); if (put) this.sendDock(); else { this.high = 0; window.LanternPC.dock({ on: false }); } } }
  }
  /** Tells the window how big the strip is: its height follows what is in it. */
  sendDock() { const S = this.g.s.settings, high = Math.max(60, this.dock.offsetHeight || 78) + 3, key = `${high}|${S.stripWide}`; if (key === this.high) return; this.high = key; window.LanternPC.dock({ on: true, h: high, wide: S.stripWide || 1 }); }
  /** Locked, the strip stays where it is and lets no click through to the fight. */
  pin(on, remember = true) {
    const S = this.g.s.settings; if (remember) { S.stripLock = on; this.g.changed(); } if (!window.LanternPC?.dock) return;
    this.pinBtn.classList.toggle('on', on); this.pinBtn.setAttribute('aria-pressed', String(on)); this.pinBtn.title = on ? 'Locked in place. Click to move it again' : 'Drag the strip where you want it, then lock it'; this.pinBtn.replaceChildren(icon(on ? 'lock' : 'unlock', 18), h('span', {}, on ? 'Locked' : 'Lock'));
    this.scene.el.inert = this.kit.el.inert = on; this.dock.classList.toggle('loose', !on);
  }
  toggle() { this.setMini(!this.mini); }

  /** Moves the real battle (scene, numbers, skills) into a small window; the pages stay behind. */
  async popOut() {
    if (this.popped) return this.closePop();
    const S = this.g.s.settings, width = Math.max(240, Math.min(1600, Math.round(S.popW) || 500)), height = Math.max(90, Math.min(1200, Math.round(S.popH) || 580));
    try {
      // Document Picture-in-Picture (Chrome and Edge) floats above every other window.
      this.win = window.documentPictureInPicture && !window.LanternPC
        ? await documentPictureInPicture.requestWindow({ width, height })
        : window.open('', 'lanternfall-battle', `popup,width=${width},height=${height}`);
    } catch { this.win = null; }
    if (!this.win) { toast('The browser blocked the pop-out window. Allow pop-ups for this page and try again.'); return; }
    const w = this.win, d = w.document, stage = this.stage = document.getElementById('stage'), scene = this.g.renderer.scene;
    d.title = 'Lanternfall'; d.documentElement.lang = 'en';
    d.head.replaceChildren(); d.body.replaceChildren(); d.body.className = 'popwin';
    for (const l of document.querySelectorAll('link[rel=stylesheet]')) { const c = d.createElement('link'); c.rel = 'stylesheet'; c.href = l.href; c.onload = () => scene.fit(); d.head.append(c); }
    d.body.style.setProperty('--accent', document.body.style.getPropertyValue('--accent'));
    dressPage(d.body, this.g.s.settings);
    this.gap ??= h('div.popnote', {}, icon('window', 48), h('p', {}, 'The battle is in its own window.'), h('button.btn.go', { type: 'button', onclick: () => this.closePop() }, 'Bring it back'));
    scene.setActive(false); stage.before(this.gap);
    /* Made new each time: when a window closes, the browser strips every listener from what is still inside it. */
    this.lockBtn = h('button.poplock', { type: 'button', onclick: () => this.lock(!this.g.s.settings.popLock) });
    this.shield = h('div.popshield', { 'aria-hidden': 'true' });
    this.sizeBtn = h('button.popsize', { type: 'button', onclick: () => this.shrink() }); this.big = height > 330 ? [width, height] : [500, 580];
    this.backBtn = h('button.popback', { type: 'button', title: 'Back to the full game (Esc)', onclick: () => this.closePop() }, icon('goback', 20), h('span', {}, 'Back'));
    d.body.append(stage, this.shield, h('div.poptools', {}, this.backBtn, this.sizeBtn, this.lockBtn)); this.sizeLabel(); this.lock(this.g.s.settings.popLock);
    document.body.classList.add('popped'); document.body.classList.remove('mini'); this.dock.hidden = true;
    /* Any size works. The size you leave it at is the size it opens with next time. */
    let born = null; setTimeout(() => { born = [w.innerWidth, w.innerHeight]; }, 700);          // what the browser made of our request; only your own changes are kept
    w.addEventListener('resize', () => { scene.fit(); this.sizeLabel(); clearTimeout(this.sized); this.sized = setTimeout(() => { if (this.win !== w || !w.innerWidth || !born || (born[0] === w.innerWidth && born[1] === w.innerHeight)) return; born = [0, 0]; S.popW = w.innerWidth; S.popH = w.innerHeight; if (w.innerHeight > 330) this.big = [w.innerWidth, w.innerHeight]; this.g.changed(); }, 400); });
    w.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.repeat) { e.preventDefault(); this.closePop(); return; } if (e.key === 'Insert' && !e.repeat) { window.focus(); dispatchEvent(new KeyboardEvent('keydown', { key: 'Insert' })); } });
    w.addEventListener('pagehide', () => this.returnHome(), { once: true });
    this.g.renderer.layoutChanged(); this.g.beatRate(); scene.fit();
  }
  /** Locked: the window only shows the fight, and no click reaches it except the one that unlocks. */
  lock(on) {
    on = !!on; if (this.g.s.settings.popLock !== on) { this.g.s.settings.popLock = on; this.g.changed(); }
    this.shield.hidden = !on; if (this.stage) this.stage.inert = on;
    this.lockBtn.classList.toggle('on', on); this.lockBtn.setAttribute('aria-pressed', String(on));
    this.lockBtn.title = on ? 'Locked. Click to allow clicks again' : 'Lock, so clicks do nothing'; this.lockBtn.replaceChildren(icon(on ? 'lock' : 'unlock', 20), h('span', {}, on ? 'Locked' : 'Lock'));
  }
  get small() { return this.win.innerHeight <= 330; }
  /** One click down to just the fight, one click back up to the size it had. */
  shrink() { const w = this.win, [W, H] = this.small ? this.big : [300, 170]; if (window.LanternPC?.popSize) { window.LanternPC.popSize(W, H); return; } try { w.resizeTo(W + (w.outerWidth - w.innerWidth), H + (w.outerHeight - w.innerHeight)); } catch { toast('Drag a corner of the window to change its size.'); } }
  sizeLabel() { const s = this.small; this.sizeBtn.title = s ? 'Make it big again' : 'Shrink to just the fight'; this.sizeBtn.replaceChildren(icon(s ? 'grow' : 'shrink', 20)); }
  closePop() { if (this.popped) { const w = this.win; this.returnHome(); w.close(); } }
  returnHome() {
    if (!this.win) return;
    const scene = this.g.renderer.scene; scene.setActive(false);
    this.win = null; this.stage.inert = false; this.gap.replaceWith(this.stage);
    document.body.classList.remove('popped');
    this.dock.hidden = !this.g.s.settings.mini;
    document.body.classList.toggle('mini', this.g.s.settings.mini);
    this.g.renderer.layoutChanged(); this.g.beatRate(); scene.fit();
  }

  update() {
    const { s, sim } = this.g;
    this.scene.update(); this.kit.update();
    text(this.where, sim.raid ? `Raid, tier ${sim.raid.tier}` : s.place ? `${PLACES[s.place].name}, ${s.town.city}` : `Floor ${s.floor} \u00b7 ${mapOf(s.floor).name}`);
    text(this.foe, s.paused ? 'Paused' : sim.raid ? sim.raid.boss : s.place ? 'On a break' : sim.phase === 'down' ? 'Recovering' : sim.enemy?.name ?? 'Next one is coming');
    this.hp.set(ratio(sim.heroHp, sim.st.hp), `${fmt(sim.heroHp.max(0))} / ${fmt(sim.st.hp)}`);
    this.xp.set(ratio(s.xp, xpNeed(s.level)));
    for (const k in this.coins) text(this.coins[k], fmt(s[k]));
  }

  /** Progress in the browser tab itself. */
  title() {
    const { s, sim } = this.g, e = sim.enemy;
    let t;
    if (s.paused) t = `\u23f8 Floor ${s.floor}`;
    else if (sim.raid) t = `\u2694 Raid ${Math.max(0, Math.round(sim.raid.left))}s`;
    else if (s.place) t = `\u2615 ${PLACES[s.place].name}`;
    else if (e?.boss) t = `\u2620 ${Math.round(ratio(e.hp, e.maxHp) * 100)}% ${e.name}`;
    else t = `F${s.floor} \u00b7 Lv${s.level} \u00b7 ${fmt(s.gold)} gold`;
    t += ' | Lanternfall';
    if (document.title !== t) document.title = t;
  }
}
