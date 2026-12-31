/* together.js - the running side of seasons and contests, and the world boss everybody fights at the same moment. */
import { h, text, show, icon } from './dom.js';
import { dialog } from './overlay.js';
import { clock } from './events.js';
import { art } from '../engine/art.js';
import * as L from '../features/league.js';
import * as Pilot from '../features/auto-modes.js';

export function setupTogether(g) {
  const time = () => g.cloud?.live?.time() ?? Date.now(), hub = () => g.cloud?.hub, s_ = () => g.s; let pts = 0;
  const earn = (n) => { pts += n; }, map = (c) => { if (L.findMap(s_(), c)) { g.toast('You found a treasure map! Follow it under World, Online.', { kind: 'progress', color: 'var(--gold)', ms: 7000 }); g.chimes.play('legendary'); g.changed(true); } };
  L.turn(s_(), time());
  g.bus.on('kill', (e) => { if (e?.boss) earn(1); else if (e?.elite) earn(0.2); }); g.bus.on('caught', (r) => { if (r.lost || r.junk) return; earn(1 + r.tier); if (L.enter(s_(), 'fish', r.cm, r.name)) g.changed(); map(0.012); });
  g.bus.on('mined', ({ best }) => { if (!best) return; earn(0.8 + best.tier); L.enter(s_(), 'ore', best.tier * 1000 + Math.min(999, best.cm), best.name); map(0.01); });
  g.bus.on('farm', ({ got }) => { for (const r of got) { if (r.spot === undefined) continue; earn(1 + r.tier); L.enter(s_(), 'crop', r.times, r.name); } if (got.length) map(0.006); }); g.bus.on('trialEnd', (r) => { if (r?.t && r.won) earn(10); });
  const tidy = () => { if (g.stopped) return; const t = L.turn(s_(), time()); if (t.season) { g.toast(`${L.seasonName(t.season.month)} is over. You reached step ${t.season.tier}. A new season begins!`, { kind: 'world', ms: 9000 }); g.changed(true); } const n = pts * (g.sim.event ? 1.5 : 1); if (pts > 0) { pts = 0; if (hub()?.clan) hub().owe += n; const u = L.earn(s_(), n); if (u) { const p = L.stepPrize(s_().league.tier); g.toast(`Season step ${s_().league.tier}: ${L.prizeText(p)}`, { kind: 'progress', color: 'var(--gold)', ms: 6000 }); g.chimes.play('prestige'); } g.changed(); } };
  setInterval(tidy, 5000);

  /* ---------- World boss ---------- */
  const scene = document.getElementById('arena-scene'), pic = h('img.bosspic', { alt: '' }), name = h('b'), left = h('span.evtime'), chip = h('button.evchip.bosschip', { type: 'button', hidden: true, onclick: (e) => { e.stopPropagation(); open(); } }, h('span.evpic', {}, pic), h('span', {}, name, left)), ranks = h('ol.bossranks', { hidden: true, 'aria-label': 'Damage to the world boss' });
  scene.append(chip, ranks); let cur = null, hits = {}, stop = null, mine = 0, told = 0, sentV = 0, ended = false, card = null;
  const on = () => (hub() ? L.bossAt(time(), g.bossByHand) : null), fighting = () => g.sim.trial?.kind === 'everyone';
  const T = () => L.tally({ ...hits, ...(mine > 0 ? { [hub().uid]: { n: s_().title.name, v: Math.max(mine, hits[hub().uid]?.v || 0) } } : {}) });
  function join() {
    const b = on(); if (!b || ended) { g.toast('No world boss right now.'); return false; } if (s_().fishing.on || s_().mining.on || s_().farm.on) g.mode.stop(); g.house.leave();
    const foe = L.bossOf(b.id), ok = g.sim.startFight('everyone', Math.max(5, (b.until - time()) / 1000), () => ({ ...foe, hp: g.sim.st.dps.mul(1e4), atk: g.sim.st.hp.mul(0.02) }), { full: g.sim.st.dps.mul(g.sim.st.boss), over: () => { ranks.hidden = true; } });
    if (!ok) { g.toast('Finish the current fight first.'); return false; } g.renderer.battleTop(); return true;
  }
  function open() { const b = on(); if (b && !ended) { const f = L.bossOf(b.id); card = dialog(f.name, h('div.bosscard', {}, art.apply(h('img', { alt: '' }), 'boss', f.art, { art: f.art, color: f.color, deco: f.deco }), h('div', {}, h('p', {}, 'A world boss. Every player who is online fights it at the same time, and everybody counts the same, new or old.'), h('p.dim', {}, `It leaves in ${clock(b.until - time())}. It comes back at ten and at forty past every hour.`))), [{ label: 'Not now' }, { label: fighting() ? 'Already fighting' : 'Fight!', kind: 'go', run: () => { if (!fighting()) join(); } }]); } else { const n = L.nextBoss(time()), f = L.bossOf(n.id); dialog('World boss', h('p', {}, `${f.name} arrives in ${clock(n.from - time())}. World bosses come at ten and at forty past every hour and stay for eight minutes.`)); } }
  function finish(won) {
    if (ended) return; ended = true; const t = T(), place = t.list.findIndex((x) => x.uid === hub().uid) + 1, b = cur, v = mine; if (fighting()) { g.sim.endTrial(won); g.sim.recompute(); } show(ranks, false); if (v < 1 || s_().league.boss === b.id) return; s_().league.boss = b.id; const got = L.bossPrize(g.sim, place, won, v); earn(won ? 30 : 10); g.changed(true); g.chimes.play(won ? 'prestige' : 'fail');
    const f = L.bossOf(b.id); if (g.dark || document.hidden || s_().auto.on && s_().auto.bosses) { g.toast(`${f.name} ${won ? 'has fallen' : 'got away'}. Place ${place}: ${got.join(', ')}`, { kind: 'world', color: 'var(--gold)', ms: 9000 }); return; }
    dialog(won ? `${f.name} has fallen!` : `${f.name} got away`, h('div', {}, h('p', {}, won ? `${t.list.length} player${t.list.length > 1 ? 's' : ''} brought it down together.` : 'Not enough heroes this time. You still get something for trying.'), h('ol.bossfinal', {}, t.list.slice(0, 10).map((x, i) => h(`li${x.uid === hub().uid ? '.me' : ''}`, {}, h('span', {}, `${i + 1}. ${x.name}`), h('b', {}, `${Math.round(x.v / t.sum * 100)}%`)))), h('p', {}, h('b', {}, 'You get: '), got.join(', '))), [{ label: 'Nice', kind: 'go' }]);
  }
  function tick() {
    if (g.stopped || !hub()) { show(chip, false); return; } const b = on(), now = time();
    if ((b?.id || null) !== (cur?.id || null)) { if (cur && !ended && mine >= 1) finish(T().dead); stop?.(); stop = null; hits = {}; mine = sentV = 0; ended = false; cur = b; if (fighting()) g.sim.endTrial(false); if (b) { stop = hub().watchBoss(b.id, (v) => { hits = v; }); const f = L.bossOf(b.id); art.apply(pic, 'boss', f.art, { art: f.art, color: f.color, deco: f.deco }); if (now - b.from < 9e4 && !g.dark && !document.hidden) { g.toast(`World boss: ${f.name} is here! Tap its picture to join in.`, { kind: 'world', color: '#ff8b6b', ms: 8000 }); g.chimes.play('boss'); } } }
    if ((g.dark || document.hidden) && !fighting()) return; const next = L.nextBoss(now), soon = !b && next.from - now < 12e4, dead = b && (ended || T().dead); show(chip, (b && !dead) || soon); chip.classList.toggle('on', !!b); if (b) { text(name, fighting() ? 'Fighting' : 'World boss'); text(left, clock(b.until - now)); } else if (soon) { if (chip.dataset.id !== next.id) { chip.dataset.id = next.id; const f = L.bossOf(next.id); art.apply(pic, 'boss', f.art, { art: f.art, color: f.color, deco: f.deco }); } text(name, 'Boss in'); text(left, clock(next.from - now)); }
    const home = g.mode?.el || scene; if (chip.parentNode !== home) home.append(chip); if (!b) return;
    if (fighting()) {
      const t = g.sim.trial, v = t.dealt.div(t.full.max(1)).toNumber(); if (v > (t.was || 0)) { mine += Math.min(2.2, v - (t.was || 0)); t.was = v; } const y = T(), e = g.sim.enemy; if (e) e.hp = e.maxHp.mul(Math.max(0.001, y.left)); t.dealt = t.dealt; if (Date.now() - told > 4000 && mine > sentV + 0.4 && hub().online) { told = Date.now(); const m = sentV = mine; hub().hitBoss(b.id, m).catch((x) => { sentV = 0; console.warn('Hit not counted', x.code || x); }); }
      show(ranks, true); const key = JSON.stringify(y.list.slice(0, 6).map((x) => [x.uid, Math.round(x.v)])); if (ranks.dataset.k !== key) { ranks.dataset.k = key; ranks.replaceChildren(...y.list.slice(0, 6).map((x, i) => h(`li${x.uid === hub().uid ? '.me' : ''}`, {}, `${i + 1}. ${x.name}`, h('b', {}, `${Math.round(x.v / Math.max(1, y.sum) * 100)}%`)))); } if (y.dead) finish(true);
    } else show(ranks, false);
  }
  setInterval(tick, 500);

  /* ---------- Duels with real players, the dungeon and treasure maps ---------- */
  g.together = {
    time, joinBoss: join, bossOn: () => !!on() && !ended && !T().dead, bossMine: () => mine, map,
    duel(p, quiet = false) { const S = s_(); if (L.duelsLeft(S, time()) < 1) { g.toast('No duels left today.'); return false; } const ok = g.sim.startFight('pvp', 60, () => L.duelFoe(g.sim, p), { over: (won) => { const r = L.duelDone(S, p.rating || 1000, won, time()); g.changed(true); g.toast(`${won ? 'You beat' : 'You lost to'} ${p.name}. Rating ${r.rating} (${r.d >= 0 ? '+' : ''}${r.d})${r.gems ? `, +${r.gems} gems` : ''}`, { color: won ? 'var(--gold)' : '#ff8b8b', ms: 7000 }); g.chimes.play(won ? 'legendary' : 'fail'); } }); if (ok && !quiet) g.renderer.battleTop(); else if (!ok) g.toast('Finish the current fight first.'); return ok; },
    dungeon(quiet = false) { const S = s_(), w = S.league.week, ok = g.sim.startFight('dung', L.DUNG.seconds, (t) => L.dungFoe(w, t.floor), { over: (_, t) => { const v = t.rooms * 1000 + Math.floor((t.part || 0) * 999), best = L.enter(S, 'dung', v, hub()?.clan?.name || ''); earn(t.rooms); S.gems += Math.min(60, t.rooms * 2); S.league.dungAt = time(); g.changed(true); g.toast(`${L.dungName(w)}: ${t.rooms} rooms cleared${best ? '. Your best this week!' : ''} +${Math.min(60, t.rooms * 2)} gems`, { color: 'var(--gold)', ms: 8000 }); } }); if (ok && !quiet) g.renderer.battleTop(); else if (!ok) g.toast('Finish the current fight first.'); return ok; },
    treasure() { const S = s_(); if (S.league.maps < 1) return false; const ok = g.sim.startFight('map', 60, () => L.mapFoe(g.sim), { over: (won) => { if (!won) { g.toast('The guardian won this time. You keep the map.'); return; } const got = L.openTreasure(g.sim); g.changed(true); g.chimes.play('legendary'); dialog('Treasure!', h('ul.bossfinal', {}, got.map((x) => h('li', {}, x))), [{ label: 'Take it', kind: 'go' }]); } }); if (ok) g.renderer.battleTop(); else g.toast('Finish the current fight first.'); return ok; },
  };
  setInterval(() => { if (!g.stopped && !g.s.paused) { const did = Pilot.run(g); if (did.length) g.changed(); } }, 8000);
}
