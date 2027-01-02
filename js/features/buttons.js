/* buttons.js - every page, button and switch of the game by the names players use, so that the pilot can open it, press it, set it
   or say what it does. A line: 'page/part | names | button | what it does'. No button: the page is opened. A button that starts
   with "!" spends something or cannot be taken back: the pilot brings you there and shows it, and you press it yourself.
   A page "menu" is the Menu at the top right. What presses them on the screen is ui/press.js. */
import { plain } from './goals.js';

const RAW = `
arena | battle, battle page, fight page, stairs page | | The fight, the drops and the log of this run.
quests/board | quests, contracts, quest board, missions | | Contracts pay gems. New ones come by themselves.
quests/board | claim all quests, claim quests, claim all contracts, claim contracts, collect quests, claim everything, claim all, claim rewards | Claim all | Takes the gems of every finished contract.
quests/miles | milestones, achievements | | Things you reach once, such as floor 100. They pay gems.
quests/miles | claim milestones, claim all milestones, claim achievements | Claim all | Takes the gems of every milestone you reached.
quests/trophies | trophies, trophy | | What Calamities leave behind. Each makes you stronger for good.
grind/today | dailies page, daily quests page, weekly quests page, weeklies page | | The six daily and six weekly quests of the special classes.
grind/classes | special classes, earned classes | | Classes that are earned with seals, not bought.
grind/enh | enhancements, enhance page, enhancement | | Makes the weapon, class or gear of one kind stronger with materials.
grind/forge | heirlooms, crafting page, recipes | | Things made once and kept for good.
grind/legends | legends page, legendary crafts | | The longest goals of the game.
grind/stash | materials, stash, my materials | | What you collected in the areas, and where to hunt for more.
trials/tower | tower, tower page | | One floor after the other, against the clock.
trials/tower | climb the tower, fight the tower | Climb | Tries the next Tower floor now.
trials/world | daily boss, daily boss page | | One big enemy a day. Everybody gets three tries.
trials/world | strike the daily boss, fight the daily boss, hit the daily boss | Strike for a minute | One minute of blows against the boss of the day.
trials/arena | arena, arena page, pvp | | Duels for a better league.
ascension | ascension page, ascend page, constellation, stars page, soul shards page | | Start over, stronger. Soul Shards light the stars for good.
ascension | ascend button | !Ascend | Ends this run for Soul Shards.
ascension | light the stars, spend my shards, spend soul shards, light stars | !Light for | Lights a star with Soul Shards.
ranks/floor | rankings, leaderboard, leaderboards, ranking, ranks, top players | | Who got deepest. The first ten wear their place behind their name.
ranks/power | power ranking, strongest players | | Who is strongest.
ranks/tower | tower ranking | | Who is highest in the Tower.
ranks/found | collection ranking | | Who has found most.
squad/line | squad page, my squad, line up page, heroes page, team page | | The five heroes who fight beside you.
squad/line | level up all, level everyone, level up my squad, level up everyone, level all heroes | Level up all | Raises whoever is behind, as far as the gold goes.
squad/line | best five | Best five | Puts in the five strongest.
squad/line | save my build, save this build, save build, save my setup, save loadout | Save what I have now | Keeps squad, relics, skills and mount as a build you can load again.
squad/all | all heroes, everyone page, hero collection, my heroes | | Every hero you have met.
loadout | loadout, gear page, equipment, my gear, inventory, bag, my bag, backpack | | What you wear, what is in the bag, and the forge.
loadout | equip best button | Equip best | Puts on whatever is better than what you wear.
loadout | forge evenly, forge everything, forge all, forge all my gear, forge all gear, upgrade all gear | Forge evenly | Spends gold on the lowest slot, again and again.
loadout | enhance button, enhance gear | | Enhance sits on every piece you wear, and shows what the next level needs and brings.
loadout | salvage, salvage all, salvage everything, salvage my gear, salvage gear, salvage all my gear, salvage all gear, salvage my items, sell all my gear, sell all gear, melt my gear, sell my items, salvage items, clean my bag, clear my bag, empty my bag, sell my gear, sell old gear, sell my old gear, sell old items, salvage old gear, sell junk, melt gear | Salvage | Melts unlocked gear of that rarity and below into gold. Locked things and what you wear stay.
class/altar | class page, classes page, altar, class altar | | Roll for a new class. One roll a day is free.
class/altar | roll class, roll classes, reroll class, roll new classes, new class roll, roll the altar | !Roll three new classes | Three other classes on offer. The first one each day is free, then it costs gems.
class/kept | my classes, your classes, kept classes, owned classes | | Classes you own and can change to for free.
skills/tree | skill tree, skills page, talents, talent tree, skills | | Points come from new floors. Each makes something better for good.
skills/tree | spend skill points, spend my skill points, spend points, spend evenly, learn skills | Spend evenly | Spreads all free points over the tree.
skills/tree | reset skill tree, reset skills, take every point back, reset my points, respec | !Take every point back | All points are free again, and can be spent another way.
skills/use | skills in use, my skills, active skills, change skills | | Which skills fight. They come from the classes you own.
skills/cards | monster cards, cards, my cards | | Dropped by monsters. One fits into each piece of gear.
skills/cards | equip cards, equip best cards, slot cards, put in the best cards, put cards in, slot best cards | Put in the best | Puts your best card into every slot.
pets/pets | pets page, pets, my pets, eggs, pet page | | Pets walk with you, carry you, and hatch from eggs.
pets/pets | feed pets, feed my pet, feed my pets, feed all pets, feed all, give treats, feed pet | Feed all | Gives all treats to the pet that walks with you.
pets/pets | breed, breed pets, breeding, breed my pets | !Breed for | Two grown pets give an egg that takes after both. Costs treats.
pets/mounts | mounts page, mounts, my mounts, stable, sky stable | | Everything you can ride, and where you call new ones.
pets/mounts | dismount, get off, get off my mount, unmount | Get off | You walk again.
summon/heroes | summon page, summon, banners, banner, gacha, gacha page, hero banners, wish page | | Summon heroes, relics, companions and mounts with Comet Tickets or gems.
summon/heroes | rates, summon rates, rates and rules, drop rates, gacha rates, summon chances | Rates and rules | The chances of every summon, and when a five-star is certain.
summon/relics | my relics, relics page, relics | | Your relics, their stars, and which are in use.
summon/relics | slot strongest relics | Slot strongest | Puts the strongest relics into use.
summon/relics | release weak relics, release relics | !Release | Lets relics go that are far too weak, for gems.
summon/companions | my companions, companions page, companions | | Your companions, their stars, and which are in use.
summon/companions | release weak companions, release companions | !Release | Lets companions go that are far too weak, for gems.
explore | explore, explore page, map, world map | | Every place to go to: fishing, mining, garden, town, houses and more.
explore | my house inside, walk in my house, go to my house, enter my house, go home | My house | You walk around in your own house.
explore | guild house, go to the guild house, enter the guild house | Guild house | You walk around in your guild house.
explore | visit houses, visit players, visit friends, visit other houses | Visit houses | Look at the houses of other players, and leave a heart.
town/places | town, town page, city | | Tavern, market, shrine, hot spring and more.
town/places | town square, go to town square, go to the town square, plaza | Town Square | Meet people, and invite them to your party.
town/places | night market, go to the night market | Night Market | Food that gives buffs, and people to meet.
town/places | hill shrine, shrine, go to the shrine, draw a fortune, fortune | Hill Shrine | Draw a fortune, which can bring a buff.
town/squad | online squad, squad with players, party with players, co op, multiplayer | | Up to four real players who help each other with bosses.
town/squad | start a squad, create a squad, make a squad | Start a squad | Opens a squad, so you can invite real players.
town/party | party, my party, party page, party members | | The people who travel with you.
online/season | season, season page, season pass, battle pass | | Free steps with prizes, for a month.
online/contest | contests, contest page, competition | | Who catches the biggest fish, finds the best ore or grows the best crop this week.
online/fights | duels page, world boss page, weekly dungeon page, duels, treasure maps | | World boss, weekly dungeon, treasure maps and duels.
online/market | market, player market, marketplace, trade, trading | | Buy from real players and sell to them, for gems.
online/market | sell something, sell to players, sell on the market, sell on market | Sell something | Put gear, materials or tickets up at a fixed price.
online/auction | auction house, auctions, auction, bidding | | The highest bid wins when the time is over.
online/auction | start an auction, make an auction, auction something, create an auction | Start an auction | Put something up, and let others bid.
online/auction | my bids | My bids | The auctions you have bid on.
online/visit | visits, visits page | | Houses of other players.
guild/real | guild, guild page, guilds, guild list, join a guild, find a guild, my guild | | Guilds of real players: chat, a shared house and weekly points.
guild/real | leave guild, leave my guild, leave the guild | !Leave the guild | You are without a guild afterwards.
guild/own | my adventurers, own guild, my own guild | | The adventurers you recruited, their training and rooms.
guild/war | guild war, war map, war | | Six guilds fight for nineteen lands each week.
home | my home, my house, house page, furniture, house | | Furniture gives comfort, which is gold and experience for good.
home | decorate, decorate my house, decorate for me, decorate the house | Decorate for me | Puts your best furniture up.
home | buy furniture, new furniture | !Buy furniture | A new piece for gems.
craft | workshop, workshop page, craft page | | Turns ore, wood, herbs and fish into useful things.
craft | cook, cook something, cook a meal | Cook | Makes a meal from what is in the pantry.
friends | friends, friends page, gift page | | People you know from the road. Gifts raise the bond.
shops/cart | shops, shop, shop page, lamplighters cart, cart | | Gear and tickets for gold, new every 10 minutes.
shops/guild | quartermaster, guild quartermaster, guild shop | | Better gear for gems, new every 30 minutes.
shops/bazaar | bazaar, umbral bazaar | | Rare gear for gems, new every two hours.
shops/cart | roll shop, reroll shop, refresh shop, new stock, refresh the shop | !Roll now | New stock at once, for gems.
festival | festival, festival page, event shop | | What the running festival sells, and daily gifts.
topup/special | store, premium store, exclusives, cash shop, open store | | Exclusives for Lumens. New ones every Monday.
topup/special | daily shop, daily store, daily offers, my daily offers, my offers, daily deals, daily exclusives | | Four exclusives picked for you alone, new ones every day.
topup/bundle | bundles, supplies, starter bundle, lantern pass | | Gems, tickets and bundles for Lumens.
topup/lumens | get lumens, lumens, buy lumens, top up, topup, vigils, swap vigils, my vigils | | Swap Vigils for Lumens, or buy Lumens.
wardrobe | wardrobe, outfits, clothes, my outfit, change outfit, change my outfit, cosmetics, change my look, dress up, costume, skins | | What your hero looks like. It changes nothing about strength.
wardrobe | match my gear, match all to gear, match gear, look like my gear | Match all to gear | You look like the gear you wear.
wardrobe | save outfit, save my outfit | Save outfit | Keeps this look, so you can put it on again.
wardrobe | remove dye | Remove dye | The piece has its own colour again.
titles/earned | titles, titles page, my titles, title | | Worn above your head. Each brings a buff.
titles/earned | wear my strongest titles, equip best titles, wear strongest titles, best titles, equip titles, wear my best titles | Wear my strongest | Puts on the titles with the strongest buffs.
titles/earned | take off titles, remove titles, take all titles off, remove my titles, hide my titles | Take all off | No title above your head.
titles/earned | change name, change my name, rename, rename me, new name, change username | Change name | Pick another name. It costs Lumens, unless it is your first.
titles/found | one of a kind titles, rare titles, unique titles | | Titles nobody else has.
photo | photo, photo mode, photo page, camera, poses, emotes | | Pick a pose, a background and a frame.
photo | take a photo, take a picture, save picture, save photo, screenshot, take photo | Save picture | Saves the picture to your device.
autopilot/over | autopilot page, autopilot overview, your overview, overview | | What I see ahead, your goals and my plan.
autopilot/mind | mind page, your mind, big mind, bigger mind | | Which mind I think with.
autopilot/jobs | jobs, jobs page, chores, autopilot jobs, autopilot chores | | Every job I can do, each with a switch.
autopilot/did | what it did page, autopilot log, your log | | My latest work.
settings/play | settings, options, setting, settings page, preferences | | How the game plays, looks and sounds.
settings/screen | screen settings, graphics settings, graphics, picture quality, display settings, quality settings | | Picture quality, text size, and what is shown on the stairs.
settings/notes | message settings, notification settings, notifications page | | Which messages show, where and for how long.
settings/sound | sound settings, audio settings, music settings, volume | | Music, chimes and how loud they are.
settings/save | online settings, account settings, account, my account, save settings | | Your account, the online save and the chat.
settings/save | save, save now, save game, save my game, save online, save the game, save my progress | Save online now | Sends your game to your account at once. It also does that by itself.
settings/save | sign out, log out, logout, signout | !Sign out | Ends this session. Your online save stays.
settings/save | reset settings, default settings, put every setting back | !Put every setting back | All settings are as they were at the start.
menu | black screen, background mode, go black, black mode, idle screen | Black screen | A dark page while the game keeps running.
menu | pop out, popout, pop the battle out, small window, pop out window | Pop out | The battle in its own small window.
menu | taskbar mode, mini mode, taskbar strip, strip mode | Taskbar mode | The game as a small strip.
menu | codes, gift code, redeem code, redeem a code, enter code, claim code, enter a code, use a code | Codes | Type a gift code or an Autopilot+ key.
menu | wiki, wiki page, game guide, documentation | Wiki | Everything about the game, on its own page.
menu | story, stories, story page, chapters, watch the story, intro | Story | The chapters you have reached.
chat | chat, global chat, chat box, chatbox, talk to players | | Talk with everybody who is online.
purse | purse, wallet, my money, my currencies, exchange, currency exchange, swap gems, swap tickets, convert gems, convert gold | | All your currencies, and the exchange between them.
pages | pages, panel, menu pages | | The part with all the pages.`;
export const LIST = RAW.trim().split('\n').map((l) => { const [at, names, b, what] = l.split('|').map((x) => x.trim()), [page, part] = at.split('/'); return { page, part: part || '', names: names.split(',').map((x) => x.trim()), risky: b[0] === '!', press: b.replace(/^!/, ''), what }; });
const PAGE = { arena: 'Battle, Battle', quests: 'Battle, Quests', grind: 'Battle, Grind', trials: 'Battle, Trials', ascension: 'Battle, Ascension', ranks: 'Battle, Rankings', squad: 'Heroes, Squad', loadout: 'Heroes, Loadout', class: 'Heroes, Class', skills: 'Heroes, Skills', pets: 'Heroes, Pets', summon: 'Summon', explore: 'World, Explore', town: 'World, Town', online: 'World, Online', guild: 'World, Guild', home: 'World, My house', craft: 'World, Workshop', friends: 'World, Friends', shops: 'Shops', festival: 'Shops, Festival', topup: 'the Store at the top', wardrobe: 'Menu, Wardrobe', titles: 'Menu, Titles', photo: 'Menu, Photo', autopilot: 'Autopilot at the top', settings: 'Menu, Settings', menu: 'Menu at the top right', chat: 'the speech bubble', purse: 'your gold at the top', pages: 'the coloured buttons' };
export const where = (e) => PAGE[e.page] || 'Menu';

