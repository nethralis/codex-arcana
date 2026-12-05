import { z } from "zod";
import type { AdventurePack } from "./packs";
import { getShopForPack, type VillageShopCatalog } from "./shops";
import type {
  DmImprovCheatSheet,
  InteractiveActionOption,
  InteractiveTrigger,
  LocalizedText,
  StoryScene,
  StorySceneVisuals,
} from "./story-parser";
import { STORY_SCENE_VISUALS, TRIGGER_PORTRAIT_URL } from "./story-visuals";

export type MapPinType = "location" | "npc" | "trap" | "loot" | "combat";

export interface CustomMapPin {
  id: string;
  label: string;
  pinType: MapPinType;
  /** Relative horizontal coordinate (0..100%) */
  x: number;
  /** Relative vertical coordinate (0..100%) */
  y: number;
  summary: string;
  /** Optional linked interactive trigger ID (opens right Interaction Drawer!) */
  triggerId?: string;
  /** Optional linked chapter ID */
  sceneId?: string;
  isDmOnly?: boolean;
}

export interface CustomCampaignStory {
  schemaVersion: 1;
  basePackId: string | null;
  title: LocalizedText;
  subtitle: LocalizedText;
  setting: LocalizedText;
  levelRange: string;
  worldMapUrl: string;
  mapPins: CustomMapPin[];
  scenes: StoryScene[];
  visuals: Record<string, StorySceneVisuals>;
  triggerPortraits: Record<string, string>;
  shop: VillageShopCatalog;
  improvCheatSheet: DmImprovCheatSheet;
}

export interface CampaignExportPayload {
  format: "codex-arcana-campaign-v1";
  exportedAt: string;
  campaign: {
    name: string;
    setting: string;
    description: string;
    rulesetId: string;
    difficulty: "casual" | "standard" | "hard" | "deadly";
    coverPath: string | null;
    worldMapPath: string | null;
  };
  story: CustomCampaignStory;
}

export const CLASS_TAG_PRESETS: {
  value: string;
  labelId: string;
  labelEn: string;
  tags: string[];
}[] = [
  {
    value: "general",
    labelId: "Semua Party (Opsi Umum)",
    labelEn: "All Party (General Option)",
    tags: [],
  },
  {
    value: "druid_ranger",
    labelId: "[Khusus Druid / Ranger]",
    labelEn: "[Druid / Ranger Only]",
    tags: ["Druid", "Ranger"],
  },
  {
    value: "rogue",
    labelId: "[Khusus Rogue]",
    labelEn: "[Rogue Only]",
    tags: ["Rogue"],
  },
  {
    value: "cleric_paladin",
    labelId: "[Khusus Cleric / Paladin]",
    labelEn: "[Cleric / Paladin Only]",
    tags: ["Cleric", "Paladin"],
  },
  {
    value: "arcane",
    labelId: "[Khusus Wizard / Sorcerer / Warlock]",
    labelEn: "[Wizard / Sorcerer / Warlock Only]",
    tags: ["Wizard", "Sorcerer", "Warlock"],
  },
  {
    value: "bard",
    labelId: "[Khusus Bard]",
    labelEn: "[Bard Only]",
    tags: ["Bard"],
  },
  {
    value: "martial",
    labelId: "[Khusus Barbarian / Fighter / Monk]",
    labelEn: "[Barbarian / Fighter / Monk Only]",
    tags: ["Barbarian", "Fighter", "Monk"],
  },
];

export function matchClassPresetValue(classTags?: string[]): string {
  if (!classTags || classTags.length === 0) return "general";
  const key = classTags.map((t) => t.toLowerCase()).sort().join(",");
  for (const preset of CLASS_TAG_PRESETS) {
    if (
      preset.tags.length > 0 &&
      preset.tags.map((t) => t.toLowerCase()).sort().join(",") === key
    ) {
      return preset.value;
    }
  }
  return "general";
}

