export interface GlossaryBi {
  id: string;
  en: string;
}

export interface GlossaryEntry {
  key: string;
  title: GlossaryBi;
  summary: GlossaryBi;
  rule?: GlossaryBi;
}

export const DND_GLOSSARY: Record<string, GlossaryEntry> = {
  ac: {
    key: "ac",
    title: { id: "AC (Armor Class)", en: "AC (Armor Class)" },
    summary: {
      id: "Angka pertahanan karaktermu. Serangan musuh harus menyamai atau melampaui angka AC ini agar mengenaimu.",
      en: "Your character's defense rating. Enemy attack rolls must meet or beat this number to hit you.",
    },
    rule: {
      id: "Zirah + DEX (sesuai batas zirah) + Perisai (+2) + bonus sihir.",
      en: "Armor + DEX (up to armor cap) + Shield (+2) + magic bonuses.",
    },
  },
  hp: {
    key: "hp",
    title: { id: "HP (Hit Points)", en: "HP (Hit Points)" },
    summary: {
      id: "Nyawa atau ketahanan fisik karaktermu. Jika mencapai 0 HP, kamu tumbang dan mulai melakukan Death Saving Throws.",
      en: "Your character's health and vitality. Reaching 0 HP knocks you unconscious and starts Death Saving Throws.",
    },
  },
  temp_hp: {
    key: "temp_hp",
    title: { id: "Temporary HP", en: "Temporary HP" },
    summary: {
      id: "Perisai HP tambahan yang menyerap damage terlebih dahulu sebelum HP asli berkurang. Tidak dapat dipulihkan dengan healing.",
      en: "Buffer Hit Points absorbed before real HP take damage. Cannot be restored by healing.",
    },
  },
  initiative: {
    key: "initiative",
    title: { id: "Inisiatif (DEX)", en: "Initiative (DEX)" },
    summary: {
      id: "Lemparan 1d20 + modifier DEX di awal pertarungan untuk menentukan siapa yang bertindak lebih dulu.",
      en: "A 1d20 + DEX modifier roll at the start of combat determining turn order.",
    },
  },
  speed: {
    key: "speed",
    title: { id: "Kecepatan (Speed)", en: "Speed" },
    summary: {
      id: "Jarak maksimal karaktermu berjalan dalam 1 giliran tempur (30 kaki ≈ 6 kotak peta).",
      en: "Maximum distance you can move on your turn in combat (30 ft ≈ 6 map squares).",
    },
  },
  proficiency: {
    key: "proficiency",
    title: { id: "Bonus Profisiensi (PB)", en: "Proficiency Bonus (PB)" },
    summary: {
      id: "Bonus keahlian berdasarkan level (+2 di Lv 1–4, +3 di Lv 5–8) yang otomatis ditambahkan pada serangan, skill, saving throw, dan mantra yang dikuasai.",
      en: "Level-based mastery bonus (+2 at Lv 1–4, +3 at Lv 5–8) added to proficient attacks, skills, saves, and spells.",
    },
  },
  hit_dice: {
    key: "hit_dice",
    title: { id: "Hit Dice", en: "Hit Dice" },
    summary: {
      id: "Dadu cadangan tenaga yang bisa dilempar saat Short Rest untuk memulihkan HP (hasil dadu + CON mod). Pulih kembali saat Long Rest.",
      en: "Stamina dice you spend during a Short Rest to recover HP (die roll + CON mod). Restored on a Long Rest.",
    },
  },
  death_saves: {
    key: "death_saves",
    title: { id: "Death Saving Throws", en: "Death Saving Throws" },
    summary: {
      id: "Di 0 HP karakter belum langsung mati! Lempar 1d20 setiap giliran: 10–20 = Sukses (3× Sukses = Stabil); 1–9 = Gagal (3× Gagal = Mati).",
      en: "At 0 HP you aren't dead yet! Roll 1d20 each turn: 10–20 = Success (3 = Stabilized); 1–9 = Failure (3 = Dead).",
    },
    rule: {
      id: "Natural 20 = langsung bangun dengan 1 HP! Natural 1 = dihitung 2× Gagal.",
      en: "Natural 20 = instantly wake up with 1 HP! Natural 1 = counts as 2 Failures.",
    },
  },
  saving_throw: {
    key: "saving_throw",
    title: { id: "Saving Throw", en: "Saving Throw" },
    summary: {
      id: "Lemparan refleks atau ketahanan tubuh/mental untuk menghindari efek jebakan, racun, atau mantra musuh (1d20 + mod atribut + PB jika mahir).",
      en: "A defensive roll to resist traps, poisons, or enemy spells (1d20 + ability mod + PB if proficient).",
    },
  },
  passive_perception: {
    key: "passive_perception",
    title: { id: "Passive Perception", en: "Passive Perception" },
    summary: {
      id: "Kewaspadaan otomatis tanpa melempar dadu (10 + bonus Perception). DM memakainya untuk mengecek apakah kamu sadar ada penyergapan atau jebakan.",
      en: "Automatic awareness without rolling (10 + Perception modifier), used by the DM to detect ambushes or hidden traps.",
    },
  },
  cantrip: {
    key: "cantrip",
    title: { id: "Cantrip (Mantra Lv 0)", en: "Cantrip (Level 0 Spell)" },
    summary: {
      id: "Mantra dasar yang bisa dirapal berkali-kali GRATIS tanpa menghabiskan Spell Slot.",
      en: "At-will basic spell you can cast unlimited times for FREE without spending a Spell Slot.",
    },
  },
  spell_slot: {
    key: "spell_slot",
    title: { id: "Spell Slot (Slot Mantra)", en: "Spell Slot" },
    summary: {
      id: "Energi sihir harian untuk merapal mantra Level 1 ke atas. Terpakai 1 slot setiap kali merapal dan pulih saat Long Rest (Warlock pulih saat Short Rest).",
      en: "Daily magical fuel required to cast Level 1+ spells. Restored on a Long Rest (Short Rest for Warlock Pact Slots).",
    },
  },
  concentration: {
    key: "concentration",
    title: { id: "Konsentrasi (Concentration)", en: "Concentration" },
    summary: {
      id: "Kamu hanya bisa menjaga 1 mantra Konsentrasi bersamaan. Jika terkena damage, wajib CON Save (DC 10 atau setengah damage) agar mantra tidak putus.",
      en: "You can maintain only 1 Concentration spell at a time. Taking damage triggers a CON Save (DC 10 or half damage).",
    },
  },
  spell_save_dc: {
    key: "spell_save_dc",
    title: { id: "Spell Save DC", en: "Spell Save DC" },
    summary: {
      id: "Target angka yang harus dicapai musuh saat melakukan Saving Throw untuk menahan atau menghindari mantramu (8 + PB + mod atribut sihir).",
      en: "Target number enemies must meet or beat on a Saving Throw to resist your spells (8 + PB + spellcasting mod).",
    },
  },
  spell_attack: {
    key: "spell_attack",
    title: { id: "Spell Attack Bonus", en: "Spell Attack Bonus" },
    summary: {
      id: "Bonus yang ditambahkan ke lemparan 1d20 saat merapal mantra serangan yang menargetkan AC musuh (PB + mod atribut sihir).",
      en: "Bonus added to your 1d20 roll when casting attack-roll spells against an enemy's AC (PB + spellcasting mod).",
    },
  },
  subclass: {
    key: "subclass",
    title: { id: "Subkelas (Spesialisasi Lv 3)", en: "Subclass (Unlocks at Lv 3)" },
    summary: {
      id: "Jalur spesialisasi lanjutan class (mis. Evoker, Assassin, Battle Master) yang baru terbuka dan aktif saat karakter mencapai Level 3.",
      en: "Specialized class archetype (e.g., Evoker, Assassin, Battle Master) that unlocks once your character reaches Level 3.",
    },
  },
  // ── D&D 5e CONDITIONS ──────────────────────────────────────────────────────
  blinded: {
    key: "blinded",
    title: { id: "Blinded (Buta)", en: "Blinded" },
    summary: {
      id: "Tidak bisa melihat dan otomatis gagal cek penglihatan. Seranganmu kena Disadvantage, sedangkan serangan musuh padamu mendapat Advantage.",
      en: "Cannot see and auto-fails sight checks. Your attacks have Disadvantage; attacks against you have Advantage.",
    },
  },
  charmed: {
    key: "charmed",
    title: { id: "Charmed (Terpesona)", en: "Charmed" },
    summary: {
      id: "Tidak bisa menyerang atau menargetkan pemikat dengan efek berbahaya. Pemikat mendapat Advantage pada cek sosial terhadapmu.",
      en: "Cannot attack or target the charmer with harmful effects. The charmer has Advantage on social checks against you.",
    },
  },
  deafened: {
    key: "deafened",
    title: { id: "Deafened (Tuli)", en: "Deafened" },
    summary: {
      id: "Tidak bisa mendengar dan otomatis gagal pada segala cek yang membutuhkan pendengaran.",
      en: "Cannot hear and automatically fails any ability check that requires hearing.",
    },
  },
  exhaustion: {
    key: "exhaustion",
    title: { id: "Exhaustion (Kelelahan)", en: "Exhaustion" },
    summary: {
      id: "Kelelahan ekstrem akibat kurang istirahat/makan yang menurunkan performa lemparan dadu & kecepatan secara bertahap (6 level = kematian).",
      en: "Severe fatigue imposing escalating penalties on d20 rolls and speed (level 6 causes death).",
    },
  },
  frightened: {
    key: "frightened",
    title: { id: "Frightened (Ketakutan)", en: "Frightened" },
    summary: {
      id: "Disadvantage pada cek skill & serangan selama sumber ketakutan terlihat, dan tidak bisa bergerak mendekati sumber ketakutan tersebut.",
      en: "Disadvantage on ability checks and attacks while the source of fear is in sight; cannot willingly move closer to it.",
    },
  },
  grappled: {
    key: "grappled",
    title: { id: "Grappled (Dicengkeram)", en: "Grappled" },
    summary: {
      id: "Kecepatan gerak menjadi 0 (tidak bisa berpindah tempat) sampai berhasil lepas dengan Action (Athletics/Acrobatics).",
      en: "Your speed becomes 0 until you escape with an Action or the grappler is incapacitated/moved away.",
    },
  },
  incapacitated: {
    key: "incapacitated",
    title: { id: "Incapacitated (Tak Berdaya)", en: "Incapacitated" },
    summary: {
      id: "Tidak bisa mengambil Action, Bonus Action, maupun Reaction, dan Konsentrasi mantra langsung terputus.",
      en: "Cannot take Actions, Bonus Actions, or Reactions, and immediately loses spell Concentration.",
    },
  },
  invisible: {
    key: "invisible",
    title: { id: "Invisible (Tak Terlihat)", en: "Invisible" },
    summary: {
      id: "Mustahil dilihat tanpa sihir khusus. Seranganmu mendapat Advantage, sedangkan serangan musuh padamu kena Disadvantage.",
      en: "Impossible to see without special senses. Your attacks have Advantage; attacks against you have Disadvantage.",
    },
  },
  paralyzed: {
    key: "paralyzed",
    title: { id: "Paralyzed (Lumpuh)", en: "Paralyzed" },
    summary: {
      id: "Tak bisa bergerak/beraksi, otomatis gagal STR & DEX Save, dan serangan jarak dekat (5 ft) yang kena otomatis menjadi Critical Hit!",
      en: "Incapacitated, auto-fails STR/DEX saves, attacks against you have Advantage, and hits within 5 ft are automatic Critical Hits!",
    },
  },
  petrified: {
    key: "petrified",
    title: { id: "Petrified (Membatu)", en: "Petrified" },
    summary: {
      id: "Berubah menjadi batu (tak berdaya, gagal STR/DEX Save), namun mendapat Resistance terhadap semua damage & kebal racun/penyakit.",
      en: "Turned to solid stone (incapacitated, fails STR/DEX saves), gains Resistance to all damage and immunity to poison/disease.",
    },
  },
  poisoned: {
    key: "poisoned",
    title: { id: "Poisoned (Keracunan)", en: "Poisoned" },
    summary: {
      id: "Tubuh melemah oleh racun: kamu terkena Disadvantage pada semua Attack Roll dan Ability Check!",
      en: "Weakened by toxin: you have Disadvantage on all Attack Rolls and Ability Checks!",
    },
  },
  prone: {
    key: "prone",
    title: { id: "Prone (Tersungkur)", en: "Prone" },
    summary: {
      id: "Jatuh telungkup: seranganmu kena Disadvantage, serangan jarak dekat musuh (5 ft) mendapat Advantage, serangan jarak jauh Disadvantage. Bangun butuh setengah Speed.",
      en: "Knocked down: your attacks have Disadvantage; melee attacks within 5 ft gain Advantage, ranged attacks have Disadvantage. Standing costs half Speed.",
    },
  },
  restrained: {
    key: "restrained",
    title: { id: "Restrained (Terikat/Tertahan)", en: "Restrained" },
    summary: {
      id: "Kecepatan jadi 0, seranganmu & DEX Save kena Disadvantage, sedangkan serangan musuh terhadapmu mendapat Advantage.",
      en: "Speed becomes 0, your attacks and DEX saves have Disadvantage, and attacks against you have Advantage.",
    },
  },
  stunned: {
    key: "stunned",
    title: { id: "Stunned (Pingsan/Linglung)", en: "Stunned" },
    summary: {
      id: "Tak bisa bergerak/beraksi (Incapacitated), otomatis gagal STR & DEX Save, dan serangan musuh terhadapmu mendapat Advantage.",
      en: "Incapacitated, auto-fails STR & DEX saves, and attack rolls against you have Advantage.",
    },
  },
  unconscious: {
    key: "unconscious",
    title: { id: "Unconscious (Tak Sadarkan Diri)", en: "Unconscious" },
    summary: {
      id: "Jatuh Prone dan tak berdaya, otomatis gagal STR/DEX Save, dan serangan jarak dekat (5 ft) yang kena langsung menjadi Critical Hit!",
      en: "Drops Prone and incapacitated, auto-fails STR/DEX saves, and hits within 5 ft are automatic Critical Hits!",
    },
  },
};

export function getGlossaryEntry(key: string): GlossaryEntry | null {
  return DND_GLOSSARY[key.trim().toLowerCase()] ?? null;
}

export function getConditionSummary(
  conditionName: string,
  locale: "id" | "en" = "id",
): string {
  const entry = getGlossaryEntry(conditionName);
  if (!entry) {
    return locale === "en"
      ? `Active status effect: ${conditionName}.`
      : `Efek status aktif: ${conditionName}.`;
  }
  return entry.summary[locale];
}
