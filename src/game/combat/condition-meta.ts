/**
 * Rich status / buff / debuff metadata for interactive Combat Condition Badges.
 * Clicking any badge reveals Effect, Origin ("Dari: ..."), and Remaining Duration.
 */

export interface CombatConditionMeta {
  key: string;
  emoji: string;
  label: string;
  effectId: string;
  defaultDurationId: string;
  tone: "buff" | "debuff" | "neutral";
}

export interface CombatConditionOrigin {
  sourceName?: string | null;
  durationText?: string | null;
  note?: string | null;
}

const CONDITION_CATALOG: Record<string, CombatConditionMeta> = {
  "hunter's mark": {
    key: "hunter's mark",
    emoji: "🎯",
    label: "Hunter's Mark",
    effectId:
      "Target ditandai! Serangan senjata perapal ke target ini mendapat +1d6 damage ekstra. Jika target tumbang, tanda bisa dipindah gratis pakai Bonus Action.",
    defaultDurationId: "Hingga 1 Jam (Konsentrasi)",
    tone: "debuff",
  },
  hex: {
    key: "hex",
    emoji: "🔮",
    label: "Hex",
    effectId:
      "Target dikutuk! Serangan perapal ke target ini mendapat +1d6 Necrotic damage ekstra & Disadvantage pada ability check tertentu.",
    defaultDurationId: "Hingga 1 Jam (Konsentrasi)",
    tone: "debuff",
  },
  bane: {
    key: "bane",
    emoji: "📉",
    label: "Bane",
    effectId:
      "Target terkena -1d4 pada seluruh Attack Roll dan Saving Throw.",
    defaultDurationId: "Hingga 1 Menit (Konsentrasi)",
    tone: "debuff",
  },
  bless: {
    key: "bless",
    emoji: "✨",
    label: "Bless",
    effectId:
      "Penerima mendapat +1d4 tambahan pada seluruh Attack Roll dan Saving Throw.",
    defaultDurationId: "Hingga 1 Menit (Konsentrasi)",
    tone: "buff",
  },
  "dibantu (advantage)": {
    key: "dibantu (advantage)",
    emoji: "🤝",
    label: "Dibantu (Advantage)",
    effectId:
      "Serangan berikutnya otomatis mendapat Advantage (lempar 2d20, ambil angka tertinggi).",
    defaultDurationId: "Sampai 1× serangan atau awal giliran pemberi Help",
    tone: "buff",
  },
  helped: {
    key: "helped",
    emoji: "🤝",
    label: "Helped",
    effectId:
      "Serangan berikutnya otomatis mendapat Advantage (lempar 2d20, ambil angka tertinggi).",
    defaultDurationId: "Sampai 1× serangan atau awal giliran pemberi Help",
    tone: "buff",
  },
  helping: {
    key: "helping",
    emoji: "🤝",
    label: "Helping",
    effectId: "Sedang membantu rekan agar serangan berikutnya mendapat Advantage.",
    defaultDurationId: "Hingga awal giliran berikutnya",
    tone: "buff",
  },
  "guiding bolt": {
    key: "guiding bolt",
    emoji: "🌟",
    label: "Guiding Bolt",
    effectId:
      "Cahaya suci menempel di target — serangan berikutnya ke target ini mendapat Advantage!",
    defaultDurationId: "Sampai diserang atau akhir giliran perapal berikutnya",
    tone: "debuff",
  },
  "shield (+5 ac)": {
    key: "shield (+5 ac)",
    emoji: "🟣",
    label: "Shield (+5 AC)",
    effectId: "Perisai magis menambah +5 AC dan memblokir Magic Missile.",
    defaultDurationId: "Hingga awal giliran berikutnya",
    tone: "buff",
  },
  dodging: {
    key: "dodging",
    emoji: "🛡️",
    label: "Dodging",
    effectId:
      "Semua serangan ke arahmu terkena Disadvantage & DEX Save mendapat Advantage.",
    defaultDurationId: "Hingga awal giliran berikutnya",
    tone: "buff",
  },
  dashing: {
    key: "dashing",
    emoji: "🏃",
    label: "Dashing",
    effectId: "Jarak gerak digandakan (2× sq) pada giliran ini.",
    defaultDurationId: "Hingga akhir giliran ini",
    tone: "buff",
  },
  disengaged: {
    key: "disengaged",
    emoji: "🌀",
    label: "Disengaged",
    effectId:
      "Gerakanmu di giliran ini tidak memicu Opportunity Attack dari musuh terdekat.",
    defaultDurationId: "Hingga akhir giliran ini",
    tone: "buff",
  },
  poisoned: {
    key: "poisoned",
    emoji: "🧪",
    label: "Poisoned",
    effectId: "Semua Attack Roll dan Ability Check terkena Disadvantage.",
    defaultDurationId: "Sampai sembuh / berhasil Saving Throw",
    tone: "debuff",
  },
  prone: {
    key: "prone",
    emoji: "⬇️",
    label: "Prone",
    effectId:
      "Tersungkur: seranganmu Disadvantage, serangan melee musuh (1 sq) Advantage, serangan jarak jauh Disadvantage.",
    defaultDurationId: "Sampai bangun (biaya ½ jarak gerak)",
    tone: "debuff",
  },
  paralyzed: {
    key: "paralyzed",
    emoji: "🧊",
    label: "Paralyzed",
    effectId:
      "Tidak bisa beraksi/bergerak. Serangan musuh Advantage & serangan melee (1 sq) otomatis Critical Hit!",
    defaultDurationId: "Sampai berhasil Saving Throw / durasi berakhir",
    tone: "debuff",
  },
  restrained: {
    key: "restrained",
    emoji: "⛓️",
    label: "Restrained",
    effectId:
      "Gerak menjadi 0 sq, seranganmu Disadvantage, dan serangan musuh ke arahmu Advantage.",
    defaultDurationId: "Sampai lolos (Save/Escape) atau durasi berakhir",
    tone: "debuff",
  },
  frightened: {
    key: "frightened",
    emoji: "😱",
    label: "Frightened",
    effectId:
      "Disadvantage pada Attack Roll & Ability Check selama sumber ketakutan terlihat; tidak bisa mendekatinya.",
    defaultDurationId: "Sampai berhasil Saving Throw / durasi berakhir",
    tone: "debuff",
  },
  blinded: {
    key: "blinded",
    emoji: "🙈",
    label: "Blinded",
    effectId:
      "Gagal cek penglihatan, seranganmu Disadvantage, dan serangan musuh ke arahmu Advantage.",
    defaultDurationId: "Sampai durasi berakhir",
    tone: "debuff",
  },
  stunned: {
    key: "stunned",
    emoji: "⚡",
    label: "Stunned",
    effectId:
      "Tidak bisa beraksi/bereaksi, otomatis gagal STR/DEX Save, serangan musuh ke arahmu Advantage.",
    defaultDurationId: "Sampai akhir giliran sumber efek / Save berhasil",
    tone: "debuff",
  },
  unconscious: {
    key: "unconscious",
    emoji: "💀",
    label: "Unconscious",
    effectId:
      "Pingsan (0 HP) — tidak bisa beraksi. Sembuhkan HP (> 0) untuk langsung bangun!",
    defaultDurationId: "Sampai HP dipulihkan > 0",
    tone: "debuff",
  },
  stabilized: {
    key: "stabilized",
    emoji: "🩹",
    label: "Stabilized",
    effectId: "Stabil di 0 HP (tidak perlu lempar Death Save lagi).",
    defaultDurationId: "Sampai HP dipulihkan > 0",
    tone: "neutral",
  },
  raging: {
    key: "raging",
    emoji: "🔥",
    label: "Rage",
    effectId:
      "Kebal ½ damage fisik (Bludgeoning/Piercing/Slashing), +2 melee damage, Advantage STR check/save.",
    defaultDurationId: "Hingga 1 Menit (10 Ronde)",
    tone: "buff",
  },
};

export function resolveConditionMeta(rawCondition: string): CombatConditionMeta {
  const trimmed = rawCondition.trim();
  const lower = trimmed.toLowerCase();
  if (CONDITION_CATALOG[lower]) {
    return CONDITION_CATALOG[lower]!;
  }
  return {
    key: lower,
    emoji: "✨",
    label: trimmed,
    effectId: `Efek status aktif "${trimmed}" pada combatant ini.`,
    defaultDurationId: "Selama pertarungan / hingga dihapus DM",
    tone: "neutral",
  };
}