/* Switches: [setting, names, words when on, words when off]. "-": on means off, such as skipping a film. */
const SWITCH = [
  ['music', 'music|background music|song|songs|musika'], ['sound', 'sounds?|chimes?|sound effects?|sfx|audio'], ['damageNumbers', 'damage numbers?|damage text|damage'], ['effects', 'skill effects?|effects|skill animations?'], ['shake', 'shak(?:e|ing)|screen shake'], ['bubbles', 'speech bubbles?|bubbles'], ['weather', 'weather|rain|snow'], ['daylight', 'day and night|daylight|day night(?: cycle)?'], ['reducedMotion', 'reduced? motion|less motion|motion reduction'],
  ['chatShow', 'chat|global chat|chat button'], ['notices', 'notifications?|notifs?|messages?|pop ?ups?|toasts?|alerts?'], ['nPilot', 'autopilot (?:messages?|notifications?)|pilot messages?'], ['nFight', 'fight (?:messages?|notifications?)'], ['nPlayers', 'player (?:messages?|notifications?)'], ['nWorld', 'world (?:messages?|notifications?)|guild (?:messages?|notifications?)'], ['desk', 'desktop notifications?|outside notifications?|phone notifications?'],
  ['invites', 'squad invit(?:es?|ations?)|invit(?:es?|ations?)'], ['helpOut', 'help(?:ing)? squad mates'], ['autoEquip', 'auto ?equip|automatic equip'], ['keepSets', 'keep set pieces|set pieces'], ['-quickPull', 'summon(?:ing)? (?:film|animations?|cutscenes?|video)|pull animations?|gacha animations?'], ['quickPull', 'quick pull|fast summon|skip(?:ping)? (?:the )?(?:summon(?:ing)? )?(?:film|animations?|cutscenes?)'],
  ['hotkeys', 'keyboard shortcuts?|hot ?keys?|shortcuts?'], ['awake', 'keep(?:ing)? (?:the |my )?screen (?:on|awake)|screen awake'], ['webArt', 'web monsters|monsters from the web'], ['practice', 'practice|practi[cs]ing|self ?learning|self ?training'], ['muteHidden', 'quiet in the background|background mute'], ['blackInfo', 'progress on the black screen'], ['awayCard', 'welcome back report|away report|report when i come back'], ['autoBuy', 'auto ?buy'], ['autoQuest', 'auto ?claim'],
].map(([k, n]) => ({ k: k.replace('-', ''), not: k[0] === '-', re: new RegExp(`^(?:the |my |all |all the |in game )*(?:${n})$`) }));
const NAME = { music: 'Music', sound: 'Chimes', damageNumbers: 'Damage numbers', effects: 'Skill effects', shake: 'Shaking', bubbles: 'Speech bubbles', weather: 'Weather', daylight: 'Day and night', reducedMotion: 'Reduced motion', chatShow: 'The chat', notices: 'Messages', nPilot: 'My messages', nFight: 'Fight messages', nPlayers: 'Messages about players', nWorld: 'Messages about the world and guild', desk: 'Notices outside the game', invites: 'Squad invitations', helpOut: 'Helping squad mates', autoEquip: 'Auto-equip', keepSets: 'Keeping set pieces', quickPull: 'Skipping the summoning film', hotkeys: 'Keyboard shortcuts', awake: 'Keeping the screen on', webArt: 'Monsters from the web', practice: 'Practice', muteHidden: 'Quiet in the background', blackInfo: 'Progress on the black screen', awayCard: 'The report when you come back', autoBuy: 'Buying gear upgrades from the cart', autoQuest: 'Claiming contracts by itself' };
/* Choices: [names, setting, value, what to say]. */
const PICK = [
  [/^(?:the )?(?:ultra|highest|best|max)(?: (?:graphics|quality|settings|mode|picture quality))$|^ultra$|^(?:better|higher|raise|improve) (?:the )?(?:graphics|quality|picture quality)$/, 'quality', 'ultra', 'Picture quality: Ultra.'], [/^(?:the )?(?:high|normal|medium|default) (?:graphics|quality|picture quality)$/, 'quality', 'high', 'Picture quality: High.'], [/^(?:the )?(?:low ?end|low|lowest)(?: (?:graphics|quality|mode|settings|picture quality))$|^(?:fix (?:the )?lag|less lag|reduce lag|lag|low end|its lagging|lower (?:the )?(?:graphics|quality|picture quality|settings)|(?:graphics|quality) (?:down|lower)|the game (?:is lagging|lags)|make (?:it|the game) (?:faster|smoother))$/, 'quality', 'low', 'Picture quality: Low end. If it is still slow, say \u201cpure performance\u201d.'], [/^(?:pure )?performance(?: mode)?$|^potato(?: mode| graphics)?$/, 'quality', 'bare', 'Pure performance: still pictures, and numbers once a second.'],
  [/^(?:make (?:the )?)?(?:bigger|larger|large|big) (?:text|font|letters)$|^(?:make (?:the )?)?(?:text|font|letters) (?:bigger|larger)$/, 'textSize', '+', ''], [/^(?:make (?:the )?)?(?:smaller|small) (?:text|font|letters)$|^(?:make (?:the )?)?(?:text|font|letters) smaller$/, 'textSize', '-', ''], [/^normal (?:text|font|text size)$/, 'textSize', 'normal', 'Text size: Normal.'],
  [/^scientific (?:numbers|notation)$/, 'notation', 'scientific', 'Numbers look like 1.23e6 now.'], [/^(?:normal|short) (?:numbers|notation)$/, 'notation', 'suffix', 'Numbers look like 1.23M now.'], [/^(?:show |see )?only (?:show )?(?:me|my character|my hero)(?: on the stairs)?$|^hide (?:the )?(?:other|others|everyone|everybody|people|other players)$/, 'people', 'me', 'Only you are shown on the stairs.'], [/^show (?:everyone|everybody|all people|all players|others)$/, 'people', 'all', 'Everybody is shown on the stairs.'], [/^only (?:show )?my squad$/, 'people', 'squad', 'Your squad and pet are shown.'], [/^hide (?:all )?(?:the )?titles$/, 'plates', 'off', 'No titles above heads any more. You still wear them.'], [/^show (?:all )?(?:the )?titles above heads$/, 'plates', 'all', 'All titles show again.'], [/^only (?:show )?my titles?$/, 'plates', 'mine', 'Only your own titles show.'],
];
const SIZES = ['small', 'normal', 'large', 'huge'], POLITE = /^(?:(?:please|pls|hey|ok|okay|can you|could you|will you|i want to|i want you to|i need to|lets|let me|help me(?: to)?|paki|now|just|wick)\s+)+/, TAIL = /(?:\s+(?:please|pls|now|for me|page|tab|screen|button|po|na|naman))+$/;
const OPEN = /^(?:open(?: up)?|show(?: me)?|go(?: back)? to|take me to|bring me to|bring up|navigate to|view|see|check|look at|visit|display|switch to|buksan(?: mo)?(?: ang| yung)?|punta(?:han)?(?: (?:ka|tayo|mo))?(?: sa| ang)?|dalhin mo ako sa|tingnan(?: mo)?(?: ang| yung)?|patingin(?: ng)?)\s+/, PRESS = /^(?:press|click(?: on)?|tap(?: on)?|hit|push|use|pindutin(?: mo)?(?: ang| yung)?|i ?click(?: mo)?(?: ang| yung)?)\s+/, WHERE = /^(?:where (?:is|are|can i (?:find|see|change|open|do|get to)|do i (?:find|see|change|open|go to|go for))|wheres|how (?:do|can) i (?:open|find|get to|see|change|go to|use|access)|nasaan(?: ang| yung)?|saan(?: ang| yung| ko makikita ang)?|paano (?:buksan|makita)(?: ang| yung)?)\s+/, WHAT = /^(?:what (?:does|do|is|are)|whats|explain|ano(?: ang| yung| ba ang)?|what happens (?:if|when) i (?:press|click|tap|use))\s+/;
const trim = (t) => t.replace(/^(?:(?:the|my|our|a|an|this|to|ang|yung)\s+)+/, '').trim(), NAMES = new Map(); for (const e of LIST) for (const n of e.names) if (!NAMES.has(n)) NAMES.set(n, e);
/** The entry for some words: exactly, without small words, or with one typing mistake. */
export function find(words) { const x = words.replace(TAIL, '').trim(); for (const y of [x, trim(x), words, trim(words), `my ${trim(x)}`, `${trim(x)} page`]) if (NAMES.has(y)) return NAMES.get(y); const z = trim(x); if (z.length < 6) return null; for (const [n, e] of NAMES) if (Math.abs(n.length - z.length) < 2 && n[0] === z[0] && one(n, z)) return e; return null; }
const one = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; const x = a.length - i - j, y = b.length - i - j; return x <= 1 && y <= 1 || (x === 2 && y === 2 && a[i] === b[i + 1] && a[i + 1] === b[i]); };
const LEAVE = new Set(['fishing', 'mining', 'garden', 'tavern', 'hot spring', 'stairs', 'harbor', 'mine', 'farm']), cap = (t) => t[0].toUpperCase() + t.slice(1);
const go = (e) => ({ page: e.page, part: e.part, ...(e.press ? { press: e.press } : {}), ...(e.risky ? { point: true } : {}) });

