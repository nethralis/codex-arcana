/**
 * Official D&D 5e (2024) Class Progression Timeline per Level (Lv 1–20)
 * + Ranger Favored Enemy Free Hunter's Mark Casts Helper.
 *
 * Displayed in the Character Sheet "📈 Progres Kelas" tab with `<GlossaryTerm>`
 * underlines on every class feature.
 */

export interface ClassProgressionFeature {
  level: number;
  name: string;
  glossaryKey: string;
  tag: "Pasif" | "Action" | "Bonus Action" | "Reaction" | "Subkelas" | "Upgrade";
  summary: string;
}

/**
 * Official D&D 5e 2024 Ranger `Favored Enemy` free Hunter's Mark cast quota per Long Rest:
 * Lv 1–4: 2× gratis · Lv 5–8: 3× · Lv 9–12: 4× · Lv 13–16: 5× · Lv 17–20: 6×.
 */
export function getRangerFavoredEnemyFreeCasts(
  classSlug: string | null | undefined,
  level: number,
): number {
  if ((classSlug ?? "").trim().toLowerCase() !== "ranger") return 0;
  const lv = Math.max(1, Math.trunc(level) || 1);
  if (lv >= 17) return 6;
  if (lv >= 13) return 5;
  if (lv >= 9) return 4;
  if (lv >= 5) return 3;
  return 2;
}

const SHARED_MILESTONES: ClassProgressionFeature[] = [
  {
    level: 4,
    name: "Ability Score Improvement (ASI / Feat)",
    glossaryKey: "proficiency",
    tag: "Upgrade",
    summary: "Tingkatkan +2 ke 1 atribut (atau +1 ke 2 atribut) atau pilih 1 Feat baru.",
  },
  {
    level: 8,
    name: "Ability Score Improvement (ASI / Feat)",
    glossaryKey: "proficiency",
    tag: "Upgrade",
    summary: "Peningkatan atribut atau Feat tambahan pada Level 8.",
  },
];

