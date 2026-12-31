/* settings.js - automation, display, sound and save management. */
import { h, text, disable } from '../dom.js';
import { setNotation, duration } from '../../core/bignum.js';
import { rarity, GRADES } from '../../config/balance.js';
import { rank } from '../../engine/stats.js';
import { parseImport } from '../../core/storage.js';
import { SCHEMA_VERSION, newState } from '../../core/state.js';
import { PACKS } from '../../config/library.js';
import { dialog, KINDS } from '../overlay.js';
import { subnav } from '../subnav.js';
import { btn } from '../page.js';
import { canTell, askToTell } from '../outside.js';
import { LEVELS } from '../quality.js';
import { giveFile } from '../phone.js';
import { cloudPanel } from '../../online/cloud.js';

export default {
  id: 'settings', label: 'Settings', icon: 'gear',
  mount(root, g) {
    const o = () => g.s.settings, sync = [];
    const check = (key, label, note, after) => {
      const box = h('input', { type: 'checkbox', onchange: () => { o()[key] = box.checked; after?.(); g.changed(); } });
      sync.push(() => { box.checked = o()[key]; });
      const el = h('label.check', {}, box, h('span', {}, label, note && h('br'), note && h('span.dim.small', {}, note)));
      el.box = box;
      return el;
    };
    const select = (key, label, options, after) => {
      const box = h('select', { 'aria-label': label, onchange: () => { o()[key] = typeof o()[key] === 'number' ? Number(box.value) : box.value; after?.(); g.changed(); } }, options.map(([v, t]) => h('option', { value: String(v) }, t)));
      sync.push(() => { box.value = String(o()[key]); });
      return h('label.row.spread', { style: { padding: '5px 0' } }, label, box);
    };

    const choice = (id, name, line, run) => h('button.quality', { type: 'button', role: 'radio', 'data-q': id, onclick: run }, h('b', {}, name), h('span.dim.small', {}, line));
    const quality = h('div.qualities', { role: 'radiogroup', 'aria-label': 'Picture quality' }, Object.entries(LEVELS).map(([id, l]) => choice(id, l.name, l.note, () => { o().quality = id; g.applySettings(); g.beatRate(); g.changed(true); marks(); })), choice('black', 'Background', 'The battle is not drawn at all. You see a dark page with what you gained, or nothing if you choose so there.' + (matchMedia('(pointer: coarse)').matches ? ' Your screen stays on, so plug in for long sessions.' : ' Press B any time.'), () => g.black.on()));
    const marks = () => { for (const b of quality.children) b.setAttribute('aria-checked', String(b.dataset.q === o().quality)); }; sync.push(marks);
    const artStatus = h('p.small');
    const vol = h('input', { type: 'range', min: '0', max: '1', step: '0.05', 'aria-label': 'Volume', oninput: () => { o().volume = Number(vol.value); g.changed(); }, onchange: () => g.chimes.play('rare') });
    sync.push(() => { vol.value = o().volume; });
    const mvol = h('input', { type: 'range', min: '0', max: '1', step: '0.05', 'aria-label': 'Music volume', oninput: () => { o().musicVolume = Number(mvol.value); g.music.sync(); g.changed(); } }); sync.push(() => { mvol.value = o().musicVolume; });

    /* ----- save tools ----- */
    const status = h('p'), where = h('p.dim.small');
    const area = h('textarea', { 'aria-label': 'Save text', placeholder: 'Paste a save here, or choose a file', spellcheck: 'false' });
    const note = h('p.small', { hidden: true });
    const say = (t, ok) => { text(note, t); note.className = `small ${ok ? 'good' : 'bad'}`; note.hidden = false; };
    const file = h('input', { type: 'file', accept: '.txt,.json,application/json,text/plain', hidden: true, onchange: async () => { const f = file.files[0]; if (f) { area.value = await f.text(); file.value = ''; tryImport(); } } });

    const copy = async () => {
      const t = g.save.exportText();
      area.value = t;
      try { await navigator.clipboard.writeText(t); say('Save copied. Paste it somewhere safe.', true); } catch { area.select(); say('Select the text below and copy it.', true); }
    };
    const download = () => {
      const d = new Date(), p = (n) => String(n).padStart(2, '0');
      giveFile(`lanternfall-save-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.txt`, g.save.exportText());
      say('Save file downloaded.', true);
    };
    /** Validate completely before touching the current game, then ask. */
    function tryImport() {
      let got;
      try { got = parseImport(area.value); } catch (e) { say(`${e.message}. Your current game is untouched.`); return; }
      const n = got.state;
      dialog('Replace your current game?', [h('dl.kv', {}, [['', 'This save', 'Now'], ['Deepest floor', n.bestFloor, g.s.bestFloor], ['Level', n.level, g.s.level], ['Ascensions', n.stats.ascensions, g.s.stats.ascensions], ['Time played', duration(n.stats.playTime), duration(g.s.stats.playTime)]]
        .flatMap(([k, a, b]) => [h('dt', {}, k), h('dd', {}, k ? `${a}  (now ${b})` : 'In this save')])),
      h('p.dim.small', { style: { 'margin-top': '12px' } }, `Saved ${new Date(got.savedAt).toLocaleString()}. Your current game is kept as the backup.`)],
      [{ label: 'Cancel' }, { label: 'Replace', kind: 'go', run: () => { g.importState(n); area.value = ''; say('Save imported.', true); } }]);
    }
    function reset() {
      const confirm = h('input', { type: 'text', 'aria-label': 'Type RESET to confirm', autocomplete: 'off', style: { background: 'var(--ink)', border: '2px solid var(--line)', padding: '8px', width: '160px' } });
      dialog('Erase everything?', h('p', {}, 'This deletes your game and its backup from this browser. Export a copy first if you might want it back.'),
        [{ label: 'Keep my game', kind: 'go' }, { label: 'Continue', kind: 'danger', run: () => {
          dialog('Last check', [h('p', { style: { 'margin-bottom': '10px' } }, 'Type RESET to erase your game for good.'), confirm],
            [{ label: 'Cancel', kind: 'go' }, { label: 'Erase', kind: 'danger', run: () => { if (confirm.value.trim().toUpperCase() !== 'RESET') { confirm.focus(); return false; } g.hardReset(); } }]);
        } }]);
    }

    const look = () => g.applySettings(), chat = !!g.cloud?.talk, app = !!window.LanternApp, part = (title, ...kids) => h('section.sect', {}, h('h2', {}, title), ...kids);
    /* ----- messages: one main switch, then one for each kind ----- */
    const kinds = h('div.noticekinds', {}, check('nFight', 'Fights', 'Raids, duels, the tower and the arena.'), check('nProgress', 'Finds and progress', 'Titles, trophies, eggs, cards, rare finds and season steps.'), check('nPilot', 'Autopilot', 'What it did, and what it wants to tell you.'),
      check('nPlayers', 'Other players', 'Squad, market sales, visits and rankings.'), check('nWorld', 'World and guild', 'World bosses, events, seasons and guild news.'), check('nStory', 'Story and first steps', 'New chapters and rewards for the first steps.'));
    const main = check('notices', 'Show messages', 'Answers to what you click, and announcements for everybody, always show.', () => { greyed(); }), greyed = () => { kinds.classList.toggle('greyed', !o().notices); for (const b of kinds.querySelectorAll('input')) b.disabled = !o().notices; }; sync.push(greyed);
    const all = (v) => () => { for (const k of Object.values(KINDS)) o()[k] = v; g.changed(); sync.forEach((f) => f()); };
    const desk = canTell() && check('desk', 'Also tell me outside the game', 'As a notice of your computer or phone, while the game is behind another window.', async () => { if (o().desk && !(await askToTell())) { o().desk = false; desk.box.checked = false; g.changed(); g.toast('Your browser does not allow it. Allow notifications for this site first, then switch it on again.'); } });
    const outsideOf = () => dialog('Put every setting back?', h('p', {}, 'Everything on this page goes back to how it was when you started. Your game itself is not touched.'), [{ label: 'Keep mine', kind: 'go' }, { label: 'Put back', run: () => { const f = newState().settings, keep = ['mini', 'board', 'boardAsked', 'paint', 'focus', 'popW', 'popH', 'popLock']; for (const k in f) if (!keep.includes(k)) o()[k] = f[k]; look(); g.music.sync(); g.taskbar.applyDock(); g.beatRate(); g.changed(true); sync.forEach((x) => x()); g.toast('Settings are back to the start'); } }]);

    const screens = h('div.cols.c2', {}, h('div', {}, part('Picture quality', quality),
        part('Reading', select('textSize', 'Text size', [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large'], ['huge', 'Very large']], look), select('notation', 'Numbers', [['suffix', '1.23M'], ['scientific', '1.23e6'], ['engineering', '1.23e6 (steps of 3)']], () => { setNotation(o().notation); g.sim.dirty.inventory = true; }))),
      h('div', {}, part('On the stairs', select('people', 'Who is shown', [['all', 'Everyone'], ['squad', 'My squad and pet'], ['me', 'Only me']], look), select('plates', 'Titles above heads', [['all', 'Everybody\u2019s'], ['mine', 'Only mine'], ['off', 'None']], look),
          check('damageNumbers', 'Damage numbers'), check('effects', 'Skill effects', null, look), check('shake', 'Shaking on heavy blows', null, look), check('bubbles', 'Speech bubbles', null, look), check('weather', 'Weather'), check('daylight', 'Day and night', 'A day on the stairs lasts 24 minutes.'), check('reducedMotion', 'Reduce motion', 'Keeps everything as still as possible.', look)),
        part('Extra art', check('webArt', 'Collect monsters from the web', 'Downloads one small picture at a time and keeps it for offline play.', () => { g.library.start(); g.bus.emit('gear'); g.sim.dirty.inventory = true; }), artStatus, h('p.small.dim', { style: { 'margin-top': '6px' } }, 'Source: ', PACKS.flatMap((p, i) => [i ? ', ' : '', h('a', { href: p.home, target: '_blank', rel: 'noreferrer' }, p.title), `, ${p.licence}`])))));
    const playing = h('div.cols.c2', {}, h('div', {}, part('Gear', check('autoEquip', 'Auto-equip upgrades', 'Locked gear is never replaced.'),
          select('salvageBelow', 'Auto-salvage', [[0, 'Off'], ...[1, 2, 3, 4, 5].map((i) => [i, i === 1 ? 'Common' : `${rarity(i - 1).name} and below`])]), select('salvageGrade', 'Also salvage by grade', [[0, 'Off'], ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => [i, `Below ${GRADES[i][0]}`])]), check('keepSets', 'Keep set pieces', 'Skips them when salvaging.')),
        part('Summoning', check('quickPull', 'Skip the summoning film', 'Shows the results at once.'))),
      h('div', {}, part('Leaving it running', select('blackAfter', 'Go black when left alone', [[0, 'Never'], [1, 'After 1 minute'], [5, 'After 5 minutes'], [15, 'After 15 minutes'], [60, 'After an hour']]), check('blackInfo', 'Show progress on the black screen'), check('awayCard', 'Report when I come back', 'What was earned while you were away.'), !app && 'wakeLock' in navigator && check('awake', 'Keep the screen on while I play', 'Uses more battery.', look)),
        part('Controls', check('hotkeys', 'Keyboard shortcuts', 'H hides the pages, M is the small strip, B goes black, 1 to 9 open the menus.'), select('stripDock', 'Taskbar strip', [['bottom', 'Bottom edge'], ['corner', 'Bottom-right corner']], () => g.taskbar.applyDock()))));
    const notices = h('div.cols.c2', {}, h('div', {}, part('Messages', main, kinds, h('div.row.gap', { style: { 'margin-top': '10px' } }, btn('All on', all(true), '.slim'), btn('All off', all(false), '.slim')))),
      h('div', {}, part('How they show', select('toastTime', 'Stay on screen', [['short', 'Short'], ['normal', 'Normal'], ['long', 'Long']]), select('toastMax', 'At the same time', [[1, 'One'], [2, 'Two'], [3, 'Three']]), h('div.desk', {}, select('toastSpot', 'Corner', [['br', 'Bottom right'], ['bl', 'Bottom left'], ['tr', 'Top right'], ['tl', 'Top left']], look)), select('lootPops', 'Loot pop-ups', [['all', 'Everything found'], ['best', 'Only the best'], ['off', 'Off']]), h('div', { style: { 'margin-top': '10px' } }, btn('Show me one', () => g.toast('This is a message. It looks like this.', { color: 'var(--gold)', pic: 'bell' }), '.slim'))), desk && part('Outside the game', desk)));
    const sounds = h('div.cols.c2', {}, h('div', {}, part('Music', check('music', 'Background music', null, () => g.music.sync()), h('label.row.spread', {}, 'Volume', mvol)), part('When another window is in front', check('muteHidden', 'Be quiet', 'Music and chimes stop until you come back.', () => g.music.sync()))),
      h('div', {}, part('Chimes', check('sound', 'Play chimes', null, () => g.chimes.play('rare')), h('label.row.spread', {}, 'Volume', vol), check('chimeHits', 'Hits and skills'), check('chimeLoot', 'Finds and levels'), check('chimeAlerts', 'Bosses, wins and losses'))));
    const online = h('div', {}, chat && part('Other players', check('chatShow', 'Show the chat', 'Without it, the chat button is gone too.', look), check('invites', 'Allow squad invitations', 'Without it, they are declined by themselves.'), check('helpOut', 'Help squad mates with their bosses', 'You earn gems for it.')), cloudPanel(g), !g.cloud?.api && h('section.sect', {}, h('h2', {}, 'Your save'), status, where,
        h('div.row', { style: { margin: '12px 0' } },
          h('button.btn.go.slim', { type: 'button', onclick: () => g.save.save(true) }, 'Save now'),
          h('button.btn.slim', { type: 'button', onclick: copy }, 'Copy save'), h('button.btn.slim', { type: 'button', onclick: download }, 'Download save')),
        area, h('div.row', { style: { margin: '8px 0' } }, h('button.btn.slim', { type: 'button', onclick: tryImport }, 'Import'), h('button.btn.slim', { type: 'button', onclick: () => file.click() }, 'Choose file'), file), note,
        h('div', { style: { 'margin-top': '24px' } }, h('button.btn.danger.slim', { type: 'button', onclick: reset }, 'Hard reset'))),
      part('Start over with the settings', btn('Put every setting back', outsideOf, '.slim')));
    const nav = subnav([['play', 'Playing', [playing]], ['screen', 'Screen', [screens]], ['notes', 'Messages', [notices]], ['sound', 'Sound', [sounds]], ['save', 'Online', [online]]]);
    root.append(nav.el, playing, screens, notices, sounds, online);

    const view = {
      open() { sync.forEach((f) => f()); },
      status() { text(status, g.renderer.saveText()); },
      update() {
        view.status(); text(artStatus, g.library.status());
        text(where, `Stored in this browser (${g.save.backend}), save format v${SCHEMA_VERSION}. Autosaves every 12 seconds and when you leave the tab.`);
      },
    };
    return view;
  },
};
