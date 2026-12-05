/**
 * Official D&D 5e SRD Spell Auto-Classification & Mechanical Effects (v1.7.0):
 * Classifies spells into 4 combat categories:
 * - "attack": Spell Attack roll (1d20 + Spell Attack Bonus vs AC) + damage roll (2× dice on Nat 20)
 * - "heal": Auto-rolls heal dice (+ Spell Mod) and restores target HP + Character Sheet sync
 * - "save": Displays Spell Save DC + Roll Damage + DM quick monster Saving Throw roll
 * - "utility": Instant buff/utility activation + live party broadcast
 * Also maps signature spell mechanical effects (Hold Person -> Paralyzed, Entangle -> Restrained,
 * Ray of Frost -> -2 sq speed, Guiding Bolt -> Advantage on next attack).
 */

export type CombatSpellCategory = "attack" | "heal" | "save" | "utility";

export interface SpellCombatProfile {
  category: CombatSpellCategory;
  /** Base dice notation (already scaled by cantrip caster level if level === 0). */
  diceFormula: string | null;
  /** Whether to add the caster's spellcasting ability modifier (e.g. Cure Wounds, Healing Word). */
  addsSpellMod: boolean;
  damageType: string | null;
  saveAbility: "str" | "dex" | "con" | "int" | "wis" | "cha" | null;
  halfOnSave: boolean;
  isMelee: boolean;
  /** Automatic condition applied on hit / failed save (e.g. "Paralyzed", "Restrained", "Guiding Bolt"). */
  appliesCondition: string | null;
  /** Speed penalty in feet applied on hit (e.g. Ray of Frost -> 10 ft = -2 sq). */
  speedPenaltyFeet: number;
  /** Human-readable mechanical effect summary (ID). */
  effectNoteId: string | null;
}

export interface SpellClassificationInput {
  name: string;
  slug?: string | null;
  level: number;
  rangeText?: string | null;
  description?: string | null;
  casterLevel?: number;
}

function cantripDiceMultiplier(casterLevel = 1): number {
  if (casterLevel >= 17) return 4;
  if (casterLevel >= 11) return 3;
  if (casterLevel >= 5) return 2;
  return 1;
}

function scaleCantripDice(baseDice: string, level: number, casterLevel = 1): string {
  if (level !== 0) return baseDice;
  const mult = cantripDiceMultiplier(casterLevel);
  if (mult === 1) return baseDice;
  const match = baseDice.match(/^(\d+)d(\d+)(.*)$/i);
  if (!match) return baseDice;
  return `${Number(match[1]) * mult}d${match[2]}${match[3] ?? ""}`;
}

interface CuratedSpellRule {
  pattern: RegExp;
  category: CombatSpellCategory;
  diceFormula: string | null;
  addsSpellMod?: boolean;
  damageType?: string | null;
  saveAbility?: "str" | "dex" | "con" | "int" | "wis" | "cha" | null;
  halfOnSave?: boolean;
  isMelee?: boolean;
  appliesCondition?: string | null;
  speedPenaltyFeet?: number;
  effectNoteId?: string | null;
}

