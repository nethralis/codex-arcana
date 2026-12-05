import type { ItemCategory, ItemRarity } from "@/types/database";
import type { InteractiveTrigger, LocalizedText } from "./story-parser";

export interface NpcGiftPreset {
  id: string;
  name: string;
  quantity: number;
  category: ItemCategory;
  rarity: ItemRarity;
  weight: number;
  description: string;
}

const DEFAULT_GIFT_PRESETS: NpcGiftPreset[] = [
  {
    id: "preset-potion",
    name: "Potion of Healing",
    quantity: 1,
    category: "consumable",
    rarity: "common",
    weight: 0.5,
    description: "Ramuan merah pemulih 2d4 + 2 HP saat diminum (Bonus Action).",
  },
  {
    id: "preset-oil-torch",
    name: "Obor Minyak",
    quantity: 1,
    category: "gear",
    rarity: "common",
    weight: 1,
    description:
      "Obor berlapis minyak tahan angin yang menerangi lorong gelap (20 ft terang + 20 ft redup).",
  },
  {
    id: "preset-warehouse-key",
    name: "Kunci Gudang",
    quantity: 1,
    category: "gear",
    rarity: "common",
    weight: 0.1,
    description:
      "Kunci besi tua pemberian NPC untuk membuka pintu atau gudang terkunci tanpa membobol gembok.",
  },
  {
    id: "preset-badge",
    name: "Lencana Penjaga",
    quantity: 1,
    category: "treasure",
    rarity: "common",
    weight: 0.2,
    description:
      "Lencana resmi sebagai tanda izin masuk atau bukti kepercayaan di hadapan penjaga & warga setempat.",
  },
];

const KEYWORD_MATCHERS: { pattern: RegExp; preset: NpcGiftPreset }[] = [
  {
    pattern: /(potion of healing|ramuan penyembuh|healing potion|ramuan)/i,
    preset: DEFAULT_GIFT_PRESETS[0]!,
  },
  {
    pattern: /(obor minyak|oil torch|lentera|lantern|obor|torch)/i,
    preset: DEFAULT_GIFT_PRESETS[1]!,
  },
  {
    pattern: /(kunci gudang|kunci makam|kunci gerbang|kunci|key)/i,
    preset: DEFAULT_GIFT_PRESETS[2]!,
  },
  {
    pattern: /(lencana|emblem|medali|segel|badge|signet)/i,
    preset: DEFAULT_GIFT_PRESETS[3]!,
  },
  {
    pattern: /(air suci|holy water)/i,
    preset: {
      id: "preset-holy-water",
      name: "Holy Water (Air Suci)",
      quantity: 1,
      category: "consumable",
      rarity: "common",
      weight: 1,
      description:
        "Botol air suci yang menimbulkan 2d6 Radiant damage saat dilemparkan ke Undead atau Fiend.",
    },
  },
  {
    pattern: /(antitoxin|penawar racun)/i,
    preset: {
      id: "preset-antitoxin",
      name: "Antitoxin (Penawar Racun)",
      quantity: 1,
      category: "consumable",
      rarity: "common",
      weight: 0.2,
      description:
        "Memberikan Advantage pada Saving Throw melawan racun (Poison) selama 1 jam.",
    },
  },
  {
    pattern: /(surat|gulungan|jurnal|peta|letter|scroll|journal|map)/i,
    preset: {
      id: "preset-letter",
      name: "Surat Petunjuk Bersegel",
      quantity: 1,
      category: "treasure",
      rarity: "common",
      weight: 0.1,
      description:
        "Dokumen petunjuk penting dari NPC yang memuat rahasia atau arah lokasi tujuan berikutnya.",
    },
  },
  {
    pattern: /(perak|silver)/i,
    preset: {
      id: "preset-silver-oil",
      name: "Minyak Perak (Silver Oil)",
      quantity: 1,
      category: "consumable",
      rarity: "uncommon",
      weight: 0.5,
      description:
        "Oleskan ke senjata agar serangannya menembus kekebalan monster bayangan & Werewolf selama 1 jam.",
    },
  },
];

function readText(val: LocalizedText | undefined): string {
  if (!val) return "";
  return `${val.id ?? ""} ${val.en ?? ""}`;
}

/**
 * Extracts contextual NPC gift presets from a trigger's dialogue/results and any scene inline items,
 * always keeping quick baseline gifts available so the DM can hand out items in 1 click.
 */
export function buildNpcGiftPresets(
  trigger: InteractiveTrigger | null | undefined,
  sceneInlineItems?: {
    id: string;
    name: LocalizedText;
    visibleDescription: LocalizedText;
    rarity?: string;
  }[],
  locale: "id" | "en" = "id",
): NpcGiftPreset[] {
  const result: NpcGiftPreset[] = [];
  const seen = new Set<string>();

  const pushUnique = (preset: NpcGiftPreset) => {
    const key = preset.name.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(preset);
  };

  // 1. Prioritize scene inline items (e.g. story artifacts/letters/keys)
  for (const item of sceneInlineItems ?? []) {
    const name = (item.name[locale] || item.name.id || item.name.en).trim();
    const desc = (
      item.visibleDescription[locale] ||
      item.visibleDescription.id ||
      item.visibleDescription.en
    ).trim();
    const validRarity: ItemRarity =
      item.rarity === "uncommon" ||
      item.rarity === "rare" ||
      item.rarity === "very_rare" ||
      item.rarity === "legendary" ||
      item.rarity === "artifact"
        ? item.rarity
        : "common";
    pushUnique({
      id: `inline-${item.id}`,
      name,
      quantity: 1,
      category: validRarity === "common" ? "gear" : "magic",
      rarity: validRarity,
      weight: 1,
      description: desc,
    });
  }

  // 2. Scan trigger context, quote, and action outcomes for mentioned items
  if (trigger) {
    const blob = [
      readText(trigger.phrase),
      readText(trigger.contextHint),
      readText(trigger.npcQuote),
      ...trigger.actions.map(
        (a) => `${readText(a.label)} ${readText(a.onSuccess)}`,
      ),
    ].join(" ");

    for (const matcher of KEYWORD_MATCHERS) {
      if (matcher.pattern.test(blob)) {
        pushUnique(matcher.preset);
      }
    }
  }

  // 3. Ensure core quick presets (Potion, Obor Minyak, Kunci Gudang, Lencana) are always available
  for (const base of DEFAULT_GIFT_PRESETS) {
    pushUnique(base);
  }

  return result.slice(0, 8);
}

export interface LiveItemGiftPayload {
  giverName: string;
  itemName: string;
  quantity: number;
  category: string;
  rarity: string;
  description: string;
  recipients: {
    userId: string;
    characterId: string;
    characterName: string;
  }[];
}

export function formatNpcGiftPopupMessage(input: {
  quantity: number;
  itemName: string;
  giverName: string;
}): string {
  const qty = Math.max(1, Math.trunc(input.quantity));
  return `Kamu menerima ${qty}× ${input.itemName} dari ${input.giverName} — masuk ke Inventory!`;
}
