/* main.js - boots the game and connects engine, storage and interface. */
import { setupEvents } from './ui/events.js';
import { setupModes } from './ui/focusmode.js';
import { setupTogether } from './ui/together.js';
import { setupPractice } from './ui/practise.js';
import { setupRooms } from './ui/rooms.js';
import { setupExplore } from './ui/tabs/explore.js';
import { Bus } from './core/events.js';
import { SaveManager } from './core/storage.js';
import { newState } from './core/state.js';
import { setNotation } from './core/bignum.js';
import { Chimes } from './core/audio.js';
import { Music } from './core/music.js';
import { biomeOf } from './engine/sim.js';
import { petInfo, petArt } from './features/pets.js';
import { raidReport } from './ui/tabs/house.js';
import { listen, toggle } from './ui/admin.js';
import { greetClasses } from './ui/codes.js';
import { TITLE_KEYS, rankOf, titleOf, bossTitles, findTitle, FOUND } from './config/titles.js';
import { person, line } from './config/people.js';
import { visit, leave } from './engine/town.js';
import { Library } from './engine/library.js';
import { orePic } from './engine/oreart.js';
import { art } from './engine/art.js';
import { Sim } from './engine/sim.js';
import { Renderer } from './ui/renderer.js';
import { Q, setQuality, dressPage } from './ui/quality.js';
import { createBlack } from './ui/black.js';
import { enter, follow } from './online/cloud.js';
import { setupPhone, isPhone } from './ui/phone.js';
import { Taskbar } from './ui/taskbar.js';
import { setupDeep } from './ui/deepmind.js';
import { tellOutside } from './ui/outside.js';
import { called as pilotName } from './features/pilot.js';
import { PASS } from './config/wares.js';
import { dayOf } from './features/clean.js';
import { setupGuide } from './ui/guide.js';
import { setupTour } from './ui/tour.js';
import { setupLoot } from './ui/loot.js';
import { toast, dialog, tuneToasts } from './ui/overlay.js';
import { awaySummary, idleCard } from './ui/idle.js';
import { COMBAT } from './config/balance.js';

const AWAY_DIALOG = 60;               // seconds away before the welcome-back summary appears

class Game {
  constructor(state) {
    this.s = state;
    this.bus = new Bus();
    this.sim = new Sim(state, this.bus);
    this.chimes = new Chimes(() => this.s.settings);
    this.music = new Music(() => ({ id: this.s.place ? `${this.s.place}${this.s.town.city}` : biomeOf(this.s.floor).id, calm: !!this.s.place, boss: !!this.sim.enemy?.boss }), () => this.s.settings);
    this.library = art.library = new Library(() => this.s.settings);
    this.sim.wanderer = (elite, rng) => this.library.wanderer(elite, rng);
    this.cheat = { speed: 1 };
    this.toast = toast;
    this.last = Date.now(); this.lastForge = 0; this.lastTitle = 0; this.lastFrame = 0;
  }
  /** Something worth saving happened. important = write now instead of at the next autosave. */
  changed(important = false) { important ? this.save.soon() : this.save.touch(); }
  /** Worn gear, relics or companions changed. */
  gear(important = false) { this.sim.dirty.inventory = true; this.bus.emit('gear'); this.changed(important); }

  applySettings() {
    setNotation(this.s.settings.notation); this.music.sync();
    setQuality(this.s.settings.quality); if (!this.s.settings.effects) Q.fx = false; this.stayAwake?.(); dressPage(document.body, this.s.settings);
    if (this.taskbar?.win) dressPage(this.taskbar.win.document.body, this.s.settings);
    if (this.renderer) { this.renderer.scene.redraw(); this.taskbar.scene.redraw(); }
  }

