export type GenderPreset = "masculine" | "feminine" | "androgynous";
export type PortraitGender = "masculine" | "feminine";
export type PortraitExpression = 1 | 2 | 3 | 4;
export type PortraitColorTone =
  | "natural"
  | "frost"
  | "crimson"
  | "emerald"
  | "arcane"
  | "golden"
  | "shadow";
export type PortraitFrameTheme =
  | "jrpg_gold"
  | "jrpg_azure"
  | "crimson_vanguard"
  | "emerald_wild"
  | "arcane_violet";

export interface RpgPortraitPreset {
  key: string;
  label: string;
  /** Unified 512x512 crisp pixel-art portrait path */
  src: string;
  speciesSlug: string;
  gender: PortraitGender;
  /** Pure appearance variant label (never locks the user into a D&D class!) */
  archetype: string;
  isPixelArt?: boolean;
  hasExpressions?: boolean;
  defaultTone?: PortraitColorTone;
}

function makePixelPreset(
  speciesSlug: string,
  charNum: number,
  gender: PortraitGender,
  styleName: string,
  hasExpressions = true,
): RpgPortraitPreset {
  const capRace = speciesSlug.charAt(0).toUpperCase() + speciesSlug.slice(1);
  return {
    key: `${speciesSlug}-c${charNum}`,
    label: `${capRace} · ${styleName}`,
    src: `/portraits/hd/${speciesSlug}/Character${charNum}_face1.png`,
    speciesSlug,
    gender,
    archetype: styleName,
    isPixelArt: true,
    hasExpressions,
  };
}

/**
 * All 9 D&D species with dedicated Male & Female pixel-art portraits.
 * Portraits represent ONLY Race & Gender appearance — Class is chosen independently in Step 3.
 */
