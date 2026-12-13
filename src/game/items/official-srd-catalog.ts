/**
 * Unified Official D&D 5e SRD & DMG Item Catalog + CR Loot Packages (v1.34.0)
 *
 * - Non-magic items use exact 5e SRD pricing (Longsword 15 GP, Potion of Healing 50 GP,
 *   Chain Mail 75 GP, Plate 1,500 GP, Arrows (20) 1 GP, etc.).
 * - Magic items follow DMG rarity benchmarks:
 *   Common ~100 GP · Uncommon ~400 GP · Rare ~2,500 GP · Very Rare ~20,000 GP.
 * - Every item resolves to a guaranteed-valid RPG artwork URL in `/items/srd/*.png`.
 */

import type { ItemCategory, ItemRarity } from "@/types/database";
import {
  OFFICIAL_RARE_LOOT_CATALOG,
  resolveItemIconUrl,
} from "@/game/items/rare-loot-catalog";
import {
  SRD_AMMUNITION_CATALOG,
  SRD_ARMOR_CATALOG,
  SRD_WEAPONS_CATALOG,
} from "@/game/items/srd-equipment-catalog";
import type { VictoryLootPoolItem } from "@/game/combat/boss-victory";

export type OfficialCatalogFilterType =
  | "all"
  | "weapon"
  | "armor"
  | "consumable"
  | "scroll"
  | "gear"
  | "magic"
  | "treasure";

export const OFFICIAL_CATALOG_FILTER_TABS: readonly {
  id: OfficialCatalogFilterType;
  label: string;
  icon: string;
}[] = [
  { id: "all", label: "Semua", icon: "layers" },
  { id: "weapon", label: "Weapon", icon: "swords" },
  { id: "armor", label: "Armor", icon: "shield" },
  { id: "consumable", label: "Potion", icon: "flask" },
  { id: "scroll", label: "Scroll", icon: "scroll" },
  { id: "gear", label: "Gear", icon: "backpack" },
  { id: "magic", label: "Magic Item", icon: "sparkles" },
  { id: "treasure", label: "Treasure", icon: "gem" },
];

export const DMG_MAGIC_RARITY_PRICE_GP: Record<ItemRarity, number> = {
  common: 100,
  uncommon: 400,
  rare: 2500,
  very_rare: 20000,
  legendary: 50000,
  artifact: 100000,
};

export interface OfficialSrdCatalogItem {
  slug: string;
  name: string;
  category: ItemCategory;
  filterType: Exclude<OfficialCatalogFilterType, "all">;
  rarity: ItemRarity;
  costGp: number;
  weightLb: number;
  quantity?: number;
  iconUrl: string;
  descriptionId: string;
  damageDice?: string | null;
  damageType?: string | null;
  weaponFinesse?: boolean;
  weaponRanged?: boolean;
  armorClassBase?: number | null;
  magicBonus?: number;
}

export function formatOfficialPriceGp(costGp: number): string {
  if (!Number.isFinite(costGp) || costGp <= 0) return "Gratis";
  if (costGp >= 1) {
    const rounded = Math.round(costGp * 100) / 100;
    if (Number.isInteger(rounded)) {
      return `${rounded.toLocaleString("id-ID")} GP`;
    }
    const gp = Math.floor(rounded);
    const sp = Math.round((rounded - gp) * 10);
    return sp > 0 ? `${gp} GP ${sp} SP` : `${gp} GP`;
  }
  const spVal = costGp * 10;
  if (spVal >= 1 && Math.abs(spVal - Math.round(spVal)) < 0.01) {
    return `${Math.round(spVal)} SP`;
  }
  const cpVal = Math.max(1, Math.round(costGp * 100));
  return `${cpVal} CP`;
}

