/**
 * Official D&D 5e (2024) Class Profiles, Subclass Summaries,
 * Weapon Proficiency Matcher, Ammo Highlighter, & Active Combat Class Features.
 */

export interface ClassProfile5e2024 {
  slug: string;
  isSpellcaster: boolean;
  spellcasterKind: "full" | "half" | "pact" | "martial";
  roleTag: string;
  pros: string[];
  cons: string[];
  martialSpotlight?: string;
}

export const CLASS_PROFILES_5E2024: Record<string, ClassProfile5e2024> = {
  barbarian: {
    slug: "barbarian",
    isSpellcaster: false,
    spellcasterKind: "martial",
    roleTag: "Tank Garis Depan & Brutal Melee",
    pros: [
      "HP terbesar di D&D (d12) + Resistensi damage fisik saat Rage aktif",
      "Output damage melee konsisten tinggi tanpa pernah kehabisan Spell Slot",
      "Reckless Attack memberi Advantage kapan saja saat menyerang jarak dekat",
    ],
    cons: [
      "Jangkauan jarak jauh terbatas dan rentan terhadap Saving Throw mental (WIS/INT)",
      "Tidak bisa merapal spell selama Rage aktif",
    ],
    martialSpotlight:
      "Tanpa Spell Slot pun Barbarian adalah monster garis depan! Rage memangkas setengah damage fisik musuh sambil menambah bonus damage di tiap ayunan senjata, membuatmu hampir mustahil dijatuhkan di awal hingga akhir pertarungan.",
  },
  bard: {
    slug: "bard",
    isSpellcaster: true,
    spellcasterKind: "full",
    roleTag: "Support, Kontrol & Master Skill",
    pros: [
      "Full Spellcaster serbaguna dengan spell kontrol, buff, dan healing",
      "Bardic Inspiration menyelamatkan serangan & saving throw kritis teman",
      "Jack of All Trades & Expertise membuatmu unggul di hampir semua Skill Check",
    ],
    cons: [
      "AC & HP sedang; tidak ideal menahan serangan langsung di garis depan",
      "Damage langsung tunggal lebih kecil dibanding striker murni",
    ],
  },
  cleric: {
    slug: "cleric",
    isSpellcaster: true,
    spellcasterKind: "full",
    roleTag: "Healer Utama, Buffer & Pejuang Suci",
    pros: [
      "Full Spellcaster dengan healing terbaik & spell Radiant (Guiding Bolt, Spirit Guardians)",
      "Bisa memakai Armor sedang/berat + Perisai sehingga jauh lebih tangguh dari penyihir biasa",
      "Channel Divinity memberi efek pemulihan atau pengusir Undead tanpa habiskan Spell Slot",
    ],
    cons: [
      "Banyak spell kuat membutuhkan Concentration sehingga harus jaga posisi",
      "Ketergantungan tinggi pada Wisdom dan manajemen Spell Slot",
    ],
  },
  druid: {
    slug: "druid",
    isSpellcaster: true,
    spellcasterKind: "full",
    roleTag: "Pengendali Alam & Shapeshifter",
    pros: [
      "Wild Shape mengubahmu menjadi satwa dengan tambahan Temp HP & utilitas eksplorasi",
      "Spell kontrol medan (Entangle, Spike Growth) & healing sangat fleksibel",
      "Bisa mengganti daftar spell yang disiapkan setiap selesai Long Rest",
    ],
    cons: [
      "Banyak spell andalan menggunakan Concentration",
      "Kurva belajar lebih tinggi karena mengelola spell sekaligus bentuk Wild Shape",
    ],
  },
  fighter: {
    slug: "fighter",
    isSpellcaster: false,
    spellcasterKind: "martial",
    roleTag: "Ahli Senjata & Taktisi Tempur",
    pros: [
      "Mahir semua senjata & seluruh zirah (termasuk Heavy Armor + Perisai)",
      "Second Wind (heal mandiri) & Action Surge (+1 Action penuh) pulih cukup lewat Short Rest",
      "Extra Attack terbanyak di game + Weapon Mastery yang konsisten setiap ronde",
    ],
    cons: [
      "Utilitas di luar pertarungan (sihir/investigasi) lebih terbatas",
      "Tidak punya spell area (AoE) kecuali memilih subkelas Eldritch Knight",
    ],
    martialSpotlight:
      "Fighter tidak butuh Spell Slot untuk mendominasi Battle Map! Dengan zirah penuh, Second Wind untuk bertahan hidup, dan Action Surge untuk menggandakan serangan dalam 1 giliran, Fighter tetap stabil 100% kuat bahkan saat para penyihir sudah kehabisan slot sihir.",
  },
  monk: {
    slug: "monk",
    isSpellcaster: false,
    spellcasterKind: "martial",
    roleTag: "Petarung Lincah & Skirmisher Cepat",
    pros: [
      "Mobilitas tertinggi di peta + banyak serangan bertubi-tubi via Martial Arts & Flurry of Blows",
      "Deflect Attacks & Patient Defense membuatmu sangat sulit disentuh musuh",
      "Focus Points (Ki) pulih penuh tiap Short Rest — selalu siap tempur",
    ],
    cons: [
      "Membutuhkan 2 atribut tinggi sekaligus (DEX + WIS) untuk AC dan DC maksimal",
      "HP (d8) lebih tipis dari Fighter/Barbarian jika terkepung",
    ],
    martialSpotlight:
      "Monk mengubah seluruh tubuhnya menjadi senjata! Tanpa perlu zirah berat maupun Spell Slot, kamu melesat melintasi Battle Map, melepaskan 2–3 pukulan per giliran lewat Flurry of Blows, lalu mundur atau menangkis serangan musuh dengan Focus Points yang pulih cepat.",
  },
  paladin: {
    slug: "paladin",
    isSpellcaster: true,
    spellcasterKind: "half",
    roleTag: "Ksatria Suci, Burst Smite & Pelindung Party",
    pros: [
      "Divine Smite menghasilkan ledakan damage Radiant masif terutama saat Critical Hit",
      "Lay on Hands memberi healing instan yang akurat + Heavy Armor & Perisai",
      "Aura of Protection (Lv 6+) melindungi seluruh party dari Saving Throw musuh",
    ],
    cons: [
      "Half-caster dengan jumlah Spell Slot terbatas — harus bijak antara Smite dan spell",
      "Mobilitas & serangan jarak jauh lemah",
    ],
  },
  ranger: {
    slug: "ranger",
    isSpellcaster: true,
    spellcasterKind: "half",
    roleTag: "Pemanah Jitu, Pengintai & Survivalis",
    pros: [
      "Damage jarak jauh/melee tajam dengan Hunter's Mark + Weapon Mastery",
      "Unggul dalam eksplorasi, Perception, Stealth, dan melacak jejak musuh",
      "Half-caster dengan spell utilitas & healing darurat (Cure Wounds, Goodberry)",
    ],
    cons: [
      "Banyak kemampuan inti bersaing memakai Bonus Action & Concentration",
      "Spell Slot terbatas dibandingkan full caster",
    ],
  },
  rogue: {
    slug: "rogue",
    isSpellcaster: false,
    spellcasterKind: "martial",
    roleTag: "Pembunuh Bayangan & Ahli Skill",
    pros: [
      "Sneak Attack menghasilkan ledakan damage tunggal besar GRATIS tiap giliran tanpa slot",
      "Cunning Action (Lv 2+) memberi Dash/Disengage/Hide sebagai Bonus Action setiap ronde",
      "4 Skill + Expertise (2× PB) menjadikan Rogue raja jebakan, kunci, dan Stealth",
    ],
    cons: [
      "Hanya 1 serangan per Action — jika meleset, damage giliran tersebut hilang",
      "AC & HP sedang sehingga wajib memanfaatkan posisi dan Disengage",
    ],
    martialSpotlight:
      "Rogue adalah bukti bahwa kelas tanpa sihir bisa jadi paling mematikan dan licin! Sneak Attack memberi dadu damage ekstra tanpa batas pemakaian, dan mulai Level 2 Cunning Action membiarkanmu menyerang lalu langsung Disengage/Dash menjauh setiap giliran.",
  },
  sorcerer: {
    slug: "sorcerer",
    isSpellcaster: true,
    spellcasterKind: "full",
    roleTag: "Perapal Sihir Bawaan & Metamagic Burst",
    pros: [
      "Innate Sorcery & Metamagic memperkuat, menggandakan, atau mempercepat spell",
      "Jumlah Cantrip awal terbanyak (4 Cantrip di Lv 1) + CON Saving Throw bawaan",
      "Potensi damage area (AoE) dan burst sihir sangat tinggi",
    ],
    cons: [
      "HP terkecil (d6) dan tanpa profisiensi zirah",
      "Pilihan spell yang disiapkan lebih ketat daripada Wizard",
    ],
  },
  warlock: {
    slug: "warlock",
    isSpellcaster: true,
    spellcasterKind: "pact",
    roleTag: "Perapal Perjanjian & Eldritch Blaster",
    pros: [
      "Pact Magic Spell Slots selalu aktif di level tertinggi & pulih penuh saat Short Rest",
      "Eldritch Blast + Eldritch Invocations memberi damage jarak jauh konstan tiap ronde",
      "Sangat fleksibel dikustomisasi (melee Pact of the Blade atau caster jarak jauh)",
    ],
    cons: [
      "Jumlah Spell Slot per pertarungan sangat sedikit (2 slot hingga Lv 10)",
      "Membutuhkan Short Rest rutin agar potensi penuhnya terasa",
    ],
  },
  wizard: {
    slug: "wizard",
    isSpellcaster: true,
    spellcasterKind: "full",
    roleTag: "Sarjana Sihir & Kolektor Spell Terluas",
    pros: [
      "Daftar spell paling luas dan kuat di seluruh D&D (damage, kontrol, utilitas, Ritual)",
      "Arcane Recovery memulihkan Spell Slot terpakai saat istirahat singkat",
      "Bisa menyalin spell baru dari gulungan ke Spellbook sepanjang campaign",
    ],
    cons: [
      "HP paling rapuh (d6) dan tanpa profisiensi zirah — sangat butuh perlindungan tank",
      "Sangat bergantung pada Spell Slot dan penempatan posisi yang aman",
    ],
  },
};