const CURATED_SPELL_RULES: readonly CuratedSpellRule[] = [
  // ── SPELL ATTACKS ──
  {
    pattern: /eldritch[\s_-]?blast/i,
    category: "attack",
    diceFormula: "1d10",
    damageType: "force",
    effectNoteId: "Serangan sinar energi Force (1d10).",
  },
  {
    pattern: /fire[\s_-]?bolt/i,
    category: "attack",
    diceFormula: "1d10",
    damageType: "fire",
    effectNoteId: "Lemparan api cepat (1d10 Fire).",
  },
  {
    pattern: /ray[\s_-]?of[\s_-]?frost/i,
    category: "attack",
    diceFormula: "1d8",
    damageType: "cold",
    speedPenaltyFeet: 10,
    effectNoteId: "Jika kena: mengurangi gerak musuh -2 sq (10 ft) sampai giliran berikutnya!",
  },
  {
    pattern: /shocking[\s_-]?grasp/i,
    category: "attack",
    diceFormula: "1d8",
    damageType: "lightning",
    isMelee: true,
    effectNoteId: "Melee Spell Attack: jika kena, musuh tidak bisa pakai Reaction.",
  },
  {
    pattern: /guiding[\s_-]?bolt/i,
    category: "attack",
    diceFormula: "4d6",
    damageType: "radiant",
    appliesCondition: "Guiding Bolt",
    effectNoteId: "Jika kena: serangan berikutnya ke target ini otomatis mendapat Advantage!",
  },
  {
    pattern: /chromatic[\s_-]?orb/i,
    category: "attack",
    diceFormula: "3d8",
    damageType: "elemental",
    effectNoteId: "Bola energi elemen (3d8).",
  },
  {
    pattern: /inflict[\s_-]?wounds/i,
    category: "attack",
    diceFormula: "3d10",
    damageType: "necrotic",
    isMelee: true,
    effectNoteId: "Sentuhan Necrotic kuat (3d10).",
  },
  {
    pattern: /scorching[\s_-]?ray/i,
    category: "attack",
    diceFormula: "2d6",
    damageType: "fire",
    effectNoteId: "Tembakan sinar api (2d6 per sinar).",
  },
  {
    pattern: /chill[\s_-]?touch/i,
    category: "attack",
    diceFormula: "1d8",
    damageType: "necrotic",
    effectNoteId: "Target tidak bisa memulihkan HP sampai awal giliranmu berikutnya.",
  },
  {
    pattern: /produce[\s_-]?flame/i,
    category: "attack",
    diceFormula: "1d8",
    damageType: "fire",
  },
  {
    pattern: /witch[\s_-]?bolt/i,
    category: "attack",
    diceFormula: "1d12",
    damageType: "lightning",
  },
  {
    pattern: /magic[\s_-]?missile/i,
    category: "attack",
    diceFormula: "3d4+3",
    damageType: "force",
    effectNoteId: "3 anak panah Force (3d4+3).",
  },

  // ── SPELL HEALS ──
  {
    pattern: /cure[\s_-]?wounds/i,
    category: "heal",
    diceFormula: "2d8",
    addsSpellMod: true,
    isMelee: true,
    effectNoteId: "Memulihkan 2d8 + Spell Mod HP (D&D 2024) pada rekan/diri sendiri.",
  },
  {
    pattern: /healing[\s_-]?word/i,
    category: "heal",
    diceFormula: "2d4",
    addsSpellMod: true,
    effectNoteId: "Bonus Action: memulihkan 2d4 + Spell Mod HP dari jarak jauh (12 sq).",
  },
  {
    pattern: /prayer[\s_-]?of[\s_-]?healing/i,
    category: "heal",
    diceFormula: "2d8",
    addsSpellMod: true,
  },
  {
    pattern: /mass[\s_-]?healing[\s_-]?word/i,
    category: "heal",
    diceFormula: "2d4",
    addsSpellMod: true,
  },

  // ── SPELL SAVING THROWS ──
  {
    pattern: /sacred[\s_-]?flame/i,
    category: "save",
    diceFormula: "1d8",
    damageType: "radiant",
    saveAbility: "dex",
    halfOnSave: false,
    effectNoteId: "DEX Save vs Spell Save DC (abaikan Cover).",
  },
  {
    pattern: /vicious[\s_-]?mockery/i,
    category: "save",
    diceFormula: "1d6",
    damageType: "psychic",
    saveAbility: "wis",
    halfOnSave: false,
    effectNoteId: "WIS Save gagal: damage Psychic + serangan berikutnya musuh Disadvantage!",
  },
  {
    pattern: /poison[\s_-]?spray/i,
    category: "save",
    diceFormula: "1d12",
    damageType: "poison",
    saveAbility: "con",
    halfOnSave: false,
  },
  {
    pattern: /burning[\s_-]?hands/i,
    category: "save",
    diceFormula: "3d6",
    damageType: "fire",
    saveAbility: "dex",
    halfOnSave: true,
    effectNoteId: "DEX Save: gagal = damage penuh 3d6 Fire, berhasil = setengah damage.",
  },
  {
    pattern: /fireball/i,
    category: "save",
    diceFormula: "8d6",
    damageType: "fire",
    saveAbility: "dex",
    halfOnSave: true,
    effectNoteId: "Ledakan bola api 8d6 Fire (DEX Save = setengah damage).",
  },
  {
    pattern: /thunderwave/i,
    category: "save",
    diceFormula: "2d8",
    damageType: "thunder",
    saveAbility: "con",
    halfOnSave: true,
    effectNoteId: "CON Save: gagal = 2d8 Thunder + terdorong 2 sq, berhasil = setengah damage.",
  },
  {
    pattern: /hold[\s_-]?person/i,
    category: "save",
    diceFormula: null,
    saveAbility: "wis",
    halfOnSave: false,
    appliesCondition: "Paralyzed",
    effectNoteId: "WIS Save gagal: target terkena kondisi Paralyzed (melee = Auto Crit!).",
  },
  {
    pattern: /entangle/i,
    category: "save",
    diceFormula: null,
    saveAbility: "str",
    halfOnSave: false,
    appliesCondition: "Restrained",
    effectNoteId: "STR Save gagal: target terkena kondisi Restrained (serangan ke target Advantage!).",
  },
  {
    pattern: /shatter/i,
    category: "save",
    diceFormula: "3d8",
    damageType: "thunder",
    saveAbility: "con",
    halfOnSave: true,
  },
  {
    pattern: /lightning[\s_-]?bolt/i,
    category: "save",
    diceFormula: "8d6",
    damageType: "lightning",
    saveAbility: "dex",
    halfOnSave: true,
  },
  {
    pattern: /toll[\s_-]?the[\s_-]?dead/i,
    category: "save",
    diceFormula: "1d12",
    damageType: "necrotic",
    saveAbility: "wis",
    halfOnSave: false,
  },

  // ── UTILITY / BUFF ──
  {
    pattern: /^(light|mage[\s_-]?hand|guidance|prestidigitation|shield|mage[\s_-]?armor|bless|detect[\s_-]?magic|misty[\s_-]?step|invisibility|minor[\s_-]?illusion|thaumaturgy|druidcraft|spare[\s_-]?the[\s_-]?dying|detect[\s_-]?evil|hunter'?s[\s_-]?mark|hex)$/i,
    category: "utility",
    diceFormula: null,
    effectNoteId: "Mantra Utilitas / Buff aktif langsung tanpa lemparan serangan.",
  },
];

function extractDiceFromDescription(desc: string): string | null {
  const m = desc.match(/\b(\d+d(?:4|6|8|10|12)(?:\s*[+-]\s*\d+)?)\b/i);
  return m ? m[1]!.replace(/\s+/g, "") : null;
}

function detectSaveAbility(desc: string): "str" | "dex" | "con" | "int" | "wis" | "cha" | null {
  if (/strength saving throw/i.test(desc)) return "str";
  if (/dexterity saving throw/i.test(desc)) return "dex";
  if (/constitution saving throw/i.test(desc)) return "con";
  if (/intelligence saving throw/i.test(desc)) return "int";
  if (/wisdom saving throw/i.test(desc)) return "wis";
  if (/charisma saving throw/i.test(desc)) return "cha";
  return null;
}

/**
 * Classifies any SRD or custom spell into one of the 4 official combat categories
 * (`attack` | `heal` | `save` | `utility`) with dice formula & mechanical effects.
 */
export function classifyCombatSpell(
  input: SpellClassificationInput,
): SpellCombatProfile {
  const key = `${input.slug ?? ""} ${input.name}`.trim();
  const desc = input.description ?? "";
  const isTouchRange = /^touch$/i.test((input.rangeText ?? "").trim());

  for (const rule of CURATED_SPELL_RULES) {
    if (rule.pattern.test(input.slug ?? "") || rule.pattern.test(input.name) || rule.pattern.test(key)) {
      const scaledDice = rule.diceFormula
        ? scaleCantripDice(rule.diceFormula, input.level, input.casterLevel)
        : null;
      return {
        category: rule.category,
        diceFormula: scaledDice,
        addsSpellMod: Boolean(rule.addsSpellMod),
        damageType: rule.damageType ?? null,
        saveAbility: rule.saveAbility ?? null,
        halfOnSave: Boolean(rule.halfOnSave),
        isMelee: rule.isMelee ?? isTouchRange,
        appliesCondition: rule.appliesCondition ?? null,
        speedPenaltyFeet: rule.speedPenaltyFeet ?? 0,
        effectNoteId: rule.effectNoteId ?? null,
      };
    }
  }

  // Fallback heuristic from SRD description text
  const rawDice = extractDiceFromDescription(desc);
  const scaledDice = rawDice
    ? scaleCantripDice(rawDice, input.level, input.casterLevel)
    : null;

  if (/(regains?|restore[sd]?|heals?)\b.*hit points/i.test(desc)) {
    return {
      category: "heal",
      diceFormula: scaledDice ?? "1d8",
      addsSpellMod: /spellcasting ability modifier/i.test(desc),
      damageType: "healing",
      saveAbility: null,
      halfOnSave: false,
      isMelee: isTouchRange,
      appliesCondition: null,
      speedPenaltyFeet: 0,
      effectNoteId: "Memulihkan HP target.",
    };
  }

  if (/(melee|ranged)\s+spell\s+attack/i.test(desc)) {
    return {
      category: "attack",
      diceFormula: scaledDice ?? "1d8",
      addsSpellMod: false,
      damageType: null,
      saveAbility: null,
      halfOnSave: false,
      isMelee: /melee\s+spell\s+attack/i.test(desc) || isTouchRange,
      appliesCondition: null,
      speedPenaltyFeet: 0,
      effectNoteId: null,
    };
  }

  const saveAb = detectSaveAbility(desc);
  if (saveAb) {
    const cond =
      /paralyzed/i.test(desc)
        ? "Paralyzed"
        : /restrained/i.test(desc)
          ? "Restrained"
          : /frightened/i.test(desc)
            ? "Frightened"
            : /blinded/i.test(desc)
              ? "Blinded"
              : /stunned/i.test(desc)
                ? "Stunned"
                : null;
    return {
      category: "save",
      diceFormula: scaledDice,
      addsSpellMod: false,
      damageType: null,
      saveAbility: saveAb,
      halfOnSave: /half as much damage/i.test(desc),
      isMelee: isTouchRange,
      appliesCondition: cond,
      speedPenaltyFeet: 0,
      effectNoteId: cond ? `Gagal Save: target terkena ${cond}.` : null,
    };
  }

  return {
    category: "utility",
    diceFormula: null,
    addsSpellMod: false,
    damageType: null,
    saveAbility: null,
    halfOnSave: false,
    isMelee: isTouchRange,
    appliesCondition: null,
    speedPenaltyFeet: 0,
    effectNoteId: "Efek utilitas / buff aktif langsung.",
  };
}
