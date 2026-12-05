/**
 * Pixel-art monster sprite & Boss portrait registry using existing assets in `public/`.
 * - Regular monsters map to `public/sprites/monsters/*.png` (and `public/sprites/tokens/*.png`).
 * - Boss & Mini-Boss characters keep their own dedicated dark-fantasy portraits in `public/portraits/npcs/*.jpg`.
 */

export const MONSTER_SPRITE_BY_SLUG: Record<string, string> = {
  "adult-black-dragon": "/sprites/monsters/adult-black-dragon.png",
  "young-red-dragon": "/sprites/monsters/young-red-dragon.png",
  kobold: "/sprites/monsters/kobold.png",
  basilisk: "/sprites/monsters/basilisk.png",
  "giant-spider": "/sprites/monsters/giant-spider.png",
  goblin: "/sprites/monsters/goblin.png",
  hobgoblin: "/sprites/monsters/hobgoblin.png",
  lich: "/sprites/monsters/lich.png",
  "tough-warrior": "/sprites/monsters/tough-warrior.png",
  ogre: "/sprites/monsters/ogre.png",
  skeleton: "/sprites/monsters/skeleton.png",
  wolf: "/sprites/monsters/wolf.png",
  wraith: "/sprites/monsters/wraith.png",
  // Bonus homebrew / SRD monster sprites
  demon: "/sprites/monsters/demon.png",
  jinn: "/sprites/monsters/jinn.png",
  djinn: "/sprites/monsters/jinn.png",
  medusa: "/sprites/monsters/medusa.png",
  slime: "/sprites/monsters/slime.png",
  hydra: "/sprites/monsters/hydra.png",
  "mind-flayer": "/sprites/monsters/mind-flayer.png",
  "giant-wasp": "/sprites/monsters/giant-wasp.png",
  "giant-serpent": "/sprites/monsters/giant-serpent.png",
  bandit: "/sprites/monsters/tough-warrior.png",
  "bandit-captain": "/sprites/monsters/tough-warrior.png",
  guard: "/sprites/monsters/tough-warrior.png",
  cultist: "/sprites/monsters/lich.png",
  zombie: "/sprites/monsters/wraith.png",
  ghoul: "/sprites/monsters/wraith.png",
  specter: "/sprites/monsters/wraith.png",
  orc: "/sprites/monsters/hobgoblin.png",
  bugbear: "/sprites/monsters/hobgoblin.png",
  "dire-wolf": "/sprites/monsters/wolf.png",
  "giant-rat": "/sprites/monsters/wolf.png",
  // v1.5.0 Newly integrated mob & boss sprites
  gargoyle: "/sprites/monsters/gargoyle.png",
  "living-armor": "/sprites/monsters/living-armor.png",
  "animated-armor": "/sprites/monsters/living-armor.png",
  mimic: "/sprites/monsters/mimic.png",
  owlbear: "/sprites/monsters/owlbear.png",
  cyclops: "/sprites/monsters/cyclops.png",
  "hill-giant": "/sprites/monsters/cyclops.png",
  "flame-skull": "/sprites/monsters/flame-skull.png",
  "swamp-hag": "/sprites/monsters/swamp-hag.png",
  "moss-golem": "/sprites/monsters/moss-golem.png",
  troll: "/sprites/monsters/moss-golem.png",
  "bat-swarm": "/sprites/monsters/bat-swarm.png",
  "bone-hound": "/sprites/monsters/bone-hound.png",
  lizardfolk: "/sprites/monsters/lizardfolk.png",
  "ash-hound": "/sprites/monsters/ash-hound.png",
  "goblin-bomber": "/sprites/monsters/goblin-bomber.png",
  yeti: "/sprites/monsters/yeti.png",
  "slime-blue": "/sprites/monsters/slime-blue.png",
  "slime-green": "/sprites/monsters/slime-green.png",
  "slime-red": "/sprites/monsters/slime-red.png",
  "demon-warlord": "/sprites/monsters/demon-warlord.png",
  "demon-knight": "/sprites/monsters/demon-knight.png",
  "demon-assassin": "/sprites/monsters/demon-assassin.png",
  "demon-overlord": "/sprites/monsters/demon-overlord.png",
  vampire: "/sprites/monsters/demon-assassin.png",
  "mythic-colossus": "/sprites/monsters/mythic-colossus.png",
  "mythic-chimera": "/sprites/monsters/mythic-chimera.png",
  "mythic-leviathan": "/sprites/monsters/mythic-leviathan.png",
  "mythic-valkyrie": "/sprites/monsters/mythic-valkyrie.png",
};

