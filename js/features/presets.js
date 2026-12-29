/* presets.js - remember a whole build and put it back with one click. */
import { list, str } from './clean.js';
import { slotStrongest, slotCount } from '../engine/gacha.js';
import { setLine } from './heroes.js';
export const MAX = 12;
export function savePreset(s, name) {
  if (s.presets.length >= MAX) return false;
  s.presets.push({ name: name.trim().slice(0, 24) || `Build ${s.presets.length + 1}`, cls: [s.cls.seed, s.cls.score], line: [...s.heroes.line], relics: [...s.relicSlots], comps: [...s.companionSlots], pal: s.pets.pal, ride: s.pets.ride, mount: s.mounts.ride, skills: [...s.skills.pick], gear: Object.fromEntries(Object.entries(s.equipped).filter(([, v]) => v).map(([k, v]) => [k, v.id])), looks: { worn: { ...s.looks.worn }, dyes: { ...s.looks.dyes } } });
  return true;
}
/** Puts back everything that still exists. Returns what was missing. */
export function loadPreset(sim, i) {
  const s = sim.s, p = s.presets[i], missing = []; if (!p) return null;
  const at = s.roster.findIndex((c) => c.seed === p.cls[0] && c.score === p.cls[1]);
  if (s.cls.seed !== p.cls[0]) { if (at >= 0) { const old = s.cls; s.cls = s.roster[at]; s.roster[at] = old; } else missing.push('the class'); }
  const line = p.line.filter((id) => s.heroes.own[id]); if (line.length) setLine(s, line);
  const keep = (ids, own, n) => ids.filter((id) => own[id]).slice(0, n);
  s.relicSlots = keep(p.relics, s.relics, slotCount.relics(s)); s.companionSlots = keep(p.comps, s.companions, slotCount.companions(s));
  if (s.pets.own.some((x) => x.id === p.pal)) s.pets.pal = p.pal; if (!p.ride || s.pets.own.some((x) => x.id === p.ride)) s.pets.ride = p.ride; if (p.mount !== undefined && (!p.mount || s.mounts.own[p.mount])) s.mounts.ride = p.mount;
  s.skills.pick = [...p.skills]; s.looks.worn = { ...p.looks.worn }; s.looks.dyes = { ...p.looks.dyes };
  for (const [slot, id] of Object.entries(p.gear)) { if (s.equipped[slot]?.id === id) continue; const it = s.inventory.find((x) => x.id === id); if (it) { const old = s.equipped[slot]; s.inventory = s.inventory.filter((x) => x !== it); s.equipped[slot] = it; if (old) s.inventory.push(old); } else if (!missing.includes('some gear')) missing.push('some gear'); }
  sim.dirty.inventory = true; sim.recompute(); return missing;
}
export const clean = (raw, wear, dye) => list(raw, (p) => p && Array.isArray(p.cls) && Array.isArray(p.line) && { name: str(p.name, 24) || 'Build', cls: [Number(p.cls[0]) || 0, Number(p.cls[1]) || 0], line: list(p.line, (x) => typeof x === 'string' && x, 5), relics: list(p.relics, (x) => typeof x === 'string' && x, 6), comps: list(p.comps, (x) => typeof x === 'string' && x, 6), pal: Number(p.pal) || 0, ride: Number(p.ride) || 0, mount: typeof p.mount === 'string' ? str(p.mount, 40) : undefined, skills: list(p.skills, (x) => typeof x === 'string' && x, 4), gear: Object.fromEntries(Object.entries(p.gear || {}).filter(([, v]) => Number.isFinite(v))), looks: { worn: wear(p.looks?.worn), dyes: dye(p.looks?.dyes) } }, MAX);