export const RPG_PORTRAIT_PRESETS: RpgPortraitPreset[] = [
  // ── Human (3 Male + 3 Female) ────────────────────────────────────────────
  makePixelPreset("human", 1, "masculine", "Style I", false),
  makePixelPreset("human", 4, "masculine", "Pengelana Rimba", false),
  makePixelPreset("human", 5, "masculine", "Ksatria Senja", false),
  makePixelPreset("human", 2, "feminine", "Style I", false),
  makePixelPreset("human", 3, "feminine", "Style II", false),
  makePixelPreset("human", 6, "feminine", "Tabib Rembulan", false),

  // ── Elf / Dark Elf (4 Male + 4 Female × 4 Expressions) ───────────────────
  makePixelPreset("elf", 1, "masculine", "Style I", true),
  makePixelPreset("elf", 3, "masculine", "Style II", true),
  makePixelPreset("elf", 4, "masculine", "Style III", true),
  makePixelPreset("elf", 5, "masculine", "Style IV", true),
  makePixelPreset("elf", 2, "feminine", "Style I", true),
  makePixelPreset("elf", 6, "feminine", "Style II", true),
  makePixelPreset("elf", 7, "feminine", "Style III", true),
  makePixelPreset("elf", 8, "feminine", "Style IV", true),

  // ── Tiefling (4 Male + 4 Female × 4 Expressions) ─────────────────────────
  makePixelPreset("tiefling", 3, "masculine", "Style I", true),
  makePixelPreset("tiefling", 4, "masculine", "Style II", true),
  makePixelPreset("tiefling", 6, "masculine", "Style III", true),
  makePixelPreset("tiefling", 8, "masculine", "Style IV", true),
  makePixelPreset("tiefling", 1, "feminine", "Style I", true),
  makePixelPreset("tiefling", 2, "feminine", "Style II", true),
  makePixelPreset("tiefling", 5, "feminine", "Style III", true),
  makePixelPreset("tiefling", 7, "feminine", "Style IV", true),

  // ── Halfling (4 Male + 4 Female × 4 Expressions) ─────────────────────────
  makePixelPreset("halfling", 2, "masculine", "Style I", true),
  makePixelPreset("halfling", 3, "masculine", "Style II", true),
  makePixelPreset("halfling", 7, "masculine", "Style III", true),
  makePixelPreset("halfling", 8, "masculine", "Style IV", true),
  makePixelPreset("halfling", 1, "feminine", "Style I", true),
  makePixelPreset("halfling", 4, "feminine", "Style II", true),
  makePixelPreset("halfling", 5, "feminine", "Style III", true),
  makePixelPreset("halfling", 6, "feminine", "Style IV", true),

  // ── Goliath (3 Male + 3 Female) ──────────────────────────────────────────
  makePixelPreset("goliath", 1, "masculine", "Frostborn", true),
  makePixelPreset("goliath", 3, "masculine", "Pejuang Aurora", false),
  makePixelPreset("goliath", 4, "masculine", "Petapa Puncak", false),
  makePixelPreset("goliath", 2, "feminine", "Stoneborn", true),
  makePixelPreset("goliath", 5, "feminine", "Juara Salju", false),
  makePixelPreset("goliath", 6, "feminine", "Penjaga Lembah", false),

  // ── Dwarf (3 Male + 3 Female) ────────────────────────────────────────────
  makePixelPreset("dwarf", 1, "masculine", "Style I", false),
  makePixelPreset("dwarf", 3, "masculine", "Empu Bara", false),
  makePixelPreset("dwarf", 4, "masculine", "Tetua Rune", false),
  makePixelPreset("dwarf", 2, "feminine", "Penjaga Tempa", false),
  makePixelPreset("dwarf", 5, "feminine", "Alkemis Kedai", false),
  makePixelPreset("dwarf", 6, "feminine", "Perisai Zamrud", false),

  // ── Gnome (3 Male + 3 Female) ────────────────────────────────────────────
  makePixelPreset("gnome", 2, "masculine", "Rock Gnome", true),
  makePixelPreset("gnome", 4, "masculine", "Forest Gnome", true),
  makePixelPreset("gnome", 5, "masculine", "Deep Gnome", true),
  makePixelPreset("gnome", 1, "feminine", "Ilusionis Bintang", false),
  makePixelPreset("gnome", 3, "feminine", "Penyihir Kristal", false),
  makePixelPreset("gnome", 6, "feminine", "Gnome Rimba", false),

  // ── Dragonborn (3 Male + 3 Female) ───────────────────────────────────────
  makePixelPreset("dragonborn", 1, "masculine", "Sisik Merah", false),
  makePixelPreset("dragonborn", 3, "masculine", "Sisik Emas", false),
  makePixelPreset("dragonborn", 4, "masculine", "Sisik Zamrud", false),
  makePixelPreset("dragonborn", 2, "feminine", "Sisik Safir", false),
  makePixelPreset("dragonborn", 5, "feminine", "Sisik Kecubung", false),
  makePixelPreset("dragonborn", 6, "feminine", "Sisik Perunggu", false),

  // ── Orc (3 Male + 3 Female) ──────────────────────────────────────────────
  makePixelPreset("orc", 1, "masculine", "Klan Rimba", false),
  makePixelPreset("orc", 3, "masculine", "Klan Abu Besi", false),
  makePixelPreset("orc", 4, "masculine", "Klan Taring Bara", false),
  makePixelPreset("orc", 2, "feminine", "Klan Rimba", true),
  makePixelPreset("orc", 5, "feminine", "Klan Abu Besi", true),
  makePixelPreset("orc", 6, "feminine", "Klan Taring Bara", true),
];

const LEGACY_KEY_MAP: Record<string, string> = {
  "human-m": "human-c1",
  "human-f": "human-c2",
  "elf-m": "elf-c1",
  "elf-f": "elf-c2",
  "dwarf-m": "dwarf-c1",
  "dwarf-f": "dwarf-c2",
  "halfling-f": "halfling-c1",
  "gnome-f": "gnome-c1",
  "dragonborn-m": "dragonborn-c1",
  "orc-m": "orc-c1",
  "tiefling-f": "tiefling-c2",
  "goliath-frost": "goliath-c1",
};