/**
 * Dedicated Boss / Mini-Boss portraits (NEVER replaced with generic monster sprites).
 */
const BOSS_PORTRAIT_MATCHERS: readonly [RegExp, string][] = [
  [/sir aldren|ksatria hampa/i, "/portraits/npcs/sir-aldren.jpg"],
  [/malrik|pendeta kabut/i, "/portraits/npcs/malrik.jpg"],
  [/ignisrax/i, "/portraits/npcs/ignisrax.jpg"],
  [/vexen/i, "/portraits/npcs/vexen.jpg"],
  [/kapten tenggelam|kapten vane|\bvane\b/i, "/portraits/npcs/kapten-vane.jpg"],
  [/salamander api/i, "/portraits/npcs/salamander.jpg"],
];

const SPECIAL_NPC_OR_OBJECT_MATCHERS: readonly [RegExp, string][] = [
  [/lentera arwah/i, "/items/lentera-arwah.jpg"],
  [/kepala desa mira|\bmira\b/i, "/portraits/npcs/mira.jpg"],
  [/\bgaran\b/i, "/portraits/npcs/garan.jpg"],
  [/kapten.*bram|\bbram\b/i, "/portraits/npcs/kapten-bram.jpg"],
  [/elowen/i, "/portraits/npcs/tabib-elowen.jpg"],
  [/\braka\b/i, "/portraits/npcs/raka.jpg"],
  [/thorgar/i, "/portraits/npcs/raja-thorgar.jpg"],
  [/borin/i, "/portraits/npcs/empu-borin.jpg"],
  [/valka/i, "/portraits/npcs/putri-valka.jpg"],
];

const NAME_MATCHERS: readonly [RegExp, string][] = [
  [/\byoung\b.*\bdragon\b|\bred dragon\b/i, "/sprites/monsters/young-red-dragon.png"],
  [/\bblack dragon\b|\bdragon\b|\bnaga\b/i, "/sprites/monsters/adult-black-dragon.png"],
  [/\bhobgoblin\b|\borc\b|\bbugbear\b/i, "/sprites/monsters/hobgoblin.png"],
  [/\bgoblin\b/i, "/sprites/monsters/goblin.png"],
  [/\bkobold\b|\blizardfolk\b/i, "/sprites/monsters/kobold.png"],
  [/\bbasilisk\b/i, "/sprites/monsters/basilisk.png"],
  [/\bspider\b|\blaba-laba\b/i, "/sprites/monsters/giant-spider.png"],
  [/\blich\b|\bkultis\b|\bcultist\b|\bacolyte\b|\bnecromancer\b|\bpenyihir\b/i, "/sprites/monsters/lich.png"],
  [/\bskeleton\b|\btengkorak\b|\bkerangka\b/i, "/sprites/monsters/skeleton.png"],
  [/\bwraith\b|\bspecter\b|\bbanshee\b|\bzombie\b|\bghoul\b|\barwah\b/i, "/sprites/monsters/wraith.png"],
  [/\bdemon lord\b|demon overlord|demon warlord/i, "/sprites/monsters/demon-overlord.png"],
  [/\bdemon knight\b/i, "/sprites/monsters/demon-knight.png"],
  [/\bdemon assassin\b/i, "/sprites/monsters/demon-assassin.png"],
  [/\bdemon\b|\bfiend\b|\bdevil\b|\biblis\b|\bmagmin\b|\bimp\b/i, "/sprites/monsters/demon.png"],
  [/\bdjinn\b|\bjinn\b|\befreet\b|\belemental\b/i, "/sprites/monsters/jinn.png"],
  [/\bogre\b|\btroll\b|\bgiant\b/i, "/sprites/monsters/ogre.png"],
  [/\bwolf\b|\bserigala\b|\bdire wolf\b|\btikus\b|\brat\b/i, "/sprites/monsters/wolf.png"],
  [/\bmedusa\b|\bgorgon\b/i, "/sprites/monsters/medusa.png"],
  [/\bslime\b|\booze\b|\bjelly\b|\bgelatinous\b/i, "/sprites/monsters/slime.png"],
  [/\bhydra\b/i, "/sprites/monsters/hydra.png"],
  [/\bmind flayer\b|\billithid\b/i, "/sprites/monsters/mind-flayer.png"],
  [/\bwasp\b|\btawon\b/i, "/sprites/monsters/giant-wasp.png"],
  [/\bcobra\b|\bserpent\b|\bsnake\b|\bular\b/i, "/sprites/monsters/giant-serpent.png"],
  [/\bmimic\b|peti.*jebak/i, "/sprites/monsters/mimic.png"],
  [/\bgargoyle\b|patung batu/i, "/sprites/monsters/gargoyle.png"],
  [/\bowlbear\b/i, "/sprites/monsters/owlbear.png"],
  [/\bcyclops\b|raksasa bermata satu/i, "/sprites/monsters/cyclops.png"],
  [/\bflameskull\b|flame skull|tengkorak api/i, "/sprites/monsters/flame-skull.png"],
  [/\bhag\b|nenek sihir rawa/i, "/sprites/monsters/swamp-hag.png"],
  [/\bgolem\b|living armor|animated armor|zirah hidup/i, "/sprites/monsters/living-armor.png"],
  [/\blizardfolk\b/i, "/sprites/monsters/lizardfolk.png"],
  [/\byeti\b/i, "/sprites/monsters/yeti.png"],
  [/\bbat\b|kelelawar/i, "/sprites/monsters/bat-swarm.png"],
  [/\bchimera\b/i, "/sprites/monsters/mythic-chimera.png"],
  [/\bleviathan\b/i, "/sprites/monsters/mythic-leviathan.png"],
  [/\bcolossus\b/i, "/sprites/monsters/mythic-colossus.png"],
  [/\bvalkyrie\b/i, "/sprites/monsters/mythic-valkyrie.png"],
  [/\bmercenary\b|\btough\b|\bknight\b|\bksatria\b|\bpreman\b|\bbandit\b|\bpengintai\b|\bpenjaga\b|\bguard\b/i, "/sprites/monsters/tough-warrior.png"],
];

