export interface CompanionPreset {
  id: string;
  name: string;
  species: string;
  ac: number;
  hp: number;
  speed: string;
  statsSummary: string;
  description: string;
  imageUrl: string;
}

export const COMPANION_PRESETS: CompanionPreset[] = [
  {
    id: "wolf",
    name: "Serigala Gunung Kelabu",
    species: "Wolf",
    ac: 13,
    hp: 11,
    speed: "40 ft",
    statsSummary: "AC 13 · HP 11 · Speed 40 ft · Gigitan +4 (2d4+2)",
    description:
      "Satwa pelacak setia dengan Keen Hearing & Smell (Advantage pada Perception penciuman/pendengaran) serta Pack Tactics saat menyerang dekat sekutu.",
    imageUrl: "/monsters/wolf.png",
  },
  {
    id: "owl",
    name: "Burung Hantu Pengintai",
    species: "Owl",
    ac: 11,
    hp: 3,
    speed: "Fly 60 ft",
    statsSummary: "AC 11 · HP 3 · Fly 60 ft · Flyby · Darkvision 120 ft",
    description:
      "Pengintai malam senyap dengan Flyby (tidak memicu Opportunity Attack saat terbang menjauh) dan penglihatan malam tajam.",
    imageUrl: "/portraits/kael-scout.jpg",
  },
  {
    id: "hawk",
    name: "Elang Pemburu",
    species: "Hawk",
    ac: 13,
    hp: 3,
    speed: "Fly 60 ft",
    statsSummary: "AC 13 · HP 3 · Fly 60 ft · Keen Sight · Cakar +5",
    description:
      "Elang pemburu bermata tajam (Advantage pada Perception penglihatan) yang mampu mengintai medan dari ketinggian.",
    imageUrl: "/portraits/kael-scout.jpg",
  },
  {
    id: "mastiff",
    name: "Mastiff Penjaga",
    species: "Mastiff",
    ac: 12,
    hp: 8,
    speed: "40 ft",
    statsSummary: "AC 12 · HP 8 · Speed 40 ft · Gigitan +3 (1d6+1 + Prone)",
    description:
      "Anjing penjaga gagah dengan indra tajam; target yang terkena gigitannya wajib STR Save DC 11 atau jatuh Prone.",
    imageUrl: "/monsters/wolf.png",
  },
  {
    id: "panther",
    name: "Panther Bayangan",
    species: "Panther",
    ac: 12,
    hp: 13,
    speed: "50 ft",
    statsSummary: "AC 12 · HP 13 · Speed 50 ft · Climb 40 ft · Pounce",
    description:
      "Kucing besar lincah dengan Stealth tinggi dan kemampuan Pounce untuk menerkam musuh hingga tersungkur.",
    imageUrl: "/monsters/wolf.png",
  },
  {
    id: "ember-hound",
    name: "Ember Hound (Anjing Bara)",
    species: "Ember Hound",
    ac: 13,
    hp: 14,
    speed: "40 ft",
    statsSummary: "AC 13 · HP 14 · Speed 40 ft · Gigitan Bara +4 (1d6+2 + 1d4 Fire)",
    description:
      "Satwa vulkanik berbulu bara hangat yang kebal terhadap hawa panas dan memancarkan cahaya redup 10 ft di kegelapan.",
    imageUrl: "/monsters/wolf.png",
  },
];

export function getCompanionPresetById(id: string | null | undefined): CompanionPreset | null {
  if (!id) return null;
  return COMPANION_PRESETS.find((p) => p.id === id) ?? null;
}

/**
 * Auto-detects the matching Animal Companion preset for built-in story triggers
 * (including `serigala_bukit` in Act 3 Makam Ksatria & `satwa_abu` in Act 2 Bara Khaz-Raka)
 * or any custom trigger whose ID/phrase mentions an animal.
 */
export function findCompanionPresetForTrigger(
  triggerId: string,
  phrase?: string,
  explicitPresetId?: string | null,
): CompanionPreset | null {
  if (explicitPresetId) {
    const exact = getCompanionPresetById(explicitPresetId);
    if (exact) return exact;
  }

  const hay = `${triggerId} ${phrase ?? ""}`.toLowerCase();
  if (triggerId === "serigala_bukit" || /(serigala|wolf|wolves)/.test(hay)) {
    return getCompanionPresetById("wolf");
  }
  if (triggerId === "satwa_abu" || /(anjing api|ember|bara|hound)/.test(hay)) {
    return getCompanionPresetById("ember-hound");
  }
  if (/(burung hantu|owl)/.test(hay)) {
    return getCompanionPresetById("owl");
  }
  if (/(elang|hawk|falcon|camar|seabird)/.test(hay)) {
    return getCompanionPresetById("hawk");
  }
  if (/(mastiff|anjing penjaga|dog)/.test(hay)) {
    return getCompanionPresetById("mastiff");
  }
  if (/(panther|macan|harimau|leopard)/.test(hay)) {
    return getCompanionPresetById("panther");
  }
  return null;
}