const OFFICIAL_POTIONS_AND_SCROLLS: OfficialSrdCatalogItem[] = [
  {
    slug: "potion-of-healing",
    name: "Potion of Healing",
    category: "consumable",
    filterType: "consumable",
    rarity: "common",
    costGp: 50,
    weightLb: 0.5,
    iconUrl: "/items/srd/potion-of-healing.png",
    descriptionId:
      "Ramuan penyembuh resmi SRD: memulihkan 2d4 + 2 HP (Bonus Action, bisa diminum sendiri atau diberikan ke teman 1 sq).",
  },
  {
    slug: "potion-of-greater-healing-srd",
    name: "Potion of Greater Healing",
    category: "consumable",
    filterType: "consumable",
    rarity: "uncommon",
    costGp: 400,
    weightLb: 0.5,
    iconUrl: "/items/srd/potion-of-greater-healing.png",
    descriptionId:
      "Ramuan penyembuh tingkat lanjut (DMG Uncommon): langsung memulihkan 4d4 + 4 HP.",
  },
  {
    slug: "potion-of-superior-healing-srd",
    name: "Potion of Superior Healing",
    category: "consumable",
    filterType: "consumable",
    rarity: "rare",
    costGp: 2500,
    weightLb: 0.5,
    iconUrl: "/items/srd/potion-of-greater-healing.png",
    descriptionId:
      "Ramuan penyembuh langka (DMG Rare): langsung memulihkan 8d4 + 8 HP.",
  },
  {
    slug: "antitoxin",
    name: "Antitoxin",
    category: "consumable",
    filterType: "consumable",
    rarity: "common",
    costGp: 50,
    weightLb: 0.2,
    iconUrl: "/items/srd/potion-of-healing.png",
    descriptionId:
      "Memberikan Advantage pada Saving Throw melawan racun selama 1 jam.",
  },
  {
    slug: "alchemists-fire",
    name: "Alchemist's Fire",
    category: "consumable",
    filterType: "consumable",
    rarity: "common",
    costGp: 50,
    weightLb: 1,
    iconUrl: "/items/srd/potion-of-greater-healing.png",
    descriptionId:
      "Botol cairan api lempar: membakar target 1d4 Fire setiap awal giliran sampai dipadamkan.",
  },
  {
    slug: "holy-water-flask",
    name: "Holy Water (Flask)",
    category: "consumable",
    filterType: "consumable",
    rarity: "common",
    costGp: 25,
    weightLb: 1,
    iconUrl: "/items/srd/potion-of-healing.png",
    descriptionId:
      "Air suci lempar: memberikan 2d6 Radiant damage ke Undead atau Fiend.",
  },
  {
    slug: "spell-scroll-cure-wounds",
    name: "Spell Scroll: Cure Wounds",
    category: "consumable",
    filterType: "scroll",
    rarity: "common",
    costGp: 100,
    weightLb: 0.1,
    iconUrl: "/items/srd/spell-scroll.png",
    descriptionId:
      "Gulungan sihir Lv 1 (Common DMG): rapal Cure Wounds (2d8 + Mod) 1× pakai tanpa Spell Slot.",
  },
  {
    slug: "spell-scroll-shield",
    name: "Spell Scroll: Shield",
    category: "consumable",
    filterType: "scroll",
    rarity: "common",
    costGp: 100,
    weightLb: 0.1,
    iconUrl: "/items/srd/spell-scroll.png",
    descriptionId:
      "Gulungan sihir Lv 1 (Common DMG): rapal Shield (+5 AC Reaction) 1× pakai tanpa Spell Slot.",
  },
  {
    slug: "spell-scroll-magic-missile",
    name: "Spell Scroll: Magic Missile",
    category: "consumable",
    filterType: "scroll",
    rarity: "common",
    costGp: 100,
    weightLb: 0.1,
    iconUrl: "/items/srd/spell-scroll.png",
    descriptionId:
      "Gulungan sihir Lv 1 (Common DMG): tembakkan 3× (1d4+1) Force auto-hit tanpa Spell Slot.",
  },
  {
    slug: "spell-scroll-fireball",
    name: "Spell Scroll: Fireball",
    category: "consumable",
    filterType: "scroll",
    rarity: "uncommon",
    costGp: 400,
    weightLb: 0.1,
    iconUrl: "/items/srd/spell-scroll.png",
    descriptionId:
      "Gulungan sihir Lv 3 (Uncommon DMG): ledakan api 8d6 Fire (DEX Save) tanpa Spell Slot.",
  },
  {
    slug: "spell-scroll-revivify",
    name: "Spell Scroll: Revivify",
    category: "consumable",
    filterType: "scroll",
    rarity: "uncommon",
    costGp: 400,
    weightLb: 0.1,
    iconUrl: "/items/srd/spell-scroll.png",
    descriptionId:
      "Gulungan suci Lv 3 (Uncommon DMG): bangkitkan rekan yang gugur dalam 1 menit terakhir dengan 1 HP.",
  },
];

