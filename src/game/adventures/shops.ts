import type { ItemCategory, ItemRarity } from "@/types/database";
import type { LocalizedText } from "./story-parser";
import {
  SRD_AMMUNITION_CATALOG,
  SRD_ARMOR_CATALOG,
  SRD_WEAPONS_CATALOG,
} from "@/game/items/srd-equipment-catalog";

export type ShopItemGroup = "tavern" | "supplies" | "potions" | "armory";
export type ArmorySubGroup = "melee" | "ranged" | "ammo" | "armor" | "shield";

export interface VillageShopItem {
  id: string;
  name: LocalizedText;
  /** Canonical name stored in character_inventory */
  inventoryName: string;
  category: ItemCategory;
  rarity: ItemRarity;
  /** Price in copper pieces (1 GP = 100 CP, 1 SP = 10 CP) */
  costCp: number;
  weight: number;
  description: LocalizedText;
  group: ShopItemGroup;
  /** Optional pack quantity added to inventory per 1 unit purchased (e.g. 20 Arrows, 50 Needles) */
  packQuantity?: number;
  /** Optional sub-filter inside the "Senjata & Armor" merchant tab */
  subGroup?: ArmorySubGroup;
  /** Optional SRD weapon/armor stats persisted directly to character_inventory */
  damageDice?: string;
  damageType?: string;
  weaponFinesse?: boolean;
  weaponRanged?: boolean;
  armorClassBase?: number;
  dexCap?: number | null;
  properties?: string[];
}

export interface VillageShopCatalog {
  id: string;
  packId: string;
  name: LocalizedText;
  keeperName: LocalizedText;
  greeting: LocalizedText;
  items: VillageShopItem[];
}

export function formatCoinPrice(costCp: number): string {
  if (costCp <= 0) return "0 CP";
  if (costCp % 100 === 0) return `${costCp / 100} GP`;
  if (costCp % 10 === 0) return `${costCp / 10} SP`;
  return `${costCp} CP`;
}

export function characterTotalCopper(c: {
  pp?: number | null;
  gp?: number | null;
  ep?: number | null;
  sp?: number | null;
  cp?: number | null;
}): number {
  return (
    (c.pp ?? 0) * 1000 +
    (c.gp ?? 0) * 100 +
    (c.ep ?? 0) * 50 +
    (c.sp ?? 0) * 10 +
    (c.cp ?? 0)
  );
}

const SHARED_CORE_ITEMS: VillageShopItem[] = [
  {
    id: "ale-mug",
    name: { id: "Segelas Ale Hangat / Madu Rempah", en: "Mug of Warm Ale / Spiced Mead" },
    inventoryName: "Ale (Mug)",
    category: "consumable",
    rarity: "common",
    costCp: 4,
    weight: 1,
    description: {
      id: "Minuman hangat kedai untuk melepas penat & memancing obrolan warga.",
      en: "Warm tavern drink to unwind and loosen local tongues.",
    },
    group: "tavern",
  },
  {
    id: "hot-meal",
    name: { id: "Sup Akar & Roti Gandum Hangat", en: "Hearty Root Stew & Barley Bread" },
    inventoryName: "Hot Tavern Meal",
    category: "consumable",
    rarity: "common",
    costCp: 30, // 3 SP
    weight: 1,
    description: {
      id: "Makanan hangat satu porsi penuh yang memulihkan tenaga sebelum berangkat.",
      en: "A filling hot meal to restore spirits before heading out.",
    },
    group: "tavern",
  },
  {
    id: "rations-day",
    name: { id: "Rations Perjalanan (1 Hari)", en: "Travel Rations (1 Day)" },
    inventoryName: "Rations (1 day)",
    category: "consumable",
    rarity: "common",
    costCp: 50, // 5 SP
    weight: 2,
    description: {
      id: "Daging kering, roti keras, dan kacang-kacangan cukup untuk 1 hari perjalanan.",
      en: "Dried meat, hardtack, and nuts enough for 1 full day on the road.",
    },
    group: "supplies",
  },
  {
    id: "torch",
    name: { id: "Obor Kayu Pinus", en: "Pinewood Torch" },
    inventoryName: "Torch",
    category: "gear",
    rarity: "common",
    costCp: 1, // 1 CP
    weight: 1,
    description: {
      id: "Menyala 1 jam (cahaya terang 20 ft, cahaya redup +20 ft).",
      en: "Burns for 1 hour (20 ft bright light, +20 ft dim light).",
    },
    group: "supplies",
  },
  {
    id: "hemp-rope",
    name: { id: "Tali Rami (50 kaki)", en: "Hempen Rope (50 ft)" },
    inventoryName: "Hempen Rope (50 ft)",
    category: "gear",
    rarity: "common",
    costCp: 100, // 1 GP
    weight: 10,
    description: {
      id: "Tali kuat untuk memanjat tebing, menuruni sumur, atau mengikat tawanan.",
      en: "Sturdy rope for cliffs, pits, bridges, or securing prisoners.",
    },
    group: "supplies",
  },
  {
    id: "lantern-oil",
    name: { id: "Minyak Lentera (1 Botol)", en: "Oil Flask" },
    inventoryName: "Oil (flask)",
    category: "gear",
    rarity: "common",
    costCp: 10, // 1 SP
    weight: 1,
    description: {
      id: "Bahan bakar lentera selama 6 jam, atau bisa dilempar untuk menyulut api.",
      en: "Fuels a lantern for 6 hours, or can be splashed to ignite a blaze.",
    },
    group: "supplies",
  },
  {
    id: "healers-kit",
    name: { id: "Kit Penyembuh (10 Pakai)", en: "Healer's Kit (10 Uses)" },
    inventoryName: "Healer's Kit",
    category: "gear",
    rarity: "common",
    costCp: 500, // 5 GP
    weight: 3,
    description: {
      id: "Menstabilkan rekan yang sekarat (0 HP) tanpa perlu roll Medicine.",
      en: "Stabilize a dying ally at 0 HP without needing a Medicine check.",
    },
    group: "potions",
  },
  {
    id: "potion-of-healing",
    name: { id: "Potion of Healing (2d4+2 HP)", en: "Potion of Healing (2d4+2 HP)" },
    inventoryName: "Potion of Healing",
    category: "consumable",
    rarity: "common",
    costCp: 5000, // 50 GP
    weight: 0.5,
    description: {
      id: "Ramuan merah delima yang langsung memulihkan 2d4 + 2 HP saat diminum.",
      en: "Ruby-red elixir restoring 2d4 + 2 Hit Points immediately when drunk.",
    },
    group: "potions",
  },
];

