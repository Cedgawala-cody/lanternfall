/* door.mjs - signing in with the normal browser. Google does not allow its sign-in inside apps, so our page hands the result back to
   this computer only: to a door that is open for five minutes, for the one visitor who knows the secret word. */
import http from 'node:http'; import { randomBytes, timingSafeEqual } from 'node:crypto';
let open = null;
export function signIn(site, show) {
  open?.('cancelled'); const word = randomBytes(24).toString('hex'); return new Promise((done) => {
    const end = (r) => { if (open !== shut) return; open = null; clearTimeout(t); ear.close(); ear.closeAllConnections?.(); done(r); }, shut = (error) => end({ error }); open = shut;
    const ear = http.createServer((q, a) => { const m = /^\/signed-in\?word=([0-9a-f]{48})&token=([\w-]+\.[\w-]+\.[\w-]+)$/.exec(q.url || ''), ok = q.method === 'GET' && m && timingSafeEqual(Buffer.from(m[1]), Buffer.from(word)); if (!ok) { a.writeHead(404, { connection: 'close' }); a.end(); return; } a.writeHead(302, { location: `${site}pc-login.html#done`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', connection: 'close' }); a.end(() => setTimeout(() => end({ token: m[2] }), 50)); });
    const t = setTimeout(() => shut('late'), 300000); ear.on('error', () => shut('failed')); ear.listen(0, '127.0.0.1', () => show(`${site}pc-login.html#${ear.address().port}.${word}`));
  });
}
export const close = () => open?.('cancelled');