export const MONSTER_SPRITE_GALLERY: { label: string; url: string; category: "monster" | "token" | "boss" }[] = [
  // Regular monster pixel-art assets from public/sprites/monsters/
  { label: "Goblin", url: "/sprites/monsters/goblin.png", category: "monster" },
  { label: "Hobgoblin", url: "/sprites/monsters/hobgoblin.png", category: "monster" },
  { label: "Kobold", url: "/sprites/monsters/kobold.png", category: "monster" },
  { label: "Kerangka (Skeleton)", url: "/sprites/monsters/skeleton.png", category: "monster" },
  { label: "Arwah / Wraith", url: "/sprites/monsters/wraith.png", category: "monster" },
  { label: "Prajurit / Preman", url: "/sprites/monsters/tough-warrior.png", category: "monster" },
  { label: "Serigala / Binatang", url: "/sprites/monsters/wolf.png", category: "monster" },
  { label: "Laba-laba Raksasa", url: "/sprites/monsters/giant-spider.png", category: "monster" },
  { label: "Ogre", url: "/sprites/monsters/ogre.png", category: "monster" },
  { label: "Slime / Ooze", url: "/sprites/monsters/slime.png", category: "monster" },
  { label: "Lich / Kultis", url: "/sprites/monsters/lich.png", category: "monster" },
  { label: "Demon / Magmin", url: "/sprites/monsters/demon.png", category: "monster" },
  { label: "Basilisk", url: "/sprites/monsters/basilisk.png", category: "monster" },
  { label: "Medusa", url: "/sprites/monsters/medusa.png", category: "monster" },
  { label: "Mind Flayer", url: "/sprites/monsters/mind-flayer.png", category: "monster" },
  { label: "Hydra", url: "/sprites/monsters/hydra.png", category: "monster" },
  { label: "Jinn / Elemental", url: "/sprites/monsters/jinn.png", category: "monster" },
  { label: "Ular Raksasa", url: "/sprites/monsters/giant-serpent.png", category: "monster" },
  { label: "Tawon Raksasa", url: "/sprites/monsters/giant-wasp.png", category: "monster" },
  { label: "Young Red Dragon", url: "/sprites/monsters/young-red-dragon.png", category: "monster" },
  { label: "Adult Black Dragon", url: "/sprites/monsters/adult-black-dragon.png", category: "monster" },
  // v1.5.0 Newly Integrated Mob & Mythic Boss Sprites
  { label: "Gargoyle", url: "/sprites/monsters/gargoyle.png", category: "monster" },
  { label: "Living Armor", url: "/sprites/monsters/living-armor.png", category: "monster" },
  { label: "Mimic (Peti Jebakan)", url: "/sprites/monsters/mimic.png", category: "monster" },
  { label: "Owlbear", url: "/sprites/monsters/owlbear.png", category: "monster" },
  { label: "Cyclops / Giant", url: "/sprites/monsters/cyclops.png", category: "monster" },
  { label: "Flame Skull", url: "/sprites/monsters/flame-skull.png", category: "monster" },
  { label: "Swamp Hag", url: "/sprites/monsters/swamp-hag.png", category: "monster" },
  { label: "Moss Golem / Troll", url: "/sprites/monsters/moss-golem.png", category: "monster" },
  { label: "Bat Swarm", url: "/sprites/monsters/bat-swarm.png", category: "monster" },
  { label: "Bone Hound", url: "/sprites/monsters/bone-hound.png", category: "monster" },
  { label: "Lizardfolk", url: "/sprites/monsters/lizardfolk.png", category: "monster" },
  { label: "Ash Hound", url: "/sprites/monsters/ash-hound.png", category: "monster" },
  { label: "Goblin Bomber", url: "/sprites/monsters/goblin-bomber.png", category: "monster" },
  { label: "Yeti", url: "/sprites/monsters/yeti.png", category: "monster" },
  { label: "Slime Biru", url: "/sprites/monsters/slime-blue.png", category: "monster" },
  { label: "Slime Hijau", url: "/sprites/monsters/slime-green.png", category: "monster" },
  { label: "Slime Merah", url: "/sprites/monsters/slime-red.png", category: "monster" },
  { label: "BOSS: Demon Warlord", url: "/sprites/monsters/demon-warlord.png", category: "boss" },
  { label: "BOSS: Demon Knight", url: "/sprites/monsters/demon-knight.png", category: "boss" },
  { label: "BOSS: Demon Assassin", url: "/sprites/monsters/demon-assassin.png", category: "boss" },
  { label: "BOSS: Demon Overlord", url: "/sprites/monsters/demon-overlord.png", category: "boss" },
  { label: "BOSS: Mythic Colossus", url: "/sprites/monsters/mythic-colossus.png", category: "boss" },
  { label: "BOSS: Mythic Chimera", url: "/sprites/monsters/mythic-chimera.png", category: "boss" },
  { label: "BOSS: Mythic Leviathan", url: "/sprites/monsters/mythic-leviathan.png", category: "boss" },
  { label: "BOSS: Mythic Valkyrie", url: "/sprites/monsters/mythic-valkyrie.png", category: "boss" },
  // Extra tokens from public/sprites/tokens/
  { label: "Token Prajurit", url: "/sprites/tokens/warrior.png", category: "token" },
  { label: "Slime Hijau", url: "/sprites/tokens/slime-green.png", category: "token" },
  { label: "Slime Biru", url: "/sprites/tokens/slime-blue.png", category: "token" },
  { label: "Slime Merah", url: "/sprites/tokens/slime-red.png", category: "token" },
  { label: "Token Wisp", url: "/sprites/tokens/pet-wisp.png", category: "token" },
  { label: "Token Rubah", url: "/sprites/tokens/pet-fox.png", category: "token" },
  { label: "Token Kucing", url: "/sprites/tokens/pet-cat.png", category: "token" },
  // Dedicated Boss portraits from public/portraits/npcs/
  { label: "BOSS: Sir Aldren", url: "/portraits/npcs/sir-aldren.jpg", category: "boss" },
  { label: "BOSS: Pendeta Malrik", url: "/portraits/npcs/malrik.jpg", category: "boss" },
  { label: "BOSS: Naga Ignisrax", url: "/portraits/npcs/ignisrax.jpg", category: "boss" },
  { label: "Mini-Boss: Vexen", url: "/portraits/npcs/vexen.jpg", category: "boss" },
  { label: "Mini-Boss: Kapten Vane", url: "/portraits/npcs/kapten-vane.jpg", category: "boss" },
  { label: "Mini-Boss: Salamander Api", url: "/portraits/npcs/salamander.jpg", category: "boss" },
];

