/* paint.js - names written in several colours. */
export const PAINTS = { Rainbow: '#ff5c7a,#ffd257,#8ee08a,#6fd3ff,#e06bff~', Sunset: '#ffd257,#ff7a4d,#ff5c9a', Ocean: '#8ff5e0,#4fb3ff,#7a7bff', Gold: '#fff3b8,#ffc94d,#e88a2a,#fff3b8~', Fire: '#fff08a,#ff8a3d,#ff3d4d', Candy: '#ff9ad5,#b8a1ff,#8fe3ff~', Forest: '#d6ff8a,#4fd19a', White: '#ffffff' };
/** p = { list, moving } from colours(), or null for the plain colour. */
export function paintName(el, p) {
  const on = !!p; el.classList.toggle('painted', on); el.classList.toggle('flowing', on && p.moving && p.list.length > 1);
  if (on) el.style.setProperty('--paint', `linear-gradient(90deg, ${(p.list.length > 1 ? (p.moving ? [...p.list, p.list[0]] : p.list) : [p.list[0], p.list[0]]).join(', ')})`); else el.style.removeProperty('--paint');
  return el;
}
