# Using your own art

The game draws all its art itself. To replace a picture:

1. Put your file in `sprites/`, `icons/` or `backgrounds/`.
2. Open `js/config/assets.js` and add a line in the matching section, for example:

   ```js
   hero:  { default: 'assets/sprites/hero.png' },
   enemy: { 'moss-slime': 'assets/sprites/moss-slime.gif', bat: 'assets/sprites/bat.png' },
   ```

3. Reload the page. If a file is missing or broken, the built-in art is used.

Or set `AUTO_DISCOVER = true` in the same file and just name files `<id>.png`.

| Section | Id | Size that fits well | Faces |
|---|---|---|---|
| `hero` | `default` | 32x32 or a multiple | right |
| `enemy` | enemy name (`moss-slime`) or shape (`slime`) | 32x32 or a multiple | left |
| `boss` | boss name (`old-rootjaw`) or shape | 48x60 or a multiple | left |
| `companion` | id from `COMPANIONS` (`ember`) | 32x32 or a multiple | left |
| `relic` | id from `RELICS` (`firstlamp`) | 24x24 or a multiple | - |
| `item` | `weapon-0` or a whole slot (`helm`) | 24x24 or a multiple | - |
| `icon` | `gold`, `gems`, `dust`, `shards`, `embers`, `lock`, ... | 14x14 or larger | - |
| `background` | `mosswood-sky`, `-far`, `-mid`, `-ground` | 320x80 or a multiple, tiling sideways | - |

Shapes: slime, bat, mushroom, beetle, skull, wisp, golem, crab, serpent, eye, book.
Use transparent PNG, WebP or GIF. Animated files work. Web addresses work too.
