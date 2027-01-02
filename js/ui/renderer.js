/* renderer.js - owns the dashboard. Bars refresh about 10x a second, the open tab
   4x a second, and nothing at all runs while the page is out of sight. */
import { openCodes } from './codes.js';
import { h, text, bar, icon, show, attr } from './dom.js';
import { createScene } from './scene.js';
import { fmt, ratio } from '../core/bignum.js';
import { xpNeed } from '../engine/stats.js';
import { biomeOf } from '../engine/sim.js';
import { readyCount, canAscend } from '../engine/progress.js';
import { questsReady } from '../engine/quests.js';
import { CURRENCIES } from '../config/shops.js';
import { canPull } from '../engine/gacha.js';
import arena from './tabs/arena.js';
import loadout from './tabs/loadout.js';
import summon from './tabs/summon.js';
import squad from './tabs/squad.js';
import skills from './tabs/skills.js';
import pets from './tabs/pets.js';
import trials from './tabs/trials.js';
import friends from './tabs/friends.js';
import home from './tabs/home.js';
import craft from './tabs/craft.js';
import grind from './tabs/grind.js';
import { ready as grindReady } from '../features/grind.js';
import festival from './tabs/festival.js';
import photo from './tabs/photo.js';
import autopilot from './tabs/autopilot.js';
import { createSquadBar } from './squadbar.js';
import { weatherNow, timeName, WEATHER_NAMES } from './weather.js';
import { canWish } from '../features/wish.js';
import { strikesLeft, tickets } from '../features/trials.js';
import { festivalAt } from '../features/season.js';
import { pointsLeft } from '../features/skills.js';
import classes from './tabs/classes.js';
import { createKitBar, createMeeting } from './kitbar.js';
import wardrobe from './tabs/wardrobe.js';
import titles from './titles.js';
import guild from './tabs/guild.js';
import town from './tabs/town.js';
import shops from './tabs/shops.js';
import quests from './tabs/quests.js';
import ascension from './tabs/ascension.js';
import settings from './tabs/settings.js';
import ranks from './tabs/ranks.js';
import online from './tabs/online.js';
import explore from './tabs/explore.js';
import topup from './tabs/topup.js';
import { openWallet, MONEY } from './wallet.js';
import { addBanner } from './banner.js';

/* Five groups along the bottom (keys 1 to 5), the pages of the open group in a row above the page.
   Groups marked true have no button of their own: they are opened from the Menu button at the top right. */
const MENU = [
  ['battle', 'Battle', 'sword', [arena, quests, grind, trials, ascension, ranks]], ['team', 'Heroes', 'shirt', [squad, loadout, classes, skills, pets]], ['pull', 'Summon', 'comets', [summon]],
  ['world', 'World', 'mug', [explore, town, online, guild, home, craft, friends]], ['trade', 'Shops', 'shop', [shops, festival, topup]],
  ['style', 'Looks', 'hat', [wardrobe, titles, photo], true], ['more', 'Game', 'gear', [autopilot, settings], true],
];
const TABS = MENU.flatMap(([, , , list]) => list);