export const VILLAGE_SHOPS: VillageShopCatalog[] = [
  {
    id: "kedai-batu-kelabu",
    packId: "makam-ksatria-terlupakan",
    name: {
      id: "Kedai Lentera Abu & Toko Desa Batu Kelabu",
      en: "Ash Lantern Inn & Greyrock General Store",
    },
    keeperName: {
      id: "Bramwell si Pemilik Kedai",
      en: "Innkeeper Bramwell",
    },
    greeting: {
      id: "“Silakan ambil tempat dekat perapian! Obor, tali, sampai ramuan penyembuh dari kapel tersedia bagi petualang yang berani naik ke bukit makam.”",
      en: "“Pull up a stool by the fire! Torches, rope, and chapel healing draughts are ready for anyone brave enough to climb Barrow Hill.”",
    },
    items: [
      ...SHARED_CORE_ITEMS,
      {
        id: "crowbar",
        name: { id: "Linggis Besi (Crowbar)", en: "Iron Crowbar" },
        inventoryName: "Crowbar",
        category: "gear",
        rarity: "common",
        costCp: 200, // 2 GP
        weight: 5,
        description: {
          id: "Memberi Advantage pada cek Strength saat mencongkel pintu besi atau peti.",
          en: "Grants Advantage on Strength checks where leverage applies.",
        },
        group: "supplies",
      },
      {
        id: "holy-water",
        name: { id: "Air Suci Kapel (Holy Water)", en: "Chapel Holy Water (Flask)" },
        inventoryName: "Holy Water (flask)",
        category: "consumable",
        rarity: "common",
        costCp: 2500, // 25 GP
        weight: 1,
        description: {
          id: "Lempar ke Undead/Fiend (20 ft) untuk 2d6 Radiant damage—sangat efektif di Makam!",
          en: "Splash onto Undead/Fiends (20 ft) for 2d6 Radiant damage—vital in the crypt!",
        },
        group: "potions",
      },
    ],
  },
  {
    id: "toko-tanjung-kelabu",
    packId: "mercusuar-kabut-kelam",
    name: {
      id: "Kedai Sauh Patah & Toko Pelabuhan Tanjung Kelabu",
      en: "Broken Anchor Tavern & Greycape Harbor Goods",
    },
    keeperName: {
      id: "Nera si Pedagang Dermaga",
      en: "Dock Merchant Nera",
    },
    greeting: {
      id: "“Kabut laut bikin tulang menggigil! Ambil lentera bertudung, tali kuat, atau ramuan sebelum kalian mendekati Gua Air Surut.”",
      en: "“Sea-fog chills right to the bone! Grab a hooded lantern, strong rope, or potions before heading toward Low-Tide Cave.”",
    },
    items: [
      ...SHARED_CORE_ITEMS,
      {
        id: "hooded-lantern",
        name: { id: "Lentera Bertudung Anti-Angin", en: "Stormproof Hooded Lantern" },
        inventoryName: "Hooded Lantern",
        category: "gear",
        rarity: "common",
        costCp: 500, // 5 GP
        weight: 2,
        description: {
          id: "Cahaya terang 30 ft (+30 ft redup), tidak mudah padam oleh angin laut & hujan.",
          en: "30 ft bright light (+30 ft dim), shielded from coastal wind and spray.",
        },
        group: "supplies",
      },
      {
        id: "grappling-hook",
        name: { id: "Jangkar Panjat (Grappling Hook)", en: "Iron Grappling Hook" },
        inventoryName: "Grappling Hook",
        category: "gear",
        rarity: "common",
        costCp: 200, // 2 GP
        weight: 4,
        description: {
          id: "Membantu memanjat tebing pesisir atau geladak kapal yang licin.",
          en: "Essential for scaling slick coastal cliffs or boarding vessels.",
        },
        group: "supplies",
      },
      {
        id: "antitoxin",
        name: { id: "Antitoxin Herbal Elowen", en: "Elowen's Herbal Antitoxin" },
        inventoryName: "Antitoxin (vial)",
        category: "consumable",
        rarity: "common",
        costCp: 5000, // 50 GP
        weight: 0.2,
        description: {
          id: "Memberi Advantage pada Saving Throw melawan racun selama 1 jam.",
          en: "Grants Advantage on saving throws against poison for 1 hour.",
        },
        group: "potions",
      },
    ],
  },
  {
    id: "pasar-khaz-raka",
    packId: "benteng-bara-sang-naga",
    name: {
      id: "Pasar & Tungku Benteng Kurcaci Khaz-Raka",
      en: "Khaz-Raka Forge Market & Hearth Hall",
    },
    keeperName: {
      id: "Dagna si Penjaga Gudang Klan",
      en: "Quartermaster Dagna",
    },
    greeting: {
      id: "“Bir hitam kurcaci gratis cicipan, tapi kalau mau naik ke Kawah Naga bawa ramuan ekstra dan perlengkapan panjat!”",
      en: "“Dwarven stout warms the belly, but if you're marching up Ember Peak, pack extra healing draughts and climbing gear!”",
    },
    items: [
      ...SHARED_CORE_ITEMS,
      {
        id: "climbers-kit",
        name: { id: "Perlengkapan Panjat Basalt (Climber's Kit)", en: "Basalt Climber's Kit" },
        inventoryName: "Climber's Kit",
        category: "gear",
        rarity: "common",
        costCp: 2500, // 25 GP
        weight: 12,
        description: {
          id: "Paku besi, tali pengaman, & pengait untuk melintasi tebing curam dan jembatan lava.",
          en: "Pitons, harnesses, and iron anchors for steep crags and magma bridges.",
        },
        group: "supplies",
      },
      {
        id: "fire-cloak",
        name: { id: "Jubah Wol Tahan Bara", en: "Ember-Treated Wool Cloak" },
        inventoryName: "Ember-Treated Cloak",
        category: "gear",
        rarity: "uncommon",
        costCp: 1500, // 15 GP
        weight: 3,
        description: {
          id: "Melindungi dari abu panas, percikan bara, dan asap belerang lereng gunung.",
          en: "Shields against ashfall, flying cinders, and sulfur fumes on volcanic slopes.",
        },
        group: "supplies",
      },
      {
        id: "potion-greater-healing",
        name: { id: "Potion of Greater Healing (4d4+4 HP)", en: "Potion of Greater Healing (4d4+4 HP)" },
        inventoryName: "Potion of Greater Healing",
        category: "consumable",
        rarity: "uncommon",
        costCp: 15000, // 150 GP
        weight: 0.5,
        description: {
          id: "Ramuan kurcaci bermutu tinggi yang memulihkan 4d4 + 4 HP seketika.",
          en: "Potent dwarven draught restoring 4d4 + 4 Hit Points immediately.",
        },
        group: "potions",
      },
    ],
  },
];