const OFFICIAL_GEAR_AND_TREASURE: OfficialSrdCatalogItem[] = [
  {
    slug: "rations-1-day",
    name: "Rations (1 day)",
    category: "consumable",
    filterType: "gear",
    rarity: "common",
    costGp: 0.5,
    weightLb: 2,
    iconUrl: "/items/srd/bag-of-holding.png",
    descriptionId: "Ransum makanan kering tahan lama untuk 1 hari perjalanan (5 SP).",
  },
  {
    slug: "torch",
    name: "Torch",
    category: "consumable",
    filterType: "gear",
    rarity: "common",
    costGp: 0.01,
    weightLb: 1,
    iconUrl: "/items/srd/staff-of-fire.png",
    descriptionId: "Obor menyala 1 jam menerangi area gelap 4 sq terang + 4 sq redup (1 CP).",
  },
  {
    slug: "healers-kit",
    name: "Healer's Kit",
    category: "gear",
    filterType: "gear",
    rarity: "common",
    costGp: 5,
    weightLb: 3,
    iconUrl: "/items/srd/bag-of-holding.png",
    descriptionId: "10× pakai: langsung menstabilkan rekan di 0 HP tanpa cek Medicine (5 GP).",
  },
  {
    slug: "rope-hempen-50ft",
    name: "Rope, Hempen (50 ft)",
    category: "gear",
    filterType: "gear",
    rarity: "common",
    costGp: 1,
    weightLb: 10,
    iconUrl: "/items/srd/bag-of-holding.png",
    descriptionId: "Tali rami kuat sepanjang 50 kaki (10 sq) untuk memanjat atau mengikat (1 GP).",
  },
  {
    slug: "backpack",
    name: "Backpack",
    category: "gear",
    filterType: "gear",
    rarity: "common",
    costGp: 2,
    weightLb: 5,
    iconUrl: "/items/srd/bag-of-holding.png",
    descriptionId: "Tas ransel kulit standar petualang (kapasitas 30 lb · 2 GP).",
  },
  {
    slug: "thieves-tools",
    name: "Thieves' Tools",
    category: "tool",
    filterType: "gear",
    rarity: "common",
    costGp: 25,
    weightLb: 1,
    iconUrl: "/items/srd/gold-key.png",
    descriptionId: "Seperangkat kunci pas & kawat halus untuk membuka gembok dan melucuti jebakan (25 GP).",
  },
  {
    slug: "explorers-pack",
    name: "Explorer's Pack",
    category: "gear",
    filterType: "gear",
    rarity: "common",
    costGp: 10,
    weightLb: 59,
    iconUrl: "/items/srd/bag-of-holding.png",
    descriptionId: "Paket perlengkapan penjelajah lengkap (ransel, obor, ransum, tali 50 ft · 10 GP).",
  },
  {
    slug: "amethyst-gem",
    name: "Amethyst Gem",
    category: "treasure",
    filterType: "treasure",
    rarity: "uncommon",
    costGp: 100,
    weightLb: 0.1,
    iconUrl: "/items/srd/amethyst-gem.png",
    descriptionId: "Permata kecubung ungu berkilau senilai 100 GP — dapat dijual di kota atau toko.",
  },
  {
    slug: "diamond-revivify",
    name: "Diamond (300 GP)",
    category: "treasure",
    filterType: "treasure",
    rarity: "rare",
    costGp: 300,
    weightLb: 0.1,
    iconUrl: "/items/srd/amethyst-gem.png",
    descriptionId: "Berlian murni senilai 300 GP — komponen resmi untuk merapal spell Revivify.",
  },
  {
    slug: "ruby-sapphire-gem",
    name: "Royal Ruby",
    category: "treasure",
    filterType: "treasure",
    rarity: "rare",
    costGp: 500,
    weightLb: 0.1,
    iconUrl: "/items/srd/pixel-treasure.png",
    descriptionId: "Batu rubi merah bangsawan senilai 500 GP — harta karun incaran pedagang elit.",
  },
  {
    slug: "ancient-gold-chalice",
    name: "Ancient Gold Chalice",
    category: "treasure",
    filterType: "treasure",
    rarity: "uncommon",
    costGp: 250,
    weightLb: 2,
    iconUrl: "/items/srd/boss-treasure-chest.png",
    descriptionId: "Piala emas kuno berukir lambang kerajaan senilai 250 GP.",
  },
];