export const BUILTIN_ASSETS = {
  scenes: [
    { label: "Kedai Lentera Abu", url: "/scenes/makam-kedai.jpg" },
    { label: "Desa Batu Kelabu (Isometrik)", url: "/maps/menara-obsidian.jpg" },
    { label: "Hutan Pinus Bukit Makam", url: "/scenes/makam-hutan.jpg" },
    { label: "Gerbang Makam Lembah", url: "/scenes/makam-gerbang.jpg" },
    { label: "Lorong Relik & Kapel", url: "/scenes/makam-lorong.jpg" },
    { label: "Ruang Sarkofagus Boss", url: "/scenes/makam-boss.jpg" },
    { label: "Dermaga Tanjung Kelabu", url: "/scenes/mercusuar-dermaga.jpg" },
    { label: "Pesisir & Tebing Mercusuar", url: "/maps/benteng-kabut-abu.jpg" },
    { label: "Gua Pantai Air Surut", url: "/scenes/mercusuar-gua.jpg" },
    { label: "Ruang Sel Dasar Mercusuar", url: "/scenes/mercusuar-sel.jpg" },
    { label: "Puncak Lentera Mercusuar", url: "/scenes/mercusuar-boss.jpg" },
    { label: "Aula Basalt Khaz-Raka", url: "/scenes/bara-aula.jpg" },
    { label: "Peta Pegunungan Puncak Bara", url: "/maps/puncak-bara.jpg" },
    { label: "Hutan Hangus Abu", url: "/scenes/bara-hutan.jpg" },
    { label: "Gerbang Tambang Basalt", url: "/scenes/bara-gerbang.jpg" },
    { label: "Jembatan Rantai Lava", url: "/scenes/bara-jembatan.jpg" },
    { label: "Kawah Sarang Naga", url: "/scenes/bara-boss.jpg" },
  ],
  maps: [
    { label: "Peta Desa & Makam Kelabu", url: "/maps/menara-obsidian.jpg" },
    { label: "Peta Tanjung & Mercusuar", url: "/maps/benteng-kabut-abu.jpg" },
    { label: "Peta Pegunungan Puncak Bara", url: "/maps/puncak-bara.jpg" },
  ],
  portraits: [
    { label: "Kepala Desa Mira (Custom)", url: "/portraits/npcs/mira.jpg" },
    { label: "Ksatria Penjaga Garan (Custom)", url: "/portraits/npcs/garan.jpg" },
    { label: "Vexen Pencuri Makam", url: "/portraits/npcs/vexen.jpg" },
    { label: "Sir Aldren Ksatria Hampa", url: "/portraits/npcs/sir-aldren.jpg" },
    { label: "Kapten Dermaga Bram", url: "/portraits/npcs/kapten-bram.jpg" },
    { label: "Tabib Elowen", url: "/portraits/npcs/tabib-elowen.jpg" },
    { label: "Raka Penyelundup", url: "/portraits/npcs/raka.jpg" },
    { label: "Kapten Tenggelam Vane", url: "/portraits/npcs/kapten-vane.jpg" },
    { label: "Pendeta Kabut Malrik", url: "/portraits/npcs/malrik.jpg" },
    { label: "Raja Kurcaci Thorgar", url: "/portraits/npcs/raja-thorgar.jpg" },
    { label: "Empu Rune Borin", url: "/portraits/npcs/empu-borin.jpg" },
    { label: "Putri Valka Khaz-Raka", url: "/portraits/npcs/putri-valka.jpg" },
    { label: "Salamander Api", url: "/portraits/npcs/salamander.jpg" },
    { label: "Naga Merah Ignisrax", url: "/portraits/npcs/ignisrax.jpg" },
  ],
  items: [
    { label: "Surat Segel Perak", url: "/items/surat-segel-perak.jpg" },
    { label: "Cawan Sumpah Perak", url: "/items/cawan-sumpah.jpg" },
    { label: "Pedang +1 Cahaya Lembah", url: "/items/pedang-cahaya-lembah.jpg" },
    { label: "Jurnal Pendeta Malrik", url: "/items/jurnal-malrik.jpg" },
    { label: "Lentera Arwah Hijau", url: "/items/lentera-arwah.jpg" },
    { label: "Lentera Penyingkap", url: "/items/lentera-penyingkap.jpg" },
    { label: "Perisai Retak Valka", url: "/items/perisai-valka.jpg" },
    { label: "Palu Rune Es", url: "/items/palu-rune-es.jpg" },
    { label: "Batu Segel Naga Kuno", url: "/items/batu-segel-naga.jpg" },
    // v1.5.0 Newly Integrated Official SRD & Rare Loot Item Icons
    { label: "Flame Tongue (Pedang Api)", url: "/items/srd/flame-tongue.png" },
    { label: "Frost Brand (Pedang Es)", url: "/items/srd/frost-brand.png" },
    { label: "+1 Longsword", url: "/items/srd/longsword-plus-1.png" },
    { label: "+2 Longsword", url: "/items/srd/longsword-plus-2.png" },
    { label: "+1 Greataxe", url: "/items/srd/greataxe-plus-1.png" },
    { label: "+1 Longbow", url: "/items/srd/longbow-plus-1.png" },
    { label: "Dagger of Venom", url: "/items/srd/dagger-of-venom.png" },
    { label: "Wand of Magic Missiles", url: "/items/srd/wand-of-magic-missiles.png" },
    { label: "Staff of Fire", url: "/items/srd/staff-of-fire.png" },
    { label: "+1 Shield", url: "/items/srd/shield-plus-1.png" },
    { label: "+2 Shield", url: "/items/srd/shield-plus-2.png" },
    { label: "+1 Plate Armor", url: "/items/srd/plate-armor-plus-1.png" },
    { label: "Ring of Protection", url: "/items/srd/ring-of-protection.png" },
    { label: "Amulet of Health", url: "/items/srd/amulet-of-health.png" },
    { label: "Boots of Elvenkind", url: "/items/srd/boots-of-elvenkind.png" },
    { label: "Gauntlets of Ogre Power", url: "/items/srd/gauntlets-of-ogre-power.png" },
    { label: "Cloak of Protection", url: "/items/srd/cloak-of-protection.png" },
    { label: "Potion of Greater Healing", url: "/items/srd/potion-of-greater-healing.png" },
    { label: "Bag of Holding", url: "/items/srd/bag-of-holding.png" },
    { label: "Peti Harta Boss", url: "/items/srd/boss-treasure-chest.png" },
    { label: "Permata Amethyst", url: "/items/srd/amethyst-gem.png" },
    { label: "Kunci Emas", url: "/items/srd/gold-key.png" },
    { label: "Gulungan Mantra", url: "/items/srd/spell-scroll.png" },
  ],
};

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