const CLASS_TIMELINES: Record<string, ClassProgressionFeature[]> = {
  ranger: [
    {
      level: 1,
      name: "Favored Enemy",
      glossaryKey: "favored_enemy",
      tag: "Pasif",
      summary:
        "Selalu menyiapkan Hunter's Mark dan mendapat 2× cast GRATIS tanpa menghabiskan Spell Slot (naik jadi 3× di Lv 5, 4× di Lv 9).",
    },
    {
      level: 1,
      name: "Spellcasting",
      glossaryKey: "spell_slot",
      tag: "Pasif",
      summary:
        "Merapal Spell Ranger memakai Wisdom (WIS) sejak Level 1 (Half-Caster 2024).",
    },
    {
      level: 1,
      name: "Weapon Mastery",
      glossaryKey: "weapon_mastery",
      tag: "Pasif",
      summary:
        "Menguasai efek spesial Weapon Mastery pada 2 senjata pilihanmu (mis. Vex / Slow pada Longbow & Shortsword).",
    },
    {
      level: 2,
      name: "Deft Explorer",
      glossaryKey: "deft_explorer",
      tag: "Pasif",
      summary:
        "Mendapat Expertise (2× PB) pada 1 skill pilihan dan menguasai 2 bahasa tambahan.",
    },
    {
      level: 2,
      name: "Fighting Style",
      glossaryKey: "fighting_style",
      tag: "Pasif",
      summary:
        "Pilih gaya bertarung khas seperti Archery (+2 Attack Roll jarak jauh), Defense (+1 AC), atau Two-Weapon Fighting.",
    },
    {
      level: 3,
      name: "Ranger Subclass",
      glossaryKey: "subclass",
      tag: "Subkelas",
      summary:
        "Pilih spesialisasi Ranger: Hunter, Beast Master, Gloom Stalker, atau Fey Wanderer.",
    },
    {
      level: 4,
      name: "Ability Score Improvement",
      glossaryKey: "proficiency",
      tag: "Upgrade",
      summary: "Tambah +2 DEX/WIS atau ambil Feat penembak jitu seperti Sharpshooter.",
    },
    {
      level: 5,
      name: "Extra Attack",
      glossaryKey: "extra_attack",
      tag: "Pasif",
      summary:
        "Menyerang 2× dalam 1 Action Attack setiap giliran! Kuota Favored Enemy naik jadi 3×.",
    },
    {
      level: 6,
      name: "Roving",
      glossaryKey: "roving",
      tag: "Pasif",
      summary:
        "Kecepatan gerak naik +1 sq (+10 ft) serta memperoleh kecepatan memanjat & berenang.",
    },
    {
      level: 9,
      name: "Expertise",
      glossaryKey: "expertise",
      tag: "Pasif",
      summary: "Tambahkan Expertise (2× PB) pada 2 skill lagi.",
    },
    {
      level: 10,
      name: "Tireless",
      glossaryKey: "temp_hp",
      tag: "Action",
      summary: "Beri diri sendiri Temporary HP (1d8 + WIS) & pulihkan Exhaustion saat Short Rest.",
    },
  ],
  fighter: [
    { level: 1, name: "Fighting Style", glossaryKey: "fighting_style", tag: "Pasif", summary: "Pilih spesialisasi gaya tempur (Defense, Dueling, Archery, Great Weapon Fighting)." },
    { level: 1, name: "Second Wind", glossaryKey: "second_wind", tag: "Bonus Action", summary: "Pulihkan 1d10 + Level HP sebagai Bonus Action (pulih saat Short Rest)." },
    { level: 1, name: "Weapon Mastery", glossaryKey: "weapon_mastery", tag: "Pasif", summary: "Kuasai efek Weapon Mastery pada 3 senjata pilihanmu." },
    { level: 2, name: "Action Surge", glossaryKey: "action_surge", tag: "Action", summary: "Dapatkan +1 Action penuh ekstra dalam 1 giliran (pulih saat Short Rest)." },
    { level: 2, name: "Tactical Mind", glossaryKey: "proficiency", tag: "Pasif", summary: "Gunakan 1 charge Second Wind untuk menambah +1d10 pada Ability Check yang gagal." },
    { level: 3, name: "Fighter Subclass", glossaryKey: "subclass", tag: "Subkelas", summary: "Pilih spesialisasi: Battle Master, Champion, Eldritch Knight, atau Psi Warrior." },
    { level: 4, name: "Ability Score Improvement", glossaryKey: "proficiency", tag: "Upgrade", summary: "Tingkatkan atribut atau ambil Feat." },
    { level: 5, name: "Extra Attack", glossaryKey: "extra_attack", tag: "Pasif", summary: "Menyerang 2× setiap kali mengambil aksi Attack (3× di Lv 11)." },
    { level: 5, name: "Tactical Shift", glossaryKey: "movement", tag: "Bonus Action", summary: "Saat memakai Second Wind, bergerak setengah Speed tanpa memicu Opportunity Attack." },
    { level: 9, name: "Indomitable", glossaryKey: "saving_throw", tag: "Reaction", summary: "Lempar ulang Saving Throw yang gagal dengan bonus +Level Fighter." },
  ],
  barbarian: [
    { level: 1, name: "Rage", glossaryKey: "rage", tag: "Bonus Action", summary: "Masuk mode amarah: +2 damage melee & kebal ½ damage fisik (Bludgeoning/Piercing/Slashing)." },
    { level: 1, name: "Unarmored Defense", glossaryKey: "ac", tag: "Pasif", summary: "Tanpa zirah, AC menjadi 10 + DEX + CON (bisa tetap pakai Shield)." },
    { level: 1, name: "Weapon Mastery", glossaryKey: "weapon_mastery", tag: "Pasif", summary: "Kuasai efek spesial pada 2 senjata melee." },
    { level: 2, name: "Danger Sense", glossaryKey: "saving_throw", tag: "Pasif", summary: "Advantage pada DEX Saving Throw terhadap bahaya terlihat." },
    { level: 2, name: "Reckless Attack", glossaryKey: "reckless_attack", tag: "Pasif", summary: "Dapatkan Advantage pada serangan melee giliran ini (musuh dapat Advantage padamu sampai giliran berikut)." },
    { level: 3, name: "Barbarian Subclass", glossaryKey: "subclass", tag: "Subkelas", summary: "Pilih jalur primal: Berserker, Wild Heart, World Tree, atau Zealot." },
    { level: 4, name: "Ability Score Improvement", glossaryKey: "proficiency", tag: "Upgrade", summary: "Tingkatkan STR/CON atau pilih Feat." },
    { level: 5, name: "Extra Attack", glossaryKey: "extra_attack", tag: "Pasif", summary: "Menyerang 2× dalam 1 Action Attack." },
    { level: 5, name: "Fast Movement", glossaryKey: "speed", tag: "Pasif", summary: "Speed bertambah +1 sq (+10 ft) selama tidak memakai Heavy Armor." },
  ],
  rogue: [
    { level: 1, name: "Expertise", glossaryKey: "expertise", tag: "Pasif", summary: "Gandakan Proficiency Bonus (2× PB) pada 2 skill pilihan." },
    { level: 1, name: "Sneak Attack", glossaryKey: "sneak_attack", tag: "Pasif", summary: "Tambah +1d6 damage ekstra (naik tiap 2 level) saat menyerang dengan Advantage atau ada sekutu di sebelah target." },
    { level: 1, name: "Weapon Mastery", glossaryKey: "weapon_mastery", tag: "Pasif", summary: "Kuasai properti Mastery pada 2 senjata Finesse/Ranged." },
    { level: 2, name: "Cunning Action", glossaryKey: "cunning_action", tag: "Bonus Action", summary: "Gunakan Dash, Disengage, atau Hide sebagai Bonus Action setiap giliran!" },
    { level: 3, name: "Rogue Subclass", glossaryKey: "subclass", tag: "Subkelas", summary: "Pilih spesialisasi: Assassin, Thief, Arcane Trickster, atau Soulknife." },
    { level: 4, name: "Ability Score Improvement", glossaryKey: "proficiency", tag: "Upgrade", summary: "Tingkatkan DEX atau ambil Feat." },
    { level: 5, name: "Uncanny Dodge", glossaryKey: "reaction", tag: "Reaction", summary: "Gunakan Reaction untuk memotong setengah damage serangan musuh yang terlihat." },
    { level: 5, name: "Cunning Strike", glossaryKey: "sneak_attack", tag: "Pasif", summary: "Tukar dadu Sneak Attack untuk efek Poison, Trip (Prone), atau Withdraw." },
  ],
  paladin: [
    { level: 1, name: "Lay on Hands", glossaryKey: "lay_on_hands", tag: "Bonus Action", summary: "Cadangan healing suci sebesar 5 × Level HP untuk memulihkan diri atau sekutu (1 sq)." },
    { level: 1, name: "Spellcasting", glossaryKey: "spell_slot", tag: "Pasif", summary: "Merapal Spell Paladin memakai Charisma (CHA) sejak Level 1." },
    { level: 1, name: "Weapon Mastery", glossaryKey: "weapon_mastery", tag: "Pasif", summary: "Kuasai efek Mastery pada 2 senjata." },
    { level: 2, name: "Fighting Style", glossaryKey: "fighting_style", tag: "Pasif", summary: "Pilih gaya bertarung ksatria." },
    { level: 2, name: "Divine Smite", glossaryKey: "divine_smite", tag: "Bonus Action", summary: "Salurkan Spell Slot saat serangan melee kena untuk +2d8 Radiant damage (+1d8 vs Undead/Fiend)!" },
    { level: 3, name: "Channel Divinity & Subclass", glossaryKey: "subclass", tag: "Subkelas", summary: "Pilih Sumpah Suci: Devotion, Vengeance, Ancients, atau Glory." },
    { level: 5, name: "Extra Attack", glossaryKey: "extra_attack", tag: "Pasif", summary: "Menyerang 2× dalam 1 Action Attack." },
    { level: 6, name: "Aura of Protection", glossaryKey: "saving_throw", tag: "Pasif", summary: "Kamu & sekutu dalam 1 sq mendapat bonus +CHA pada semua Saving Throw." },
  ],
  cleric: [
    { level: 1, name: "Spellcasting", glossaryKey: "spell_slot", tag: "Pasif", summary: "Full Caster memakai Wisdom (WIS) dengan akses healing & Radiant terkuat." },
    { level: 1, name: "Divine Order", glossaryKey: "ac", tag: "Pasif", summary: "Pilih Protector (Heavy Armor + Martial Weapons) atau Thaumaturge (+1 Cantrip & bonus Arcana/Religion)." },
    { level: 2, name: "Channel Divinity", glossaryKey: "channel_divinity", tag: "Action", summary: "Salurkan energi ilahi untuk Divine Spark (heal/damage) atau Turn Undead." },
    { level: 3, name: "Cleric Subclass (Domain)", glossaryKey: "subclass", tag: "Subkelas", summary: "Pilih Domain: Life, Light, Trickery, atau War." },
    { level: 5, name: "Sear Undead", glossaryKey: "channel_divinity", tag: "Pasif", summary: "Turn Undead juga memberikan Radiant damage masif kepada Undead." },
  ],
  wizard: [
    { level: 1, name: "Spellcasting", glossaryKey: "spell_slot", tag: "Pasif", summary: "Full Caster dengan koleksi Spell terluas menggunakan Intelligence (INT)." },
    { level: 1, name: "Ritual Adept", glossaryKey: "ritual", tag: "Pasif", summary: "Rapal Spell Ritual apa pun dari Spellbook tanpa perlu disiapkan dan tanpa Spell Slot." },
    { level: 1, name: "Arcane Recovery", glossaryKey: "arcane_recovery", tag: "Pasif", summary: "Sekali sehari saat Short Rest, pulihkan Spell Slot hingga setengah Level Wizard." },
    { level: 2, name: "Scholar", glossaryKey: "expertise", tag: "Pasif", summary: "Dapatkan Expertise pada 1 skill akademis (Arcana, History, Investigation, Nature, atau Religion)." },
    { level: 3, name: "Wizard Subclass", glossaryKey: "subclass", tag: "Subkelas", summary: "Pilih Aliran Spesialis: Evoker, Abjurer, Diviner, atau Illusionist." },
  ],
  bard: [
    { level: 1, name: "Bardic Inspiration", glossaryKey: "bardic_inspiration", tag: "Bonus Action", summary: "Beri 1 dadu inspirasi (d6, naik jadi d8 di Lv 5) ke rekan untuk ditambahkan ke d20 mereka." },
    { level: 1, name: "Spellcasting", glossaryKey: "spell_slot", tag: "Pasif", summary: "Full Caster serbaguna memakai Charisma (CHA)." },
    { level: 2, name: "Expertise & Jack of All Trades", glossaryKey: "expertise", tag: "Pasif", summary: "Expertise pada 2 skill + bonus setengah PB pada seluruh cek yang belum mahir." },
    { level: 3, name: "Bard Subclass (College)", glossaryKey: "subclass", tag: "Subkelas", summary: "Pilih College: Lore, Valor, Dance, atau Glamour." },
    { level: 5, name: "Font of Inspiration", glossaryKey: "short_rest", tag: "Pasif", summary: "Bardic Inspiration pulih setiap Short Rest (bukan hanya Long Rest)." },
  ],
  druid: [
    { level: 1, name: "Spellcasting & Druidic", glossaryKey: "spell_slot", tag: "Pasif", summary: "Full Caster alam memakai Wisdom (WIS) + selalu menyiapkan Speak with Animals." },
    { level: 1, name: "Primal Order", glossaryKey: "ac", tag: "Pasif", summary: "Pilih Magician (+1 Cantrip & bonus Nature) atau Warden (Medium Armor + Martial Weapons)." },
    { level: 2, name: "Wild Shape", glossaryKey: "wild_shape", tag: "Bonus Action", summary: "Berubah wujud menjadi satwa dengan tambahan Temporary HP." },
    { level: 3, name: "Druid Subclass (Circle)", glossaryKey: "subclass", tag: "Subkelas", summary: "Pilih Circle: Land, Moon, Sea, atau Stars." },
    { level: 5, name: "Wild Resurgence", glossaryKey: "spell_slot", tag: "Pasif", summary: "Tukar Spell Slot menjadi charge Wild Shape (atau sebaliknya)." },
  ],
  monk: [
    { level: 1, name: "Martial Arts", glossaryKey: "martial_arts", tag: "Bonus Action", summary: "Gunakan DEX untuk serangan tanpa senjata (d6, naik tiap tier) + 1 pukulan Bonus Action gratis." },
    { level: 1, name: "Unarmored Defense", glossaryKey: "ac", tag: "Pasif", summary: "Tanpa zirah & perisai, AC menjadi 10 + DEX + WIS." },
    { level: 2, name: "Monk's Focus (Flurry of Blows)", glossaryKey: "flurry_of_blows", tag: "Bonus Action", summary: "Gunakan Focus Points untuk Flurry of Blows (2 pukulan ekstra), Patient Defense, atau Step of the Wind." },
    { level: 3, name: "Deflect Attacks & Subclass", glossaryKey: "subclass", tag: "Subkelas", summary: "Kurangi damage serangan musuh pakai Reaction + pilih Warrior of Open Hand, Shadow, Elements, atau Mercy." },
    { level: 5, name: "Extra Attack & Stunning Strike", glossaryKey: "extra_attack", tag: "Pasif", summary: "Menyerang 2× per Action + habiskan 1 Focus untuk membuat musuh Stunned!" },
  ],
  sorcerer: [
    { level: 1, name: "Spellcasting", glossaryKey: "spell_slot", tag: "Pasif", summary: "Full Caster dengan sihir bawaan darah memakai Charisma (CHA)." },
    { level: 1, name: "Innate Sorcery", glossaryKey: "bonus_action", tag: "Bonus Action", summary: "Aktifkan 1 menit: +1 Spell Save DC & Advantage pada Spell Attack Sorcerer." },
    { level: 2, name: "Font of Magic & Metamagic", glossaryKey: "metamagic", tag: "Pasif", summary: "Modifikasi Spell dengan Sorcery Points (Quickened, Twinned, Careful, Distant Spell)." },
    { level: 3, name: "Sorcerer Subclass", glossaryKey: "subclass", tag: "Subkelas", summary: "Pilih garis keturunan: Draconic, Wild Magic, Aberrant, atau Clockwork." },
  ],
  warlock: [
    { level: 1, name: "Pact Magic", glossaryKey: "spell_slot", tag: "Pasif", summary: "Spell Slot selalu dirapal di level tertinggi dan PULIH PENUH setiap Short Rest!" },
    { level: 1, name: "Eldritch Invocations", glossaryKey: "eldritch_invocations", tag: "Pasif", summary: "Kustomisasi kekuatan pakta (Agonizing Blast, Devil's Sight, Pact of the Blade/Tome/Chain)." },
    { level: 2, name: "Magical Cunning", glossaryKey: "short_rest", tag: "Action", summary: "Pulihkan setengah Pact Magic Spell Slot 1× sehari dalam 1 menit." },
    { level: 3, name: "Warlock Subclass (Patron)", glossaryKey: "subclass", tag: "Subkelas", summary: "Pilih Patron: Fiend, Archfey, Great Old One, atau Celestial." },
  ],
};

/**
 * Returns the full ordered class progression timeline for any D&D 5e class slug.
 */
export function getClassProgressionTimeline(
  classSlug: string | null | undefined,
): ClassProgressionFeature[] {
  const slug = (classSlug ?? "").trim().toLowerCase();
  const list = CLASS_TIMELINES[slug];
  if (list) {
    return [...list].sort((a, b) => a.level - b.level);
  }
  return SHARED_MILESTONES;
}