  /** Go to a place in town, or back to the stairs with null. */
  travel(place) {
    if (this.sim.trial?.kind === 'everyone') this.sim.endTrial(false);          // the world boss can be left at any time; what was done counts
    if (this.sim.duel || this.sim.raid || this.sim.trial) return;
    this.s.fishing.on = this.s.mining.on = this.s.farm.on = false; this.sim.rod = this.sim.rock = null;          // a mode is turned on again by ui/focusmode.js
    if (place) visit(this.s, place); else leave(this.s);
    this.sim.recompute(); this.sim.heroHp = this.sim.st.hp;
    if (!place) this.sim.travel(0.5);
    this.bus.emit('place', place); this.changed(true);
  }

  /** One heartbeat. Real elapsed time comes from the clock, never from the timer. */
  beat() {
    if (this.stopped) return;
    const now = Date.now(), dt = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    const away = this.sim.advance(dt < 1.5 ? dt * this.cheat.speed : dt); this.s.stats[away ? 'offline' : 'online'] += Math.min(dt, 86400);
    if (away) {                                     // the computer slept, or the tab was frozen
      if (away.seconds >= AWAY_DIALOG) this.welcome(away);
      this.renderer.scene.refresh(); this.taskbar.scene.refresh();
      this.changed(true);
    }
    this.s.lastSeen = now;
    if (now - this.lastForge > 2000) { this.lastForge = now; this.sim.chores(); if (this.renderer.visible) this.newTitles(); }   // titles earned in a hidden tab are announced when you look
    if (this.renderer.visible && now - this.lastFrame >= Q.frame - 5) { this.lastFrame = now; this.renderer.frame(performance.now()); }
    if (now - this.lastTitle >= 1000) { this.lastTitle = now; this.taskbar.title(); }
  }
  /** Remember ranks as they are earned, and say so. */
  newTitles() {
    const dropped = bossTitles(this.s);
    if (dropped.length) { this.chimes.play('legendary'); this.toast(dropped.length > 1 ? `${dropped.length} one-of-a-kind titles found, among them \u201c${dropped[0].text}\u201d` : `A boss left behind a title: ${dropped[0].text}`, { kind: 'progress', color: dropped[0].color, ms: 8000 }); this.changed(true); }
    const seen = this.s.title.seen, fresh = TITLE_KEYS.filter((id) => rankOf(this.s, id) > (seen[id] || 0));
    if (!fresh.length) return;
    for (const id of fresh) seen[id] = rankOf(this.s, id); this.sim.recompute();
    const t = titleOf(this.s, fresh[0], seen[fresh[0]]);
    this.toast(fresh.length > 1 ? `${fresh.length} new titles earned. See them under Titles.` : `New title: ${t.text}`, { kind: 'progress', color: t.color, ms: 7000 }); this.changed(true);
  }
  welcome(r) {
    if (this.dark) return;
    this.away?.closeNow();
    this.away = dialog('Welcome back!', awaySummary(r, this), [{ label: 'Carry on', kind: 'go' }]);
  }

  startHeart() {
    try {
      this.worker = new Worker(new URL('./engine/worker.js', import.meta.url));
      this.worker.onmessage = () => this.beat();
      this.worker.onerror = () => this.fallbackHeart();
    } catch { this.fallbackHeart(); }
    this.beatRate();
  }
  fallbackHeart() { this.worker = null; clearInterval(this.heart); this.heart = setInterval(() => this.beat(), 100); }
  /** Quick beats when someone is watching, one a second when nobody is. */
  beatRate() { this.worker?.postMessage(this.dark || (document.hidden && !this.taskbar.popped) ? 1000 : Math.max(50, Math.min(Q.frame, 100))); }

  importState(state) {
    this.save.keepBackup();
    state.lastSeen = Date.now(); this.last = Date.now();
    this.s = state; this.sim.restart(state);
    this.applySettings(); this.taskbar.applyDock();
    this.renderer.accent(); this.renderer.scene.refresh(); this.taskbar.scene.refresh();
    this.renderer.open(this.renderer.current, true); this.renderer.focus(isPhone() || state.settings.focus);
    this.changed(true);
  }
  async hardReset() { try { await this.cloud?.erase?.(); } catch { this.toast('Could not reach your online save. Nothing was erased.'); return; } this.stopped = true; this.music.stop(); await this.save.wipe(); location.reload(); }