export function getShopForPack(packId: string | null | undefined): VillageShopCatalog {
  return (
    VILLAGE_SHOPS.find((s) => s.packId === packId) ??
    VILLAGE_SHOPS[0]!
  );
}

export function getShopById(shopId: string): VillageShopCatalog | undefined {
  return VILLAGE_SHOPS.find((s) => s.id === shopId);
}

/**
 * Complete SRD Weapons, Ammunition, Armor & Shield catalog for the Merchant / Pandai Besi
 * ("Senjata & Armor") tab inside every Village Shop Modal.
 */
export const SRD_ARMORY_SHOP_ITEMS: readonly VillageShopItem[] = [
  ...SRD_WEAPONS_CATALOG.map((w): VillageShopItem => {
    const costCp = Math.max(1, Math.round(w.costGp * 100));
    const propsText = w.properties.length > 0 ? ` · ${w.properties.join(", ")}` : "";
    return {
      id: `srd-weapon-${w.id}`,
      name: { id: w.name, en: w.name },
      inventoryName: w.name,
      category: "weapon",
      rarity: "common",
      costCp,
      weight: w.weightLb,
      description: {
        id: `${w.category} · ${w.damageDice} ${w.damageType} · Jarak ${w.rangeSq} sq${propsText}.`,
        en: `${w.category} · ${w.damageDice} ${w.damageType} · Range ${w.rangeSq} sq${propsText}.`,
      },
      group: "armory",
      subGroup: w.isRanged ? "ranged" : "melee",
      damageDice: w.damageDice,
      damageType: w.damageType,
      weaponFinesse: w.isFinesse,
      weaponRanged: w.isRanged,
      properties: [...w.properties],
    };
  }),
  ...SRD_AMMUNITION_CATALOG.map((ammo): VillageShopItem => ({
    id: `srd-ammo-${ammo.id}`,
    name: { id: ammo.name, en: ammo.name },
    inventoryName: ammo.inventoryName,
    category: "gear",
    rarity: "common",
    costCp: ammo.costCp,
    weight: ammo.weightLb,
    description: {
      id: ammo.descriptionId,
      en: ammo.descriptionEn,
    },
    group: "armory",
    subGroup: "ammo",
    packQuantity: ammo.packQty,
  })),
  ...SRD_ARMOR_CATALOG.map((a): VillageShopItem => {
    const costCp = Math.max(1, Math.round(a.costGp * 100));
    const isShield = a.category === "Shield";
    const dexCap =
      a.category === "Light"
        ? null
        : a.category === "Medium"
          ? 2
          : a.category === "Heavy"
            ? 0
            : null;
    const extraId = [
      a.strReq ? `STR ${a.strReq}+` : null,
      a.stealthDisadvantage ? "Stealth Disadvantage" : null,
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      id: `srd-armor-${a.id}`,
      name: { id: a.name, en: a.name },
      inventoryName: a.name,
      category: isShield ? "shield" : "armor",
      rarity: "common",
      costCp,
      weight: a.weightLb,
      description: {
        id: `${a.category} Armor · AC ${a.acFormula}${extraId ? ` · ${extraId}` : ""}.`,
        en: `${a.category} Armor · AC ${a.acFormula}${extraId ? ` · ${extraId}` : ""}.`,
      },
      group: "armory",
      subGroup: isShield ? "shield" : "armor",
      armorClassBase: a.acBase,
      dexCap,
    };
  }),
];

const SRD_ARMORY_BY_ID = new Map(
  SRD_ARMORY_SHOP_ITEMS.map((item) => [item.id, item]),
);

export function findSrdArmoryShopItemById(
  itemId: string,
): VillageShopItem | undefined {
  return SRD_ARMORY_BY_ID.get(itemId.trim());
}

/**
 * Ensures every campaign shop exposes the complete SRD Weapons, Ammunition,
 * Armor & Shield catalog in the "Senjata & Armor" tab while preserving any
 * custom prices or items edited by the DM.
 */
export function mergeShopWithSrdArmory(
  shop: VillageShopCatalog,
): VillageShopCatalog {
  const existingIds = new Set(shop.items.map((it) => it.id));
  const existingInvNames = new Set(
    shop.items
      .filter((it) => it.group === "armory")
      .map((it) => it.inventoryName.trim().toLowerCase()),
  );
  const missingArmory = SRD_ARMORY_SHOP_ITEMS.filter(
    (it) =>
      !existingIds.has(it.id) &&
      !existingInvNames.has(it.inventoryName.trim().toLowerCase()),
  );
  if (missingArmory.length === 0) return shop;
  return {
    ...shop,
    items: [...shop.items, ...missingArmory],
  };
}
