/* shops.js - stock rolling, prices and buying. */
import { D, curve } from '../core/bignum.js';
import { CURVE, ASCEND } from '../config/balance.js';
import { LUCKY, BOOSTS } from '../config/buffs.js';
import { randomBuff } from './kit.js';
import { SHOPS, SHOP_KEYS, REROLL } from '../config/shops.js';
import { rollRarity, makeItem } from './items.js';

export const shopOpen = (s, id) => !SHOPS[id].unlock || SHOPS[id].unlock.need(s);

export function rollShop(s, id, now = Date.now(), { early = false, rng = Math.random } = {}) {
  const def = SHOPS[id], shop = s.shops[id], lv = Math.max(1, Math.round(s.level * def.ilvl)), stock = [];
  for (let i = 0; i < def.gear.count; i++) {
    const top = rollRarity(Math.max(lv, 10), def.gear.luck, s.tierUnlock, rng, def.gear.min > 2 && lv < 20 ? 2 : def.gear.min);
    stock.push({ id: s.nextId++, type: 'gear', item: makeItem(s.nextId++, { floor: lv, rar: top, rng }), sold: false });
  }
  for (let i = 0; i < def.goods.length; i++) if (def.goods[i].always || rng() < def.goods[i].chance) stock.push({ id: s.nextId++, type: def.goods[i].type, good: i, sold: false });
  // A small buff is always on the cart; every shop adds two lucky slots.
  if (id === 'cart') stock.push({ id: s.nextId++, type: 'buff', ...randomBuff(() => rng() * 0.8), min: 10, lucky: false, sold: false });
  for (let i = 0; i < LUCKY.slots; i++) stock.push(luckyOffer(s, def, lv, rng));
  shop.stock = stock; shop.lv = lv;
  if (!early) { shop.at = now + def.minutes * 60000; shop.rolls = 0; }
}
const between = ([a, b], rng) => Math.round(a + rng() * (b - a));
function luckyOffer(s, def, lv, rng) {
  let x = rng(), kind = 'gear';
  for (const [k, w] of LUCKY.kinds) { kind = k; x -= w; if (x < 0) break; }
  const base = { id: s.nextId++, type: kind, lucky: true, sold: false };
  if (kind === 'buff') return { ...base, ...randomBuff(rng, 1), min: between(LUCKY.buff.minutes, rng) };
  if (kind === 'boost') { const k = Object.keys(BOOSTS)[Math.floor(rng() * 3)], tier = rng() < 0.5 ? 0 : rng() < 0.7 ? 1 : 2; return { ...base, k, tier, n: LUCKY.boost[k].n[tier] }; }
  // Far above your level, a tier rarer than usual, and rolled near its best.
  const floor = lv + between(LUCKY.gear.ilvl, rng), top = 5 + s.tierUnlock;
  const rar = Math.min(top, LUCKY.gear.rarityUp + rollRarity(Math.max(floor, 40), LUCKY.gear.luck, s.tierUnlock, rng, def.gear.min));
  const item = makeItem(s.nextId++, { floor, rar, rng });
  item.q = 1.15;
  for (const a of item.affixes) a.v = Math.round(a.v * 1.25 * 10) / 10;
  return { ...base, item };
}
/** Called every couple of seconds. Returns the ids of shops that restocked. */
export function tickShops(s, now = Date.now(), rng = Math.random) {
  const rolled = [];
  for (const id of SHOP_KEYS) {
    const shop = s.shops[id];
    if (!shopOpen(s, id)) continue;
    if (!shop.stock.length || now >= shop.at || shop.at > now + SHOPS[id].minutes * 60000) { rollShop(s, id, now, { rng }); rolled.push(id); }
  }
  return rolled;
}
export const rerollCost = (s, id) => Math.min(REROLL.max, Math.round(REROLL.gems * REROLL.growth ** s.shops[id].rolls));
export function reroll(s, id) {
  const c = rerollCost(s, id);
  if (s.gems < c || !shopOpen(s, id)) return false;
  s.gems -= c; s.shops[id].rolls++;
  rollShop(s, id, Date.now(), { early: true });
  return true;
}

/** { currency, amount: Decimal } */
export function price(s, id, o) {
  const def = SHOPS[id], base = o.type === 'buff' ? LUCKY.buff.price[id] * (0.4 + o.p * 0.6) * (0.4 + o.min / 50) : o.type === 'boost' ? LUCKY.boost[o.k].price[id] * (1 + o.tier * 0.7) : o.type === 'gear' ? (o.lucky ? LUCKY.gear.price : 1) * def.gear.price[Math.min(o.item.rar, def.gear.price.length - 1)] * 1.4 ** Math.max(0, o.item.rar - def.gear.price.length + 1) : def.goods[o.good].price;
  return { currency: def.currency, amount: def.currency === 'gold' ? curve(CURVE.gold, s.shops[id].lv - 1).mul(base).ceil() : D(Math.max(1, Math.round(base))) };
}
/** What a non-gear offer hands over. */
export function contents(s, id, o) {
  const good = SHOPS[id].goods[o.good], lv = s.shops[id].lv;
  if (o.type === 'dust') return curve(CURVE.dust, lv - 1).mul(id === 'cart' ? 40 : 120).ceil();
  if (o.type === 'gold') return curve(CURVE.gold, lv - 1).mul(250).ceil();
  if (o.type === 'shards') return D(ASCEND.shards(Math.max(ASCEND.minFloor, s.bestFloor))).mul(0.25).ceil();
  return D(good.n);
}
export function canBuy(s, id, o) { const p = price(s, id, o); return !o.sold && shopOpen(s, id) && D(s[p.currency]).gte(p.amount); }
/** Takes payment and returns { type, item } or { type, amount }; gear is placed by the simulation. */
export function buy(s, id, offerId) {
  const o = s.shops[id].stock.find((x) => x.id === offerId);
  if (!o || !canBuy(s, id, o)) return null;
  const p = price(s, id, o), amount = ['gear', 'buff', 'boost'].includes(o.type) ? null : contents(s, id, o);
  const change = (k, d) => { s[k] = typeof s[k] === 'number' ? s[k] + d.toNumber() : s[k].add(d); };
  change(p.currency, p.amount.neg());
  o.sold = true;
  if (o.type === 'gear') return { type: 'gear', item: { ...o.item, affixes: o.item.affixes.map((a) => ({ ...a })) } };
  if (!amount) return { ...o };
  change(o.type, amount);
  return { type: o.type, amount };
}