export function getClassProfile5e2024(
  classSlug: string | null | undefined,
): ClassProfile5e2024 {
  const key = (classSlug ?? "").toLowerCase().trim();
  return (
    CLASS_PROFILES_5E2024[key] ?? {
      slug: key || "adventurer",
      isSpellcaster: false,
      spellcasterKind: "martial",
      roleTag: "Petualang Serbaguna",
      pros: ["Fleksibel di pertarungan maupun eksplorasi"],
      cons: ["Perlu memilih spesialisasi sesuai kebutuhan party"],
    }
  );
}

/** Concise Indonesian mechanical highlights for official D&D 5e 2024 subclasses (Lv 3+). */
export const SUBCLASS_MECHANIC_SUMMARIES: Record<
  string,
  { headline: string; features: string[] }
> = {
  champion: {
    headline: "Kritikal Lebih Sering & Atletisme Unggul",
    features: [
      "Improved Critical (Lv 3): Lemparan d20 bernilai 19–20 langsung dihitung Critical Hit!",
      "Remarkable Athlete (Lv 3): Advantage pada Initiative & Athletics + gerak setengah Speed gratis setelah Critical Hit.",
    ],
  },
  "battle-master": {
    headline: "Taktik Manuver & Superiority Dice",
    features: [
      "Combat Superiority (Lv 3): 4× Superiority Dice (d8) untuk manuver taktis (Trip, Riposte, Precision Attack) yang pulih saat Short Rest.",
      "Student of War (Lv 3): Tambahan profisiensi 1 alat tukang + 1 skill taktis.",
    ],
  },
  "eldritch-knight": {
    headline: "Ksatria Pedang & Sihir Pelindung",
    features: [
      "Spellcasting (Lv 3): Membuka spell Wizard (Shield, Absorb Elements, Booming Blade) yang bisa dipakai bersama zirah berat.",
      "War Bond (Lv 3): Mengikat senjata agar tak bisa dilucuti dan bisa dipanggil ke tangan via Bonus Action.",
    ],
  },
  berserker: {
    headline: "Amarah Murni & Damage Brutal",
    features: [
      "Frenzy (Lv 3): Saat Rage & Reckless Attack, serangan pertama yang kena menambah +2d6 damage ekstra!",
      "Mindless Rage (Lv 6): Kebal terhadap kondisi Charmed dan Frightened selama Rage.",
    ],
  },
  "wild-heart": {
    headline: "Roh Satwa & Ketahanan Ekstrem",
    features: [
      "Rage of the Wilds (Lv 3): Pilih roh Bear (resistensi hampir semua elemen), Eagle (Dash/Disengage Bonus Action), atau Wolf (Advantage untuk sekutu).",
    ],
  },
  thief: {
    headline: "Kecepatan Tangan & Akrobatik",
    features: [
      "Fast Hands (Lv 3): Gunakan item, kunci, atau objek sebagai Bonus Action lewat Cunning Action.",
      "Second-Story Work (Lv 3): Kecepatan memanjat penuh + lompatan berbasis DEX.",
    ],
  },
  assassin: {
    headline: "Serangan Pembuka Mematikan",
    features: [
      "Assassinate (Lv 3): Advantage pada Initiative & serangan terhadap musuh yang belum bertindak + bonus damage setara Level Rogue!",
      "Assassin's Tools (Lv 3): Profisiensi Disguise Kit & Poisoner's Kit.",
    ],
  },
  "arcane-trickster": {
    headline: "Ilusi, Tipu Daya & Mage Hand",
    features: [
      "Spellcasting (Lv 3): Membuka spell Ilusi & Enchantment Wizard + Mage Hand tak terlihat untuk mencopet & membuka kunci dari jauh.",
    ],
  },
  evoker: {
    headline: "Ahli Ledakan Elemen Aman Party",
    features: [
      "Evocation Savant & Potent Cantrip (Lv 3): Cantrip tetap memberi setengah damage meski musuh sukses Saving Throw; spell AoE bisa dibentuk agar tak melukai sekutu.",
    ],
  },
  abjurer: {
    headline: "Pelindung Arcane Ward",
    features: [
      "Arcane Ward (Lv 3): Perisai sihir pelindung yang menyerap damage sebelum HP aslimu berkurang dan terisi ulang saat merapal spell Abjuration.",
    ],
  },
  "life-domain": {
    headline: "Penyembuh Utama Party",
    features: [
      "Disciple of Life (Lv 3): Semua spell healing memulihkan tambahan +2 + level spell HP!",
      "Preserve Life (Lv 3): Channel Divinity untuk memulihkan HP banyak sekutu sekaligus dalam radius 30 ft.",
    ],
  },
  "light-domain": {
    headline: "Cahaya Pembakar & Warding Flare",
    features: [
      "Warding Flare (Lv 3): Reaction untuk memberi Disadvantage pada serangan musuh yang mengarah kepadamu atau sekutu.",
      "Radiance of the Dawn (Lv 3): Ledakan cahaya Radiant AoE dari Channel Divinity.",
    ],
  },
  "war-domain": {
    headline: "Pendeta Medan Perang",
    features: [
      "War Priest (Lv 3): Melakukan 1 serangan senjata tambahan sebagai Bonus Action.",
      "Guided Strike (Lv 3): Channel Divinity +10 pada lemparan serangan agar hampir pasti kena.",
    ],
  },
  devotion: {
    headline: "Senjata Suci & Pelindung Cahaya",
    features: [
      "Sacred Weapon (Lv 3): Tambahkan modifier CHA ke setiap Attack Roll senjatamu selama 10 menit + memancarkan cahaya terang.",
    ],
  },
  vengeance: {
    headline: "Pemburu Boss & Advantage Konstan",
    features: [
      "Vow of Enmity (Lv 3): Bonus Action untuk mendapat Advantage pada seluruh serangan terhadap 1 target Boss selama 1 menit!",
    ],
  },
  hunter: {
    headline: "Pemburu Monster Presisi",
    features: [
      "Hunter's Prey (Lv 3): Pilih Colossus Slayer (+1d8 damage per giliran ke musuh terluka) atau Horde Breaker (serangan ekstra ke musuh bersebelahan).",
    ],
  },
  "beast-master": {
    headline: "Rekan Satwa Primal di Pertarungan",
    features: [
      "Primal Companion (Lv 3): Memanggil satwa setia (Land/Sky/Sea) yang ikut bertarung menggunakan Bonus Action-mu.",
    ],
  },
  lore: {
    headline: "Pengetahuan Luas & Cutting Words",
    features: [
      "Cutting Words (Lv 3): Reaction untuk mengurangi hasil serangan atau damage musuh memakai dadu Bardic Inspiration!",
      "Bonus Proficiencies (Lv 3): Tambahan 3 Skill Proficiency bebas.",
    ],
  },
  valor: {
    headline: "Bard Pejuang & Inspirasi Tempur",
    features: [
      "Combat Inspiration (Lv 3): Sekutu dapat menambah dadu Bardic Inspiration ke damage serangan atau ke AC sebagai Reaction.",
      "Martial Training (Lv 3): Profisiensi Medium Armor, Perisai, dan Martial Weapons.",
    ],
  },
  "open-hand": {
    headline: "Master Seni Bela Diri & Kontrol",
    features: [
      "Open Hand Technique (Lv 3): Serangan Flurry of Blows dapat menjatuhkan musuh (Prone), mendorong 15 ft, atau memblokir Reaction mereka.",
    ],
  },
  shadow: {
    headline: "Ninja Bayangan & Darkness",
    features: [
      "Shadow Arts (Lv 3): Merapal Darkness yang bisa kamu lihat menembusnya, plus teleportasi antar bayangan di level lanjut.",
    ],
  },
  draconic: {
    headline: "Sisik Naga & Sihir Elemen Kuat",
    features: [
      "Draconic Resilience (Lv 3): +1 Max HP tiap level & AC dasar 10 + DEX + CHA tanpa memakai zirah!",
    ],
  },
  "wild-magic": {
    headline: "Sihir Tak Terduga & Tides of Chaos",
    features: [
      "Tides of Chaos (Lv 3): Ambil Advantage instan pada 1 Attack Roll, Ability Check, atau Saving Throw!",
    ],
  },
  fiend: {
    headline: "Daya Tahan Iblis & Spell Api",
    features: [
      "Dark One's Blessing (Lv 3): Setiap kali musuh di dekatmu tumbang, kamu langsung mendapat Temporary HP (CHA mod + Level Warlock).",
    ],
  },
  archfey: {
    headline: "Teleportasi Fey & Tipu Daya",
    features: [
      "Steps of the Fey (Lv 3): Misty Step gratis beberapa kali per Long Rest dengan efek tambahan (Temp HP atau Taunt).",
    ],
  },
  moon: {
    headline: "Shapeshifter Tempur Utama",
    features: [
      "Circle Forms (Lv 3): Berubah menjadi satwa tempur lebih kuat dengan AC tinggi, Temp HP besar (3 × Level Druid), dan tetap bisa merapal spell tertentu.",
    ],
  },
  land: {
    headline: "Perapal Sihir Alam & Recovery",
    features: [
      "Circle Spells & Land's Aid (Lv 3): Spell bioma selalu siap + aksi penyembuhan/damage area berbasis Wild Shape.",
    ],
  },
};

