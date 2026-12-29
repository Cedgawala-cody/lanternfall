/* library.js - extra pictures the game collects from the internet while you play.

   Only libraries whose licence allows free reuse belong here. This one is the
   Dungeon Crawl Stone Soup tile set (export of November 2015), which its artists
   released into the public domain under CC0:
     https://github.com/crawl/tiles
     https://creativecommons.org/publicdomain/zero/1.0/
   The list was picked by hand, and the address is pinned to one exact version, so
   the pictures can never change or be swapped for something else.
   To add another CC0 pack: add an entry to PACKS with the same fields. */
export const PACKS = [{
  id: 'dcss',
  title: 'Dungeon Crawl Stone Soup tiles',
  licence: 'CC0 1.0 (public domain)',
  home: 'https://github.com/crawl/tiles',
  base: 'https://raw.githubusercontent.com/crawl/tiles/a6ea1655db5c044829d9eea19a232fa6fcac87b0/releases/Nov-2015/',
  /* [file under mon/, name shown in the game]. They appear as wandering enemies. */
  monsters: [
    ['abyss/apocalypse_crab', 'Apocalypse Crab'], ['amorphous/jelly', 'Cave Jelly'], ['animals/adder', 'Adder'],
    ['animals/alligator_snapping_turtle', 'Alligator Snapping Turtle'], ['animals/anaconda', 'Anaconda'], ['animals/basilisk', 'Basilisk'],
    ['animals/bat', 'Bat'], ['animals/black_bear', 'Black Bear'], ['animals/blink_frog', 'Blink Frog'], ['animals/boulder_beetle', 'Boulder Beetle'],
    ['animals/brain_worm', 'Brain Worm'], ['animals/butterfly', 'Butterfly'], ['animals/butterfly1', 'Butterfly'],
    ['animals/butterfly10', 'Butterfly'], ['animals/butterfly3', 'Butterfly'], ['animals/catoblepas', 'Catoblepas'],
    ['animals/caustic_shrike', 'Caustic Shrike'], ['animals/elephant', 'Elephant'], ['animals/elephant_demonic', 'Demonic Elephant'],
    ['animals/elephant_dire', 'Dire Elephant'], ['animals/elephant_slug', 'Elephant Slug'], ['animals/emperor_scorpion', 'Emperor Scorpion'],
    ['animals/fire_bat', 'Fire Bat'], ['animals/fire_crab', 'Fire Crab'], ['animals/ghost_moth', 'Ghost Moth'],
    ['animals/giant_cockroach', 'Giant Cockroach'], ['animals/giant_frog', 'Giant Frog'], ['animals/giant_leech', 'Giant Leech'],
    ['animals/hell_hound', 'Hell Hound'], ['animals/hog', 'Hog'], ['animals/hound', 'Hound'], ['animals/ice_beast', 'Ice Beast'],
    ['animals/iguana', 'Iguana'], ['animals/jackal', 'Jackal'], ['animals/jumping_spider', 'Jumping Spider'], ['animals/killer_bee', 'Killer Bee'],
    ['animals/mana_viper', 'Mana Viper'], ['animals/moth_of_wrath', 'Moth of Wrath'], ['animals/orb_spider', 'Orb Spider'],
    ['animals/polar_bear', 'Polar Bear'], ['animals/queen_ant', 'Queen Ant'], ['animals/queen_bee', 'Queen Bee'], ['animals/raiju', 'Raiju'],
    ['animals/red_wasp', 'Red Wasp'], ['animals/redback', 'Redback Spider'], ['animals/sea_snake', 'Sea Snake'],
    ['animals/shock_serpent', 'Shock Serpent'], ['animals/snapping_turtle', 'Snapping Turtle'], ['animals/spider', 'Spider'],
    ['animals/spiny_frog', 'Spiny Frog'], ['animals/tarantella', 'Tarantella'], ['animals/vampire_mosquito', 'Vampire Mosquito'],
    ['animals/water_moccasin', 'Water Moccasin'], ['animals/wolf', 'Wolf'], ['animals/wolf_spider', 'Wolf Spider'], ['animals/worm', 'Worm'],
    ['animals/yak', 'Yak'], ['animals/yellow_wasp', 'Yellow Wasp'], ['anubis_guard', 'Anubis Guard'], ['aquatic/kraken_head', 'Kraken Head'],
    ['aquatic/lava_snake', 'Lava Snake'], ['aquatic/swamp_worm', 'Swamp Worm'], ['demons/chaos_spawn1', 'Chaos Spawn'],
    ['demons/chaos_spawn2', 'Chaos Spawn'], ['demons/chaos_spawn4', 'Chaos Spawn'], ['demons/chaos_spawn5', 'Chaos Spawn'],
    ['demons/demonic_crawler', 'Demonic Crawler'], ['demons/efreet', 'Efreet'], ['demons/green_death', 'Green Death'],
    ['demons/hell_beast', 'Hell Beast'], ['demons/hell_sentinel', 'Hell Sentinel'], ['demons/ice_devil', 'Ice Devil'],
    ['demons/lorocyproca', 'Lorocyproca'], ['demons/orange_demon', 'Orange Fiend'], ['demons/red_devil', 'Red Devil'],
    ['demons/shadow_fiend', 'Shadow Fiend'], ['demons/smoke_demon', 'Smoke Demon'], ['demons/ufetubus', 'Ufetubus'], ['demons/ynoxinul', 'Ynoxinul'],
    ['draco/draco-base-black', 'Black Drakeling'], ['draco/draco-base-green', 'Green Drakeling'], ['draco/draco-base-pale', 'Pale Drakeling'],
    ['draco/draco-base-red', 'Red Drakeling'], ['draco/draco-base-yellow', 'Yellow Drakeling'], ['dragons/ice_dragon', 'Ice Dragon'],
    ['dragons/quicksilver_dragon', 'Quicksilver Dragon'], ['dragons/shadow_dragon', 'Shadow Dragon'], ['dragons/storm_dragon', 'Storm Dragon'],
    ['dragons/swamp_dragon', 'Swamp Dragon'], ['dragons/wyvern', 'Wyvern'], ['eyes/eye_of_devastation', 'Eye of Devastation'],
    ['eyes/eye_of_draining', 'Eye of Draining'], ['eyes/shining_eye', 'Shining Eye'], ['fire_giant', 'Fire Giant'], ['frost_giant', 'Frost Giant'],
    ['fungi_plants/deathcap', 'Deathcap'], ['fungi_plants/plant_demonic', 'Demonic Plant'], ['fungi_plants/thorn_hunter', 'Thorn Hunter'],
    ['fungi_plants/treant', 'Treant'], ['fungi_plants/wandering_mushroom', 'Wandering Mushroom'], ['gnoll', 'Gnoll'],
    ['gnoll_sergeant', 'Gnoll Sergeant'], ['gnoll_shaman', 'Gnoll Shaman'], ['goblin', 'Goblin'], ['guardian_serpent', 'Guardian Serpent'],
    ['harpy', 'Harpy'], ['hippogriff', 'Hippogriff'], ['holy/apis', 'Golden Ox'], ['iron_troll', 'Iron Troll'], ['juggernaut', 'Juggernaut'],
    ['manticore', 'Manticore'], ['mutant_beast', 'Mutant Beast'], ['nonliving/air_elemental', 'Air Elemental'],
    ['nonliving/crystal_guardian', 'Crystal Guardian'], ['nonliving/earth_elemental', 'Earth Elemental'],
    ['nonliving/electric_golem', 'Electric Golem'], ['nonliving/fire_elemental', 'Fire Elemental'], ['nonliving/flesh_golem', 'Flesh Golem'],
    ['nonliving/guardian_golem', 'Guardian Golem'], ['nonliving/iron_golem', 'Iron Golem'], ['nonliving/ushabti', 'Ushabti'], ['orc', 'Orc'],
    ['orc_high_priest', 'Orc High Priest'], ['orc_knight', 'Orc Knight'], ['orc_priest', 'Orc Priest'], ['orc_sorcerer', 'Orc Sorcerer'],
    ['orc_warrior', 'Orc Warrior'], ['orc_wizard', 'Orc Wizard'], ['panlord/pandemonium_lord', 'Pandemonium Lord'], ['salamander', 'Salamander'],
    ['sphinx', 'Sphinx'], ['spriggan/spriggan_rider', 'Spriggan Rider'], ['stone_giant', 'Stone Giant'], ['tengu', 'Tengu'],
    ['tengu_conjurer', 'Tengu Conjurer'], ['tengu_reaver', 'Tengu Reaver'], ['tengu_warrior', 'Tengu Warrior'], ['undead/bone_dragon', 'Bone Dragon'],
    ['undead/eidolon', 'Eidolon'], ['undead/flayed_ghost', 'Flayed Ghost'], ['undead/flying_skull', 'Flying Skull'], ['undead/ghost', 'Ghost'],
    ['undead/jiangshi', 'Jiangshi'], ['undead/lich', 'Lich'], ['undead/lost_soul', 'Lost Soul'], ['undead/simulacra/simulacrum_ant', 'Rime Ant'],
    ['undead/simulacra/simulacrum_centaur', 'Rime Centaur'], ['undead/simulacra/simulacrum_snake', 'Rime Snake'],
    ['undead/skeletons/skeleton_bat', 'Bone Bat'], ['undead/skeletons/skeleton_dragon', 'Bone Dragon'],
    ['undead/skeletons/skeleton_humanoid_large', 'Bone Giant'], ['undead/skeletons/skeleton_hydra2', 'Bone Hydra'],
    ['undead/skeletons/skeleton_quadruped_large', 'Bone Beast'], ['undead/skeletons/skeleton_snake', 'Bone Snake'],
    ['undead/spectrals/spectral_bat', 'Spectral Bat'], ['undead/spectrals/spectral_centaur', 'Spectral Centaur'],
    ['undead/spectrals/spectral_hydra2', 'Spectral Hydra'], ['undead/spectrals/spectral_naga', 'Spectral Naga'],
    ['undead/zombies/zombie_crab', 'Rotting Crab'], ['undead/zombies/zombie_lizard', 'Rotting Lizard'],
    ['undead/zombies/zombie_octopode', 'Rotting Octopus'], ['unique/gastronok', 'Learned Slug'],
  ],
}];
export const LIBRARY = {
  wandererChance: 0.35, wandererElite: 0.85,   // share of ordinary enemies and elites that come from the library
  burst: 24, burstEvery: 400,                  // the first few arrive quickly (ms between downloads)
  every: 5000, retry: 180000,                  // then one every few seconds; wait this long after a failed download
};