/**
 * Clones a built-in starter AdventurePack into an independent editable CustomCampaignStory
 * so the 3 starter templates remain untouched.
 */
export function buildStoryFromAdventurePack(
  pack: AdventurePack,
): CustomCampaignStory {
  const visuals: Record<string, StorySceneVisuals> = {};
  const triggerPortraits: Record<string, string> = {};

  for (const scene of pack.storyScenes) {
    const v = STORY_SCENE_VISUALS[scene.id];
    if (v) {
      visuals[scene.id] = deepClone(v);
    }
    for (const tr of scene.triggers) {
      if (TRIGGER_PORTRAIT_URL[tr.id]) {
        triggerPortraits[tr.id] = TRIGGER_PORTRAIT_URL[tr.id]!;
      }
    }
  }

  const mapPins: CustomMapPin[] = pack.locations.map((loc) => ({
    id: `pin-${loc.slug}`,
    label: loc.name,
    pinType:
      loc.locationType === "dungeon"
        ? "combat"
        : loc.isDmOnly
          ? "trap"
          : "location",
    x: loc.mapX,
    y: loc.mapY,
    summary: loc.summary,
    isDmOnly: Boolean(loc.isDmOnly),
  }));

  return {
    schemaVersion: 1,
    basePackId: pack.id,
    title: deepClone(pack.titleLocalized),
    subtitle: deepClone(pack.subtitleLocalized),
    setting: deepClone(pack.settingLocalized),
    levelRange: pack.levelRange,
    worldMapUrl: pack.worldMapPath,
    mapPins,
    scenes: deepClone(pack.storyScenes),
    visuals,
    triggerPortraits,
    shop: deepClone(getShopForPack(pack.id)),
    improvCheatSheet: deepClone(pack.improvCheatSheet),
  };
}

/**
 * Creates a clean blank custom story from scratch ("+ Buat Cerita Custom")
 * with 1 starter chapter, interactive trigger, map pin, and village shop ready to edit.
 */