export function getSubclassMechanicSummary(
  subclassSlug: string | null | undefined,
  fallbackDescription?: string | null,
): { headline: string; features: string[] } {
  const key = (subclassSlug ?? "").toLowerCase().trim();
  if (SUBCLASS_MECHANIC_SUMMARIES[key]) {
    return SUBCLASS_MECHANIC_SUMMARIES[key]!;
  }
  // Fuzzy partial match (e.g. "path-of-the-berserker" -> "berserker")
  for (const [k, val] of Object.entries(SUBCLASS_MECHANIC_SUMMARIES)) {
    if (key.includes(k) || k.includes(key)) {
      return val;
    }
  }
  return {
    headline: "Spesialisasi Subkelas (Aktif mulai Lv 3)",
    features: fallbackDescription
      ? [fallbackDescription]
      : ["Membuka kemampuan unik dan gaya bertarung khas subkelas ini mulai Level 3."],
  };
}

// =============================================================================
// WEAPON PROFICIENCY & SMART AMMUNITION DETECTION (Character Creator)
// =============================================================================

const MARTIAL_WEAPON_KEYWORDS = [
  "battleaxe",
  "flail",
  "glaive",
  "greataxe",
  "greatsword",
  "halberd",
  "lance",
  "longsword",
  "maul",
  "morningstar",
  "pike",
  "rapier",
  "scimitar",
  "shortsword",
  "trident",
  "war pick",
  "warhammer",
  "whip",
  "blowgun",
  "hand crossbow",
  "heavy crossbow",
  "longbow",
  "musket",
  "pistol",
  "net",
];