export function isBossCombatantName(name?: string | null): boolean {
  if (!name) return false;
  if (/\b(boss|mini-boss)\b/i.test(name)) return true;
  return BOSS_PORTRAIT_MATCHERS.some(([re]) => re.test(name));
}

/**
 * Resolves a combatant's visual token image:
 * 1. Explicit DM override (`customTokenImage`) wins first.
 * 2. Dedicated Boss / Mini-Boss portraits keep their own portraits (never replaced by generic sprites).
 * 3. Named story NPCs/ritual items match their portraits/item art.
 * 4. Regular monsters resolve to `public/sprites/monsters/*.png` via slug or name pattern.
 */
export function resolveCombatantVisual(opts: {
  customTokenImage?: string | null;
  slug?: string | null;
  name?: string | null;
  kind?: "pc" | "monster" | "npc";
}): { src: string | null; isPixelSprite: boolean; isBoss: boolean } {
  const isBoss = isBossCombatantName(opts.name);

  if (opts.customTokenImage && opts.customTokenImage.trim().length > 0) {
    const src = opts.customTokenImage.trim();
    return {
      src,
      isPixelSprite: src.startsWith("/sprites/"),
      isBoss,
    };
  }

  if (opts.name) {
    for (const [pattern, bossPortrait] of BOSS_PORTRAIT_MATCHERS) {
      if (pattern.test(opts.name)) {
        return { src: bossPortrait, isPixelSprite: false, isBoss: true };
      }
    }
    for (const [pattern, npcPortrait] of SPECIAL_NPC_OR_OBJECT_MATCHERS) {
      if (pattern.test(opts.name)) {
        return { src: npcPortrait, isPixelSprite: false, isBoss: false };
      }
    }
  }

  // Regular monsters (non-boss or generic monster without dedicated boss portrait)
  const sprite = resolveMonsterSprite(opts.slug, opts.name);
  if (sprite) {
    return { src: sprite, isPixelSprite: true, isBoss };
  }

  if (opts.kind === "npc") {
    return { src: "/sprites/tokens/warrior.png", isPixelSprite: true, isBoss: false };
  }

  return { src: null, isPixelSprite: true, isBoss };
}