function buildUnifiedCatalog(): OfficialSrdCatalogItem[] {
  const seen = new Set<string>();
  const list: OfficialSrdCatalogItem[] = [];

  const pushUnique = (item: OfficialSrdCatalogItem) => {
    const key = item.name.trim().toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    list.push(item);
  };

  // 1. Official SRD Weapons (exact SRD prices: Longsword 15 GP, Greatsword 50 GP, etc.)
  for (const w of SRD_WEAPONS_CATALOG) {
    pushUnique({
      slug: `srd-wpn-${w.id}`,
      name: w.name,
      category: "weapon",
      filterType: "weapon",
      rarity: "common",
      costGp: w.costGp,
      weightLb: w.weightLb,
      iconUrl: resolveItemIconUrl(w.name, "weapon"),
      descriptionId: `Senjata resmi SRD (${w.category}) · ${w.damageDice} ${w.damageType} · Jarak ${w.rangeSq} sq${w.properties.length > 0 ? ` · ${w.properties.join(", ")}` : ""}.`,
      damageDice: w.damageDice,
      damageType: w.damageType,
      weaponFinesse: w.isFinesse,
      weaponRanged: w.isRanged,
    });
  }

  // 2. Official SRD Ammunition (Arrows (20) 1 GP, etc.)
  for (const ammo of SRD_AMMUNITION_CATALOG) {
    pushUnique({
      slug: `srd-ammo-${ammo.id}`,
      name: ammo.name,
      category: "consumable",
      filterType: "weapon",
      rarity: "common",
      costGp: ammo.costCp / 100,
      weightLb: ammo.weightLb,
      quantity: ammo.packQty,
      iconUrl: "/items/srd/longbow-plus-1.png",
      descriptionId: ammo.descriptionId,
    });
  }

  // 3. Official SRD Armor & Shield (Chain Mail 75 GP, Plate 1500 GP, Shield 10 GP, etc.)
  for (const a of SRD_ARMOR_CATALOG) {
    const isShield = a.category === "Shield";
    pushUnique({
      slug: `srd-arm-${a.id}`,
      name: a.name,
      category: isShield ? "shield" : "armor",
      filterType: "armor",
      rarity: "common",
      costGp: a.costGp,
      weightLb: a.weightLb,
      iconUrl: resolveItemIconUrl(a.name, isShield ? "shield" : "armor"),
      descriptionId: `Zirah resmi SRD (${a.category}) · AC ${a.acFormula}${a.stealthDisadvantage ? " · Stealth Disadvantage" : ""}${a.strReq ? ` · Min STR ${a.strReq}` : ""}.`,
      armorClassBase: a.acBase,
    });
  }

  // 4. Official Potions & Scrolls
  for (const p of OFFICIAL_POTIONS_AND_SCROLLS) {
    pushUnique(p);
  }

  // 5. Official Magic Items (aligned strictly to DMG Rarity Benchmarks)
  for (const m of OFFICIAL_RARE_LOOT_CATALOG) {
    const dmgCost = DMG_MAGIC_RARITY_PRICE_GP[m.rarity] ?? m.costGp;
    pushUnique({
      slug: m.slug,
      name: m.name,
      category: m.category,
      filterType: "magic",
      rarity: m.rarity,
      costGp: dmgCost,
      weightLb: m.weight,
      iconUrl: m.iconUrl,
      descriptionId: m.descriptionId,
      damageDice: m.damageDice ?? null,
      damageType: m.damageType ?? null,
      armorClassBase: m.armorClassBase ?? null,
      magicBonus: m.magicBonus ?? 0,
    });
  }

  // 6. Official Gear & Treasure
  for (const g of OFFICIAL_GEAR_AND_TREASURE) {
    pushUnique(g);
  }

  return list;
}

