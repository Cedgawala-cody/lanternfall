/* profile.js - what other players can see of somebody: title, ride, pet, class, gear, squad, guild and deeds.
   pack() makes it small enough to travel inside the look; read() checks every piece of what arrives. */
import { D } from '../core/bignum.js';
import { SLOT_KEYS, ELEMENTS } from '../config/balance.js';
import { worn, wornAll } from '../config/titles.js';
import { classFor } from '../config/classes.js';
import { known, info } from '../config/collect.js';
import { EMBLEMS } from '../config/guild.js';
import { itemName, gradeScore, gearScore } from '../engine/items.js';
import { guildLevel } from '../engine/guild.js';
import { isHero } from '../features/heroes.js';
import { find as findPet } from '../features/pets.js';
import { mountInfo } from '../features/mounts.js';

const tidy = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, max = 1e15) => (Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0), arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
export const safeColour = (c) => (/^(#[0-9a-f]{3,8}|hsl\([\d. %,deg]+\))$/i.test(c || '') ? c : '');

export function pack(s, sim) {
  const t = worn(s), pal = findPet(s, s.pets.pal), ride = s.mounts.ride ? null : findPet(s, s.pets.ride), pet = (p) => (p ? [p.seed, p.score, Math.round(p.xp)] : 0), size = (o) => Object.keys(o).length, gu = s.guild;
  return { t: t ? [t.text.slice(0, 60), t.color, t.tier, t.turn] : 0, u: wornAll(s).slice(1, 3).map((x) => [x.text.slice(0, 60), x.color, x.tier, x.turn]), m: s.mounts.ride || '', p: pet(pal), r: pet(ride), c: [s.cls.seed, s.cls.score], g: gu ? [gu.name.slice(0, 32), gu.color, gu.emblem, guildLevel(gu)] : 0, h: s.heroes.line.slice(0, 5), rl: s.relicSlots.slice(0, 5), co: s.companionSlots.slice(0, 5),
    e: SLOT_KEYS.map((k) => { const it = s.equipped[k]; return it ? [itemName(it).slice(0, 44), Math.round(gradeScore(it) * 5), it.rar] : 0; }), v: Math.round(gearScore(s.equipped) * 5) / 5,
    w: Math.round(D(sim.power).max(1).log10() * 100) / 100, d: [s.stats.ascensions, s.transcensions, s.tower.best, s.stats.kills, s.stats.bosses, Math.floor(s.stats.playTime / 3600)], n: [size(s.heroes.own), s.pets.own.length, size(s.mounts.own), size(s.relics), size(s.companions)] };
}
/** What stays the same while somebody just plays on, to know when it is worth telling the others. */
export const still = (m) => JSON.stringify([m.t, m.u, m.m, m.p && m.p[0], m.r && m.r[0], m.c, m.g, m.h, m.e]);

export function read(m) {
  if (!m || typeof m !== 'object') return null; const pet = (p) => { const [seed, score, xp] = arr(p, 3); return Number.isFinite(seed) ? { id: 1, seed: Math.floor(num(seed, 2147483647)), score: num(score, 1e4), xp: num(xp) } : null; };
  let mount = null, cls = null; try { mount = /^[a-z]+[0-3]?(~\d{1,10})?$/.test(m.m || '') ? mountInfo(m.m) : null; } catch { /* nothing to ride */ } const [cs, cg] = arr(m.c, 2); try { cls = Number.isFinite(cs) ? classFor({ seed: Math.floor(num(cs, 2147483647)), score: num(cg, 1e4), kills: 0 }) : null; } catch { /* unknown */ }
  const [tt, tc, tr, tn] = arr(m.t, 4), [gn, gc, ge, gl] = arr(m.g, 4), d = arr(m.d, 6).map((x) => num(x)), n = arr(m.n, 5).map((x) => num(x)), own = (b, l) => arr(l, 5).filter((id) => { try { return typeof id === 'string' && known(b, id) && !!info(b, id); } catch { return false; } });
  const plateOf = (x) => { const [a, b, c, e] = arr(x, 4); return tidy(a, 60) ? { text: tidy(a, 60), color: safeColour(b) || '#ffd257', tier: Math.max(1, Math.floor(num(c, 5))), turn: num(e, 360000) } : null; };
  return { more: arr(m.u, 2).map(plateOf).filter(Boolean), title: tidy(tt, 60) ? { text: tidy(tt, 60), color: safeColour(tc) || '#ffd257', tier: Math.floor(num(tr, 5)), turn: num(tn, 360000) } : null, mount, pal: pet(m.p), ride: mount ? null : pet(m.r), cls: cls && { name: cls.name, el: ELEMENTS[cls.el] ? cls.el : 'light' },
    guild: tidy(gn, 32) ? { name: tidy(gn, 32), color: /^#[0-9a-f]{6}$/i.test(gc) ? gc : '#b5483f', emblem: EMBLEMS.includes(ge) ? ge : 'lantern', level: Math.floor(num(gl, 1e6)) } : null,
    line: arr(m.h, 5).filter((id) => typeof id === 'string' && isHero(id)), relics: own('relics', m.rl), companions: own('companions', m.co),
    gear: arr(m.e, 8).map((e, i) => { const [name, sc, rar] = arr(e, 3); return tidy(name, 44) ? { slot: SLOT_KEYS[i], name: tidy(name, 44), score: num(sc, 1e5) / 5, rar: Math.floor(num(rar, 1e4)) } : null; }).filter(Boolean), score: num(m.v, 1e4), power: num(m.w, 1e9),
    h: /^[hc]:[\w-]{1,40}$/.test(m.h || '') ? m.h : '', x: Number.isFinite(m.x) ? Math.max(2, Math.min(98, m.x)) : null, y: Number.isFinite(m.y) ? Math.max(0, Math.min(12, m.y)) : 0, deeds: { ascensions: d[0] || 0, transcensions: d[1] || 0, tower: d[2] || 0, kills: d[3] || 0, bosses: d[4] || 0, hours: d[5] || 0 }, found: { heroes: n[0] || 0, pets: n[1] || 0, mounts: n[2] || 0, relics: n[3] || 0, companions: n[4] || 0 } };
}
/** The look, the name's tier and the profile as one text of at most 4,000 letters. */
export function wrap(look, tier, me) { let t = JSON.stringify({ ...look, tier, me }); if (t.length > 4000) t = JSON.stringify({ ...look, tier, me: { ...me, e: 0, rl: 0, co: 0 } }); if (t.length > 4000) t = JSON.stringify({ ...look, tier }); return t.length > 4000 ? '{}' : t; }
