# Lanternfall

An idle RPG that runs on your own computer, in a browser tab, a docked strip, or a small always-on-top window.

    python serve.py
    open http://localhost:8137

On Windows, double-click `start.bat`. `python -m http.server 8137` also works.

**Saves** live in the browser, tied to the address and port. Always use the same browser and port, and use
Settings > Download save now and then for a copy.

**Keys:** 1-8 open the coloured tabs, M toggles taskbar mode, Shift-click Forge forges 10 times. Clicking the battle adds an
extra strike.

**Autopilot** looks after everything by itself. Each chore has a switch under Menu > Talk to Autopilot. Summoning,
buying classes, sending weak ones home, ascending and transcending start switched off.

**Squad and banners:** five heroes stand on the ledges and fight with you. Two weekly banners and one lasting banner bring
new ones. Rates, prices and pity: `WISH` in `js/features/wish.js`. Heroes: `js/features/heroes.js`, painted in
`js/engine/portrait.js`.

**Everything added in this version** lives in `js/features/`, one file each, with its numbers at the top: heroes, wish
(banners), mounts (the Sky Stable), pets, skills (tree and cards), trials (tower, world boss, arena), war, craft, home, season (festivals and daily
gifts), bonds (rival, party stories, gifts), presets (saved builds) and auto (Autopilot; its later jobs are in auto-more). Music is in `js/core/music.js`,
weather in `js/ui/weather.js`, the summoning film in `js/ui/cinema.js`.

**On a phone** the battle fills the screen and pages slide up (`css/phone.css`, `js/ui/phone.js`). The Android app is in
`mobile/android`; served over https the game can also be added to the home screen and opens without internet (`sw.js`).
**Online** play with Google sign-in and cloud saves: see `ONLINE-SETUP.md`. Off until `js/config/online.js` is filled in.
Firebase's library in `js/vendor/firebase` is Apache 2.0.

**Picture quality:** Settings has Ultra, High, Low end, Pure performance and Background (a dark page with live details of what you gained; press B, a click comes
back). What each one draws is one table in `js/ui/quality.js`.

**Exclusive mounts:** breeds, rates and prices are at the top of `js/features/mounts.js`; `js/engine/steeds.js` draws them and
grows new wild ones without end. Eleven pictures in `assets/mounts` are public domain (CC0), from Dungeon Crawl Stone Soup,
restyled to match.

**Gear:** rarity (Common to Mythic, then Astral, Umbral, Primordial and on) is the item's tier. The grade
(F-- up to XXX++, then EX, EXX, Z, ZZ, ZZZ and on) also counts how well its stats rolled, so a great Rare can
outgrade a poor Epic. Item level is separate.

**Party and town:** imaginary adventurers can be met on the stairs, in the tavern and in the town square, and invited
along (three at a time). Names, moods and lines are in `js/config/people.js`. A break in town stores rested time.

**Your guild:** found it in the Guild tab, then interview, duel, accept or turn away people you met, and hold events
with them. Questions, events and limits are in `js/config/guild.js`.

**Guild house:** call meetings, upgrade rooms, and lead guild raids and dungeon raids with your members. Tiers, rooms,
topics and lines are in `js/config/house.js`.

**Wardrobe:** your look follows your gear. Every piece you wear unlocks its look, and you can dye, design and save
outfits. Shapes are in `js/config/cosmetics.js` and drawn in `js/engine/art.js`.

**Classes:** every roll at the altar makes three new classes, each with a grade, boons, a bane and three animated
skills. Strength rules are in `js/config/classes.js`, animations in `js/ui/fx.js`, buffs in `js/config/buffs.js`.

**Moving figures:** people are cut into loose parts and posed frame by frame in `js/engine/pose.js` (every swing, thrust,
spin and cast is a short table of angles there; `movesFor` decides which weapon uses which). Monsters, pets and
companions bend instead, each kind in its own way. `js/ui/puppets.js` puts the frames on screen and `js/ui/sparks.js`
draws shots, slashes, coins and debris. Settings > Reduce motion turns all of it off.

**Relic and companion banners** change every Monday: one Mythic and two Legendaries are featured, a Mythic is the
featured one half of the time, and if it is not the next one is certain (`featured` in `js/engine/gacha.js`).

**Companions and relics** are endless too: 60% of summons bring one that never existed before. See `js/config/collect.js`.

**Shops:** the Cart (gold) restocks every 10 minutes, the Quartermaster (gems) every 30, the Bazaar
(gems) every 2 hours. Gear is made for your current level. Tune it all in `js/config/shops.js`.

**Extra art:** while you play, the game downloads small public-domain (CC0) monster pictures from the
Dungeon Crawl Stone Soup tile set on GitHub, restyles them to match and keeps them for offline play. Turn it off under
Settings > Extra art. The list and source are in `js/config/library.js`.

**World events** start every 20 minutes for all players at once and last 5 (`js/config/events.js`). The timer sits in the
corner of the battle.

**Fishing, mining and the garden** are full-screen modes, opened from Explore. Waters, mine layers and seeds never end.
Rules: `js/features/fishing.js`, `mining.js`, `farm.js`. The kitchen in the Workshop turns fish and crops into long boosts.

