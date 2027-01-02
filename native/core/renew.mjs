/* renew.mjs - keeps the game files the same as the newest game: compares a list of fingerprints, fetches only what changed,
   checks everything first and only then puts it in place. Without internet the files stay as they are. */
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const print = (b) => createHash('sha256').update(b).digest('hex'), safe = (p) => /^[A-Za-z0-9._\-/]{1,199}$/.test(p) && !p.split('/').some((x) => !x || x === '.' || x === '..');
export async function renew(site, game, say, names_ = 'pc-files.json', least = 20) {
  const r = await fetch(`${site}${names_}?t=${Date.now()}`, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`list ${r.status}`); const list = await r.json(), names = Object.keys(list); if (names.length < least || !names.every(safe)) throw new Error('The list of files is not right');
  const old = names.filter((f) => { try { return print(fs.readFileSync(path.join(game, f))) !== list[f]; } catch { return true; } }); if (!old.length) return 0; const fresh = new Map(), todo = [...old]; await Promise.all(Array.from({ length: 8 }, async () => { while (todo.length) { const f = todo.pop(), q = await fetch(`${site}${f}?h=${list[f].slice(0, 12)}`, { signal: AbortSignal.timeout(60000) }); if (!q.ok) throw new Error(`${f} ${q.status}`); const b = Buffer.from(await q.arrayBuffer()); if (print(b) !== list[f]) throw new Error(`Not ready yet: ${f}`); fresh.set(f, b); say(`Updating the game, ${fresh.size} of ${old.length}`); } }));
  for (const [f, b] of fresh) { const at = path.join(game, f); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, b); } return fresh.size;
}