/** Official D&D 5e (2024) default weapon proficiencies by class slug. */
export function getDefaultWeaponProficienciesForClass(
  classSlug: string | null | undefined,
): string[] {
  const slug = (classSlug ?? "").trim().toLowerCase();
  switch (slug) {
    case "barbarian":
    case "fighter":
    case "paladin":
    case "ranger":
      return ["Simple weapons", "Martial weapons"];
    case "rogue":
      return ["Simple weapons", "Shortsword", "Rapier", "Scimitar", "Hand Crossbow", "Whip"];
    case "monk":
      return ["Simple weapons", "Shortsword"];
    case "bard":
      return ["Simple weapons", "Hand Crossbow", "Longsword", "Rapier", "Shortsword"];
    case "cleric":
    case "druid":
    case "warlock":
      return ["Simple weapons"];
    case "sorcerer":
    case "wizard":
      return ["Dagger", "Dart", "Sling", "Quarterstaff", "Light Crossbow"];
    default:
      return ["Simple weapons", "Martial weapons"];
  }
}

/**
 * Checks whether a given weapon is proficient for a class's weapon proficiencies list.
 */
export function isWeaponProficientForClass(
  weapon: { name: string; slug?: string | null; category?: string | null },
  classWeaponProficiencies: string[],
  classSlug?: string | null,
): boolean {
  if (weapon.category && weapon.category !== "weapon") return true;

  const profs = classWeaponProficiencies.map((p) => p.toLowerCase());
  const wName = weapon.name.toLowerCase();
  const wSlug = (weapon.slug ?? "").toLowerCase().replace(/-/g, " ");

  const isMartial = MARTIAL_WEAPON_KEYWORDS.some(
    (kw) => wName.includes(kw) || wSlug.includes(kw),
  );

  if (profs.some((p) => p.includes("all") || p.includes("martial"))) {
    if (isMartial) return true;
  }
  if (profs.some((p) => p.includes("simple") || p.includes("all"))) {
    if (!isMartial) return true;
  }

  // Named weapon proficiencies (e.g. Rogue: rapiers, shortswords, hand crossbows, longswords; Druid: scimitars; Wizard: daggers, darts, slings, quarterstaffs, light crossbows)
  for (const p of profs) {
    const singular = p.replace(/s$/, "").trim();
    if (singular.length >= 3 && (wName.includes(singular) || wSlug.includes(singular))) {
      return true;
    }
  }

  // Fallback for 2024 PHB Rogue/Monk/Bard specific proficiencies if DB strings are terse
  const slug = (classSlug ?? "").toLowerCase();
  if (slug === "rogue" && (wName.includes("rapier") || wName.includes("shortsword") || wName.includes("hand crossbow") || wName.includes("scimitar") || wName.includes("whip"))) {
    return true;
  }
  if (slug === "monk" && wName.includes("shortsword")) {
    return true;
  }

  return false;
}

