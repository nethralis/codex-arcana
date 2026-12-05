import type { ItemCategory } from "@/types/database";

export interface StarterPackItem {
  key: string;
  name: string;
  category: ItemCategory;
  quantity: number;
  weight: number;
  properties: string[];
  description: string;
}

const UNIVERSAL_ADVENTURER_ESSENTIALS: StarterPackItem[] = [
  {
    key: "torch",
    name: "Torch (Obor)",
    category: "gear",
    quantity: 10,
    weight: 1,
    properties: ["Light (20/40 ft)", "1 Hour"],
    description:
      "Menerangi area gelap selama 1 jam (Cahaya Terang 20 ft, Remang +20 ft). Bisa juga dipakai sebagai senjata darurat (1 Fire damage).",
  },
  {
    key: "rations",
    name: "Rations (Bekal 1 Hari)",
    category: "consumable",
    quantity: 5,
    weight: 2,
    properties: ["Food", "1 Day Supply"],
    description:
      "Makanan kering tahan lama (dendeng, biskuit keras, buah kering) untuk kebutuhan makan 1 hari penuh selama perjalanan.",
  },
  {
    key: "hempen-rope",
    name: "Hempen Rope (50 ft)",
    category: "gear",
    quantity: 1,
    weight: 10,
    properties: ["50 Feet", "Utility"],
    description:
      "Tali rami kuat sepanjang 50 kaki (≈15 meter) untuk memanjat tebing, turun ke sumur/jurang, atau mengikat tawanan.",
  },
  {
    key: "waterskin",
    name: "Waterskin (Kantung Air)",
    category: "gear",
    quantity: 1,
    weight: 5,
    properties: ["4 Pints", "Survival"],
    description:
      "Kantung kulit berisi air minum (4 pint) untuk mencegah kelelahan (Exhaustion) selama perjalanan jauh.",
  },
  {
    key: "tinderbox",
    name: "Tinderbox (Pemantik Api)",
    category: "gear",
    quantity: 1,
    weight: 1,
    properties: ["Fire Starter"],
    description:
      "Kotak berisi batu api, baja, dan rabuk kering untuk menyalakan Obor atau api unggun dalam 1 Action.",
  },
];

const BOW_USER_CLASSES = new Set(["ranger", "fighter", "rogue"]);
const HOLY_FOCUS_CLASSES = new Set(["cleric", "paladin"]);
const ARCANE_FOCUS_CLASSES = new Set(["wizard", "sorcerer", "warlock"]);

/**
 * Returns the automatic Starting Equipment Pack unpacked into practical individual items
 * for `character_inventory` based on class & chosen weapons.
 * Deduplicates against any SRD item names already selected by the player.
 */
