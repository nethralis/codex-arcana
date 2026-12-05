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
    speed: "8 sq (40 ft)",
    statsSummary: "AC 13 · HP 11 · Speed 8 sq · Gigitan +4 (2d4+2)",
    description:
      "Satwa pelacak setia dengan Keen Hearing & Smell (Advantage pada Perception penciuman/pendengaran) serta Pack Tactics saat menyerang dekat sekutu.",
    imageUrl: "/sprites/monsters/wolf.png",
  },
  {
    id: "hound",
    name: "Anjing Pemburu Setia",
    species: "Hound",
    ac: 12,
    hp: 10,
    speed: "8 sq (40 ft)",
    statsSummary: "AC 12 · HP 10 · Speed 8 sq · Gigitan +3 (1d6+1)",
    description:
      "Anjing pendamping lincah dari seri pet companion yang sigap mendeteksi bahaya dan membantu melacak jejak musuh.",
    imageUrl: "/sprites/companions/companion-hound.png",
  },
  {
    id: "pack-hound",
    name: "Anjing Kurir Berbekal",
    species: "Pack Hound",
    ac: 12,
    hp: 12,
    speed: "8 sq (40 ft)",
    statsSummary: "AC 12 · HP 12 · Speed 8 sq · Tas Bekal (+15 lb)",
    description:
      "Anjing pembawa ransel mini yang dapat membawa ramuan cadangan atau perlengkapan ringan party selama ekspedisi.",
    imageUrl: "/sprites/companions/companion-pack-hound.png",
  },
  {
    id: "fox",
    name: "Rubah Hutan Cerdik",
    species: "Fox",
    ac: 13,
    hp: 7,
    speed: "8 sq (40 ft)",
    statsSummary: "AC 13 · HP 7 · Speed 8 sq · Stealth +5 · Keen Smell",
    description:
      "Rubah lincah berbulu oranye yang mahir menyelinap di semak-semak, mengintai perkemahan musuh, dan mencuri kunci kecil.",
    imageUrl: "/sprites/companions/companion-fox.png",
  },
  {
    id: "frost-fox",
    name: "Rubah Salju Utara",
    species: "Frost Fox",
    ac: 13,
    hp: 9,
    speed: "8 sq (40 ft)",
    statsSummary: "AC 13 · HP 9 · Speed 8 sq · Resistance Cold · Stealth +5",
    description:
      "Rubah putih berkilau es yang tahan suhu beku dan menyatu sempurna dengan kabut serta salju pegunungan.",
    imageUrl: "/sprites/companions/companion-frost-fox.png",
  },
  {
    id: "cat",
    name: "Kucing Penjaga Kedai",
    species: "Cat",
    ac: 12,
    hp: 6,
    speed: "8 sq (40 ft)",
    statsSummary: "AC 12 · HP 6 · Speed 8 sq · Climb 6 sq · Darkvision",
    description:
      "Kucing gempal namun gesit dengan indra malam tajam; mampu menyelinap ke celah sempit dan mengawasi pos jaga.",
    imageUrl: "/sprites/companions/companion-cat.png",
  },
  {
    id: "shadow-cat",
    name: "Panther / Kucing Bayangan",
    species: "Shadow Cat",
    ac: 13,
    hp: 13,
    speed: "10 sq (50 ft)",
    statsSummary: "AC 13 · HP 13 · Speed 10 sq · Climb 8 sq · Pounce",
    description:
      "Kucing bayangan lincah dengan Stealth tinggi dan kemampuan Pounce untuk menerkam musuh hingga jatuh Prone.",
    imageUrl: "/sprites/companions/companion-shadow-cat.png",
  },
  {
    id: "wisp",
    name: "Wisp Cahaya Arkanum",
    species: "Arcane Wisp",
    ac: 14,
    hp: 8,
    speed: "Fly 10 sq (50 ft)",
    statsSummary: "AC 14 · HP 8 · Fly 10 sq · Cahaya Terang 20 ft",
    description:
      "Roh cahaya mengambang yang menerangi lorong gelap tanpa obor dan mampu mengirim pesan isyarat cepat ke anggota party.",
    imageUrl: "/sprites/companions/companion-wisp.png",
  },
  {
    id: "owlbear-cub",
    name: "Anak Owlbear",
    species: "Owlbear Cub",
    ac: 13,
    hp: 18,
    speed: "6 sq (30 ft)",
    statsSummary: "AC 13 · HP 18 · Speed 6 sq · Cakar +4 (1d8+2)",
    description:
      "Anak owlbear berbulu lembut namun bertenaga besar — tangguh di garis depan dan sangat protektif terhadap pemiliknya.",
    imageUrl: "/sprites/companions/companion-owlbear-cub.png",
  },
  {
    id: "ember-hound",
    name: "Ember Hound (Anjing Bara)",
    species: "Ember Hound",
    ac: 13,
    hp: 14,
    speed: "8 sq (40 ft)",
    statsSummary: "AC 13 · HP 14 · Speed 8 sq · Gigitan Bara +4 (1d6+2 + 1d4 Fire)",
    description:
      "Satwa vulkanik berbulu bara hangat yang kebal terhadap hawa panas dan memancarkan cahaya redup 2 sq di kegelapan.",
    imageUrl: "/sprites/companions/companion-ash-hound.png",
  },
  {
    id: "owl",
    name: "Burung Hantu Pengintai",
    species: "Owl",
    ac: 11,
    hp: 3,
    speed: "Fly 12 sq (60 ft)",
    statsSummary: "AC 11 · HP 3 · Fly 12 sq · Flyby · Darkvision 24 sq",
    description:
      "Pengintai malam senyap dengan Flyby (tidak memicu Opportunity Attack saat terbang menjauh) dan penglihatan malam tajam.",
    imageUrl: "/sprites/companions/companion-wisp.png",
  },
  {
    id: "hawk",
    name: "Elang Pemburu",
    species: "Hawk",
    ac: 13,
    hp: 3,
    speed: "Fly 12 sq (60 ft)",
    statsSummary: "AC 13 · HP 3 · Fly 12 sq · Keen Sight · Cakar +5",
    description:
      "Elang pemburu bermata tajam (Advantage pada Perception penglihatan) yang mampu mengintai medan dari ketinggian.",
    imageUrl: "/sprites/companions/companion-wisp.png",
  },
  {
    id: "mastiff",
    name: "Mastiff Penjaga",
    species: "Mastiff",
    ac: 12,
    hp: 8,
    speed: "8 sq (40 ft)",
    statsSummary: "AC 12 · HP 8 · Speed 8 sq · Gigitan +3 (1d6+1 + Prone)",
    description:
      "Anjing penjaga gagah dengan indra tajam; target yang terkena gigitannya wajib STR Saving Throw DC 11 atau jatuh Prone.",
    imageUrl: "/sprites/companions/companion-hound.png",
  },
  {
    id: "panther",
    name: "Panther Bayangan",
    species: "Panther",
    ac: 12,
    hp: 13,
    speed: "10 sq (50 ft)",
    statsSummary: "AC 12 · HP 13 · Speed 10 sq · Climb 8 sq · Pounce",
    description:
      "Kucing besar lincah dengan Stealth tinggi dan kemampuan Pounce untuk menerkam musuh hingga tersungkur.",
    imageUrl: "/sprites/companions/companion-shadow-cat.png",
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
  if (triggerId === "satwa_abu" || /(anjing api|ember|bara|ash hound)/.test(hay)) {
    return getCompanionPresetById("ember-hound");
  }
  if (/(owlbear)/.test(hay)) {
    return getCompanionPresetById("owlbear-cub");
  }
  if (/(rubah|fox)/.test(hay)) {
    return /salju|frost|es/.test(hay)
      ? getCompanionPresetById("frost-fox")
      : getCompanionPresetById("fox");
  }
  if (/(wisp|roh cahaya)/.test(hay)) {
    return getCompanionPresetById("wisp");
  }
  if (/(kucing|cat)/.test(hay)) {
    return /bayangan|shadow/.test(hay)
      ? getCompanionPresetById("shadow-cat")
      : getCompanionPresetById("cat");
  }
  if (/(burung hantu|owl)/.test(hay)) {
    return getCompanionPresetById("owl");
  }
  if (/(elang|hawk|falcon|camar|seabird)/.test(hay)) {
    return getCompanionPresetById("hawk");
  }
  if (/(mastiff|anjing penjaga|dog|hound)/.test(hay)) {
    return getCompanionPresetById("mastiff");
  }
  if (/(panther|macan|harimau|leopard)/.test(hay)) {
    return getCompanionPresetById("panther");
  }
  return null;
}
