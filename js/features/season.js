/* season.js - festivals that follow the real calendar, and a gift for every day you come by. */
import { int, num, hash, dayOf } from './clean.js';
import { addEgg } from './pets.js';
import { newFurniture } from './home.js';

/* from / to are [month, day]. sky: what falls in the battle scene. */
export const FESTIVALS = {
  newyear:  { name: 'First Light',       from: [12, 28], to: [1, 6],   sky: 'fireworks', color: '#ffd257', token: 'Party Poppers',  blurb: 'The stairs are covered in confetti. Nobody admits to it.', looks: [['hat', 'partyhat'], ['back', 'streamers'], ['aura', 'confetti']] },
  hearts:   { name: 'Red Ribbon Week',   from: [2, 7],   to: [2, 16],  sky: 'petals',    color: '#ff7a9c', token: 'Ribbon Hearts',  blurb: 'Every monster has a card for someone. Be gentle.', looks: [['hat', 'bow'], ['back', 'cupid'], ['aura', 'heart']] },
  blossom:  { name: 'Blossom Walk',      from: [3, 20],  to: [4, 10],  sky: 'petals',    color: '#ffb8d2', token: 'Pressed Petals', blurb: 'The trees bloom all at once, as if somebody rang.', looks: [['hat', 'flowers'], ['back', 'fairy'], ['aura', 'petal']] },
  tide:     { name: 'High Summer',       from: [6, 10],  to: [7, 15],  sky: 'bubbles',   color: '#5fd0e8', token: 'Sea Glass',      blurb: 'The stairs smell of salt and grilled corn.', looks: [['hat', 'snorkel'], ['back', 'floatie'], ['aura', 'bubble']] },
  harvest:  { name: 'Harvest Moon',      from: [9, 10],  to: [9, 30],  sky: 'leaves',    color: '#e8a04d', token: 'Moon Cakes',     blurb: 'The moon is close enough to argue with.', looks: [['hat', 'rabbit'], ['back', 'leafwing'], ['aura', 'moon']] },
  hollow:   { name: 'Hollow Night',      from: [10, 20], to: [11, 3],  sky: 'ghosts',    color: '#ff8a3d', token: 'Wrapped Sweets', blurb: 'Knock first. Something will answer.', looks: [['hat', 'pumpkin'], ['back', 'batwing'], ['aura', 'ghost']] },
  winter:   { name: 'Winterlight',       from: [12, 8],  to: [12, 27], sky: 'snow',      color: '#9fdcff', token: 'Snow Stars',     blurb: 'A lamp in every window, all the way down.', looks: [['hat', 'winterhat'], ['back', 'giftsack'], ['aura', 'flake']] },
};
export const FEST_KEYS = Object.keys(FESTIVALS);
const code = ([m, d]) => m * 100 + d;
export const force = { id: null };                    // set by hand from outside; null means the real calendar
export function festivalAt(now = Date.now()) {
  if (force.id) return { id: force.id, year: new Date(now).getFullYear(), ...FESTIVALS[force.id] };
  const t = new Date(now), c = (t.getMonth() + 1) * 100 + t.getDate();
  const id = FEST_KEYS.find((k) => { const a = code(FESTIVALS[k].from), b = code(FESTIVALS[k].to); return a <= b ? c >= a && c <= b : c >= a || c <= b; });
  return id ? { id, year: t.getFullYear() + (id === 'newyear' && t.getMonth() === 11 ? 1 : 0), ...FESTIVALS[id] } : null;
}
export function nextFestival(now = Date.now()) { for (let i = 1; i < 366; i++) { const f = festivalAt(now + i * 864e5); if (f && f.id !== festivalAt(now)?.id) return { ...f, days: i }; } return null; }
export function daysLeft(now = Date.now()) { const id = festivalAt(now)?.id; for (let i = 1; i < 60; i++) if (festivalAt(now + i * 864e5)?.id !== id) return i; return 60; }
/** Festival clothes: a fixed shape, in colours that belong to that year. */
export const festLook = (f, i) => ({ s: hash(f.year, i, f.id.charCodeAt(1)), r: 6, f: 0, x: f.looks[i][1] });
export const GOODS = [{ id: 'comet', price: 260, n: 3, name: '3 Comet Tickets', icon: 'comets', max: 10 }, { id: 'egg', price: 420, name: 'Festival Egg', icon: 'egg', max: 3 }, { id: 'home', price: 320, name: 'Festival Furniture', icon: 'home', max: 5 }, { id: 'gems', price: 200, name: '100 gems', icon: 'gems', max: 10 }];
export const LOOK_PRICE = [600, 900, 700];
export const festKey = (f) => `${f.id}${f.year}`;
export function sync(s, now = Date.now()) { const f = festivalAt(now), key = f ? festKey(f) : ''; if (key && s.fest.key !== key) s.fest = { key, tokens: 0, got: {} }; return f; }
export function buyFest(s, id, now = Date.now()) {
  const f = sync(s, now); if (!f) return null;
  const n = s.fest.got[id] || 0;
  if (id.startsWith('look')) {
    const i = +id[4], p = LOOK_PRICE[i]; if (n || s.fest.tokens < p) return null;
    s.fest.tokens -= p; s.fest.got[id] = 1; const [part] = f.looks[i], look = festLook(f, i); s.looks.own[part].push(look); return { part, look };
  }
  const g = GOODS.find((x) => x.id === id); if (!g || n >= g.max || s.fest.tokens < g.price) return null;
  s.fest.tokens -= g.price; s.fest.got[id] = n + 1;
  if (id === 'comet') s.wish.comets += 3; if (id === 'gems') s.gems += 100; if (id === 'egg') addEgg(s, 6 + Math.log2(1 + s.bestFloor / 50)); if (id === 'home') newFurniture(s, 7 + Math.log2(1 + s.bestFloor / 50));
  return { good: g };
}

/* ---------- Every day ---------- */
export const DAILY = [
  { text: '100 gems', icon: 'gems', give: (s, w) => { s.gems += 100 + w * 10; } }, { text: '6 Comet Tickets', icon: 'comets', give: (s) => { s.wish.comets += 6; } }, { text: '10 Pet Treats', icon: 'treat', give: (s, w) => { s.pets.treats += 10 + w; } },
  { text: '200 gems', icon: 'gems', give: (s, w) => { s.gems += 200 + w * 20; } }, { text: 'A pet egg', icon: 'egg', give: (s, w) => { addEgg(s, 4 + w * 0.2); } }, { text: '3 Wrapped Gifts', icon: 'gift', give: (s) => { s.gifts += 3; } }, { text: '30 Comet Tickets', icon: 'comets', give: (s) => { s.wish.comets += 30; } },
];
export const dailyReady = (s, now = Date.now()) => s.daily.day !== dayOf(now);
export function claimDaily(s, now = Date.now()) {
  if (!dailyReady(s, now)) return null;
  const i = s.daily.total % 7, week = Math.floor(s.daily.total / 7); s.daily.day = dayOf(now); s.daily.total++;     // missing a day never sets you back
  DAILY[i].give(s, week); return DAILY[i];
}
export const freshFest = () => ({ key: '', tokens: 0, got: {} });
export const cleanFest = (raw) => (raw ? { key: String(raw.key || '').slice(0, 20), tokens: int(raw.tokens), got: Object.fromEntries(Object.entries(raw.got || {}).filter(([k]) => /^[a-z]+\d?$/.test(k)).map(([k, v]) => [k, int(v)])) } : freshFest());
export const freshDaily = () => ({ day: 0, total: 0 });
export const cleanDaily = (raw) => ({ day: int(raw?.day), total: int(raw?.total) });