/**
 * Resolves a pixel-art monster sprite path by slug or combatant name.
 * Preserves dedicated Boss portraits when called directly with a boss name.
 */
export function resolveMonsterSprite(
  slug?: string | null,
  name?: string | null,
): string | null {
  if (name) {
    for (const [pattern, bossPortrait] of BOSS_PORTRAIT_MATCHERS) {
      if (pattern.test(name)) return bossPortrait;
    }
  }
  if (slug) {
    const exact = MONSTER_SPRITE_BY_SLUG[slug.toLowerCase()];
    if (exact) return exact;
  }
  if (name) {
    for (const [pattern, spritePath] of NAME_MATCHERS) {
      if (pattern.test(name)) return spritePath;
    }
  }
  return null;
}

/**
 * Automatically chooses the best matching Battle Map image for an encounter
 * when the DM hasn't picked a custom battle_map_url yet.
 */
export function resolveDefaultBattleMapUrl(
  encounterName?: string | null,
  campaignWorldMapPath?: string | null,
): string {
  const name = (encounterName ?? "").toLowerCase();
  if (/aldren|sarkofagus/.test(name)) return "/scenes/makam-boss.jpg";
  if (/vexen|lorong|makam|kapel/.test(name)) return "/scenes/makam-lorong.jpg";
  if (/malrik|lentera|mercusuar/.test(name)) return "/scenes/mercusuar-boss.jpg";
  if (/vane|sel|tenggelam/.test(name)) return "/scenes/mercusuar-sel.jpg";
  if (/kabut|dermaga|pelaut/.test(name)) return "/scenes/mercusuar-dermaga.jpg";
  if (/ignisrax|kawah|naga/.test(name)) return "/scenes/bara-boss.jpg";
  if (/jembatan|lava|salamander/.test(name)) return "/scenes/bara-jembatan.jpg";
  if (/kobold|magmin|bara|tambang/.test(name)) return "/scenes/bara-gerbang.jpg";
  if (campaignWorldMapPath && campaignWorldMapPath.trim().length > 0) {
    return campaignWorldMapPath;
  }
  return "/scenes/makam-lorong.jpg";
}
