/* ------------------------------------------------------------------
   assets.js - custom art overrides.

   ArtEngine checks this map first. Anything not listed (or that fails
   to load) falls back to the built-in procedural pixel art, so you can
   replace pictures one at a time.

   Values can be local paths ('assets/sprites/hero.png'), any CDN URL,
   or animated GIF / WebP files.
------------------------------------------------------------------- */
export const ASSETS = {
  /* hero: 'default' is the only id. Faces RIGHT. */
  hero: {
    // default: 'assets/sprites/hero.png',
  },
  /* enemies and bosses: use the enemy's name in kebab-case, or its
     archetype to replace every enemy of that shape. Faces LEFT. */
  enemy: {
    // 'moss-slime': 'assets/sprites/moss-slime.png',
    // slime:        'assets/sprites/slime.gif',
  },
  boss: {
    // 'old-rootjaw': 'assets/sprites/old-rootjaw.webp',
  },
  /* companions: ids from balance.js COMPANIONS. Faces LEFT (it is flipped for you). */
  companion: {
    // ember: 'assets/sprites/ember.png',
  },
  /* relics: ids from balance.js RELICS */
  relic: {
    // firstlamp: 'assets/icons/first-lamp.png',
  },
  /* items: 'slot-baseIndex' (weapon-0 = Falchion) or just the slot name */
  item: {
    // 'weapon-0': 'assets/icons/falchion.png',
    // helm:       'assets/icons/helm.png',
  },
  /* small interface icons: gold, gems, dust, shards, embers, lock ... */
  icon: {
    // gold: 'assets/icons/gold.png',
  },
  /* town pictures: tavern, square, market, spring, shrine, harbor (320x80) */
  place: {
    // tavern: 'assets/backgrounds/tavern.png',
  },
  /* backgrounds: '<biome>-sky', '<biome>-far', '<biome>-mid', '<biome>-ground' */
  background: {
    // 'mosswood-sky': 'assets/backgrounds/mosswood-sky.png',
  },
};

/* Set to true to also look for files that are not listed above, named
   <folder>/<id>.png (for example assets/sprites/moss-slime.png). Handy while
   drawing; the browser console will show a 404 for every picture you have
   not made yet, which is harmless. */
export const AUTO_DISCOVER = false;
export const AUTO_FOLDERS = {
  hero: 'assets/sprites', enemy: 'assets/sprites', boss: 'assets/sprites', companion: 'assets/sprites',
  relic: 'assets/icons', item: 'assets/icons', icon: 'assets/icons', background: 'assets/backgrounds', place: 'assets/backgrounds',
};