export function getClassStarterPackItems(
  classSlug: string | null | undefined,
  options?: {
    selectedItemSlugs?: string[];
    existingItemNames?: string[];
  },
): StarterPackItem[] {
  const slug = (classSlug ?? "").toLowerCase().trim();
  const selectedSlugs = new Set(
    (options?.selectedItemSlugs ?? []).map((s) => s.toLowerCase()),
  );
  const existingNames = new Set(
    (options?.existingItemNames ?? []).map((n) => n.toLowerCase().trim()),
  );

  const items: StarterPackItem[] = [...UNIVERSAL_ADVENTURER_ESSENTIALS];

  const selectedList = Array.from(selectedSlugs);
  const hasBowSelected = selectedList.some(
    (s) => (s.includes("bow") && !s.includes("crossbow")) || s === "shortbow" || s === "longbow",
  );
  const hasCrossbowSelected = selectedList.some(
    (s) => s.includes("crossbow") || s === "light-crossbow" || s === "heavy-crossbow",
  );

  const usesBow = BOW_USER_CLASSES.has(slug) || hasBowSelected;

  if (usesBow) {
    items.push({
      key: "arrows",
      name: "Arrows (Anak Panah)",
      category: "gear",
      quantity: 20,
      weight: 0.05,
      properties: ["Ammunition", "Quiver"],
      description:
        "20 anak panah untuk Shortbow atau Longbow. Setengah panah yang terpakai bisa dipungut kembali setelah pertarungan berakhir.",
    });
  }

  if (hasCrossbowSelected) {
    items.push({
      key: "crossbow-bolts",
      name: "Crossbow Bolts",
      category: "gear",
      quantity: 20,
      weight: 0.075,
      properties: ["Ammunition"],
      description:
        "20 baut panah besi untuk Light Crossbow atau Heavy Crossbow. Setelah pertarungan selesai, setengah baut yang ditembakkan dapat diambil lagi.",
    });
  }

  if (slug === "rogue" && !selectedSlugs.has("thieves-tools")) {
    items.push({
      key: "thieves-tools",
      name: "Thieves' Tools",
      category: "tool",
      quantity: 1,
      weight: 1,
      properties: ["DEX Check", "Lockpick & Traps"],
      description:
        "Peralatan pembobol kunci dan penjinak perangkap (lockpick, cermin kecil, tang halus). Menambah Proficiency Bonus saat membongkar kunci/jebakan.",
    });
  }

  if (HOLY_FOCUS_CLASSES.has(slug)) {
    items.push({
      key: "holy-symbol",
      name: "Holy Symbol (Simbol Suci)",
      category: "gear",
      quantity: 1,
      weight: 1,
      properties: ["Spellcasting Focus"],
      description:
        "Amulet/emblem suci yang berfungsi sebagai Spellcasting Focus untuk Cleric & Paladin (menggantikan komponen material mantra biasa).",
    });
  }

  if (ARCANE_FOCUS_CLASSES.has(slug)) {
    items.push({
      key: "arcane-focus",
      name: "Arcane Focus (Fokus Sihir)",
      category: "gear",
      quantity: 1,
      weight: 1,
      properties: ["Spellcasting Focus"],
      description:
        "Tongkat sihir, kristal, atau orb sebagai Spellcasting Focus untuk Wizard, Sorcerer, dan Warlock (menggantikan bahan mantra biasa).",
    });
  }

  if (slug === "wizard") {
    items.push({
      key: "spellbook",
      name: "Spellbook (Buku Mantra)",
      category: "gear",
      quantity: 1,
      weight: 3,
      properties: ["Wizard Essential"],
      description:
        "Buku kulit berisi catatan mantra Wizard milikmu. Digunakan setiap selesai Long Rest untuk menyiapkan daftar mantra harian.",
    });
  }

  if (slug === "druid") {
    items.push({
      key: "druidic-focus",
      name: "Druidic Focus (Fokus Alam)",
      category: "gear",
      quantity: 1,
      weight: 1,
      properties: ["Spellcasting Focus"],
      description:
        "Ranting mistletoe, totem kayu, atau tongkat yew yang menjadi Spellcasting Focus mantra alam Druid.",
    });
  }

  if (slug === "bard") {
    items.push({
      key: "musical-instrument",
      name: "Lute (Alat Musik Bard)",
      category: "tool",
      quantity: 1,
      weight: 2,
      properties: ["Spellcasting Focus", "Performance"],
      description:
        "Alat musik petik yang berfungsi sekaligus sebagai Spellcasting Focus Bard dan pendukung aksi Performance.",
    });
  }

  if (slug === "barbarian" || slug === "monk") {
    items.push({
      key: "bedroll",
      name: "Bedroll (Alas Tidur)",
      category: "gear",
      quantity: 1,
      weight: 7,
      properties: ["Camp Gear"],
      description:
        "Alas tidur gulung untuk berkemah dengan nyaman saat Long Rest di alam liar atau ruang bawah tanah.",
    });
  }

  return items.filter((item) => !existingNames.has(item.name.toLowerCase()));
}

interface StarterSpellPreset {
  cantripCount: number;
  level1Count: number;
  cantripSlugs: string[];
  level1Slugs: string[];
}

