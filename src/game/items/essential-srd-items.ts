import type { ItemRow } from "@/types/database";

export interface EssentialSrdItemSeed {
  slug: string;
  name: string;
  category: ItemRow["category"];
  rarity: ItemRow["rarity"];
  cost_gp: number;
  weight: number;
  defaultQuantity: number;
  properties: string[];
  description: string;
}

export const ESSENTIAL_SRD_PREFIX = "srd-essential:";

export const ESSENTIAL_SRD_ITEMS: EssentialSrdItemSeed[] = [
  {
    slug: "arrows-20",
    name: "Arrows (20)",
    category: "gear",
    rarity: "common",
    cost_gp: 1,
    weight: 1,
    defaultQuantity: 20,
    properties: ["Ammunition", "Shortbow & Longbow"],
    description:
      "20 anak panah untuk Shortbow atau Longbow. Setelah pertarungan, setengah anak panah yang ditembakkan dapat dipungut kembali.",
  },
  {
    slug: "crossbow-bolts-20",
    name: "Crossbow Bolts (20)",
    category: "gear",
    rarity: "common",
    cost_gp: 1,
    weight: 1.5,
    defaultQuantity: 20,
    properties: ["Ammunition", "Light & Heavy Crossbow"],
    description:
      "20 baut panah besi untuk Light Crossbow atau Heavy Crossbow. Setengah baut yang ditembakkan bisa diambil kembali seusai pertarungan.",
  },
  {
    slug: "torch",
    name: "Torch",
    category: "gear",
    rarity: "common",
    cost_gp: 0.01,
    weight: 1,
    defaultQuantity: 1,
    properties: ["Light (20/40 ft)", "1 Hour"],
    description:
      "Obor kayu: menerangi 20 ft cahaya terang + 20 ft cahaya redup selama 1 jam. Bisa dipakai menyerang darurat (1 Fire damage).",
  },
  {
    slug: "rations-1-day",
    name: "Rations (1 day)",
    category: "consumable",
    rarity: "common",
    cost_gp: 0.5,
    weight: 2,
    defaultQuantity: 1,
    properties: ["Food", "1 Day Supply"],
    description:
      "Bekal perjalanan kering (dendeng, biskuit keras, buah kering) cukup untuk kebutuhan makan 1 hari penuh.",
  },
  {
    slug: "hempen-rope-50-ft",
    name: "Hempen Rope (50 ft)",
    category: "gear",
    rarity: "common",
    cost_gp: 1,
    weight: 10,
    defaultQuantity: 1,
    properties: ["50 Feet", "HP 2 · DC 17 Break"],
    description:
      "Tali rami kuat sepanjang 50 kaki (≈15 meter) untuk memanjat tebing, turun ke ruang bawah tanah, atau mengikat tawanan.",
  },
  {
    slug: "waterskin",
    name: "Waterskin",
    category: "gear",
    rarity: "common",
    cost_gp: 0.2,
    weight: 5,
    defaultQuantity: 1,
    properties: ["4 Pints", "Survival"],
    description:
      "Kantung kulit berisi hingga 4 pint air minum untuk mencegah kelelahan (Exhaustion) selama perjalanan jauh.",
  },
  {
    slug: "bedroll",
    name: "Bedroll",
    category: "gear",
    rarity: "common",
    cost_gp: 1,
    weight: 7,
    defaultQuantity: 1,
    properties: ["Camp Gear"],
    description:
      "Alas tidur gulung untuk berkemah dengan nyaman saat Long Rest di alam liar atau ruang bawah tanah.",
  },
  {
    slug: "tinderbox",
    name: "Tinderbox",
    category: "gear",
    rarity: "common",
    cost_gp: 0.5,
    weight: 1,
    defaultQuantity: 1,
    properties: ["Fire Starter", "1 Action"],
    description:
      "Kotak batu api, baja, dan rabuk kering untuk menyalakan Obor, lentera, atau api unggun dalam 1 Action.",
  },
  {
    slug: "thieves-tools",
    name: "Thieves' Tools",
    category: "tool",
    rarity: "common",
    cost_gp: 25,
    weight: 1,
    defaultQuantity: 1,
    properties: ["DEX Check", "Lockpick & Traps"],
    description:
      "Set lockpick, kikir kecil, cermin, dan tang halus. Menambah Proficiency Bonus saat membongkar kunci atau menjinakkan perangkap.",
  },
  {
    slug: "potion-of-healing",
    name: "Potion of Healing",
    category: "consumable",
    rarity: "common",
    cost_gp: 50,
    weight: 0.5,
    defaultQuantity: 1,
    properties: ["Healing 2d4+2 HP", "Bonus Action (2024)"],
    description:
      "Ramuan merah berkilau yang memulihkan 2d4 + 2 Hit Points seketika saat diminum.",
  },
  {
    slug: "explorers-pack",
    name: "Explorer's Pack",
    category: "gear",
    rarity: "common",
    cost_gp: 10,
    weight: 59,
    defaultQuantity: 1,
    properties: ["Pack · Bisa Dibuka (Unpack)"],
    description:
      "Paket penjelajah berisi Backpack, Bedroll, Mess Kit, Tinderbox, 10× Torch, 10× Rations, Waterskin, dan Hempen Rope 50 ft.",
  },
  {
    slug: "dungeoneers-pack",
    name: "Dungeoneer's Pack",
    category: "gear",
    rarity: "common",
    cost_gp: 12,
    weight: 61.5,
    defaultQuantity: 1,
    properties: ["Pack · Bisa Dibuka (Unpack)"],
    description:
      "Paket penjelajah dungeon berisi Backpack, Crowbar, Hammer, 10× Piton, 10× Torch, Tinderbox, 10× Rations, Waterskin, dan Hempen Rope 50 ft.",
  },
  {
    slug: "burglars-pack",
    name: "Burglar's Pack",
    category: "gear",
    rarity: "common",
    cost_gp: 16,
    weight: 44.5,
    defaultQuantity: 1,
    properties: ["Pack · Bisa Dibuka (Unpack)"],
    description:
      "Paket penyusup berisi Backpack, Ball Bearings, String, Bell, 5× Candle, Crowbar, Hammer, 10× Piton, Hooded Lantern, 2× Oil, 5× Rations, Tinderbox, Waterskin, dan Rope 50 ft.",
  },
  {
    slug: "priests-pack",
    name: "Priest's Pack",
    category: "gear",
    rarity: "common",
    cost_gp: 19,
    weight: 24,
    defaultQuantity: 1,
    properties: ["Pack · Bisa Dibuka (Unpack)"],
    description:
      "Paket rohaniwan berisi Backpack, Blanket, 10× Candle, Tinderbox, Alms Box, 2× Incense, Censer, Vestments, 2× Rations, dan Waterskin.",
  },
  {
    slug: "scholars-pack",
    name: "Scholar's Pack",
    category: "gear",
    rarity: "common",
    cost_gp: 40,
    weight: 10,
    defaultQuantity: 1,
    properties: ["Pack · Bisa Dibuka (Unpack)"],
    description:
      "Paket cendekiawan berisi Backpack, Book of Lore, Ink, Ink Pen, 10× Parchment, Little Bag of Sand, dan Small Knife.",
  },
];