Guilds of real players are on World > Guild (`js/ui/clanpage.js`). Crests are made in `js/ui/crest.js` from the parts in `js/config/crest.js` and drawn by `js/engine/crestart.js`; only add to the end of those lists. **World > Online** holds the season, weekly contests, duels with other players' heroes, the weekly dungeon, treasure maps, the
market and visits (`js/features/league.js`, `js/online/hub.js`). A world boss for everybody comes at ten and at forty past
every hour. The season, dungeon and maps also work without an account.

**In town**, tap anywhere to walk there. **Houses** (yours, other players', both guilds') are rooms to walk around in: `js/ui/rooms.js`.
The Explore button on the battle screen, or World > Explore, leads to all of this.

**Changing things**

- Numbers, items, enemies, areas: `js/config/balance.js`
- Art: `assets/README.md`
- Save format: raise `SCHEMA_VERSION` in `js/core/state.js` and add a function to `MIGRATIONS`

`break_infinity.js` (MIT) and the fonts Jersey 15 and Atkinson Hyperlegible (SIL OFL) are bundled.

**Gear looks:** an item's name, its icon and what your hero wears all come from one place, so they always match.
Hats, weapons, back pieces and outfits are grown from a seed in `js/engine/grown.js`; the kinds are listed in
`js/config/cosmetics.js`. The Wardrobe is optional: use it only to cover gear with a look you prefer.

**Maps:** the background stands still. After every boss the fight moves to another map, and past the first ones they are
grown from their number, so they never run out. Scenery lists are in `js/config/maps.js`, drawn by `background` in `js/engine/art.js`.

**Finding things:** the battle is always on the left (on top on a phone). Five coloured tabs run along the bottom, and
the Menu button holds the rest. **Hide** (or H, or a second click on the open tab) puts the page
away and moves the battle to the middle; any tab brings it back.
**Pop out** (in the Menu) moves the battle to a small window on top of other apps. Drag it to any size, press the arrow
button to shrink it to just the fight, and **Lock** it so clicks do nothing. Buttons for chores that Autopilot is doing are hidden; switch the chore off to get them back.
Long pages have a row of parts at the top. **Classes** cost gems to take, by grade; prices are `CLASS.prices` in
`js/config/classes.js`, and the odds are `rollClassScore` in the same file.

**Titles:** your name and title show above your head; click them, or open Titles, to change them. Families, goals and
names are in `js/config/titles.js`. They are only for show and never run out of ranks.
One-of-a-kind titles are grown from a seed: words and drop chances are in the same file, frames in `grownFlourish` in
`js/engine/art.js`.

**Wiki:** open the Wiki tab, or `http://localhost:8137/wiki.html`. It reads `js/config` and `js/features`, so it follows every change you make.

**Autopilot+** (`js/features/mind.js`) is the thinking version of Autopilot for the online game. What can be bought, and the prices, are in
`js/config/packs.js`; orders are handled in `js/online/till.js`. Pop-ups are drawn in `js/ui/overlay.js`, and the card with found gear in `js/ui/loot.js` (Settings > Display > Loot pop-ups).

**The look:** `css/polish.css` holds the finish on top of everything. `js/ui/banner.js` draws the scenic strip on each page, `js/ui/wallet.js` the purse, `js/ui/idle.js` and `js/ui/black.js` what you see
after and while being away. Time online and offline are counted apart (Battle > Arena > So far).

**The Store and Lumens:** real money buys only Lumens (`js/config/packs.js`), and Lumens buy everything on the shelves (`js/config/wares.js`).
Things that only the Store has are in `js/config/exclusive.js`. How many Lumens a player has, the price list and every purchase live in the
database, not in the save, and its rules check each purchase (`js/online/till.js`, `ONLINE-SETUP.md`). An exclusive is never stronger than the
best of its kind that can be found by playing.

**The bigger mind** (`js/features/deep.js`, `js/ui/deepmind.js`, `js/ui/deepworker.js`): an optional language model on the player's own device, through
Chrome's Prompt API or WebLLM (`js/vendor/webllm`, Apache 2.0) with Qwen3.5 (Apache 2.0). The model only proposes orders in a fixed JSON form; `obey()`
checks every one and carries it out with the same code as the quick mind. `js/features/instruct.js` reads long instructions without any model, and
`js/features/foresight.js` tries upgrades, weapons and classes on paper.

**The pilot you can talk to** (part of Autopilot+): `js/features/pilot.js` reads what a player types with a small neural network of its own
(`js/config/brain.js`, trained on sentences written for this game in English and Taglish), picks out floors, amounts, times and currencies,
and turns them into orders, goals and standing rules ("when we reach floor 500, ascend"). What can be wished for is listed in `js/features/wishes.js`: one line per counter or answer. Before a sentence is read, `hear.js` takes off greetings, slang and typing mistakes. `wishgen.js` makes up endless unique wishes with their meaning, and `practice-words.js` lets the pilot practise on them, in a worker, in every game. It runs on the player's device, needs no
internet and costs nothing. When it is corrected it remembers the sentence. `js/ui/pilot.js` is the window.
`js/features/buttons.js` lists every page, button and switch by the names players use, with what each does; `js/ui/press.js` opens and presses
them. A new button in the game gets one line there. `js/features/equip.js` reads orders such as "equip 5 star squad mates".
`js/features/deeds.js` follows the talk ("equip it", "do it") and understands gear. `js/features/handbook.js` holds the answers to what players ask, and `js/features/resets.js` every reset time. A new feature gets a line in
the handbook. `QUERY` in pilot.js makes sure that a question never acts.