const STARTER_SPELL_PRESETS: Record<string, StarterSpellPreset> = {
  wizard: {
    cantripCount: 3,
    level1Count: 4,
    cantripSlugs: ["fire-bolt", "mage-hand", "prestidigitation", "light"],
    level1Slugs: [
      "magic-missile",
      "shield-spell",
      "mage-armor",
      "detect-magic",
      "sleep",
      "thunderwave",
    ],
  },
  cleric: {
    cantripCount: 3,
    level1Count: 4,
    cantripSlugs: ["sacred-flame", "guidance", "light"],
    level1Slugs: [
      "cure-wounds",
      "healing-word",
      "bless",
      "guiding-bolt",
      "detect-magic",
    ],
  },
  druid: {
    cantripCount: 2,
    level1Count: 4,
    cantripSlugs: ["guidance"],
    level1Slugs: [
      "cure-wounds",
      "healing-word",
      "faerie-fire",
      "thunderwave",
      "detect-magic",
    ],
  },
  bard: {
    cantripCount: 2,
    level1Count: 4,
    cantripSlugs: ["vicious-mockery", "mage-hand", "light", "prestidigitation"],
    level1Slugs: [
      "healing-word",
      "faerie-fire",
      "sleep",
      "cure-wounds",
      "thunderwave",
    ],
  },
  sorcerer: {
    cantripCount: 4,
    level1Count: 2,
    cantripSlugs: ["fire-bolt", "mage-hand", "prestidigitation", "light"],
    level1Slugs: [
      "magic-missile",
      "shield-spell",
      "mage-armor",
      "thunderwave",
      "sleep",
    ],
  },
  warlock: {
    cantripCount: 2,
    level1Count: 2,
    cantripSlugs: ["eldritch-blast", "mage-hand", "prestidigitation"],
    level1Slugs: ["hex", "detect-magic"],
  },
  paladin: {
    cantripCount: 0,
    level1Count: 2,
    cantripSlugs: [],
    level1Slugs: ["bless", "cure-wounds", "detect-magic"],
  },
  ranger: {
    cantripCount: 0,
    level1Count: 2,
    cantripSlugs: [],
    level1Slugs: ["hunters-mark", "cure-wounds", "detect-magic"],
  },
};

export interface SpellLite {
  id: string;
  slug: string;
  level: number;
  classes: string[];
}

/**
 * Picks recommended starter Cantrips & Level 1 Spells for any spellcasting class
 * so players immediately start with a playable, iconic spell loadout (still editable!).
 */
export function getRecommendedStarterSpellIds(
  classSlug: string | null | undefined,
  allSpells: SpellLite[],
): string[] {
  const slug = (classSlug ?? "").toLowerCase().trim();
  const preset = STARTER_SPELL_PRESETS[slug];
  if (!preset) return [];

  const classEligible = allSpells.filter((sp) =>
    sp.classes.map((c) => c.toLowerCase()).includes(slug),
  );
  if (classEligible.length === 0) return [];

  const bySlug = new Map(classEligible.map((sp) => [sp.slug, sp]));
  const picked: string[] = [];
  const pickedSet = new Set<string>();

  const pickBucket = (
    preferredSlugs: string[],
    spellLevel: number,
    targetCount: number,
  ) => {
    let added = 0;
    for (const s of preferredSlugs) {
      if (added >= targetCount) break;
      const match = bySlug.get(s);
      if (match && match.level === spellLevel && !pickedSet.has(match.id)) {
        picked.push(match.id);
        pickedSet.add(match.id);
        added += 1;
      }
    }
    // Fill any remaining slot from class-eligible spells of the same level
    if (added < targetCount) {
      for (const sp of classEligible) {
        if (added >= targetCount) break;
        if (sp.level === spellLevel && !pickedSet.has(sp.id)) {
          picked.push(sp.id);
          pickedSet.add(sp.id);
          added += 1;
        }
      }
    }
  };

  if (preset.cantripCount > 0) {
    pickBucket(preset.cantripSlugs, 0, preset.cantripCount);
  }
  if (preset.level1Count > 0) {
    pickBucket(preset.level1Slugs, 1, preset.level1Count);
  }

  return picked;
}
