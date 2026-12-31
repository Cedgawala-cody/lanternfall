/* cockpit.js - the front page of Autopilot+: how it feels, the road ahead, what would help most, its plan, what you want it
   to care about, and which mind it thinks with. */
import { h, icon, text } from './dom.js';
import { page, btn } from './page.js';
import { art } from '../engine/art.js';
import { fmt, D, duration } from '../core/bignum.js';
import { ELEMENTS } from '../config/balance.js';
import { road, wall, helps, dayPlan, nextBoss } from '../features/foresight.js';
import { words, thinks } from '../features/mind.js';
import { SWITCHES } from '../features/auto.js';
import { called, choose, phrase, say } from '../features/pilot.js';
import { dialog } from './overlay.js';
import { MINDS, mind, look, use, forget, kept } from './deepmind.js';

export const SKINS = [['Brass', 0], ['Frost', 165], ['Rose', 290], ['Moss', 75], ['Dusk', 215], ['Ember', -28]];
/** Its face: a small lantern that looks at you, and thinks when it works. mood: '', 'glad', 'worried' or 'asleep'. */
export const facePic = (size = 56, skin = 0, mood = '') => h(`span.pface${mood ? `.${mood}` : ''}`, { 'aria-hidden': 'true', style: { '--s': `${size}px`, '--hue': `${SKINS[skin]?.[1] || 0}deg` } }, h('i.pglow'), h('i.pcap'), h('i.pbody', {}, h('i.peye'), h('i.peye'), h('i.pmouth')));
export function moodOf(g) { const s = g.s; if (!s.auto.on || !s.auto.think) return 'asleep'; const w = thinks(g.sim) && words(g.sim); return !w ? '' : w.chance >= 80 ? 'glad' : w.chance <= 15 ? 'worried' : ''; }

/* What you want it to care about: each sets the jobs that belong to it. Everything can still be changed under Jobs. */
const AIMS = {
  climb: ['flag', 'Climb', 'Deeper before anything else, ascending whenever it pays.', { ascend: true, transcend: true, forge: true, heroes: true, enhance: true, slots: true, learn: true, cls: true, dailies: false, contest: false }],
  grow: ['star', 'Special classes', 'Dailies and weeklies first, then climbing.', { dailies: true, enhance: true, contest: true, craft: true, ascend: true, claim: true }],
  rich: ['gems', 'Save up', 'Earns from everything and spends no gems or tickets.', { wish: false, pulls: false, stable: false, cls: false, shops: false, gemshop: false, trials: true, raids: true, contest: true, dailies: true, claim: true }, 1e15],
  collect: ['shirt', 'Collect', 'Summons, relics, mounts, pets and party members as soon as we can afford them.', { wish: true, pulls: true, stable: true, breed: true, party: true, pets: true, tidy: true }, 0],
};
const fits = (a, [, , , set, keep]) => Object.entries(set).every(([k, v]) => a[k] === v) && (keep === undefined || a.reserve === keep);