export function resolvePresetPortraitPath(
  preset: RpgPortraitPreset,
  expression: PortraitExpression = 1,
): string {
  if (!preset.hasExpressions) {
    return preset.src;
  }
  const safeExpr = Math.min(4, Math.max(1, expression));
  return preset.src.replace("_face1.png", `_face${safeExpr}.png`);
}

export function getPortraitsForSpecies(
  speciesSlug: string,
  gender: PortraitGender,
): RpgPortraitPreset[] {
  const exact = RPG_PORTRAIT_PRESETS.filter(
    (p) => p.speciesSlug === speciesSlug && p.gender === gender,
  );
  if (exact.length > 0) return exact;
  return RPG_PORTRAIT_PRESETS.filter((p) => p.speciesSlug === speciesSlug);
}

export const PORTRAIT_TONE_FILTERS: Record<
  PortraitColorTone,
  { label: string; labelId: string; cssFilter: string; swatch: string }
> = {
  natural: { label: "Original", labelId: "Asli", cssFilter: "none", swatch: "#C6A76B" },
  frost: {
    label: "Frost",
    labelId: "Es",
    cssFilter: "saturate(0.45) hue-rotate(155deg) brightness(1.06) contrast(1.06)",
    swatch: "#89A9C9",
  },
  crimson: {
    label: "Crimson",
    labelId: "Merah Bara",
    cssFilter: "hue-rotate(-18deg) saturate(1.22) contrast(1.04)",
    swatch: "#B84242",
  },
  emerald: {
    label: "Emerald",
    labelId: "Zamrud",
    cssFilter: "hue-rotate(68deg) saturate(1.1)",
    swatch: "#3F8E63",
  },
  arcane: {
    label: "Arcane",
    labelId: "Ungu Sihir",
    cssFilter: "hue-rotate(235deg) saturate(1.18)",
    swatch: "#7C5CC4",
  },
  golden: {
    label: "Solar",
    labelId: "Emas",
    cssFilter: "sepia(0.28) saturate(1.3) brightness(1.05)",
    swatch: "#E0B24C",
  },
  shadow: {
    label: "Nocturne",
    labelId: "Bayangan",
    cssFilter: "saturate(0.68) contrast(1.14) brightness(0.9)",
    swatch: "#424957",
  },
};

export const PORTRAIT_FRAME_THEMES: Record<
  PortraitFrameTheme,
  { label: string; labelId: string; borderClass: string; glowClass: string }
> = {
  jrpg_gold: {
    label: "Royal Gold",
    labelId: "Emas Kerajaan",
    borderClass: "border-[#c6a76b]/70",
    glowClass: "shadow-[inset_0_0_0_1px_rgba(230,201,137,0.35)]",
  },
  jrpg_azure: {
    label: "Sapphire Steel",
    labelId: "Baja Safir",
    borderClass: "border-[#5d9cec]/70",
    glowClass: "shadow-[inset_0_0_0_1px_rgba(93,156,236,0.35)]",
  },
  crimson_vanguard: {
    label: "Crimson Vanguard",
    labelId: "Garda Merah",
    borderClass: "border-[#cf5c5c]/70",
    glowClass: "shadow-[inset_0_0_0_1px_rgba(207,92,92,0.35)]",
  },
  emerald_wild: {
    label: "Emerald Grove",
    labelId: "Rimba Zamrud",
    borderClass: "border-[#59a47c]/70",
    glowClass: "shadow-[inset_0_0_0_1px_rgba(89,164,124,0.35)]",
  },
  arcane_violet: {
    label: "Arcane Amethyst",
    labelId: "Kecubung Sihir",
    borderClass: "border-[#9b72cf]/70",
    glowClass: "shadow-[inset_0_0_0_1px_rgba(155,114,207,0.35)]",
  },
};

