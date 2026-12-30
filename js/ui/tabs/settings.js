/* settings.js - automation, display, sound and save management. */
import { h, text, disable } from '../dom.js';
import { setNotation, duration } from '../../core/bignum.js';
import { rarity, GRADES } from '../../config/balance.js';
import { rank } from '../../engine/stats.js';
import { parseImport } from '../../core/storage.js';
import { SCHEMA_VERSION } from '../../core/state.js';
import { PACKS } from '../../config/library.js';
import { dialog } from '../overlay.js';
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
    const quality = h('div.qualities', { role: 'radiogroup', 'aria-label': 'Picture quality' }, Object.entries(LEVELS).map(([id, l]) => choice(id, l.name, l.note, () => { o().quality = id; g.applySettings(); g.beatRate(); g.changed(true); marks(); })), choice('black', 'Background', 'The screen turns fully black and nothing is drawn, while the game keeps running.' + (matchMedia('(pointer: coarse)').matches ? ' Your screen stays on, so plug in for long sessions.' : ' Press B any time.'), () => g.black.on()));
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
      let got; if (g.cloud?.api && !g.cloud.owner) { say('Online, your progress is kept with your account, so saves from elsewhere cannot be loaded. This keeps the game fair for everybody.'); return; }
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

    root.append(h('div.cols.c3', {},
      h('div', {},
        h('section.sect', {}, h('h2', {}, 'Automation'),
          check('autoEquip', 'Auto-equip upgrades', 'Locked gear is never replaced.'),
          select('salvageBelow', 'Auto-salvage', [[0, 'Off'], ...[1, 2, 3, 4, 5].map((i) => [i, i === 1 ? 'Common' : `${rarity(i - 1).name} and below`])]),
          select('salvageGrade', 'Also salvage by grade', [[0, 'Off'], ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => [i, `Below ${GRADES[i][0]}`])]),
          check('keepSets', 'Keep set pieces', 'Skips them when salvaging.'))),
      h('div', {},
        h('section.sect', {}, h('h2', {}, 'Picture quality'), quality,
          select('blackAfter', 'Go black when left alone', [[0, 'Never'], [1, 'After 1 minute'], [5, 'After 5 minutes'], [15, 'After 15 minutes'], [60, 'After an hour']])),
        h('section.sect', {}, h('h2', {}, 'Display'),
          select('notation', 'Numbers', [['suffix', '1.23M'], ['scientific', '1.23e6'], ['engineering', '1.23e6 (steps of 3)']], () => { setNotation(o().notation); g.sim.dirty.inventory = true; }),
          select('stripDock', 'Taskbar strip', [['bottom', 'Bottom edge'], ['corner', 'Bottom-right corner']], () => g.taskbar.applyDock()),
          check('damageNumbers', 'Damage numbers'), check('weather', 'Weather'), check('daylight', 'Day and night', 'A day on the stairs lasts 24 minutes.'),
          check('reducedMotion', 'Reduce motion', null, () => g.applySettings())),
        h('section.sect', {}, h('h2', {}, 'Extra art'),
          check('webArt', 'Collect monsters from the web', 'Downloads one small picture at a time and keeps it for offline play.', () => { g.library.start(); g.bus.emit('gear'); g.sim.dirty.inventory = true; }),
          artStatus, h('p.small.dim', { style: { 'margin-top': '6px' } }, 'Source: ', PACKS.flatMap((p, i) => [i ? ', ' : '', h('a', { href: p.home, target: '_blank', rel: 'noreferrer' }, p.title), `, ${p.licence}`]))),
        h('section.sect', {}, h('h2', {}, 'Sound'), check('music', 'Background music', null, () => g.music.sync()), h('label.row.spread', {}, 'Music volume', mvol), check('sound', 'Play chimes', null, () => g.chimes.play('rare')), h('label.row.spread', {}, 'Volume', vol))),
      cloudPanel(g), !g.cloud?.api && h('section.sect', {}, h('h2', {}, 'Your save'), status, where,
        h('div.row', { style: { margin: '12px 0' } },
          h('button.btn.go.slim', { type: 'button', onclick: () => g.save.save(true) }, 'Save now'),
          h('button.btn.slim', { type: 'button', onclick: copy }, 'Copy save'), h('button.btn.slim', { type: 'button', onclick: download }, 'Download save')),
        area, h('div.row', { style: { margin: '8px 0' } }, h('button.btn.slim', { type: 'button', onclick: tryImport }, 'Import'), h('button.btn.slim', { type: 'button', onclick: () => file.click() }, 'Choose file'), file), note,
        h('div', { style: { 'margin-top': '24px' } }, h('button.btn.danger.slim', { type: 'button', onclick: reset }, 'Hard reset')))));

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
