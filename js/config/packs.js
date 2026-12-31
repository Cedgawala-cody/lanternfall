/* packs.js - what is sold for real money, and for how much.
   php: pesos. usd: for payments from abroad; packs without it are too small for that. l: how many Lumens.
   One currency is sold: Lumens. Everything in the Store is bought with Lumens, see config/wares.js. */
export const PACKS = {
  lum1: { name: '200 Lumens', php: 20, l: 200 },
  lum2: { name: '520 Lumens', php: 50, l: 520 },
  lum3: { name: '1,100 Lumens', php: 100, usd: 2, l: 1100 },
  lum4: { name: '2,900 Lumens', php: 250, usd: 5, l: 2900 },
  lum5: { name: '6,000 Lumens', php: 500, usd: 9, l: 6000 },
};
/** Lumens for one peso in the smallest pack. The bigger ones add a little. */
export const RATE = 10;
export const bonus = (p) => p.l - p.php * RATE;
export const peso = (n) => `\u20b1${n.toLocaleString('en-US')}`;
const text = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n) : '');
/** The payment details the owner typed in, made safe to show. */
export const cleanPay = (v) => ({ on: !!v?.on, gname: text(v?.gname, 60), gnum: text(v?.gnum, 24), qr: /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v?.qr || '') && v.qr.length < 140000 ? v.qr : '', kofi: /^https:\/\/ko-fi\.com\/[\w/-]{1,60}$/.test(v?.kofi || '') ? v.kofi : '', help: text(v?.help, 120) });
export const ways = (p) => [...(p?.gnum || p?.qr ? ['gcash'] : []), ...(p?.kofi ? ['kofi'] : [])];
export const refOf = (t) => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