function toSyntheticItemRow(
  seed: EssentialSrdItemSeed,
  rulesetId = "dnd5e-2024",
): ItemRow {
  return {
    id: `${ESSENTIAL_SRD_PREFIX}${seed.slug}`,
    ruleset_id: rulesetId,
    slug: seed.slug,
    name: seed.name,
    category: seed.category,
    rarity: seed.rarity,
    cost_gp: seed.cost_gp,
    weight: seed.weight,
    armor_class_base: null,
    dex_cap: null,
    damage_dice: null,
    damage_type: null,
    weapon_finesse: false,
    weapon_ranged: false,
    magic_bonus: 0,
    properties: seed.properties,
    description: seed.description,
    source_id: "srd-5.2",
    created_at: "2026-01-01T00:00:00.000Z",
  };
}

export function findEssentialSrdItemById(
  itemId: string,
): EssentialSrdItemSeed | null {
  if (!itemId.startsWith(ESSENTIAL_SRD_PREFIX)) return null;
  const slug = itemId.slice(ESSENTIAL_SRD_PREFIX.length);
  return ESSENTIAL_SRD_ITEMS.find((item) => item.slug === slug) ?? null;
}

/**
 * Guarantees all essential Official SRD items (Arrows, Bolts, Torch, Rations, Rope,
 * Waterskin, Bedroll, Tinderbox, Thieves' Tools, Potion of Healing, Packs) are always
 * searchable in the SRD catalog even if the DB seed hasn't added them yet.
 */
export function mergeEssentialSrdItems(
  dbItems: ItemRow[],
  rulesetId = "dnd5e-2024",
): ItemRow[] {
  const seenSlugs = new Set(dbItems.map((i) => i.slug.toLowerCase()));
  const seenNames = new Set(dbItems.map((i) => i.name.toLowerCase().trim()));

  const additions: ItemRow[] = [];
  for (const seed of ESSENTIAL_SRD_ITEMS) {
    if (
      seenSlugs.has(seed.slug.toLowerCase()) ||
      seenNames.has(seed.name.toLowerCase().trim())
    ) {
      continue;
    }
    additions.push(toSyntheticItemRow(seed, rulesetId));
  }

  return [...dbItems, ...additions].sort(
    (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
  );
}