export const OFFICIAL_SRD_UNIFIED_CATALOG: readonly OfficialSrdCatalogItem[] =
  buildUnifiedCatalog();

export type CrLootPackageTier = "cr_0_4" | "cr_5_10" | "cr_11_plus";

export interface CrLootPackagePreset {
  id: CrLootPackageTier;
  label: string;
  subtitle: string;
  suggestedGp: number;
  suggestedSp: number;
  items: Array<{
    slug: string;
    mvpOnly: boolean;
    quantity?: number;
  }>;
}

export const CR_LOOT_PACKAGES: readonly CrLootPackagePreset[] = [
  {
    id: "cr_0_4",
    label: "CR 0–4",
    subtitle: "Petualangan Awal (Uncommon + Potion + Scroll)",
    suggestedGp: 75,
    suggestedSp: 20,
    items: [
      { slug: "longsword-plus-1", mvpOnly: true, quantity: 1 },
      { slug: "potion-of-healing", mvpOnly: false, quantity: 1 },
      { slug: "spell-scroll-cure-wounds", mvpOnly: false, quantity: 1 },
      { slug: "amethyst-gem", mvpOnly: false, quantity: 1 },
    ],
  },
  {
    id: "cr_5_10",
    label: "CR 5–10",
    subtitle: "Pahlawan Menengah (Rare + Greater Potion + Fireball Scroll)",
    suggestedGp: 350,
    suggestedSp: 0,
    items: [
      { slug: "flame-tongue", mvpOnly: true, quantity: 1 },
      { slug: "potion-of-greater-healing-srd", mvpOnly: false, quantity: 1 },
      { slug: "spell-scroll-fireball", mvpOnly: false, quantity: 1 },
      { slug: "diamond-revivify", mvpOnly: false, quantity: 1 },
    ],
  },
  {
    id: "cr_11_plus",
    label: "CR 11+",
    subtitle: "Boss Legendaris (Very Rare + Superior Potion + Revivify)",
    suggestedGp: 1200,
    suggestedSp: 0,
    items: [
      { slug: "frost-brand", mvpOnly: true, quantity: 1 },
      { slug: "potion-of-superior-healing-srd", mvpOnly: false, quantity: 1 },
      { slug: "spell-scroll-revivify", mvpOnly: false, quantity: 1 },
      { slug: "ruby-sapphire-gem", mvpOnly: false, quantity: 1 },
    ],
  },
];

export function buildCrLootPackageItems(
  tier: CrLootPackageTier,
  uidSuffix = Date.now().toString(36).slice(-4),
): {
  preset: CrLootPackagePreset;
  lootPool: VictoryLootPoolItem[];
} {
  const preset =
    CR_LOOT_PACKAGES.find((p) => p.id === tier) ?? CR_LOOT_PACKAGES[0]!;
  const bySlug = new Map(OFFICIAL_SRD_UNIFIED_CATALOG.map((it) => [it.slug, it]));

  const lootPool: VictoryLootPoolItem[] = [];
  for (let i = 0; i < preset.items.length; i++) {
    const spec = preset.items[i]!;
    const found = bySlug.get(spec.slug);
    if (!found) continue;
    lootPool.push({
      lootId: `${spec.mvpOnly ? "mvp" : "pkg"}-${found.slug}-${uidSuffix}-${i}`,
      name: found.name,
      category: found.category,
      rarity: found.rarity,
      weight: found.weightLb,
      quantity: spec.quantity ?? found.quantity ?? 1,
      iconUrl: found.iconUrl,
      description: found.descriptionId,
      damageDice: found.damageDice ?? null,
      damageType: found.damageType ?? null,
      armorClassBase: found.armorClassBase ?? null,
      magicBonus: found.magicBonus ?? 0,
      mvpOnly: spec.mvpOnly,
    });
  }

  return { preset, lootPool };
}