export function isAmmoItem(item: { name: string; slug?: string | null }): boolean {
  const n = `${item.name} ${item.slug ?? ""}`.toLowerCase();
  return (
    n.includes("arrow") ||
    n.includes("bolt") ||
    n.includes("bullet") ||
    n.includes("needle") ||
    n.includes("amunisi")
  );
}

export function detectNeededAmmoForItems(
  items: Array<{ name: string; slug?: string | null }>,
): { needsArrows: boolean; needsBolts: boolean } {
  let needsArrows = false;
  let needsBolts = false;
  for (const item of items) {
    const n = `${item.name} ${item.slug ?? ""}`.toLowerCase();
    if (n.includes("crossbow")) {
      needsBolts = true;
    } else if (n.includes("shortbow") || n.includes("longbow") || /\bbow\b/.test(n)) {
      needsArrows = true;
    }
  }
  return { needsArrows, needsBolts };
}

// =============================================================================
// ACTIVE CLASS COMBAT FEATURES (Battle Map Mini ⭐ Tray & Level-Up Badge)
// =============================================================================

export type ClassCombatFeatureId =
  | "fighter_second_wind"
  | "fighter_action_surge"
  | "barbarian_rage"
  | "barbarian_reckless_attack"
  | "rogue_cunning_dash"
  | "rogue_cunning_disengage"
  | "rogue_sneak_attack"
  | "monk_flurry_of_blows"
  | "monk_patient_defense"
  | "paladin_lay_on_hands"
  | "paladin_divine_smite"
  | "bard_inspiration"
  | "wizard_arcane_recovery"
  | "cleric_channel_divinity"
  | "druid_wild_shape"
  | "sorcerer_innate_sorcery"
  | "warlock_magical_cunning"
  | "ranger_hunters_mark";