  /** Another tab opened the game: save, let go, and offer to take over again. */
  yieldTo() {
    if (this.stopped) return;
    this.save.save(true); this.save.stop(); this.stopped = true;
    this.worker?.postMessage(0); clearInterval(this.heart); this.music.stop(); this.taskbar.closePop();
    dialog('Playing in another tab', 'Only one tab can run the game at a time, so your save stays safe.', [{ label: 'Play here instead', kind: 'go', run: () => { location.reload(); return false; } }], { locked: true });
  }
}

async function boot() {
  // Ask any tab that is already playing to save and step aside, then load.
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('lanternfall') : null;
  const me = Math.random();
  channel?.postMessage(me);
  await new Promise((r) => setTimeout(r, channel ? 120 : 0));

  let game;
  const save = new SaveManager(() => game.s, (st) => game?.renderer?.saveStatus(st));
  const link = await enter(save);
  const loaded = await save.load();
  const opening = document.getElementById('opening');
  if (loaded.blocked) {
    opening?.remove();
    const b = document.getElementById('boot');
    b.hidden = false; b.textContent = `${loaded.blocked}. Your save has not been changed. Update the game files, then reload.`;
    return;
  }
  game = new Game(loaded.state || newState()); game.sim.plus = !!link?.plus;
  game.save = save;
  game.applySettings();

  // Offline progress, before anything is drawn.
  const gap = loaded.state ? (Date.now() - Math.max(loaded.savedAt, loaded.state.lastSeen)) / 1000 : 0;
  let summary = null;
  if (gap > 60) { if (opening) opening.textContent = 'Catching up on the time you were away\u2026'; await new Promise((r) => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 200); }); }      // let the words appear before the hard work
  if (gap > 2 && !game.s.paused) { summary = game.sim.fastForward(gap); game.s.stats.offline += Math.min(gap, COMBAT.maxOffline); }
  game.last = Date.now();

  tuneToasts(() => game.s.settings, (kind, words) => { if (game.s.settings.desk) tellOutside(kind, words); });
  game.taskbar = new Taskbar(game);
  game.renderer = new Renderer(game); setupEvents(game);
  game.renderer.layoutChanged();
  game.black = createBlack(game); setupPhone(game); setupModes(game); setupRooms(game); setupTogether(game); setupPractice(game); setupExplore(game);
  connectFeedback(game); setupLoot(game); setupGuide(game);
  opening?.remove();
  game.startHeart();
  game.library.start();
  save.start(); save.touch();

  if (loaded.savedAt) game.renderer.saveStatus({ kind: loaded.restored ? 'restored' : 'saved', at: loaded.savedAt });
  if (loaded.warning) toast(loaded.warning, { color: 'var(--bad)', ms: 12000 });
  if (summary && summary.seconds >= AWAY_DIALOG && game.s.settings.awayCard) game.welcome(summary);
  // Browsers only allow sound after a first click or key press.
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => game.music.sync(), { once: true });

  // Hidden and visible again: combat kept running, so just say what happened.
  let left = null;
  document.addEventListener('visibilitychange', () => {
    if (game.stopped) return;
    if (document.hidden) { game.sim.takeHaul(); left = { at: Date.now(), ...game.sim.snapshot() }; }
    else {
      game.beat();
      if (left && game.s.settings.awayCard && Date.now() - left.at > AWAY_DIALOG * 1000 && !document.querySelector('dialog[open]')) {
        idleCard(game, left, (Date.now() - left.at) / 1000);
      }
    }
    game.music.sync(); game.beatRate(); game.renderer.layoutChanged();
  });
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
  if (channel) channel.onmessage = (e) => { if (e.data !== me) game.yieldTo(); };
  follow(game, link);
  setupTour(game); setupDeep(game); greetClasses(game); if (link?.owner) game.renderer.addMenu('hammer', 'Admin', () => toggle(game));      // only on the owner's own account
  if (!link?.api || link.owner) listen(game);          // online, the hidden tools are for the owners only
  if (!link?.api || link.owner || ['localhost', '127.0.0.1'].includes(location.hostname)) window.lanternfall = game;          // handy in the browser console, but not for players online
}

