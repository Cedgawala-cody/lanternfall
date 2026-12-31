/* console.js - the page of admin.js where things are done by typing, and where presents go to other players. */
import { allRanks, giveRank } from '../online/ranks.js';
import { oddLine, REASONS } from '../online/guard.js';
import { cleanName } from '../online/board.js';
import { h } from './dom.js';
import { D, fmt } from '../core/bignum.js';
import { dialog } from './overlay.js';
import * as Give from '../features/give.js';
import { PAINTS } from './paint.js';
import { readFx, cleanFx } from '../config/titles.js';
import { fxEditor } from './titles.js';
import { AFFIXES } from '../config/balance.js';
import { EVENTS, EVENT_KEYS, findEvent, comingUp } from '../config/events.js';
import { showKey } from '../config/plus.js';
import { banner } from './chat.js';
import { colours } from '../online/talk.js';
import { heroLook } from '../config/cosmetics.js';

const ATTRS = Object.values(AFFIXES).map((a) => a.name.toLowerCase()).join(', '), packFx = (b) => Object.entries(b).map(([k, v]) => `${k}:${v}`).join();
const HELP = [
  ['/rank PLAYER before RANK', 'A rank beside the name: before or after, and the rank or none'], ['/give ITEM PLAYER AMOUNT', 'Send something, for example /give gems Ced 500'], ['/lumens PLAYER AMOUNT', 'Add Lumens to somebody, or take them away with a minus'], ['/announce WORDS', 'A banner across everyone\u2019s screen'], ['/event NAME MINUTES', 'Start a world event for everyone, for example /event Blood Moon 10'], ['/event stop', 'End the one you started'], ['/boss MINUTES', 'Call the world boss for everyone, right now'], ['/keys 10', 'Make Autopilot+ keys to sell, each for one player'], ['/keys', 'Which keys are unused, and how many were used'], ['/plus PLAYER', 'Give Autopilot+ to a player. /plus PLAYER off takes it away'], ['/code NAME ITEM AMOUNT', 'Make a gift code, for example /code XMAS2026 gems 500'], ['/code delete NAME', 'Stop a gift code'], ['/codes', 'All gift codes'], ['/events', 'All events, and what comes next'], ['/title PLAYER WORDS with ATTRIBUTES', 'Give a title, for example /title Ced Gold King with gold 200, luck 50'], ['/attributes', 'What a title can give'], ['/mute PLAYER', 'They can no longer write in the chat'], ['/unmute PLAYER', 'They can again'], ['/suspects', 'Players whose numbers look odd'], ['/ban PLAYER because REASON', 'Shut somebody out of everything online'], ['/unban PLAYER', 'Let them back in'], ['/bans', 'Everybody who is banned'], ['/items WORD', 'What can be given'], ['/players', 'Who can be given something'],
  ['/floor N', 'Go to a floor'], ['/level N', 'Set my level'], ['/speed N', 'Game speed, 1 to 50'], ['/skip HOURS', 'Let time pass'], ['/god', 'I cannot be hurt, on or off'], ['/onehit', 'One hit defeats anything, on or off'],
  ['/heal', 'Full health'], ['/kill', 'Defeat the enemy'], ['/undo', 'Back to the last checkpoint'], ['/clear', 'Empty this window'],
];
const NAMES = HELP.map(([c]) => c.split(' ')[0]).concat('/help'), past = [], shown = [];
const quote = (n) => (/^[^\s"]*[^\s"\d][^\s"]*$/.test(n) ? n : `"${n}"`);

export function consolePage(g, { btn, field, line, part, say, done, busy, jump, undo, keep }) {
  const post = g.cloud?.owner ? g.cloud.post : null, log = h('div.conlog', { role: 'log', 'aria-label': 'Console output', tabindex: '0' }), hints = h('div.conhints'), box = h('input.conline', { type: 'text', placeholder: '/give gems Ced 100', 'aria-label': 'Command', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'send' });
  let at = past.length, folk = []; const talk = () => (g.cloud?.owner ? g.cloud.talk : null);
  const put = (t, kind = '') => { shown.push([t, kind]); if (shown.length > 300) shown.shift(); log.append(h(`p${kind ? `.${kind}` : ''}`, {}, t)); while (log.children.length > 300) log.firstChild.remove(); log.scrollTop = log.scrollHeight; };
  const ok = (t) => put(t, 'yes'), bad = (t) => put(t, 'no'), short = (p) => `${p.name}#${p.uid.slice(0, 5)}`;
  const load = async (again) => { if (!post) return []; folk = await post.people(again); names.replaceChildren(...folk.map((p) => h('option', { value: folk.some((x) => x !== p && x.name === p.name) ? short(p) : p.name }, `Floor ${fmt(D(p.floor))}`))); return folk; };

  /** Who is meant? A list of players, or a sentence saying why not. */
  async function who(t) {
    const w = t.trim().toLowerCase(); if (!w || w === 'me' || w === 'myself') return [{ me: true, name: 'you' }];
    if (!post) return 'Presents for other players need the online version, signed in with the admin account.';
    if (/^[A-Za-z0-9]{20,40}$/.test(t.trim())) return t.trim() === g.cloud.me.uid ? [{ me: true, name: 'you' }] : [{ uid: t.trim(), name: `player ${t.trim().slice(0, 5)}` }];
    const all = await load(); if (w === 'all' || w === 'everyone') return all.length ? all : 'Nobody has joined the leaderboards yet.';
    const [n, tag] = w.split('#'), hit = (l) => l.filter((p) => p.name.toLowerCase() === n.trim() && (!tag || p.uid.toLowerCase().startsWith(tag.trim())));
    let l = hit(all); if (!l.length) l = hit(await load(true));
    if (l.length > 1) return `${l.length} players are called ${l[0].name}. Say which one: ${l.map((p) => `${short(p)} (floor ${fmt(D(p.floor))})`).join(', ')}`;
    return l.length ? l : `Nobody on the leaderboards is called \u201c${t.trim()}\u201d. Type /players to see who is there, or use the Player ID from their Settings page.`;
  }
  async function give(present, to) {
    const p = Give.check(present), l = await who(to); if (typeof l === 'string') return bad(l);
    if (l.length > 1 && !(await new Promise((yes) => dialog(`Send to all ${l.length} players?`, h('p', {}, `Everyone on the leaderboards gets ${Give.describe(p)}. It cannot be taken back.`), [{ label: 'Cancel', run: () => yes(false) }, { label: 'Send', kind: 'go', run: () => yes(true) }], { locked: true })))) return put('Nothing was sent.');
    let sent = 0, last = '';
    for (const x of l) {
      if (x.me) { keep('Before a present to yourself'); const t = Give.hand(g.sim, { kind: p.good.kind, id: p.good.id, n: p.n, text: p.text, b: present.b }); done('Done.'); ok(`You got ${t}.`); continue; }
      try { await post.send(x.uid, { kind: p.good.kind, id: p.good.id, n: p.n, text: p.text, b: present.b }); sent++; last = x.name; } catch (e) { console.warn(e); bad(e.code === 'permission-denied' ? 'Not allowed: this account may not send presents.' : `Could not send to ${x.name}. Check your internet.`); if (e.code === 'permission-denied') break; }
    }
    if (sent) ok(`Sent ${Give.describe(p)} to ${sent > 1 ? `${sent} players` : last}. It arrives at once if they are playing, or when they next open the game.`);
  }
  const num = (t, low, high) => { const n = Give.amount(t); if (n === null) { bad('That needs a number, for example 10 or 5k.'); return null; } return Math.min(high, Math.max(low, Math.floor(n))); };
  const flip = (key, name) => { const c = document.querySelector(`#admin input[data-rule="${key}"]`); c.click(); ok(`${name}: ${c.checked ? 'on' : 'off'}.`); };
  const free = () => { if (busy()) { bad('Finish the raid or duel first.'); return false; } return true; };
  const DO = {
    help: () => { for (const [c, t] of HELP) put(`${c}  \u2013  ${t}`); put('Amounts can be 10, 2,500, 10k, 5m or 1e30. Leave the player out, or write me, to give it to yourself. Write everyone for all players.'); },
    async give(rest) {
      if (!rest) return bad('Like this: /give gems Ced 100'); const r = Give.parse(rest);
      if (!r) { const near = Give.suggest(Give.words(rest)[0]?.t || '', 5); return bad(`I do not know that item. ${near.length ? `Perhaps: ${near.map((x) => x.name).join(', ')}?` : 'Type /items to see what there is.'}`); }
      if (r.n > r.good.max) put(`At most ${fmt(D(r.good.max))} at a time, so that is what goes out.`);
      await give({ kind: r.good.kind, id: r.good.id, n: r.n }, r.who);
    },
    async title(rest) {
      const w = Give.words(rest); if (w.length < 2) return bad('Like this: /title Ced King of the Stairs with attack 50, gold 100'); let words = w.slice(1).map((x) => x.t).join(' '), b; const m = /^(.*\S)\s+(?:with\s|\|)\s*(.*\d.*)$/i.exec(words);
      if (m) { const r = readFx(m[2]); if (r.bad) return bad(`I do not know the attribute in \u201c${r.bad}\u201d. There are: ${ATTRS}, or all.`); words = m[1]; b = packFx(r.fx); } await give({ kind: 'title', id: '', n: 1, text: words, b }, w[0].t);
    },
    attributes: () => put(`${ATTRS}, or all. For example: /title Ced Gold King with gold 200, luck 50`),
    async announce(rest) { if (!rest) return bad('Like this: /announce Double gold tonight!'); if (!talk()) return bad('Announcements need the online version, signed in with the admin account.'); if (!talk().named()) return bad('Choose a name for yourself first, under Titles or Leaderboards.'); if (!talk().online) return bad('No connection right now. Try again in a moment.'); await talk().announce(rest); ok('Announced to everyone.'); },
    async event(rest) {
      if (!talk()) return bad('Starting an event needs the online version, signed in with the admin account.'); if (!talk().named()) return bad('Choose a name for yourself first.'); if (!talk().online) return bad('No connection right now. Try again in a moment.');
      if (/^(stop|end|off)$/i.test(rest)) { const e = g.eventByHand; if (!e) return bad('You have not started one. The ones on the clock end by themselves.'); await talk().event(null, 0, `${EVENTS[e.id].name} is over. Thank you for playing!`); return ok('Ended for everyone.'); }
      const w = rest.split(/\s+/), n = Give.amount(w.at(-1)), id = findEvent(n ? w.slice(0, -1).join(' ') : rest); if (!id) return bad(`Which one? ${Object.values(EVENTS).map((e) => e.name).join(', ')}`);
      const min = Math.max(1, Math.min(360, Math.floor(n || 5))); await talk().event(id, min, `${EVENTS[id].name} has begun! ${EVENTS[id].text} for ${min} minute${min > 1 ? 's' : ''}.`); ok(`${EVENTS[id].name} runs for everyone, ${min} minute${min > 1 ? 's' : ''}.`);
    },
    async boss(rest) { if (!talk()?.online) return bad('This needs the online version and a connection.'); if (!talk().named()) return bad('Choose a name for yourself first.'); const min = Math.max(2, Math.min(60, Math.floor(Give.amount(rest || '8') || 8))); await talk().boss(min, `A world boss has appeared! Everybody has ${min} minutes to bring it down.`); ok(`The world boss is here for ${min} minutes.`); },
    async code(rest) {
      const hub = g.cloud?.hub; if (!hub?.online) return bad('This needs the online version and a connection.'); const del = /^(?:delete|remove|stop)\s+(\S+)$/i.exec(rest); if (del) { await hub.dropCode(del[1]); return ok(`${hub.tidy(del[1])} no longer works.`); }
      const m = /^(\S+)\s+(.+)$/.exec(rest); if (!m) return bad('Try /code XMAS2026 gems 500'); const r = Give.parse(m[2]), good = r?.good; if (!good) return bad('I do not know that item. Try /items gems'); const p = { kind: good.kind, id: good.id, n: r.n || 1 }; if (!Give.check(p)) return bad('That cannot be put in a code.'); const c = await hub.makeCode(m[1], p); ok(`${c} gives ${Give.describe(Give.check(p))}, once for every player. Players type it under Menu > Codes.`);
    },
    async keys(rest) {
      const hub = g.cloud?.hub; if (!hub?.online) return bad('This needs the online version and a connection.');
      if (rest) { const n = num(rest, 1, 200); if (!n) return; const l = await hub.makeKeys(n); ok(`${n} new key${n > 1 ? 's' : ''}. Each unlocks Autopilot+ for one account:`); for (const k of l) put(showKey(k)); return; }
      const all = Object.entries(await hub.keys() || {}), left = all.filter(([, x]) => !x.u); put(`${all.length - left.length} used, ${left.length} unused.`); for (const [k] of left.slice(0, 200)) put(showKey(k));
    },
    async plus(rest) {
      const hub = g.cloud?.hub; if (!hub?.online) return bad('This needs the online version and a connection.'); const m = /^(.*?)(\s+off)?$/i.exec(rest); if (!m[1]) return bad('Who? For example /plus Ced'); const l = await who(m[1]); if (typeof l === 'string') return bad(l); if (l.length > 1 || l[0].me) return bad('Choose one other player.');
      await hub.setPlus(l[0].uid, !m[2]); ok(m[2] ? `${l[0].name} no longer has Autopilot+, and the key they used is gone.` : `${l[0].name} now has Autopilot+.`);
    },
    async lumens(rest) {
      const T = g.cloud?.till; if (!T || !g.cloud.hub?.online) return bad('This needs the online version and a connection.'); const m = /^(.+?)\s+([+-]?[\d,]+)$/.exec(rest); if (!m) return bad('Try /lumens Ced 500, or /lumens Ced -500 to take some away'); const n = Number(m[2].replace(/,/g, '')); if (!n || Math.abs(n) > 1e6) return bad('Choose a number up to 1,000,000.');
      const l = await who(m[1]); if (typeof l === 'string') return bad(l); if (l.length > 1) return bad('Choose one player.'); const left = await T.grant(l[0].uid, n); ok(`${l[0].name} now has ${left.toLocaleString('en-US')} Lumens.`);
    },
    async codes() { const hub = g.cloud?.hub; if (!hub?.online) return bad('This needs the online version and a connection.'); const l = Object.entries(await hub.codes() || {}); if (!l.length) return put('There are no gift codes.'); for (const [k, c] of l) { const x = Give.check({ kind: c.k, id: c.i, n: c.x, text: c.t }); put(`${k}: ${x ? Give.describe(x) : 'nothing'}`); } },
    events() { const t = g.cloud?.live?.time() ?? Date.now(); for (const e of Object.values(EVENTS)) put(`${e.name}: ${e.text}`); put(`Next on the clock: ${comingUp(t, 5).map((e) => `${EVENTS[e.id].name} in ${Math.ceil((e.from - t) / 60e3)} min`).join(', ')}`); },
    async mute(rest, on = true) { if (!rest) return bad('Who? For example /mute Ced'); if (!talk()) return bad('That needs the online version.'); const l = await who(rest); if (typeof l === 'string') return bad(l); if (l.length > 1 || l[0].me) return bad('Choose one other player.'); await talk().mute(l[0].uid, on); ok(on ? `${l[0].name} can no longer write.` : `${l[0].name} can write again.`); },
    async suspects() {
      const c = g.cloud; if (!c?.owner || !c.live) return bad('This needs the online version, signed in with the admin account.'); const [a, b, f] = [await c.api.top('floor', 100), await c.api.top('power', 100), await c.live.get('flags') || {}], all = new Map([...a, ...b].map((x) => [String(x.uid), x])); let n = 0;
      for (const [id, x] of all) { const why = [...oddLine({ floor: Number(x.floor) || 0, level: Number(x.level) || 0, power: Number(x.power) || 0 }), ...String(f[id]?.w || '').split(',').map((k) => REASONS[k]).filter(Boolean)]; if (why.length && ++n) put(`${cleanName(x.name)}#${id.slice(0, 5)}  \u2013  ${why.join('; ')}`, 'no'); }
      for (const [id, x] of Object.entries(f)) if (!all.has(id) && ++n) put(`${cleanName(x?.n)}  \u2013  ${String(x?.w || '').split(',').map((k) => REASONS[k]).filter(Boolean).join('; ')}. Player ID ${id}`, 'no');
      put(n ? 'These are hints, not proof: big presents from you can look the same.' : 'Nobody looks suspicious.');
    },
    async ban(rest) {
      const c = g.cloud; if (!c?.owner || !c.live) return bad('This needs the online version, signed in with the admin account.'); const m = /^(.*?)(?:\s+because\s+(.+))?$/i.exec(rest.trim()), why = (m[2] || 'Unfair play').slice(0, 100); if (!m[1]) return bad('Who? For example /ban Ced because of an edited save'); const l = await who(m[1]); if (typeof l === 'string') return bad(l); if (l.length > 1 || l[0].me) return bad('Choose one other player.'); const p = l[0];
      if (!(await new Promise((yes) => dialog(`Ban ${p.name}?`, h('p', {}, 'They leave all rankings and lose chat, market, guilds and squads, until you type /unban. They can still play alone.'), [{ label: 'Cancel', run: () => yes(false) }, { label: 'Ban', kind: 'danger', run: () => yes(true) }], { locked: true })))) return put('Nobody was banned.');
      try { await c.live.patch({ [`banned/${p.uid}`]: { n: p.name, w: why, at: c.live.now() } }); await c.api.ban(p.uid, why); const L = g.s.league, gone = {}; for (const id of [`season-${L.month}`, `duel-${L.month}`, ...['fish', 'ore', 'crop', 'dung'].map((k) => `${k}-${L.week}`)]) gone[`scores/${id}/${p.uid}`] = null; for (const o of await c.live.list('market', 'u', 40, p.uid)) if (!o.s) gone[`market/${o.key}`] = null; gone[`here/${p.uid}`] = null; await c.live.patch(gone); ok(`${p.name} is banned.`); } catch (e) { console.warn(e); bad(e.code ? 'That was refused. Are the newest database rules published?' : 'That did not work. Try again in a moment.'); }
    },
    async bans() { const c = g.cloud; if (!c?.owner || !c.live) return bad('This needs the online version, signed in with the admin account.'); const l = Object.entries(await c.live.get('banned') || {}); if (!l.length) return put('Nobody is banned.'); for (const [id, x] of l) put(`${cleanName(x.n)}#${id.slice(0, 5)}  \u2013  ${String(x.w)}`); },
    async unban(rest) { const c = g.cloud; if (!c?.owner || !c.live) return bad('This needs the online version, signed in with the admin account.'); const [n, tag] = rest.trim().toLowerCase().split('#'), l = Object.entries(await c.live.get('banned') || {}).filter(([id, x]) => id.toLowerCase() === n || (cleanName(x.n).toLowerCase() === n && (!tag || id.toLowerCase().startsWith(tag)))); if (l.length !== 1) return bad(l.length ? 'More than one has that name. Copy it from /bans, with the # part.' : 'Nobody banned is called that. See /bans.'); await c.live.patch({ [`banned/${l[0][0]}`]: null, [`flags/${l[0][0]}`]: null }); await c.api.unban(l[0][0]); ok(`${cleanName(l[0][1].n)} may play online again.`); },
    unmute: (rest) => DO.mute(rest, false),
    /** A rank beside the name: /rank Ced before VIP, /rank Ced after none */
    async rank(rest) { const m = /^(.+?)\s+(before|after)\s+(.+)$/i.exec(rest || ''), all = allRanks(), names = all.map(([, r]) => r.n).join(', '); if (!m) return bad(`Like this: /rank Ced before ${all[1][1].n}, or /rank Ced after none. Ranks: ${names}`); if (!talk()) return bad('That needs the online version.'); const w = m[3].trim().toLowerCase(), r = w === 'none' ? ['', null] : all.find(([, x]) => x.n.toLowerCase() === w); if (!r) return bad(`There is no rank ${m[3]}. Make it on the Ranks page. Ranks: ${names}`); const l = await who(m[1]); if (typeof l === 'string') return bad(l); if (l.length > 1) return bad('Choose one player.'); const p = l[0].me ? { uid: g.cloud.me.uid, name: g.s.title.name } : l[0], at = m[2].toLowerCase(); await giveRank(g.cloud.live, p.uid, p.name, at === 'before' ? 'p' : 's', r[0]); ok(r[0] ? `${p.name} has the rank ${r[1].n} ${at} the name now.` : `The rank ${at} ${p.name} is gone.`); },
    items(rest) { const l = rest ? Give.suggest(rest, 60) : null; if (l) return put(l.length ? l.map((x) => x.name).join(', ') : 'Nothing like that.'); const kinds = {}; for (const x of Give.GOODS) (kinds[x.kind] ??= []).push(x.name); for (const [k, t] of [['coin', 'Currency'], ['stock', 'Supplies'], ['gear', 'Gear'], ['hero', 'Heroes'], ['relics', 'Relics'], ['companions', 'Companions'], ['mount', 'Mounts'], ['pet', 'Pets'], ['buff', 'Buffs, in minutes']]) put(`${t}: ${kinds[k].slice(0, 14).join(', ')}${kinds[k].length > 14 ? ` and ${kinds[k].length - 14} more` : ''}`); put('Also levels, party places, gear sets, eggs, cards and furniture. Type /items dragon to search.'); },
    async players() { if (!post) return bad('Other players are only there online, with the admin account.'); const l = await load(true); if (!l.length) return put('Nobody has joined the leaderboards yet.'); for (const p of l.slice(0, 60)) put(`${short(p)}  \u2013  floor ${fmt(D(p.floor))}, level ${fmt(D(p.level))}${p.me ? ' (you)' : ''}`); if (l.length > 60) put(`and ${l.length - 60} more`); },
    floor(r) { const n = num(r, 1, 1e7); if (n && free()) { jump(n); done('Done.'); ok(`Welcome to floor ${n}.`); } },
    level(r) { const n = num(r, 1, 1e7); if (n) { g.s.level = n; g.s.xp = D(0); done('Done.'); ok(`You are level ${n}.`); } },
    speed(r) { const n = num(r, 1, 50); if (!n) return; g.cheat.speed = g.sim.cheat.speed = n; const d = document.querySelector('#admin select[aria-label="Game speed"]'); if (d) d.value = String(n); ok(`The game runs at ${n}\u00d7.`); },
    skip(r) { const n = num(r, 1, 168); if (!n || !free()) return; if (g.s.place) g.travel(null); const x = g.sim.fastForward(n * 3600); done('Done.'); ok(`${n} hour${n > 1 ? 's' : ''} passed: ${fmt(x.kills)} enemies, ${x.floors} floors, ${fmt(x.gold)} gold.`); },
    god: () => flip('god', 'Cannot be hurt'), onehit: () => flip('one', 'One hit'),
    heal: () => { g.sim.heroHp = g.sim.st.hp; ok('Full health.'); },
    kill: () => { if (!g.sim.enemy) return bad('Nobody to fight right now.'); g.sim.damage(g.sim.enemy.maxHp.mul(2), true, 'hero'); ok('Done.'); },
    undo: () => { if (free()) { shown.push(['Back to the last checkpoint.', 'yes']); undo(); } },
    clear: () => { shown.length = 0; log.replaceChildren(); },
  };
  let turn = Promise.resolve();
  const run = (t) => { t = t.trim(); if (!t) return; if (past.at(-1) !== t) past.push(t); at = past.length; put(`> ${t}`, 'dim'); const m = /^\/?(\S+)\s*([\s\S]*)$/.exec(t), fn = Object.hasOwn(DO, m[1].toLowerCase()) && DO[m[1].toLowerCase()]; if (!fn) return bad(`There is no /${m[1]}. Type /help to see them all.`); turn = turn.then(() => fn(m[2].trim())).catch((e) => { console.error(e); bad('That did not work. Check your internet and try again.'); }); return turn; };

  /* ---------- Suggestions: [what to show, the whole line it makes] ---------- */
  const guess = () => {
    const t = box.value, m = /^\/(\S*)$/.exec(t); if (m) return NAMES.filter((c) => c.startsWith(t)).map((c) => [c, `${c} `]);
    const ev = /^\/?event\s+(.*)$/i.exec(t); if (ev) return Object.values(EVENTS).map((e) => e.name).concat('stop').filter((x) => x.toLowerCase().startsWith(ev[1].toLowerCase())).map((x) => [x, `/event ${x}${x === 'stop' ? '' : ' 10'}`]);
    const v = /^\/?(give|title|mute|unmute)\s+(.*)$/i.exec(t); if (!v) return [];
    const people = (part, lead) => [...folk.filter((p) => !p.me).map((p) => (folk.some((x) => x !== p && x.name === p.name) ? short(p) : p.name)), 'me', 'everyone'].filter((n) => n.toLowerCase().startsWith(part.toLowerCase().replace(/"/g, ''))).slice(0, 8).map((n) => [n, `${lead}${n === 'me' || n === 'everyone' ? n : quote(n)} `]);
    if (v[1].toLowerCase() !== 'give') return /\s/.test(v[2]) ? [] : people(v[2], `/${v[1].toLowerCase()} `);
    const w = v[2].split(/\s+/); for (let i = w.length - 1; i > 0; i--) { const good = Give.find(w.slice(0, i).join(' ')); if (good) { const rest = w.slice(i).join(' ').trimStart(), more = rest ? Give.suggest(v[2], 4).map((x) => [x.name, `/give ${x.name} `]) : []; return /\s$/.test(t) && rest ? [] : [...more, ...people(rest, `/give ${good.name} `)].slice(0, 8); } }
    return Give.suggest(v[2]).map((x) => [x.name, `/give ${x.name} `]);
  };
  const take = (l) => { box.value = l; box.focus(); draw(); }, draw = () => hints.replaceChildren(...guess().map(([t, l]) => h('button', { type: 'button', onclick: () => take(l) }, t)));
  box.addEventListener('input', draw);
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); const t = box.value; box.value = ''; draw(); run(t); }
    else if (e.key === 'Tab' && !e.shiftKey && box.value) { const [f] = guess(); if (f && f[1].trim() !== box.value.trim()) { e.preventDefault(); take(f[1]); } }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); at = Math.max(0, Math.min(past.length, at + (e.key === 'ArrowUp' ? -1 : 1))); box.value = past[at] || ''; draw(); }
  });

  /* ---------- The same without typing commands ---------- */
  const names = h('datalist', { id: 'admin-folk' }), stuff = h('datalist', { id: 'admin-goods' }, Give.GOODS.map((x) => h('option', { value: x.name }))), toF = field('Player', '', '.long'), whatF = field('Item', 'Gems', '.long'), nF = field('Amount', '100');
  toF.setAttribute('list', 'admin-folk'); whatF.setAttribute('list', 'admin-goods'); toF.placeholder = 'Name, me or everyone';
  const send = async () => { const good = Give.find(whatF.value), n = Give.amount(nF.value.trim()); if (!good) return say('Choose an item from the list.', false); if (!toF.value.trim()) return say('Choose a player first.', false); if (!n) return say('Amount needs a number.', false); say(''); await run(`/give ${good.name} ${quote(toF.value.trim())} ${nF.value.trim()}`); };
  /* ---------- Announcing, and the colours of the name ---------- */
  const newsF = field('Message', '', '.long'), view = h('div.newspreview'), now = colours(g.s.settings.paint) || colours(PAINTS.Rainbow), dots = Array.from({ length: 5 }, (_, i) => h('input', { type: 'color', value: now.list[i] || now.list.at(-1), 'aria-label': `Colour ${i + 1}` })), move = h('input', { type: 'checkbox', checked: now.moving }), many = h('select', { 'aria-label': 'Colours' }, [1, 2, 3, 4, 5].map((n) => h('option', { value: String(n) }, String(n)))); many.value = String(Math.min(5, now.list.length)); many.named = 'Colours'; newsF.maxLength = 200;
  const preview = () => { dots.forEach((d, i) => { d.hidden = i >= Number(many.value); }); const b = banner({ uid: 'me', name: g.s.title.name, look: heroLook(g.s, g.sim.st.cls), owner: true, paint: colours(g.s.settings.paint), text: newsF.value.trim() || 'Your message looks like this.' }); view.replaceChildren(b.el); };
  const paintIt = () => { g.s.settings.paint = dots.slice(0, Number(many.value)).map((d) => d.value).join(',') + (move.checked ? '~' : ''); g.changed(true); talk()?.be(); preview(); };
  for (const x of [...dots, move, many]) x.addEventListener('input', paintIt); newsF.addEventListener('input', preview);
  const preset = (p) => { const c = colours(p); many.value = String(Math.min(5, c.list.length)); dots.forEach((d, i) => { d.value = c.list[i] || c.list.at(-1); }); move.checked = c.moving; paintIt(); };
  const shoutOut = async () => { const t = newsF.value.trim(); if (!t) return say('Write the message first.', false); say(''); await run(`/announce ${t}`); newsF.value = ''; preview(); };
  newsF.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); shoutOut(); } }); preview();

  const tFx = fxEditor(), tTo = field('Player', '', '.long'), tText = field('Title', '', '.long'); tTo.setAttribute('list', 'admin-folk'); tTo.placeholder = 'Name, me or everyone'; tText.setAttribute('maxlength', '32');
  const evP = h('select', { 'aria-label': 'Event' }, EVENT_KEYS.map((k) => h('option', { value: k }, EVENTS[k].name))), evM = field('Minutes', '10'); evP.named = 'Event';
  const el = h('div', {},
    part('Console', log, h('div.conrow', {}, box, btn('Run', () => { const t = box.value; box.value = ''; draw(); run(t); }, '.go')), hints),
    part('Announce to everyone', line(newsF, btn('Announce', shoutOut, '.go')), view, h('p.dim.small', {}, 'Colours of your name, in announcements, in the chat and in town:'), line(...Object.entries(PAINTS).map(([n, p]) => btn(n, () => preset(p)))), line(many, ...dots, h('label.check', {}, move, 'Moving'))),
    part('Start a world event', line(evP, evM, btn('Start for everyone', () => run(`/event ${evP.value} ${evM.value.trim() || 5}`), '.go'), btn('End it', () => run('/event stop'))), h('p.dim.small', {}, 'On top of the ones that come by themselves every 20 minutes.')),
    part('Give a title', line(tTo, tText), h('p.dim.small', {}, 'Fill in any attributes you like, in percent. Leave all of them empty for random ones.'), tFx.el, line(btn('Give the title', () => { const words = tText.value.trim(), b = cleanFx(tFx.read()); if (!tTo.value.trim() || !words) return say('Choose a player and write a title first.', false); say(''); give({ kind: 'title', id: '', n: 1, text: words, ...(b ? { b: packFx(b) } : {}) }, tTo.value.trim()).catch((e) => { console.error(e); bad('That did not work.'); }); }, '.go'))),
    part('Give to a player', line(toF, whatF, nF, btn('Give', send, '.go')), h('p.dim.small', {}, post ? 'The list holds everyone on the leaderboards. For anybody else, use the Player ID from their Settings page.' : 'Other players are only there online, with the admin account. Until then this gives things to you.'), names, stuff));
  if (post) { const badF = field('Player', '', '.long'), whyF = field('Reason', 'Unfair play', '.long'); badF.setAttribute('list', 'admin-folk'); el.append(part('Fair play', line(btn('Show suspects', () => run('/suspects'), '.go'), btn('Show bans', () => run('/bans'))), line(badF, whyF, btn('Ban', () => run(`/ban ${badF.value} because ${whyF.value}`)), btn('Unban', () => run(`/unban ${badF.value}`))))); }
  if (!shown.length) shown.push(['Type /help to see every command.', 'dim']);
  log.append(...shown.map(([t, k]) => h(`p${k ? `.${k}` : ''}`, {}, t)));
  load().catch(() => {});
  return { el, focus() { log.scrollTop = log.scrollHeight; box.focus(); if (!box.value) { box.value = '/'; draw(); } } };
}