export function createOverview(root, g, open) {
  const again = () => { g.sim.slowAt = -1e9; g.changed(true); view.redo(); }, tell = (label, act) => { const r = choose(g.sim, [label, ...act]); g.changed(true); open('talk'); return r; };
  const boss = (b, i) => { const im = h('img', { alt: '' }); art.applyEnemy(im, { name: b.name, art: b.art, color: b.color, boss: true }); return h(`div.roadstep${i === 0 ? '.next' : ''}`, { title: `${b.name}, ${ELEMENTS[b.el]?.name || ''}`, style: { '--p': `${b.chance}%`, '--c': b.chance >= 70 ? 'var(--good)' : b.chance >= 30 ? 'var(--gold)' : 'var(--bad)' } }, h('div.roadpic', {}, im), h('b', {}, `${b.chance}%`), h('i.roadbar'), h('span', {}, fmt(D(b.floor)))); };
  let shown = { at: 0, key: '' };
  const view = page(root, g, { stamp: () => { const s = g.s, a = s.auto, key = JSON.stringify([a.on, a.think, nextBoss(s), a.pilot.now && phrase(a.pilot.now), a.pilot.queue.length, a.pilot.skin, a.pilot.name, a.reserve, Object.keys(SWITCHES).map((k) => a[k]), mind.state, moodOf(g)]); if (key !== shown.key || Date.now() - shown.at > 15e3) shown = { key, at: Date.now() }; return shown.at + key; }, draw: () => {
    const s = g.s, a = s.auto, p = a.pilot, w = thinks(g.sim) && words(g.sim), mood = moodOf(g), k = a.mind;
    const flip = h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(a.on && a.think), onclick: () => { if (a.on && a.think) a.think = false; else a.on = a.think = true; again(); } }, h('i'), h('span', {}, h('b', {}, a.on && a.think ? 'Thinking' : 'Resting')));
    const top = h('section.cockpit', {}, h('div.cpface', {}, h('i.cpring'), facePic(118, p.skin, mood), h('i.cpspark'), h('i.cpspark'), h('i.cpspark')), h('div.cpwords', {}, h('div.cpname', {}, h('h2', {}, called(s)), h('span.cpbadge', {}, 'Autopilot+')), h('p.cpsay', {}, !a.on || !a.think ? 'I am resting. Switch me on, and I take over.' : p.now ? `Your order: ${phrase(p.now)}.${p.queue.length ? ` Then ${p.queue.length} more.` : ''}` : w ? `${w.doing} ${w.why}` : 'Looking around\u2026'), h('div.row.gap', {}, btn('Talk to me', () => open('talk'), '.go'), btn('Change look', () => skins()), flip)),
      w && h('div.cpdial', { style: { '--p': w.chance }, title: `Chance against ${w.target}` }, h('b', {}, `${w.chance}%`), h('span', {}, 'next boss')));
    if (!w) return [top]; const l = road(g.sim, 8), W = wall(g.sim), H = helps(g.sim).slice(0, 5), most = Math.max(1, ...H.map((x) => x.floors)), plan = dayPlan(g.sim, 8);
    return [top,
      h('section.sect', {}, h('h2', {}, 'The road ahead'), h('p.dim.small', {}, W.floor > l[0].floor ? `As strong as we are now, I see us winning up to floor ${fmt(D(W.floor - 5))}. ${W.name} on floor ${fmt(D(W.floor))} is the wall.` : `${W.name} on floor ${fmt(D(W.floor))} is the wall right now.`), h('div.roadline', {}, l.map(boss))),
      h('div.cols.c2.cpcols', {}, h('section.sect', {}, h('h2', {}, 'What helps most'), h('p.dim.small', {}, 'Tried out on paper with the real rules.'), H.length ? H.map((x) => h('div.helprow', { style: { '--w': `${Math.max(4, x.floors / most * 100)}%` } }, h('div', {}, h('b', {}, x.label), h('span.dim.small', {}, `${x.floors} floor${x.floors === 1 ? '' : 's'} deeper`), h('i.helpbar')), btn('Do it', () => tell(x.label, x.act), '.slim'))) : h('p', {}, 'Nothing we own right now would change much.')),
        h('section.sect', {}, h('h2', {}, 'My plan'), h('p.dim.small', {}, 'For the next eight hours, also while you are away.'), h('ol.cpplan', {}, plan.map((x) => h('li', {}, h('b', {}, x.t), h('span.dim.small', {}, x.why)))), btn('Do this plan', () => tell('Do this plan', ['doplan', {}]), '.go.slim'))),
      h('section.sect', {}, h('h2', {}, 'What should I care about?'), h('div.aims', { role: 'radiogroup' }, Object.values(AIMS).map((A) => h('button.aim', { type: 'button', role: 'radio', 'aria-checked': String(fits(a, A)), onclick: () => { Object.assign(a, A[3]); if (A[4] !== undefined) a.reserve = A[4]; a.on = true; again(); g.toast(`${A[1]}: ${A[2]}`, { pic: 'auto' }); } }, icon(A[0], 40), h('b', {}, A[1]), h('span.small', {}, A[2]))))),
      h('div.cpfacts', {}, [['Close bosses called right', k.seen ? `${Math.round(k.right / k.seen * 100)}%` : 'None yet'], ['Lost fights avoided', fmt(D(g.sim.mind?.saved || 0))], ['Played for you', duration(s.stats.playTime)], ['Learned from you', fmt(D(p.words.length + p.notes.length + p.taught.length))]].map(([t, v]) => h('div', {}, h('b', {}, v), h('span', {}, t))))];
  } });
  function skins() { const p = g.s.auto.pilot, box = dialog(`How should ${called(g.s)} look?`, h('div.skins', {}, SKINS.map(([n], i) => h('button.skin', { type: 'button', 'aria-pressed': String(p.skin === i), onclick: () => { p.skin = i; box.closeNow(); again(); } }, facePic(72, i), h('b', {}, n)))), [{ label: 'Close' }]); }
  return view;
}