export type ClassFeatureRestSchedule = "short" | "long" | "short_at_5" | "none";

export interface ClassCombatFeatureSpec {
  id: ClassCombatFeatureId;
  classSlug: string;
  minLevel: number;
  name: string;
  icon: string;
  economy: "action" | "bonus_action" | "free";
  restReset: ClassFeatureRestSchedule;
  shortEffect: string;
  /** Condition tag or mechanical cue applied when activated in Battle Map */
  combatEffectKind:
    | "heal_self"
    | "extra_action"
    | "rage"
    | "bonus_dash"
    | "bonus_disengage"
    | "bonus_dodge"
    | "buff_self"
    | "smite_boost"
    | "inspire_ally"
    | "recover_slot"
    | "temp_hp_self";
}

export const ALL_CLASS_COMBAT_FEATURES: ClassCombatFeatureSpec[] = [
  // FIGHTER
  {
    id: "fighter_second_wind",
    classSlug: "fighter",
    minLevel: 1,
    name: "Second Wind",
    icon: "💚",
    economy: "bonus_action",
    restReset: "short",
    shortEffect: "Pulihkan 1d10 + Level HP sebagai Bonus Action.",
    combatEffectKind: "heal_self",
  },
  {
    id: "fighter_action_surge",
    classSlug: "fighter",
    minLevel: 2,
    name: "Action Surge",
    icon: "⚡",
    economy: "free",
    restReset: "short",
    shortEffect: "Reset Action utama (+1 Action penuh di giliran ini!).",
    combatEffectKind: "extra_action",
  },

  // BARBARIAN
  {
    id: "barbarian_rage",
    classSlug: "barbarian",
    minLevel: 1,
    name: "Rage",
    icon: "🔥",
    economy: "bonus_action",
    restReset: "long",
    shortEffect: "Bonus +2 DMG melee & Resistensi damage fisik.",
    combatEffectKind: "rage",
  },
  {
    id: "barbarian_reckless_attack",
    classSlug: "barbarian",
    minLevel: 2,
    name: "Reckless Attack",
    icon: "🪓",
    economy: "free",
    restReset: "none",
    shortEffect: "Advantage serangan melee giliran ini (musuh jg Adv padamu).",
    combatEffectKind: "buff_self",
  },

  // ROGUE (Unlocks active combat tray starting at Level 2 per D&D 5e Cunning Action!)
  {
    id: "rogue_cunning_dash",
    classSlug: "rogue",
    minLevel: 2,
    name: "Cunning Dash",
    icon: "💨",
    economy: "bonus_action",
    restReset: "none",
    shortEffect: "Cunning Action: Gerak 2× sq menggunakan Bonus Action.",
    combatEffectKind: "bonus_dash",
  },
  {
    id: "rogue_cunning_disengage",
    classSlug: "rogue",
    minLevel: 2,
    name: "Cunning Disengage",
    icon: "🌀",
    economy: "bonus_action",
    restReset: "none",
    shortEffect: "Cunning Action: Mundur aman tanpa Opportunity Attack.",
    combatEffectKind: "bonus_disengage",
  },
  {
    id: "rogue_sneak_attack",
    classSlug: "rogue",
    minLevel: 2,
    name: "Sneak Attack",
    icon: "🗡️",
    economy: "free",
    restReset: "none",
    shortEffect: "Aktifkan bonus Sneak Attack (+d6) untuk serangan Finesse/Ranged.",
    combatEffectKind: "smite_boost",
  },

  // MONK (Unlocks Focus Points / Flurry & Patient Defense at Lv 2)
  {
    id: "monk_flurry_of_blows",
    classSlug: "monk",
    minLevel: 2,
    name: "Flurry of Blows",
    icon: "👊",
    economy: "bonus_action",
    restReset: "short",
    shortEffect: "Lepaskan 2× Unarmed Strike cepat (1 Focus Point).",
    combatEffectKind: "smite_boost",
  },
  {
    id: "monk_patient_defense",
    classSlug: "monk",
    minLevel: 2,
    name: "Patient Defense",
    icon: "🛡️",
    economy: "bonus_action",
    restReset: "short",
    shortEffect: "Disengage + Dodge via Bonus Action (musuh Disadvantage).",
    combatEffectKind: "bonus_dodge",
  },

  // PALADIN
  {
    id: "paladin_lay_on_hands",
    classSlug: "paladin",
    minLevel: 1,
    name: "Lay on Hands",
    icon: "✨",
    economy: "bonus_action",
    restReset: "long",
    shortEffect: "Pulihkan HP instan dari kolam kekuatan suci (5 × Lv).",
    combatEffectKind: "heal_self",
  },
  {
    id: "paladin_divine_smite",
    classSlug: "paladin",
    minLevel: 2,
    name: "Divine Smite",
    icon: "⚡",
    economy: "bonus_action",
    restReset: "none",
    shortEffect: "Tambahkan +2d8 Radiant damage pada serangan melee (1 Spell Slot).",
    combatEffectKind: "smite_boost",
  },

  // BARD
  {
    id: "bard_inspiration",
    classSlug: "bard",
    minLevel: 1,
    name: "Bardic Inspiration",
    icon: "🎵",
    economy: "bonus_action",
    restReset: "short_at_5",
    shortEffect: "Beri dadu inspirasi (d6–d12) ke sekutu di Battle Map.",
    combatEffectKind: "inspire_ally",
  },

  // WIZARD
  {
    id: "wizard_arcane_recovery",
    classSlug: "wizard",
    minLevel: 1,
    name: "Arcane Recovery",
    icon: "🔮",
    economy: "free",
    restReset: "long",
    shortEffect: "Pulihkan +1 Spell Slot terpakai (level terendah yang terpakai).",
    combatEffectKind: "recover_slot",
  },

  // CLERIC (Channel Divinity unlocks Lv 2)
  {
    id: "cleric_channel_divinity",
    classSlug: "cleric",
    minLevel: 2,
    name: "Channel Divinity",
    icon: "☀️",
    economy: "action",
    restReset: "short",
    shortEffect: "Divine Spark / Turn Undead — pulihkan HP atau usir Undead.",
    combatEffectKind: "heal_self",
  },

  // DRUID (Wild Shape unlocks Lv 2)
  {
    id: "druid_wild_shape",
    classSlug: "druid",
    minLevel: 2,
    name: "Wild Shape",
    icon: "🐻",
    economy: "bonus_action",
    restReset: "short",
    shortEffect: "Berubah wujud satwa & raih Temporary HP pelindung.",
    combatEffectKind: "temp_hp_self",
  },

  // SORCERER
  {
    id: "sorcerer_innate_sorcery",
    classSlug: "sorcerer",
    minLevel: 1,
    name: "Innate Sorcery",
    icon: "🌟",
    economy: "bonus_action",
    restReset: "long",
    shortEffect: "+1 Spell Save DC & Advantage pada Spell Attack (1 menit).",
    combatEffectKind: "buff_self",
  },

  // WARLOCK (Magical Cunning unlocks Lv 2)
  {
    id: "warlock_magical_cunning",
    classSlug: "warlock",
    minLevel: 2,
    name: "Magical Cunning",
    icon: "👁️",
    economy: "free",
    restReset: "long",
    shortEffect: "Pulihkan +1 Pact Magic Spell Slot terpakai.",
    combatEffectKind: "recover_slot",
  },

  // RANGER (Favored Enemy grants free Hunter's Mark casts per Long Rest)
  {
    id: "ranger_hunters_mark",
    classSlug: "ranger",
    minLevel: 1,
    name: "Hunter's Mark (Favored Enemy)",
    icon: "🏹",
    economy: "bonus_action",
    restReset: "long",
    shortEffect: "Tandai buruan untuk +1d6 damage ekstra tiap serangan kena.",
    combatEffectKind: "smite_boost",
  },
];

