import type { ItemCategory, ItemRarity } from "@/types/database";

export type BossLootTier = "low" | "mid" | "high";

export interface OfficialRareLootItem {
  slug: string;
  name: string;
  category: ItemCategory;
  rarity: ItemRarity;
  weight: number;
  costGp: number;
  iconUrl: string;
  bossTier: BossLootTier;
  damageDice?: string | null;
  damageType?: string | null;
  armorClassBase?: number | null;
  magicBonus?: number;
  descriptionId: string;
  descriptionEn: string;
}

/**
 * Expanded Official SRD 5e Magic & Rare Loot Catalog (Uncommon / Rare / Very Rare)
 * with freshly integrated icon assets in `public/items/srd/`.
 */
export const OFFICIAL_RARE_LOOT_CATALOG: OfficialRareLootItem[] = [
  // ── UNCOMMON (Low / Mid Tier Bosses: CR 1–4) ─────────────────────────────────
  {
    slug: "potion-of-greater-healing",
    name: "Potion of Greater Healing",
    category: "consumable",
    rarity: "uncommon",
    weight: 0.5,
    costGp: 150,
    iconUrl: "/items/srd/potion-of-greater-healing.png",
    bossTier: "low",
    descriptionId:
      "Ramuan penyembuh tingkat lanjut yang langsung memulihkan (Heal) 4d4 + 4 Hit Points saat diminum sebagai Bonus Action.",
    descriptionEn:
      "Drinking this ruby potion restores 4d4 + 4 Hit Points as a Bonus Action.",
  },
  {
    slug: "longsword-plus-1",
    name: "+1 Longsword",
    category: "weapon",
    rarity: "uncommon",
    weight: 3,
    costGp: 400,
    iconUrl: "/items/srd/longsword-plus-1.png",
    bossTier: "low",
    damageDice: "1d8",
    damageType: "slashing",
    magicBonus: 1,
    descriptionId:
      "Pedang panjang berukir rune sihir yang memberikan bonus +1 pada lemparan Attack dan Damage.",
    descriptionEn:
      "A finely forged magical longsword granting +1 to attack and damage rolls.",
  },
  {
    slug: "greataxe-plus-1",
    name: "+1 Greataxe",
    category: "weapon",
    rarity: "uncommon",
    weight: 7,
    costGp: 450,
    iconUrl: "/items/srd/greataxe-plus-1.png",
    bossTier: "low",
    damageDice: "1d12",
    damageType: "slashing",
    magicBonus: 1,
    descriptionId:
      "Kapak perang dua tangan bertuah yang memberikan bonus +1 pada Attack dan Damage.",
    descriptionEn:
      "A rune-etched greataxe granting +1 to attack and damage rolls.",
  },
  {
    slug: "longbow-plus-1",
    name: "+1 Longbow",
    category: "weapon",
    rarity: "uncommon",
    weight: 2,
    costGp: 450,
    iconUrl: "/items/srd/longbow-plus-1.png",
    bossTier: "low",
    damageDice: "1d8",
    damageType: "piercing",
    magicBonus: 1,
    descriptionId:
      "Busur panjang sihir dengan jangkauan presisi, memberi bonus +1 Attack dan Damage.",
    descriptionEn:
      "A magically attuned longbow granting +1 to ranged attack and damage rolls.",
  },
  {
    slug: "shield-plus-1",
    name: "+1 Shield",
    category: "shield",
    rarity: "uncommon",
    weight: 6,
    costGp: 450,
    iconUrl: "/items/srd/shield-plus-1.png",
    bossTier: "low",
    armorClassBase: 3,
    magicBonus: 1,
    descriptionId:
      "Perisai baja terberkati yang memberi total +3 AC (+2 standar perisai +1 bonus sihir).",
    descriptionEn:
      "An enchanted shield granting +1 bonus to AC in addition to the shield's normal +2.",
  },
  {
    slug: "leather-armor-plus-1",
    name: "+1 Leather Armor",
    category: "armor",
    rarity: "uncommon",
    weight: 10,
    costGp: 500,
    iconUrl: "/items/srd/leather-armor-plus-1.png",
    bossTier: "low",
    armorClassBase: 12,
    magicBonus: 1,
    descriptionId:
      "Zirah kulit ringan bertuah (AC 12 + mod DEX) tanpa penalti Stealth.",
    descriptionEn:
      "Enchanted light leather armor granting +1 AC (base 12 + DEX modifier).",
  },
  {
    slug: "boots-of-elvenkind",
    name: "Boots of Elvenkind",
    category: "magic",
    rarity: "uncommon",
    weight: 1,
    costGp: 500,
    iconUrl: "/items/srd/boots-of-elvenkind.png",
    bossTier: "low",
    descriptionId:
      "Langkah kakimu sama sekali tak bersuara di permukaan apa pun; mendapat Advantage pada cek Dexterity (Stealth) untuk bergerak senyap.",
    descriptionEn:
      "Your steps make no sound; you have Advantage on Dexterity (Stealth) checks to move silently.",
  },
  {
    slug: "gauntlets-of-ogre-power",
    name: "Gauntlets of Ogre Power",
    category: "magic",
    rarity: "uncommon",
    weight: 2,
    costGp: 600,
    iconUrl: "/items/srd/gauntlets-of-ogre-power.png",
    bossTier: "mid",
    descriptionId:
      "Sarung tangan besi raksasa (Attunement): skor Strength (STR) pemakainya langsung menjadi 19 jika sebelumnya lebih rendah.",
    descriptionEn:
      "Requires Attunement: your Strength score becomes 19 while wearing these gauntlets.",
  },
  {
    slug: "wand-of-magic-missiles",
    name: "Wand of Magic Missiles",
    category: "magic",
    rarity: "uncommon",
    weight: 1,
    costGp: 600,
    iconUrl: "/items/srd/wand-of-magic-missiles.png",
    bossTier: "mid",
    descriptionId:
      "Tongkat sihir berisi 7 charge: gunakan Action untuk menembakkan Magic Missile tanpa memakai Spell Slot (pulih 1d6+1 charge setiap fajar).",
    descriptionEn:
      "7 charges: expend 1+ charges as an Action to cast Magic Missile without a Spell Slot.",
  },
  {
    slug: "cloak-of-protection",
    name: "Cloak of Protection",
    category: "magic",
    rarity: "uncommon",
    weight: 1,
    costGp: 550,
    iconUrl: "/items/srd/cloak-of-protection.png",
    bossTier: "low",
    magicBonus: 1,
    descriptionId:
      "Jubah pelindung (Attunement) yang memberikan bonus +1 AC dan +1 pada semua Saving Throw.",
    descriptionEn:
      "Requires Attunement: grants +1 bonus to AC and all Saving Throws.",
  },
  {
    slug: "bag-of-holding",
    name: "Bag of Holding",
    category: "magic",
    rarity: "uncommon",
    weight: 15,
    costGp: 500,
    iconUrl: "/items/srd/bag-of-holding.png",
    bossTier: "low",
    descriptionId:
      "Tas dimensi ajaib berkapasitas hingga 500 lb barang sambil tetap berbobot 15 lb di luar.",
    descriptionEn:
      "An extradimensional satchel holding up to 500 lb while weighing only 15 lb.",
  },

  // ── RARE (Mid / High Tier Bosses: CR 5–10) ───────────────────────────────────
  {
    slug: "flame-tongue",
    name: "Flame Tongue",
    category: "weapon",
    rarity: "rare",
    weight: 3,
    costGp: 2500,
    iconUrl: "/items/srd/flame-tongue.png",
    bossTier: "mid",
    damageDice: "1d8+2d6",
    damageType: "fire",
    magicBonus: 1,
    descriptionId:
      "Pedang legendaris berapi (Attunement): gunakan Bonus Action untuk menyalakan kobaran api di bilahnya — tambahan +2d6 damage Fire di setiap Hit dan memancarkan cahaya terang 40 ft!",
    descriptionEn:
      "Requires Attunement: speak the command word as a Bonus Action to ignite the blade for an extra 2d6 Fire damage on hit and 40-ft bright light.",
  },
  {
    slug: "ring-of-protection",
    name: "Ring of Protection",
    category: "magic",
    rarity: "rare",
    weight: 0.1,
    costGp: 2000,
    iconUrl: "/items/srd/ring-of-protection.png",
    bossTier: "mid",
    magicBonus: 1,
    descriptionId:
      "Cincin safir pelindung (Attunement): memberikan +1 AC dan +1 pada seluruh Saving Throw pemakainya.",
    descriptionEn:
      "Requires Attunement: grants +1 bonus to Armor Class and all Saving Throws.",
  },
  {
    slug: "amulet-of-health",
    name: "Amulet of Health",
    category: "magic",
    rarity: "rare",
    weight: 0.5,
    costGp: 2400,
    iconUrl: "/items/srd/amulet-of-health.png",
    bossTier: "mid",
    descriptionId:
      "Jimat vitalitas (Attunement): skor Constitution (CON) pemakainya langsung meningkat menjadi 19, menambah Hit Points maksimum secara drastis!",
    descriptionEn:
      "Requires Attunement: your Constitution score becomes 19 while you wear this amulet.",
  },
  {
    slug: "chain-mail-plus-1",
    name: "+1 Chain Mail",
    category: "armor",
    rarity: "rare",
    weight: 55,
    costGp: 1800,
    iconUrl: "/items/srd/chain-mail-plus-1.png",
    bossTier: "mid",
    armorClassBase: 17,
    magicBonus: 1,
    descriptionId:
      "Zirah rantai berat berbalut spell pelindung yang memberikan AC dasar 17.",
    descriptionEn: "Enchanted heavy chain mail armor granting AC 17.",
  },
  {
    slug: "dagger-of-venom",
    name: "Dagger of Venom",
    category: "weapon",
    rarity: "rare",
    weight: 1,
    costGp: 2000,
    iconUrl: "/items/srd/dagger-of-venom.png",
    bossTier: "mid",
    damageDice: "1d4",
    damageType: "piercing",
    magicBonus: 1,
    descriptionId:
      "Belati +1 Attack & Damage; 1×/hari bisa melapisi bilah dengan racun hitam (CON Saving Throw DC 15 atau menerima +2d10 Poison damage & Poisoned 1 menit).",
    descriptionEn:
      "+1 Dagger; once per day coat blade with venom for +2d10 Poison damage and Poisoned (DC 15 CON save).",
  },

  // ── VERY RARE (High Tier Bosses: CR 10+) ─────────────────────────────────────
  {
    slug: "longsword-plus-2",
    name: "+2 Longsword",
    category: "weapon",
    rarity: "very_rare",
    weight: 3,
    costGp: 5000,
    iconUrl: "/items/srd/longsword-plus-2.png",
    bossTier: "high",
    damageDice: "1d8",
    damageType: "slashing",
    magicBonus: 2,
    descriptionId:
      "Pedang ksatria mahakarya arkanum yang memberi bonus +2 pada seluruh lemparan Attack dan Damage.",
    descriptionEn:
      "A masterwork magical longsword granting +2 to attack and damage rolls.",
  },
  {
    slug: "shield-plus-2",
    name: "+2 Shield",
    category: "shield",
    rarity: "very_rare",
    weight: 6,
    costGp: 4500,
    iconUrl: "/items/srd/shield-plus-2.png",
    bossTier: "high",
    armorClassBase: 4,
    magicBonus: 2,
    descriptionId:
      "Perisai agung bertuah yang memberikan total +4 AC (+2 standar perisai +2 bonus sihir).",
    descriptionEn:
      "A legendary shield granting +2 bonus to AC in addition to its normal +2.",
  },
  {
    slug: "plate-armor-plus-1",
    name: "+1 Plate Armor",
    category: "armor",
    rarity: "rare",
    weight: 65,
    costGp: 3500,
    iconUrl: "/items/srd/plate-armor-plus-1.png",
    bossTier: "high",
    armorClassBase: 19,
    magicBonus: 1,
    descriptionId:
      "Zirah pelat baja penuh bertuah yang memberikan pertahanan luar biasa AC 19.",
    descriptionEn:
      "Enchanted full plate armor providing an exceptional AC 19.",
  },
  {
    slug: "frost-brand",
    name: "Frost Brand",
    category: "weapon",
    rarity: "very_rare",
    weight: 3,
    costGp: 5500,
    iconUrl: "/items/srd/frost-brand.png",
    bossTier: "high",
    damageDice: "1d8+1d6",
    damageType: "cold",
    magicBonus: 1,
    descriptionId:
      "Pedang es abadi (Attunement): memberi tambahan +1d6 damage Cold di tiap serangan serta ketahanan (Resistance) terhadap damage Fire.",
    descriptionEn:
      "Requires Attunement: deals an extra 1d6 Cold damage on hit and grants Resistance to Fire damage.",
  },
  {
    slug: "staff-of-fire",
    name: "Staff of Fire",
    category: "magic",
    rarity: "very_rare",
    weight: 4,
    costGp: 5000,
    iconUrl: "/items/srd/staff-of-fire.png",
    bossTier: "high",
    descriptionId:
      "Tongkat bara (Attunement): memberi Resistance damage Fire dan 10 charge untuk merapal Burning Hands, Fireball, atau Wall of Fire.",
    descriptionEn:
      "Requires Attunement: grants Fire Resistance and 10 charges to cast Burning Hands, Fireball, or Wall of Fire.",
  },
];