export class Renderer {
  constructor(g) {
    this.g = g;
    this.lastTab = 0; this.lastSlow = 0;
    this.scene = createScene(g, document.getElementById('arena-scene'));
    this.buildTop(); this.buildHud(); this.buildTabs();
    this.accent(); g.bus.on('biome', () => this.accent());
    this.open(TABS[0].id, true); this.focus(g.s.settings.focus);
    addEventListener('keydown', (e) => {
      if (!g.s.settings.hotkeys || e.target.closest?.('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.key.toLowerCase() === 'm') g.taskbar.toggle();
      if (e.key.toLowerCase() === 'h' && !g.taskbar.mini) this.focus(!this.focused);
      const n = /^[1-9]$/.test(e.key) ? Number(e.key) : 0;
      if (n >= 1 && n <= MENU.filter((m) => !m[4]).length && !g.taskbar.mini) this.openGroup(MENU[n - 1][0]);
    });
  }

  buildTop() {
    this.coins = {};
    const names = Object.fromEntries(Object.entries(CURRENCIES).map(([k, c]) => [k, `${c.name}. ${c.from}`]));
    names.lumens = 'Lumens. For exclusive things in the Store'; names.vigils = 'Vigils. Earned by being online, 10 become 5 Lumens'; const purse = h('div.purse', {}, ['gold', 'gems', 'comets', 'lumens', 'vigils'].map((k) => {
      const v = h('span'), box = h('button.coin', { type: 'button', title: names[k], style: { '--c': MONEY[k][0] }, onclick: () => openWallet(this.g, k) }, icon(k), v);
      this.coins[k] = { v, box };
      return box;
    }));
    this.saveEl = h('span.save');
    this.pause = h('button.btn.slim', { type: 'button', onclick: () => { const { s } = this.g; s.paused = !s.paused; this.g.changed(true); this.frame(performance.now(), true); } }, 'Pause');
    this.music = h('button.btn.slim', { type: 'button', title: 'Background music', onclick: () => { const o = this.g.s.settings; o.music = !o.music; this.g.music.sync(); this.g.changed(); this.frame(performance.now(), true); } }, 'Music');
    this.pilot = h('button.btn.slim', { type: 'button', title: 'Autopilot looks after everything while it is on', onclick: () => { const a = this.g.s.auto; a.on = !a.on; this.g.changed(); this.g.toast(a.on ? 'Autopilot is on. Sit back.' : 'Autopilot is off. You are in charge.'); this.frame(performance.now(), true); } }, 'Autopilot');
    this.store = h('button.btn.slim.storebtn', { type: 'button', hidden: true, title: 'Everything that can be bought', 'aria-label': 'Store', onclick: () => { if (this.current === 'topup' && !this.focused) this.focus(true); else { this.focus(false); this.open('topup'); } } }, icon('chest', 22), h('span', {}, 'Store'));
    /* Everything that is not needed every day lives behind one button. */
    const item = (pic, label, run, cls = '', tag = 'button') => h(`${tag}.menuitem${cls}`, tag === 'a' ? { href: run, target: '_blank', onclick: () => this.menu(false) } : { type: 'button', onclick: () => { run(); this.menu(false); } }, icon(pic, 26), h('span', {}, label));
    const go = (id) => () => this.open(id), sound = (el, pic) => { el.className = 'menuitem'; const words = h('span', {}, el.textContent); el.replaceChildren(icon(pic, 26), words); el.words = words; return el; };
    this.menuDot = h('span.dot', { hidden: true }, '!');
    this.menuBtn = h('button.btn.slim.menubtn', { type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', onclick: () => this.menu(this.menuBox.hidden) }, 'Menu', this.menuDot);
    this.menuBox = h('div.menubox', { hidden: true }, sound(this.pause, 'moon'), sound(this.music, 'note'), (this.popItem = item('window', 'Pop out', () => this.g.taskbar.popOut(), '.desk')), item('moon', matchMedia('(pointer: coarse)').matches ? 'Black screen' : 'Black screen (B)', () => this.g.black.on()), item('strip', 'Taskbar mode', () => this.g.taskbar.setMini(true), '.desk'),
      item('hat', 'Wardrobe', go('wardrobe')), item('crown', 'Titles', go('titles')), item('camera', 'Photo', go('photo')), item('auto', 'Talk to Autopilot', () => { go('autopilot')(); this.open('autopilot', false, 'talk'); }), item('gear', 'Settings', go('settings')), item('gift', 'Codes', () => openCodes(this.g)), item('scroll', 'Wiki', 'wiki.html', '', 'a'), this.saveEl);
    this.addMenu = (...x) => this.saveEl.before(item(...x));
    document.getElementById('topbar').append(h('h1.brand', {}, 'Lanternfall'), purse, h('div.topright', {}, this.store, this.pilot, h('div.menuwrap', {}, this.menuBtn, this.menuBox)));
    document.addEventListener('pointerdown', (e) => { if (!this.menuBox.hidden && !e.target.closest('.menuwrap')) this.menu(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.menuBox.hidden) { this.menu(false); this.menuBtn.focus(); } });
  }
  menu(on) { this.menuBox.hidden = !on; this.menuBtn.setAttribute('aria-expanded', String(on)); }
  /** Under the ground: what you are worth, then every skill and burst as a round button. */
  buildHud() {
    const block = (pic, label, cls) => { const v = h('b'), el = h(`div.under.${cls}`, {}, pic && icon(pic), h('div', {}, v, h('span', {}, label.replace(' per second', ''), label.includes(' per second') && h('i.long', {}, ' per second'), label.includes(' per second') && h('i.short', {}, '/s')))); el.v = v; return el; };
    this.lifeB = block('heart', 'Life', 'red'); this.atkB = block('sword', 'Your attack', 'orange'); this.dpsB = block('bolt', 'Damage per second', 'violet'); this.teamB = block('party', 'Squad per second', 'teal');
    this.hp = bar('var(--hp)', false); this.xp = bar('var(--xp)', true); this.lv = h('div.lv'); this.pow = h('b'); this.sky = h('span.dim'); this.lifeB.append(this.hp);
    document.getElementById('hud').append(this.lifeB, this.dpsB, this.atkB, this.teamB, h('div.levelrow', {}, this.lv, this.xp, h('span', {}, 'Power ', this.pow), this.sky));
    this.kit = createKitBar(this.g); this.meet = createMeeting(this.g); this.squad = createSquadBar(this.g);
    document.getElementById('hud').after(this.kit.el, this.meet.el); this.kit.el.prepend(h('div.rounds', {}, this.kit.el.querySelector('.skills'), this.squad.el));
  }
  buildTabs() {
    const nav = document.getElementById('tabs'), row = document.getElementById('subtabs'), panel = document.getElementById('panel');
    this.tabs = {}; this.groups = {};
    MENU.forEach(([id, label, pic, list, away], n) => {
      const dot = h('span.dot', { hidden: true }), btn = h('button.tab', { type: 'button', id: `group-${id}`, title: `${label} (${n + 1})`, onclick: () => (this.focused || this.tabs[this.current].group !== id ? this.openGroup(id) : this.focus(true)) }, icon(pic), h('span', {}, label), dot);
      btn.dataset.g = n; if (!away) nav.append(btn); this.groups[id] = { btn, dot, list, last: list[0].id };
      for (const t of list) {
        const d = h('span.dot', { hidden: true }), b = h('button.subtab', { type: 'button', role: 'tab', id: `tab-${t.id}`, 'aria-controls': `page-${t.id}`, onclick: () => this.open(t.id) }, icon(t.icon), h('span', {}, t.label), d);
        const page = h('section.page', { role: 'tabpanel', id: `page-${t.id}`, 'aria-labelledby': `tab-${t.id}`, hidden: true });
        row.append(b); panel.append(page); this.tabs[t.id] = { def: t, btn: b, page, dot: d, view: null, group: id };
      }
    });
    row.append(h('button.hidepage', { type: 'button', title: 'Hide this side and put the battle in the middle (H)', onclick: () => this.focus(true) }, 'Hide', h('i', { 'aria-hidden': 'true' }, '\u00d7')));
  }
  /** Focus: the page steps aside and the battle moves to the middle. Remembered between visits. */
  focus(on) {
    this.focused = !!on; document.body.classList.toggle('focus', this.focused);
    if (this.g.s.settings.focus !== this.focused) { this.g.s.settings.focus = this.focused; this.g.changed(); }
    for (const [k, x] of Object.entries(this.groups)) attr(x.btn, 'aria-current', !this.focused && k === this.tabs[this.current].group);
    if (!this.focused) this.tabs[this.current].view?.update();          // a page seen for the first time is built by open()
  }
  openGroup(id) { this.open(this.groups[id].last); }
  /** keep: draw the page again without bringing it back if it was put away. */
  open(id, keep = false, part = null) {
    if (id === 'war') { this.open('guild'); this.tabs.guild.view.show?.('war'); return; }
    this.current = id;
    const t = this.tabs[id], G = this.groups[t.group]; G.last = id; document.body.dataset.group = t.group;
    for (const [k, x] of Object.entries(this.tabs)) { attr(x.btn, 'aria-selected', k === id); show(x.page, k === id); show(x.btn, x.group === t.group && (!x.def.when || x.def.when(this.g))); }
    for (const [k, x] of Object.entries(this.groups)) attr(x.btn, 'aria-current', !this.focused && k === t.group);
    if (!t.view) { t.view = t.def.mount(t.page, this.g); t.facts = addBanner(this.g, t.def, t.page); }          // built once, on first visit
    t.view.open?.(); if (part) t.view.show?.(part);
    t.view.update(); t.facts?.();
    if (!keep && this.focused) this.focus(false);
    if (document.body.classList.contains('phone')) t.btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    document.getElementById('panel').scrollTop = 0; if (scrollY > this.panelTop()) scrollTo({ top: this.panelTop() });
  }
  /** On a phone, bring the battle back into view when a fight starts. */
  battleTop() { if (!this.focused && this.current === 'autopilot' && document.activeElement?.closest('.pform')) return; if (document.body.classList.contains('phone')) this.focus(true); else if (innerWidth < 1000) scrollTo({ top: 0, behavior: 'smooth' }); }
  /** Where the page content starts, so a new page never opens half scrolled. */
  panelTop() { return Math.max(0, document.getElementById('side').offsetTop - 60); }

  accent() {
    const c = biomeOf(this.g.s.floor).accent;
    document.body.style.setProperty('--accent', c);
    if (this.g.taskbar?.popped) this.g.taskbar.win.document.body.style.setProperty('--accent', c);
  }

  /** Mode or window changed: decide which scene is live and repaint once. */
  layoutChanged() {
    const pageSeen = !document.hidden, mini = this.g.taskbar.mini, pop = this.g.taskbar.popped;
    this.fullOn = !this.g.dark && !this.g.mode?.el && (pop || (pageSeen && !mini)); this.stripOn = !this.g.dark && pageSeen && mini && !pop;
    this.scene.setActive(this.fullOn); this.g.taskbar.scene.setActive(this.stripOn);
    this.frame(performance.now(), true);
  }
  get visible() { return this.fullOn || this.stripOn; }

  frame(now, force = false) {
    if (this.stripOn) this.g.taskbar.update();
    if (!this.fullOn) return;
    const { s, sim } = this.g;
    this.scene.update();
    this.hp.set(ratio(sim.heroHp, sim.st.hp)); text(this.lifeB.v, fmt(sim.heroHp.max(0)));
    this.kit.update(); this.meet.update(); this.squad.update();
    const need = xpNeed(s.level);
    this.xp.set(ratio(s.xp, need), `${fmt(s.xp)} / ${fmt(need)} XP`);
    if (force || now - this.lastTab > 240) {
      this.lastTab = now;
      text(this.popItem.lastChild, this.g.taskbar.popped ? 'Bring battle back' : 'Pop out'); text(this.pause.words, s.paused ? 'Resume' : 'Pause'); this.pause.classList.toggle('go', s.paused);
      text(this.lv, `Level ${s.level}`); text(this.dpsB.v, fmt(sim.st.dps)); text(this.atkB.v, fmt(sim.st.atk)); { const st = sim.st, m = st.companions.reduce((n, c) => n + (c.hero ? c.hit / c.every : 0), 0) + st.bursts.reduce((n, b) => n + b.hit / b.cd, 0); text(this.teamB.v, fmt(st.atk.mul(m * st.elem))); } text(this.pow, fmt(sim.power));
      const till = this.g.cloud?.till; show(this.coins.lumens.box, !!till); show(this.coins.vigils.box, !!this.g.cloud?.vigils); for (const k in this.coins) { const c = this.coins[k], have = k === 'comets' ? s.wish.comets : k === 'lumens' ? till?.lumens || 0 : k === 'vigils' ? this.g.cloud?.vigils?.n || 0 : s[k], v = k === 'lumens' || k === 'vigils' ? have.toLocaleString('en-US') : fmt(have); if (c.was !== undefined && c.was !== v && k !== 'gold' && Number(have) > c.num) { c.box.classList.remove('got'); void c.box.offsetWidth; c.box.classList.add('got'); } c.was = v; c.num = Number(have); text(c.v, v); }
      this.pilot.classList.toggle('go', s.auto.on); this.music.classList.toggle('go', s.settings.music); text(this.music.words, s.settings.music ? 'Music is on' : 'Music is off'); for (const k of ['forge', 'heroes', 'pets']) document.body.classList.toggle(`auto-${k}`, !!(s.auto.on && s.auto[k])); text(this.sky, `${timeName()}, ${WEATHER_NAMES[weatherNow(biomeOf(s.floor))].toLowerCase()}`);
     
      if (!this.focused && !document.hidden) { this.tabs[this.current].view.update(); this.tabs[this.current].facts?.(); }
    }
    if (force || now - this.lastSlow > 1000) { this.lastSlow = now; this.badges(); this.saveLabel(); }
  }
  badges() {
    const { s } = this.g, set = (id, n) => { const d = this.tabs[id].dot; show(d, n); if (n) text(d, n); };
    set('quests', questsReady(s) + readyCount(s)); set('grind', grindReady(s)); set('guild', s.guild?.applicants.length || 0);
    set('summon', canWish(s, 10) || canPull(s, 'relics', 10) || canPull(s, 'companions', 10) ? '10\u00d7' : 0);
    set('trials', s.auto.on && s.auto.trials ? 0 : (strikesLeft(s) || 0) + tickets(s)); set('skills', s.auto.on && s.auto.learn ? 0 : pointsLeft(s)); show(this.tabs.ranks.btn, this.g.cloud?.board && this.tabs.ranks.group === this.tabs[this.current].group); show(this.tabs.festival.btn, this.tabs.festival.group === this.tabs[this.current].group);
    set('ascension', canAscend(s) && !s.stats.ascensions ? '!' : 0);
    for (const G of Object.values(this.groups)) { const n = G.list.map((t) => this.tabs[t.id].dot).filter((d) => !d.hidden); show(G.dot, n.length); if (n.length) text(G.dot, n.length === 1 ? n[0].textContent : n.reduce((a, d) => a + (parseInt(d.textContent) || 1), 0)); }
  }

  saveStatus(st) { this.saveState = st; if (this.saveEl) { this.saveLabel(); this.tabs.settings.view?.status?.(); } }
  saveText() {
    const st = this.saveState;
    if (!st) return 'Not saved yet';
    if (st.kind === 'saving') return 'Saving\u2026';
    if (st.kind === 'restored') return 'Backup restored';
    if (st.kind === 'error') return 'Save failed';
    const ago = Math.round((Date.now() - st.at) / 1000);
    return ago < 5 ? 'Saved just now' : ago < 90 ? `Saved ${ago}s ago` : `Saved ${Math.round(ago / 60)}m ago`;
  }
  saveLabel() { text(this.saveEl, this.saveText()); this.saveEl.classList.toggle('error', this.saveState?.kind === 'error'); show(this.menuDot, this.saveState?.kind === 'error'); }
}