export const CLASS_FRAME_MAP: Record<string, PortraitFrameTheme> = {
  wizard: "jrpg_azure",
  sorcerer: "arcane_violet",
  warlock: "arcane_violet",
  cleric: "jrpg_gold",
  paladin: "jrpg_gold",
  ranger: "emerald_wild",
  druid: "emerald_wild",
  barbarian: "crimson_vanguard",
  fighter: "jrpg_azure",
  rogue: "crimson_vanguard",
  bard: "arcane_violet",
  monk: "jrpg_gold",
};

export interface CharacterAppearanceConfig {
  speciesSlug: string;
  gender: GenderPreset;
  portraitKey: string;
  expression?: PortraitExpression;
  colorTone: PortraitColorTone;
  frameTheme: PortraitFrameTheme;
  build: "slender" | "average" | "athletic" | "heavy";
  attireStyle: string;
  eyeAccent: string;
}

export function resolvePortraitForSpecies(
  speciesSlug: string,
  gender: GenderPreset,
): RpgPortraitPreset {
  const targetGender: PortraitGender =
    gender === "feminine" ? "feminine" : "masculine";
  const exact = RPG_PORTRAIT_PRESETS.find(
    (p) => p.speciesSlug === speciesSlug && p.gender === targetGender,
  );
  if (exact) return exact;

  const sameRace = RPG_PORTRAIT_PRESETS.find(
    (p) => p.speciesSlug === speciesSlug,
  );
  if (sameRace) return sameRace;

  return targetGender === "feminine"
    ? RPG_PORTRAIT_PRESETS[1]!
    : RPG_PORTRAIT_PRESETS[0]!;
}

export function defaultAppearanceFor(
  speciesSlug = "human",
  classSlug = "fighter",
  gender: GenderPreset = "masculine",
): CharacterAppearanceConfig {
  const normalizedGender: PortraitGender =
    gender === "feminine" ? "feminine" : "masculine";
  const preset = resolvePortraitForSpecies(speciesSlug, normalizedGender);

  return {
    speciesSlug,
    gender: normalizedGender,
    portraitKey: preset.key,
    expression: 1,
    colorTone: "natural",
    frameTheme: CLASS_FRAME_MAP[classSlug] ?? "jrpg_gold",
    build: "average",
    attireStyle: preset.archetype,
    eyeAccent: "#C6A76B",
  };
}

export function parseAppearanceConfig(
  raw: unknown,
  fallbackSpecies = "human",
  fallbackClass = "fighter",
): CharacterAppearanceConfig {
  const base = defaultAppearanceFor(fallbackSpecies, fallbackClass);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<CharacterAppearanceConfig>;

  const speciesSlug =
    typeof r.speciesSlug === "string" && r.speciesSlug.length > 0
      ? r.speciesSlug
      : base.speciesSlug;
  const gender: PortraitGender =
    r.gender === "feminine" ? "feminine" : "masculine";

  const rawKey = typeof r.portraitKey === "string" ? r.portraitKey : "";
  const mappedKey = LEGACY_KEY_MAP[rawKey] ?? rawKey;
  const validPreset =
    RPG_PORTRAIT_PRESETS.find((p) => p.key === mappedKey) ??
    resolvePortraitForSpecies(speciesSlug, gender);

  const expression: PortraitExpression =
    r.expression === 1 || r.expression === 2 || r.expression === 3 || r.expression === 4
      ? r.expression
      : 1;

  return {
    speciesSlug,
    gender,
    portraitKey: validPreset.key,
    expression,
    colorTone: "natural",
    frameTheme:
      r.frameTheme && r.frameTheme in PORTRAIT_FRAME_THEMES
        ? r.frameTheme
        : CLASS_FRAME_MAP[fallbackClass] ?? base.frameTheme,
    build: "average",
    attireStyle: validPreset.archetype,
    eyeAccent: "#C6A76B",
  };
}