/** What the player wants with a page, a button or a switch: { t, screen, set } or null when the sentence is about something else. */
export function hear(s, text) {
  const t0 = plain(text).replace(/^(?:paki ?)?(?:patayin|i ?off|itigil|ihinto|alisin|tanggalin)(?: mo)?(?: na)?(?: ang| yung)? /, 'turn off ').replace(/^(?:paki ?)?(?:i ?on|buhayin|paandarin)(?: mo)?(?: na)?(?: ang| yung)? /, 'turn on '), t = t0.replace(POLITE, '').trim(), short = t.replace(TAIL, '').trim(); if (!t || t.split(' ').length > 11 || /\b(?:when|if|then|until|unless|every|before|after|floor|for \d+|\d+ (?:minutes?|hours?|mins?))\b/.test(t)) return null; let m;
  /* Switches and choices */
  if (/^(?:mute|be quiet|silence|quiet|tahimik|mute (?:the game|everything|all|it))$/.test(short)) return { t: 'Quiet now. Music and chimes are off.', set: { music: false, sound: false } }; if (/^(?:unmute|unmute (?:the game|everything|it)|sound on)$/.test(short)) return { t: 'Music and chimes are on.', set: { music: true, sound: true } };
  const onOff = /^(?:turn|switch|put) (on|off) (.+)$/.exec(short) || ((m = /^(?:turn|switch|put) (.+) (on|off)$/.exec(short)) && [0, m[2], m[1]]) || ((m = /^(enable|activate|start|play|show|unhide|disable|deactivate|stop|hide|remove|no|no more|mute|skip) (.+)$/.exec(short)) && [0, /^(?:enable|activate|start|play|show|unhide)$/.test(m[1]) ? 'on' : 'off', m[2]]) || ((m = /^(.+) (on|off)$/.exec(short)) && [0, m[2], m[1]]);
  if (onOff) { const w = SWITCH.find((x) => x.re.test(onOff[2])), on = onOff[1] === 'on'; if (w?.k === 'desk' && on) return { t: 'Your browser has to ask you for that one. Tick it here, under Settings, Messages.', screen: { page: 'settings', part: 'notes' } }; if (w && !(w.k === 'chatShow' && /^(?:show|start|play) /.test(short))) { const v = w.not ? !on : on; return { t: `${NAME[w.k]}: ${v ? 'on' : 'off'}.`, set: { [w.k]: v } }; } }
  const bare = short.replace(/^(?:set|change|switch|turn|put|use|make)(?: (?:it|the|my|to|on|graphics|quality|picture quality|text|numbers|settings))* (?=\S)/, ''); for (const [re, k, v, say] of PICK) if (re.test(short) || re.test(bare)) { if (k === 'textSize' && (v === '+' || v === '-')) { const i = SIZES.indexOf(s.settings.textSize), j = Math.max(0, Math.min(3, i + (v === '+' ? 1 : -1))); return { t: i === j ? `The text is as ${v === '+' ? 'large' : 'small'} as it gets.` : `Text size: ${['Small', 'Normal', 'Large', 'Very large'][j]}.`, set: { textSize: SIZES[j] } }; } return { t: say, set: { [k]: v } }; }
  if (/^(?:pause|pause (?:the )?game|pause it|i ?pause)$/.test(short)) return { t: 'Paused. Say \u201cunpause\u201d to go on.', pause: true }; if (/^(?:unpause|resume (?:the )?game|unpause (?:the )?game|un pause)$/.test(short)) return { t: 'On we go.', pause: false };
  if (/^(?:close|hide) (?:this|the pages?|pages|the panel|panel|everything|the menu)$/.test(short)) return { t: 'All pages are out of the way.', screen: { page: 'hide' } };
  /* Where, what, open, press */
  if ((m = WHERE.exec(t))) { const e = find(t.slice(m[0].length)) || find(t.replace(/^(?:where|how) (?:can|do) i /, '')); return e ? { t: `${cap(e.press || e.names[0])} is under ${where(e)}. ${e.what}`, c: [[e.press && !e.risky ? `Do it: ${e.press}` : 'Take me there', 'screen', { at: e.names[0] }]] } : null; }
  if ((m = WHAT.exec(t)) && /\b(?:button|page|tab|switch|do|if|when)\b/.test(t)) { const e = find(t.slice(m[0].length).replace(/ (?:do|does|mean)$/, '').replace(TAIL, '')); return e ? { t: `${cap(e.press || e.names[0])}: ${e.what} You find it under ${where(e)}.${e.risky ? ' I leave that one for you to press.' : ''}`, c: [['Take me there', 'screen', { at: e.names[0] }]] } : null; }
  const has = (x) => NAMES.get(x) || NAMES.get(trim(x)), op = OPEN.exec(t), pr = !op && PRESS.exec(t), rest = op ? t.slice(op[0].length) : pr ? t.slice(pr[0].length) : t, last = trim(rest.replace(TAIL, ''));
  if (LEAVE.has(last)) return null; const whole = has(t) || has(short); if (whole && (!ORDERLY.has(trim(short)) || t !== short && /(?:page|tab|screen|button)$/.test(t))) return act(whole);
  if (!op && !pr) return null; const e = find(rest);
  if (!e) return pr && (/\bbutton$/.test(t) || /^(?:press|click|tap|pindutin|i ?click)/.test(t)) && last ? { t: `I look for \u201c${last}\u201d on the screen and show it to you.`, screen: { page: '', press: last, point: true } } : null;
  return act(op && e.press && !e.risky && !OPENS.test(e.press) ? { ...e, press: '' } : e);
}
const ORDERLY = new Set(['arena', 'tower', 'trade', 'party', 'summon', 'cook', 'map', 'title', 'materials', 'stash', 'breed', 'war', 'climb the tower', 'fight the tower', 'duels', 'breeding', 'fortune', 'draw a fortune']);
const OPENS = /^(?:My house|Guild house|Visit houses|Town Square|Night Market|Hill Shrine|Rates and rules|Sell something|Start an auction|My bids|Change name|Black screen|Pop out|Taskbar mode|Codes|Wiki|Story)$/;
const act = (e) => ({ t: e.risky ? `Here it is, under ${where(e)}. ${e.what} I leave that one for you to press.` : e.press ? `I press \u201c${e.press}\u201d for you. ${e.what}` : `${cap(e.names[0])}, under ${where(e)}. ${e.what}`, screen: go(e) });
/** One sentence can hold several: "turn off music and weather", "open the market and the auction house". */
export function hearAll(s, text) {
  const one = hear(s, text); if (one) return one; const parts = String(text).split(/\s*(?:,|;|&|\band then\b|\bthen\b|\band\b|\btapos\b|\bat\b)\s*/i).filter(Boolean); if (parts.length < 2 || parts.length > 6) return null; let verb = ''; const out = [];
  for (const p of parts) { const v = /^(?:please |pls |can you )*(turn on|turn off|switch on|switch off|enable|disable|open|show(?: me)?|hide|stop|mute|press|click|tap)\b/i.exec(p), x = hear(s, p) || (verb && !v ? hear(s, `${verb} ${p}`) : null); if (!x || x.c || x.pause !== undefined) return null; if (v) verb = v[1]; out.push(x); }
  const sets = Object.assign({}, ...out.map((x) => x.set || {})), screens = out.map((x) => x.screen).filter(Boolean); if (screens.length > 1 && screens.some((x) => x.point)) return null; return { t: out.map((x) => x.t).join(' '), ...(Object.keys(sets).length ? { set: sets } : {}), ...(screens.length ? { screen: screens.length > 1 ? screens : screens[0] } : {}) };
}
export const byName = (q) => { const e = NAMES.get(q); return e ? act(e) : null; };
export const count = () => ({ things: LIST.length, names: NAMES.size, switches: SWITCH.length });
/** "Open the gate": an opening order for something that is not in the game. */
export function unknown(text) { const t = plain(text).replace(POLITE, '').trim(), m = /^(?:open|buksan(?: mo)?(?: ang| yung)?|go to|take me to|punta(?:han)?(?: sa)?)\s+(.+)$/.exec(t), x = m && trim(m[1].replace(TAIL, '')); return x && x.split(' ').length < 4 && !/\d/.test(x) ? { t: `I know no place, page or button called \u201c${x}\u201d. Say \u201copen explore\u201d to see every place, or ask \u201cwhere is ...?\u201d.`, c: [['Every place', 'screen', { at: 'explore' }], ['What can you do?', 'help', {}]] } : null; }