/**
 * Official D&D 5e (2024 SRD) maximum uses per Rest cycle for each combat class feature.
 * Returns `null` when the feature has no Rest quota (e.g., Cunning Action, Sneak Attack,
 * Reckless Attack, or Divine Smite which spends Spell Slots).
 */
export function getClassFeatureMaxUses(
  featureId: ClassCombatFeatureId,
  level: number | null | undefined,
  chaModifier?: number,
): number | null {
  const lvl = Math.max(1, Math.floor(level ?? 1));
  switch (featureId) {
    case "fighter_action_surge":
      return lvl >= 17 ? 2 : 1;
    case "fighter_second_wind":
      return lvl >= 10 ? 4 : lvl >= 4 ? 3 : 2;
    case "barbarian_rage":
      return lvl >= 17 ? 6 : lvl >= 12 ? 5 : lvl >= 6 ? 4 : lvl >= 3 ? 3 : 2;
    case "paladin_lay_on_hands":
      return 1;
    case "wizard_arcane_recovery":
      return 1;
    case "warlock_magical_cunning":
      return 1;
    case "cleric_channel_divinity":
      return lvl >= 18 ? 3 : lvl >= 6 ? 2 : 1;
    case "druid_wild_shape":
      return lvl >= 17 ? 4 : lvl >= 6 ? 3 : 2;
    case "monk_flurry_of_blows":
    case "monk_patient_defense":
      return Math.max(2, lvl);
    case "sorcerer_innate_sorcery":
      return 2;
    case "bard_inspiration":
      return Math.max(1, typeof chaModifier === "number" ? chaModifier : 3);
    case "ranger_hunters_mark":
      return lvl >= 17 ? 6 : lvl >= 13 ? 5 : lvl >= 9 ? 4 : lvl >= 5 ? 3 : 2;
    case "rogue_cunning_dash":
    case "rogue_cunning_disengage":
    case "rogue_sneak_attack":
    case "barbarian_reckless_attack":
    case "paladin_divine_smite":
      return null;
  }
}