function connectFeedback(g) {
  g.bus.on('raid', () => g.chimes.play('boss'));
  g.bus.on('raidEnd', (r) => { if (!r) return; if (r.won && Math.random() < FOUND.raidChance) r.title = findTitle(g.s); g.chimes.play(r.won ? 'prestige' : 'fail'); if (g.renderer.fullOn && !document.querySelector('dialog[open]')) raidReport(g, r); else g.toast(`${r.won ? 'Raid won' : 'Raid lost'}: ${r.boss}`, { kind: 'fight', ms: 8000 }); g.changed(true); });
  g.bus.on('trial', () => g.chimes.play('boss'));
  g.bus.on('trialEnd', (r) => { if (!r || r.t) return; g.chimes.play(r.won ? 'legendary' : 'fail'); g.toast(r.kind === 'tower' ? (r.won ? `Tower floor ${r.floor} cleared: +${r.got.gems} gems${r.got.comets ? ', 3 Comet Tickets' : ''}${r.got.egg ? ', an egg' : ''}` : `Tower floor ${r.floor} held. Come back stronger.`) : r.result.won ? `${r.name} is beaten! +${r.result.won.gems} gems, 6 Comet Tickets and an egg` : `You took ${(r.result.dealt * 100).toFixed(1)}% off ${r.name}`, { kind: 'fight', ms: 7000 }); g.changed(true); });
  g.bus.on('hatch', (p) => { g.chimes.play('rare'); g.toast(`An egg hatched: ${petInfo(p).name}, a ${petInfo(p).kind}`, { kind: 'progress', color: '#8ee08a', pic: art.pet(new Image(), petArt(p)) }); g.changed(true); });
  g.bus.on('rarefind', (d) => { g.chimes.play('legendary'); g.toast(`Rare find: ${d.name}! After ${d.tries} bosses.`, { kind: 'progress', color: '#ff9ad8', pic: Object.assign(new Image(), { src: orePic(d.pic, '#ff9ad8') }) }); g.changed(true); });
  g.bus.on('card', (c) => { if (c.boss) { g.chimes.play('legendary'); g.toast(`Boss card found: ${c.name}`, { kind: 'progress', color: 'var(--gold)', pic: art.applyEnemy(new Image(), { name: c.name, art: c.art, color: c.color }) }); } g.changed(); });
  g.bus.on('rival', (r) => { if (g.renderer.visible) g.toast(`You passed your rival: \u201c${r.line}\u201d +${r.gems} gems`, { kind: 'progress', ms: 6000 }); });
  g.bus.on('war', (r) => { g.toast(`The guild war is over. Place ${r.place}: +${r.gems} gems, ${r.comets} Comet Tickets`, { kind: 'world', color: 'var(--gold)', ms: 9000 }); g.changed(true); });
  g.bus.on('auto', (t) => { if (/^(Summoned|Ascended|Transcended|World|Promoted|New class|Ten mounts)/.test(t)) g.toast(`Autopilot: ${t}`, { kind: 'pilot', ms: 6000 }); g.bus.emit('gear'); g.changed(true); });
  g.bus.on('duelEnd', ({ ref, won, prize }) => { if (prize) { g.chimes.play(won ? 'legendary' : 'fail'); g.toast(prize.league ? `Promoted! Welcome to the next league. +${prize.gems} gems` : won ? `Arena duel won. Rank ${prize.rank}, +${prize.gems} gems` : `${person(ref).name} won this one: \u201c${line(person(ref), 'win')}\u201d`, { kind: 'fight', ms: 6000 }); g.changed(true); return; } g.chimes.play(won ? 'legendary' : 'fail'); g.toast(won ? `You won the duel. ${person(ref).name}: \u201c${line(person(ref), 'lose')}\u201d` : `${person(ref).name} won the duel: \u201c${line(person(ref), 'win')}\u201d`, { kind: 'fight', ms: 7000 }); g.changed(true); });
  g.bus.on('guild', (d) => { if (d.event) { g.toast(`${d.event.name}: ${d.event.result.ok ? 'success' : 'it went badly'}. ${d.event.result.text}`, { kind: 'world', ms: 8000 }); g.sim.recompute(); } else if (d.applied) g.toast(`${person(d.applied).name} wants to join your guild`, { kind: 'world' }); g.changed(true); });
  g.bus.on('meet', () => { g.chimes.play('rare'); g.changed(); });
  g.bus.on('buff', () => { g.chimes.play('rare'); g.changed(); });
  g.bus.on('skill', () => { if (g.renderer.visible) g.chimes.play('skill'); });
  g.bus.on('trophy', (e) => { g.chimes.play('prestige'); g.toast(`Trophy won: ${e.name}. See it under Quests.`, { kind: 'progress', color: 'var(--gold)', ms: 8000, pic: art.applyEnemy(new Image(), e) }); g.changed(true); });
  /* The Lantern Pass pays once on every day it is played, so no day is lost. */
  const pass = () => { const p = g.s.pass, d = dayOf(); if (g.stopped || p.left < 1 || p.day >= d) return; p.day = d; p.left--; g.s.gems += PASS.gems; g.s.wish.comets += PASS.comets; g.toast(`Lantern Pass: +${PASS.gems.toLocaleString('en-US')} gems, ${PASS.comets} Comet Tickets. ${p.left} days left`, { kind: 'progress', color: 'var(--gold)', ms: 7000, pic: 'gems' }); g.changed(true); };
  setInterval(pass, 5000);
  g.bus.on('till', () => { const R = g.renderer; if (R?.store) R.store.hidden = !R.tabs.topup.def.when(g); if (R?.tabs?.topup) R.tabs.topup.btn.hidden = R.tabs[R.current].group !== 'trade' || !R.tabs.topup.def.when(g); });
  g.bus.on('pilot', ({ t, c, quiet }) => { if (quiet || g.bus.quiet) return; const R = g.renderer; if (R?.current === 'autopilot' && !R.focused && !document.hidden) return; g.toast(`${pilotName(g.s)}: ${t.length > 150 ? `${t.slice(0, 147)}\u2026` : t}${c ? ' Answer under Menu, Talk to Autopilot.' : ''}`, { kind: 'pilot', color: '#7ff5ff', ms: 8000, pic: 'auto' }); });
  g.bus.on('plus', () => { g.chimes.play('legendary'); g.toast('Autopilot+ is yours! See what it is thinking under Menu, Talk to Autopilot.', { color: 'var(--gold)', ms: 9000, pic: 'auto' }); });
  g.bus.on('kill', () => g.save.touch());
  g.bus.on('level', () => g.chimes.play('level'));
  g.bus.on('hit', () => { if (g.renderer.visible) g.chimes.play('hit'); });
  g.bus.on('spawn', (e) => { if (e.boss) g.chimes.play('boss'); });
  g.bus.on('fail', () => { g.chimes.play('fail'); g.changed(); });
  g.bus.on('drop', ({ item, fate }) => {
    if (item.rar >= 4) g.chimes.play('legendary'); else if (item.rar >= 2) g.chimes.play('rare');
    if (fate === 'equipped') g.bus.emit('gear');
    if (item.rar >= 5) g.changed(true);              // never lose a Mythic to a crash
  });
}

boot().catch((e) => {
  console.error(e);
  const b = document.getElementById('boot');
  b.hidden = false; b.textContent = `The game could not start: ${e.message}`;
});