export function createBlankCustomStory(
  campaignName: string,
  setting?: string | null,
): CustomCampaignStory {
  const safeName = campaignName.trim() || "Petualangan Kustom Baru";
  const safeSetting = setting?.trim() || "Wilayah Kustom";
  const sceneId = `custom-act-1-${Date.now().toString(36)}`;
  const triggerId = "npc_pembuka";

  const starterAction: InteractiveActionOption = {
    id: "act-sapa-pembuka",
    label: { id: "Sapa & Tanya Kabar Sekitar", en: "Greet & Ask Local News" },
    rollMode: "auto",
    checkType: "skill",
    skillKey: "persuasion",
    skillLabel: { id: "Otomatis", en: "Automatic" },
    dc: 0,
    onSuccess: {
      id: "Ia menyambut ramah dan menceritakan rumor bahaya terbaru di luar tembok desa.",
      en: "They greet you warmly and share rumors of fresh trouble beyond the village walls.",
    },
    onFailure: {
      id: "Obrolan tetap berlangsung santai.",
      en: "The conversation stays friendly.",
    },
  };

  const starterCheck: InteractiveActionOption = {
    id: "act-bujuk-pembuka",
    label: { id: "Bujuk untuk Info Rahasia & Peta", en: "Persuade for Secret Intel" },
    rollMode: "check",
    checkType: "skill",
    skillKey: "persuasion",
    skillLabel: { id: "Persuasion", en: "Persuasion" },
    dc: 12,
    onSuccess: {
      id: "Ia membisikkan jalan pintas rahasia dan menyerahkan 1 Potion of Healing cadangan.",
      en: "They whisper a hidden shortcut and lend a spare Potion of Healing.",
    },
    onFailure: {
      id: "Ia belum sepenuhnya percaya dan meminta kalian membuktikan niat baik terlebih dahulu.",
      en: "They aren't convinced yet and ask you to prove your intentions first.",
    },
  };

  const starterTrigger: InteractiveTrigger = {
    id: triggerId,
    phrase: { id: "Penjaga Kedai / Pemberi Misi", en: "Innkeeper / Quest Giver" },
    category: "npc",
    npcQuote: {
      id: "“Selamat datang, para petualang! Malam ini bintang-bintang terasa gelisah...”",
      en: "“Welcome, travelers! The stars feel restless tonight...”",
    },
    contextHint: {
      id: "Klik Mode Edit untuk mengubah nama, dialog, skill check, dan opsi khusus class NPC ini.",
      en: "Toggle Edit Mode to customize this NPC's name, quote, checks, and class options.",
    },
    actions: [starterAction, starterCheck],
  };

  const starterScene: StoryScene = {
    id: sceneId,
    chapterKey: "act1",
    actNumber: 1,
    actTitle: { id: "Babak 1 · Awal Mula", en: "Act 1 · Beginning" },
    title: { id: `Pembukaan: ${safeName}`, en: `Opening: ${safeName}` },
    locationName: { id: safeSetting, en: safeSetting },
    ambientMood: "tavern",
    shopId: "kedai-batu-kelabu",
    objectives: [
      {
        id: `${sceneId}-obj-1`,
        label: {
          id: "Perkenalkan anggota party & bangun suasana awal",
          en: "Introduce party members & establish the setting",
        },
      },
      {
        id: `${sceneId}-obj-2`,
        label: {
          id: "Temui pemberi misi pertama & terima tujuan utama",
          en: "Meet the first quest giver & accept the main goal",
        },
      },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: `Malam turun perlahan di ${safeSetting}. Di balik cahaya perapian yang hangat, [[${triggerId}|Penjaga Kedai / Pemberi Misi]] mendekati meja kalian membawa kabar mendesak yang akan memulai perjalanan besar malam ini.`,
          en: `Night falls slowly over ${safeSetting}. Beside a warm hearth, the [[${triggerId}|Innkeeper / Quest Giver]] approaches your table with urgent news that sparks tonight's adventure.`,
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "Aktifkan tombol 'Mode Edit' di pojok kanan atas untuk mengubah paragraf ini, menambah babak baru, meng-upload map custom, dan menaruh pin interaktif dengan klik langsung di atas gambar!",
          en: "Toggle 'Edit Mode' at top-right to rewrite this scene, add chapters, upload a custom map, and click-to-place interactive pins directly on the artwork!",
        },
      },
    ],
    dmTips: [
      {
        id: "Gunakan Mode Edit untuk menyesuaikan cerita dengan latar belakang karakter pemainmu.",
        en: "Use Edit Mode to tailor hooks directly to your players' backstories.",
      },
    ],
    triggers: [starterTrigger],
  };

  return {
    schemaVersion: 1,
    basePackId: null,
    title: { id: safeName, en: safeName },
    subtitle: {
      id: "Cerita kampanye kustom buatan DM — bebas diedit sepenuhnya.",
      en: "DM-authored custom campaign story — 100% editable.",
    },
    setting: { id: safeSetting, en: safeSetting },
    levelRange: "Level 1–5",
    worldMapUrl: "/maps/menara-obsidian.jpg",
    mapPins: [
      {
        id: "pin-custom-start",
        label: safeSetting,
        pinType: "location",
        x: 48,
        y: 52,
        summary: "Titik awal petualangan party. Klik di Mode Edit untuk menambah pin baru.",
        triggerId,
        sceneId,
        isDmOnly: false,
      },
    ],
    scenes: [starterScene],
    visuals: {
      [sceneId]: {
        illustration: {
          imageUrl: "/scenes/makam-kedai.jpg",
          title: { id: safeSetting, en: safeSetting },
          subtitle: {
            id: "Klik pada gambar saat Mode Edit aktif untuk menambah pin interaktif baru.",
            en: "Click anywhere on the artwork in Edit Mode to place new interactive pins.",
          },
          pins: [
            {
              triggerId,
              label: { id: "Pemberi Misi", en: "Quest Giver" },
              x: 46,
              y: 58,
            },
          ],
        },
        inlinePortraits: [
          {
            triggerId,
            afterBlockIndex: 0,
            name: { id: "Penjaga Kedai / Pemberi Misi", en: "Innkeeper / Quest Giver" },
            role: { id: "NPC Pembuka · Klik untuk Edit", en: "Starter NPC · Click to Edit" },
            imageUrl: "/portraits/npcs/mira.jpg",
            kind: "npc",
          },
        ],
        inlineItems: [],
      },
    },
    triggerPortraits: {
      [triggerId]: "/portraits/npcs/mira.jpg",
    },
    shop: deepClone(getShopForPack(null)),
    improvCheatSheet: {
      dcTable: [
        {
          dc: 10,
          difficulty: { id: "DC 10 · Mudah", en: "DC 10 · Easy" },
          whenToUse: { id: "Aksi standar dengan risiko ringan", en: "Standard task with mild risk" },
          example: { id: "Membujuk warga ramah, memanjat pagar pendek", en: "Convince a friendly villager, hop a low wall" },
        },
        {
          dc: 13,
          difficulty: { id: "DC 13 · Sedang", en: "DC 13 · Medium" },
          whenToUse: { id: "Tantangan nyata atau lawan waspada", en: "Real challenge or alert opponent" },
          example: { id: "Membobol gembok tua, menyelinap di lorong gelap", en: "Pick an old lock, sneak past a guard" },
        },
        {
          dc: 15,
          difficulty: { id: "DC 15 · Sulit", en: "DC 15 · Hard" },
          whenToUse: { id: "Jebakan rumit, negosiasi tegang, sihir kuno", en: "Complex traps, tense parley, ancient runes" },
          example: { id: "Menjinakkan segel sihir, menipu pemimpin bandit", en: "Disarm an arcane ward, bluff a bandit chief" },
        },
        {
          dc: 18,
          difficulty: { id: "DC 18 · Sangat Sulit", en: "DC 18 · Very Hard" },
          whenToUse: { id: "Aksi heroik luar biasa di momen klimaks", en: "Heroic feat at a climactic turning point" },
          example: { id: "Merobohkan pilar batu raksasa, menenangkan naga", en: "Topple a massive pillar, parley with a dragon" },
        },
      ],
      npcReactions: [],
    },
  };
}