export function getClassFeatureRestScheduleLabel(
  spec: Pick<ClassCombatFeatureSpec, "restReset">,
  level: number | null | undefined,
): string {
  const lvl = Math.max(1, Math.floor(level ?? 1));
  if (spec.restReset === "short") return "Short/Long Rest";
  if (spec.restReset === "long") return "Long Rest";
  if (spec.restReset === "short_at_5") {
    return lvl >= 5 ? "Short/Long Rest" : "Long Rest";
  }
  return "Tanpa Kuota Rest";
}

export function shouldResetClassFeatureOnRest(
  spec: Pick<ClassCombatFeatureSpec, "restReset">,
  level: number | null | undefined,
  restType: "short" | "long",
): boolean {
  if (spec.restReset === "none") return false;
  if (restType === "long") return true;
  const lvl = Math.max(1, Math.floor(level ?? 1));
  if (spec.restReset === "short") return true;
  if (spec.restReset === "short_at_5") return lvl >= 5;
  return false;
}

export interface ClassFeatureQuotaBadgeInfo {
  max: number | null;
  used: number;
  remaining: number | null;
  exhausted: boolean;
  resetLabel: string;
  label: string;
}

export function formatClassFeatureQuotaBadge(
  spec: Pick<ClassCombatFeatureSpec, "id" | "restReset">,
  level: number | null | undefined,
  usedCount: number,
  chaModifier?: number,
): ClassFeatureQuotaBadgeInfo {
  const max = getClassFeatureMaxUses(spec.id, level, chaModifier);
  const resetLabel = getClassFeatureRestScheduleLabel(spec, level);
  const used = Math.max(0, Math.floor(usedCount || 0));
  if (max === null) {
    return {
      max: null,
      used,
      remaining: null,
      exhausted: false,
      resetLabel,
      label:
        spec.id === "paladin_divine_smite"
          ? "1 Spell Slot · Long Rest"
          : "Tanpa Kuota Rest",
    };
  }
  const remaining = Math.max(0, max - used);
  const exhausted = remaining <= 0;
  if (exhausted) {
    return {
      max,
      used,
      remaining: 0,
      exhausted: true,
      resetLabel,
      label: `Terpakai (0/${max})`,
    };
  }
  const freeTag = spec.id === "ranger_hunters_mark" ? " Gratis" : "";
  return {
    max,
    used,
    remaining,
    exhausted: false,
    resetLabel,
    label: `Sisa ${remaining}/${max}${freeTag} · ${resetLabel}`,
  };
}

/**
 * Returns ONLY the active tactical combat features unlocked for a character's
 * class and current level. Returns `[]` if none are unlocked yet (e.g. Rogue Lv 1,
 * Monk Lv 1, Cleric Lv 1, Druid Lv 1, Warlock Lv 1) so the mini ⭐ button stays hidden!
 */
export function getActiveCombatClassFeatures(
  classSlug: string | null | undefined,
  level: number | null | undefined,
): ClassCombatFeatureSpec[] {
  const slug = (classSlug ?? "").toLowerCase().trim();
  const lvl = Math.max(1, Math.floor(level ?? 1));
  if (!slug) return [];
  return ALL_CLASS_COMBAT_FEATURES.filter(
    (f) => f.classSlug === slug && f.minLevel <= lvl,
  );
}

/**
 * Returns newly unlocked class combat features (or Subclass unlock at Lv 3)
 * specifically gained at `level` (for level >= 2) to display the
 * "✨ Skill Baru Terbuka!" badge on Avatar / Character cards.
 */
export function getNewlyUnlockedSkillsAtLevel(
  classSlug: string | null | undefined,
  level: number | null | undefined,
): string[] {
  const slug = (classSlug ?? "").toLowerCase().trim();
  const lvl = Math.max(1, Math.floor(level ?? 1));
  if (!slug || lvl < 2) return [];
  const unlocked = ALL_CLASS_COMBAT_FEATURES.filter(
    (f) => f.classSlug === slug && f.minLevel === lvl,
  ).map((f) => f.name);
  if (lvl === 3) {
    unlocked.push("Subkelas Lv 3");
  }
  return unlocked;
}
