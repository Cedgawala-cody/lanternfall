/* names.js - every name belongs to one player. names/<key> says whose it is, nameof/<player> which one they hold.
   The key leaves out capitals, spaces and look-alikes, so "Kiko", "KIKO" and "K1ko" are the same name. The database rules
   (ONLINE-SETUP.md) work out the same key, so a name that is taken cannot be used in the chat or in town either. */
export const START = 'Lamplighter';
const SAME = [[' ', ''], ['_', ''], ['-', ''], ['0', 'o'], ['1', 'l'], ['i', 'l'], ['3', 'e'], ['4', 'a'], ['5', 's'], ['7', 't'], ['8', 'b']];
export const keyOf = (n) => SAME.reduce((t, [a, b]) => t.replaceAll(a, b), String(n).toLowerCase());
const HELD = new Set('admin administrator moderator mod lanternfall lamplighter gamemaster gm official support system maker developer dev autopilot traveller null undefined'.split(' ').map(keyOf));
/** What is wrong with a name, in words. '' when it is fine. */
export function wrong(n, owner = false) {
  if (!n) return 'Type a name first.'; if (n.length < 2) return 'At least two letters, please.'; if (n.length > 20) return 'Twenty letters at most.';
  if (!/^[A-Za-z0-9][A-Za-z0-9 _-]*$/.test(n)) return 'Letters A to Z, numbers, spaces, - and _ only.'; if (keyOf(n).length < 2) return 'At least two letters, please.'; if (!owner && HELD.has(keyOf(n))) return 'That name is kept free. Choose another one.'; return '';
}
export function createNames(g, link) {
  const uid = link.me.uid, live = () => link.live; let mine = null;
  /* The rules for names may not be published yet. Then names work as before, only without anybody checking. */
  const denied = (e) => /permission/i.test(`${e?.code} ${e?.message}`);
  /* A new player types a name before the line is open: wait for it a moment. */
  const wait = async () => { for (let i = 0; i < 50 && !link.live && link.api.live; i++) await new Promise((r) => setTimeout(r, 200)); return !!link.live; };
  const names = {
    get key() { return mine; },
    /** 'free', 'mine', 'taken', or 'unknown' without a connection or a register. */
    async look(n) { if (!link.api.live) return 'none'; if (!(await wait())) return 'unknown'; try { const v = await live().get(`names/${keyOf(n)}`); return !v ? 'free' : v.u === uid ? 'mine' : 'taken'; } catch (e) { return denied(e) ? 'none' : 'unknown'; } },
    /** Takes a name and lets go of the old one, in one step. 'ok', 'taken' or 'offline'. */
    async take(n) {
      const k = keyOf(n), s = await names.look(n); if (s === 'taken') return 'taken'; if (s === 'none') return 'ok'; if (s === 'unknown') return 'offline';
      try { await live().patch(await names.lines(n)); mine = k; return 'ok'; } catch (e) { console.warn('Name not taken', e); return denied(e) ? 'taken' : 'offline'; }
    },
    /** What has to be written to swap the old name for this one. */
    async lines(n) { const k = keyOf(n), old = (await live().get(`nameof/${uid}`)) || null; return { [`names/${k}`]: { u: uid, n, at: live().now() }, ...(old && old !== k ? { [`names/${old}`]: null } : {}), [`nameof/${uid}`]: k }; },
    /** Swaps the name for Lumens. The name and the payment go through together or not at all. Throws in words. */
    async buy(n) { const s = await names.look(n); if (s === 'taken') return 'taken'; if (s === 'unknown') return 'offline'; await link.till.buy('rename', s === 'none' ? {} : await names.lines(n)); mine = keyOf(n); return 'ok'; },
    /** When the game opens: make sure the name is really ours. Players from before the register get theirs, first come, first served. */
    async settle() { const n = g.s.title.name; if (!n || n === START) return 'ok';
      try { const k = await live().get(`nameof/${uid}`), v = k && k !== keyOf(n) && await live().get(`names/${k}`); if (v?.u === uid && !wrong(v.n, true)) { g.s.title.name = v.n; g.changed(true); mine = k; return 'ok'; } } catch { /* no register yet */ }      // changed on another device, or the game closed right after paying
      if (wrong(n, link.owner)) return (await names.look('zz')) === 'none' ? 'ok' : 'bad'; const r = await names.take(n); return r === 'offline' ? 'ok' : r; },
  }; return names;
}