/** Which mind it thinks with. */
export function createMinds(root, g) {
  let have = {}; const check = () => { look(); for (const k of ['small', 'big']) kept(k).then((v) => { if (have[k] !== v) { have[k] = v; view.redo(); } }); }; g.bus.on('mind', () => { if (mind.state !== 'loading') check(); });
  const ask = (k) => { const M = MINDS[k]; if (have[k] || k === 'chrome' && mind.can?.chrome === 'available') return use(g, k); dialog(`Download the ${M.name.toLowerCase()}?`, [h('p', {}, k === 'chrome' ? 'Chrome downloads its own model and keeps it up to date. It is several gigabytes, so better not on mobile data.' : `${M.size}. The files come from Hugging Face and stay in this browser, so it happens only once. Better not on mobile data.`), h('p.dim.small', { style: { 'margin-top': '8px' } }, 'It is free, and what you type stays on this device.')], [{ label: 'Not now' }, { label: 'Download', kind: 'go', run: () => { use(g, k); } }]); };
  const card = (k, M, ok, why) => { const on = mind.choice === k && mind.state !== 'off', st = mind.state; return h(`article.mindcard${on ? '.on' : ''}${ok ? '' : '.no'}`, {}, h('div.mindhead', {}, h('b', {}, M.name), on && h('span.mindtag', {}, { loading: mind.words, ready: 'Awake', asleep: 'Ready when needed', failed: 'Not running' }[st])), h('p', {}, M.line), h('p.dim.small', {}, ok ? M.size : why),
    on && st === 'loading' && h('div.mindbar', {}, h('i', { style: { width: `${Math.round(mind.progress * 100)}%` } })), on && st === 'failed' && h('p.small.bad', {}, mind.words), on && st === 'ready' && mind.speed > 0 && h('p.dim.small', {}, `Writes about ${Math.round(mind.speed)} words a second here.`),
    ok && h('div.row.gap', {}, on && st !== 'failed' ? btn(st === 'loading' ? 'Stop' : 'Use the quick mind only', () => use(g, ''), '.slim') : btn(have[k] || k === 'chrome' && mind.can?.chrome === 'available' ? 'Use it' : 'Download and use', () => ask(k), '.slim.go'), have[k] && st !== 'loading' && btn('Delete the files', () => forget(g, k).then(check), '.slim.quiet'))); };
  const view = page(root, g, { stamp: () => JSON.stringify([mind, have]), draw: () => {
    const c = mind.can; return [h('section.sect', {}, h('h2', {}, `How ${called(g.s)} thinks`), h('p', {}, `The quick mind is always there. It knows every order in the game and answers at once. A bigger mind adds real conversation: long, tangled or unusual sentences, in English or Taglish. It is an AI model that runs on your own device, free of charge.`)),
      h('div.minds', {}, h('article.mindcard.on.quick', {}, h('div.mindhead', {}, h('b', {}, 'Quick mind'), h('span.mindtag', {}, 'Always awake')), h('p', {}, 'Trained for this game. Knows the wiki, your things and every fight.'), h('p.dim.small', {}, 'Nothing to download. Works on every phone, and offline.')),
        !c ? h('p.dim', {}, 'Looking at what this device can do\u2026') : [c.chrome !== 'unavailable' && card('chrome', MINDS.chrome, true), card('small', MINDS.small, c.gpu, 'Needs a computer with a graphics card and a new Chrome or Edge. This device does not offer it.'), card('big', MINDS.big, c.gpu, 'Needs a strong graphics card.')]),
      h('p.dim.small', { style: { 'margin-top': '14px' } }, 'A bigger mind is smarter with words, but it can still misunderstand you. It can only give orders the game knows, it shows what it is about to do, and it asks before it ascends or spends your gems.')];
  } });
  return { open() { check(); view.open(); }, update: () => view.update() };
}