/** Picks Boss Loot tier based on highest defeated monster CR. */
export function resolveBossLootTier(maxCr: number): BossLootTier {
  if (maxCr >= 8) return "high";
  if (maxCr >= 3) return "mid";
  return "low";
}

/** Suggests 1 MVP-Exclusive Rare/Best item + 2 Shared Loot items matching boss difficulty. */
export function buildSuggestedBossLoot(maxCr: number): {
  mvpRareItem: OfficialRareLootItem;
  sharedItems: OfficialRareLootItem[];
} {
  const tier = resolveBossLootTier(maxCr);
  const mvpCandidates = OFFICIAL_RARE_LOOT_CATALOG.filter((i) =>
    tier === "high"
      ? i.rarity === "very_rare" || i.rarity === "rare"
      : tier === "mid"
        ? i.rarity === "rare"
        : i.rarity === "uncommon" && i.category !== "consumable",
  );
  const mvpRareItem =
    mvpCandidates[0] ?? OFFICIAL_RARE_LOOT_CATALOG.find((i) => i.slug === "flame-tongue")!;

  const potion = OFFICIAL_RARE_LOOT_CATALOG.find(
    (i) => i.slug === "potion-of-greater-healing",
  )!;
  const secondary =
    OFFICIAL_RARE_LOOT_CATALOG.find(
      (i) =>
        i.slug !== mvpRareItem.slug &&
        i.slug !== potion.slug &&
        i.rarity === "uncommon",
    ) ?? OFFICIAL_RARE_LOOT_CATALOG[1]!;

  return {
    mvpRareItem,
    sharedItems: [potion, secondary],
  };
}

