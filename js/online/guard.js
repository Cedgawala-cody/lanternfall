/* guard.js - fair play in the online game. What a browser computes can never be fully trusted, so the real limits are in
   the database rules (see ONLINE-SETUP.md). This part takes away the easy tricks and tells the owner when something is odd.
   It never punishes anybody by itself: only the owner can ban. */
import { h } from '../ui/dom.js';
import { dialog } from '../ui/overlay.js';
import { plausible } from '../engine/items.js';
import { D } from '../core/bignum.js';
import { CURVE } from '../config/balance.js';

export const REASONS = { save: 'The save was edited outside the game', tools: 'Hidden tools were switched on', leap: 'Floors gained faster than possible', gear: 'Wears gear that cannot exist' };
export function setupGuard(g, link) {
  if (!link?.api || link.owner) return;
  const uid = link.me.uid, found = new Set(link.tampered ? ['save'] : []), sent = new Set(); let best = g.s.bestFloor, at = Date.now(), told = false, busy = false;
  const look = async () => {
    if (g.stopped) return; const now = Date.now(), up = g.s.bestFloor - best; if (up > 60 + 0.4 * Math.max(0, now - at) / 1000) found.add('leap'); best = g.s.bestFloor; at = now;
    if (g.cheat.speed !== 1 || Object.values(g.sim.cheat || {}).some((v) => v !== 1 && v !== false && v !== undefined)) { found.add('tools'); g.cheat = { speed: 1 }; g.sim.cheat = {}; g.sim.recompute(); }
    if (Object.values(g.s.equipped).some((it) => it && !plausible(it))) found.add('gear');
    if (busy || !link.live || !link.talk?.online || [...found].every((x) => sent.has(x))) return; busy = true;
    try { await link.live.patch({ [`flags/${uid}`]: { n: link.talk.named() || 'Traveller', w: [...found].join(), at: link.live.now() } }); for (const x of found) sent.add(x); } catch { /* next time */ } busy = false;
  };
  setInterval(look, 15e3); setTimeout(look, 4000);
  const watch = setInterval(() => { if (!link.live) return; clearInterval(watch); link.live.on(`banned/${uid}`, (v) => { link.banned = v ? String(v.w || '').slice(0, 100) || 'Unfair play' : ''; if (link.banned && !told) { told = true; dialog('Online play is closed for this account', h('div', {}, h('p', {}, `Reason: ${link.banned}.`), h('p.dim', {}, 'You can go on playing your own game. Rankings, chat, the market, guilds and squads are switched off. If you think this is a mistake, talk to the person who runs the game.')), [{ label: 'Close' }]); } }); }, 500);
}
/** For the owner: does this ranking line look odd? Reasons, never proof: big presents can look the same. */
export function oddLine(x) {
  const out = [], hp = Math.log10(CURVE.enemyHp.base) + x.floor * Math.log10(CURVE.enemyHp.growth);
  if (x.power > hp * 1.6 + 15) out.push('far too strong for their floor'); if (x.level > x.floor * 3 + 300) out.push('far too high a level for their floor'); if (x.floor > 20000) out.push('incredibly deep'); return out;
}