// Runtime parser for DB JSONB -> CustomCampaignStory
export function parseStoredCampaignStory(
  raw: unknown,
): CustomCampaignStory | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.scenes) || obj.scenes.length === 0) return null;
  return obj as unknown as CustomCampaignStory;
}

const localizedTextSchema = z.object({
  id: z.string(),
  en: z.string(),
});

export const campaignExportSchema = z.object({
  format: z.literal("codex-arcana-campaign-v1"),
  exportedAt: z.string().optional(),
  campaign: z.object({
    name: z.string().trim().min(2).max(120),
    setting: z.string().max(160).optional().default(""),
    description: z.string().max(4000).optional().default(""),
    rulesetId: z.string().max(40).optional().default("dnd5e-2024"),
    difficulty: z
      .enum(["casual", "standard", "hard", "deadly"])
      .optional()
      .default("standard"),
    coverPath: z.string().nullable().optional().default(null),
    worldMapPath: z.string().nullable().optional().default(null),
  }),
  story: z.object({
    schemaVersion: z.literal(1).optional().default(1),
    basePackId: z.string().nullable().optional().default(null),
    title: localizedTextSchema,
    subtitle: localizedTextSchema,
    setting: localizedTextSchema,
    levelRange: z.string(),
    worldMapUrl: z.string(),
    mapPins: z.array(z.any()).default([]),
    scenes: z.array(z.any()).min(1),
    visuals: z.record(z.string(), z.any()).default({}),
    triggerPortraits: z.record(z.string(), z.string()).default({}),
    shop: z.any().optional(),
    improvCheatSheet: z.any().optional(),
  }),
});