/** Resolves a crisp icon path for any SRD/Rare/Quest/Custom item by name, category, or custom `img:` tag. */
export function resolveItemIconUrl(
  name: string,
  category?: string | null,
  properties?: string[] | null,
): string {
  if (Array.isArray(properties)) {
    const imgProp = properties.find((p) => typeof p === "string" && p.startsWith("img:"));
    if (imgProp) {
      const url = imgProp.slice(4).trim();
      if (url.startsWith("/") || url.startsWith("https://") || url.startsWith("http://")) {
        return url;
      }
    }
  }
  const lower = name.trim().toLowerCase();
  const exact = OFFICIAL_RARE_LOOT_CATALOG.find(
    (item) =>
      item.name.toLowerCase() === lower || item.slug === lower.replace(/\s+/g, "-"),
  );
  if (exact) return exact.iconUrl;

  if (/flame|fire|bara|api/.test(lower) && /sword|pedang|blade/.test(lower)) {
    return "/items/srd/flame-tongue.png";
  }
  if (/frost|ice|es/.test(lower) && /sword|pedang|blade/.test(lower)) {
    return "/items/srd/frost-brand.png";
  }
  if (/wand|tongkat sihir/.test(lower)) return "/items/srd/wand-of-magic-missiles.png";
  if (/staff|tongkat/.test(lower)) return "/items/srd/staff-of-fire.png";
  if (/ring|cincin/.test(lower)) return "/items/srd/ring-of-protection.png";
  if (/amulet|jimat|kalung/.test(lower)) return "/items/srd/amulet-of-health.png";
  if (/boot|sepatu/.test(lower)) return "/items/srd/boots-of-elvenkind.png";
  if (/gauntlet|glove|sarung tangan/.test(lower)) return "/items/srd/gauntlets-of-ogre-power.png";
  if (/cloak|cape|jubah/.test(lower)) return "/items/srd/cloak-of-protection.png";
  if (/greater.*potion|potion.*greater/.test(lower)) return "/items/srd/potion-of-greater-healing.png";
  if (/potion|ramuan|elixir/.test(lower)) return "/items/srd/potion-of-healing.png";
  if (/scroll|gulungan/.test(lower)) return "/items/srd/spell-scroll.png";
  if (/dagger|belati/.test(lower)) return "/items/srd/dagger-of-venom.png";
  if (/axe|kapak/.test(lower)) return "/items/srd/greataxe-plus-1.png";
  if (/bow|busur/.test(lower)) return "/items/srd/longbow-plus-1.png";
  if (/shield|perisai/.test(lower)) return "/items/srd/shield-plus-1.png";
  if (/plate|pelat/.test(lower)) return "/items/srd/plate-armor-plus-1.png";
  if (/chain|rantai/.test(lower)) return "/items/srd/chain-mail-plus-1.png";
  if (/leather|kulit|armor|zirah/.test(lower)) return "/items/srd/leather-armor-plus-1.png";
  if (/sword|pedang|blade|rapier/.test(lower)) return "/items/srd/longsword-plus-1.png";
  if (/bag|tas|pack|paket/.test(lower)) return "/items/srd/bag-of-holding.png";
  if (/key|kunci/.test(lower)) return "/items/srd/gold-key.png";
  if (/gem|permata|amethyst|kristal/.test(lower)) return "/items/srd/amethyst-gem.png";
  if (/chest|peti|harta|coin|koin/.test(lower)) return "/items/srd/boss-treasure-chest.png";

  if (category === "weapon") return "/items/srd/longsword-plus-1.png";
  if (category === "shield") return "/items/srd/shield-plus-1.png";
  if (category === "armor") return "/items/srd/leather-armor-plus-1.png";
  if (category === "consumable") return "/items/srd/potion-of-healing.png";
  if (category === "magic") return "/items/srd/ring-of-protection.png";
  if (category === "treasure") return "/items/srd/amethyst-gem.png";
  return "/items/srd/boss-treasure-chest.png";
}
