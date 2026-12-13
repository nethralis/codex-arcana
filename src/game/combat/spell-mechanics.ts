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

export type SpellActionEconomy = "action" | "bonus_action" | "reaction" | "other";

const KNOWN_BONUS_ACTION_SPELL_PATTERN =
  /\b(hunter'?s[\s_-]?mark|healing[\s_-]?word|mass[\s_-]?healing[\s_-]?word|misty[\s_-]?step|hex|spiritual[\s_-]?weapon|shield[\s_-]?of[\s_-]?faith|expeditious[\s_-]?retreat|sanctuary|shillelagh|magic[\s_-]?stone|compelled[\s_-]?duel|divine[\s_-]?favor|searing[\s_-]?smite|thunderous[\s_-]?smite|wrathful[\s_-]?smite|ensnaring[\s_-]?strike|hail[\s_-]?of[\s_-]?thorns|zephyr[\s_-]?strike|flame[\s_-]?blade|magic[\s_-]?weapon|shadow[\s_-]?blade|holy[\s_-]?weapon|far[\s_-]?step)\b/i;

const KNOWN_REACTION_SPELL_PATTERN =
  /^(shield|absorb[\s_-]?elements|counterspell|hellish[\s_-]?rebuke|feather[\s_-]?fall|silvery[\s_-]?barbs)$/i;

const BONUS_ACTION_FEATURE_OR_ITEM_PATTERN =
  /\b(potion\s+of\s+.*healing|ramuan\s+penyembuh|second\s+wind|cunning\s+action|rage|bardic\s+inspiration|step\s+of\s+the\s+wind|patient\s+defense|flurry\s+of\s+blows|quickened\s+spell|wild\s+shape)\b/i;

/** Automatically classifies a spell's D&D 5e Action Economy (`action` | `bonus_action` | `reaction` | `other`). */
export function getSpellActionEconomy(
  castingTime: string | null | undefined,
  spellName?: string | null,
): SpellActionEconomy {
  const ct = (castingTime ?? "").trim().toLowerCase();
  if (/bonus/i.test(ct)) return "bonus_action";
  if (/reaction|reaksi/i.test(ct)) return "reaction";
  if (spellName) {
    if (KNOWN_BONUS_ACTION_SPELL_PATTERN.test(spellName)) return "bonus_action";
    if (KNOWN_REACTION_SPELL_PATTERN.test(spellName.trim())) return "reaction";
  }
  if (!ct || /action|aksi/i.test(ct)) return "action";
  return "other";
}

/** Detects 5e 2024 Bonus Action consumables (Potion of Healing) and class features. */
export function isBonusActionItemOrFeature(name: string): boolean {
  return BONUS_ACTION_FEATURE_OR_ITEM_PATTERN.test(name.trim());
}

/** Evaluates whether a spell can be cast right now given Action/Bonus/Reaction economy and spell slots. */
export function evaluateSpellCastEligibility(opts: {
  castingTime: string;
  spellName: string;
  spellLevel: number;
  actionUsed: boolean;
  bonusActionUsed: boolean;
  reactionUsed?: boolean;
  spellSlots?: Record<string, { max: number; used: number }>;
  isDm?: boolean;
  /** True for free casts such as Ranger Favored Enemy Hunter's Mark or free mark transfer */
  isFreeCast?: boolean;
}): {
  allowed: boolean;
  economy: SpellActionEconomy;
  reason?: string;
} {
  const economy = getSpellActionEconomy(opts.castingTime, opts.spellName);
  if (opts.isDm) {
    return { allowed: true, economy };
  }
  if (!opts.isFreeCast && opts.spellLevel > 0 && opts.spellSlots) {
    const pool = opts.spellSlots[String(opts.spellLevel)];
    if (pool && pool.used >= pool.max) {
      return {
        allowed: false,
        economy,
        reason: `Slot Lv ${opts.spellLevel} habis`,
      };
    }
  }
  if (economy === "action" && opts.actionUsed) {
    return {
      allowed: false,
      economy,
      reason: "Action sudah terpakai",
    };
  }
  if (economy === "bonus_action" && opts.bonusActionUsed) {
    return {
      allowed: false,
      economy,
      reason: "Bonus Action sudah terpakai",
    };
  }
  if (economy === "reaction" && opts.reactionUsed) {
    return {
      allowed: false,
      economy,
      reason: "Reaction sudah terpakai",
    };
  }
  return { allowed: true, economy };
}

/** Returns true if the character has at least one castable spell left for their remaining turn economy. */
export function hasAnyEligibleSpellForTurn(opts: {
  spells: ReadonlyArray<{
    name: string;
    level: number;
    castingTime: string;
  }>;
  actionUsed: boolean;
  bonusActionUsed: boolean;
  reactionUsed?: boolean;
  spellSlots?: Record<string, { max: number; used: number }>;
  isDm?: boolean;
}): boolean {
  if (opts.spells.length === 0) return false;
  if (opts.isDm) return true;
  return opts.spells.some(
    (sp) =>
      evaluateSpellCastEligibility({
        castingTime: sp.castingTime,
        spellName: sp.name,
        spellLevel: sp.level,
        actionUsed: opts.actionUsed,
        bonusActionUsed: opts.bonusActionUsed,
        reactionUsed: opts.reactionUsed,
        spellSlots: opts.spellSlots,
        isDm: false,
      }).allowed,
  );
}

/** Formats a concise 1-line spell summary (Casting Time, Range, Dice/Effect) for the Battle Map Spell Bar. */
export function formatSpellQuickSummary(
  spell: {
    name: string;
    slug?: string | null;
    level: number;
    castingTime: string;
    rangeText: string;
    description?: string | null;
  },
  opts?: { casterLevel?: number; rangeSqLabel?: string },
): {
  economy: SpellActionEconomy;
  castingLabel: string;
  rangeLabel: string;
  effectLabel: string;
} {
  const economy = getSpellActionEconomy(spell.castingTime, spell.name);
  const castingLabel =
    economy === "bonus_action"
      ? "Bonus Action"
      : economy === "reaction"
        ? "Reaction"
        : economy === "action"
          ? "1 Action"
          : spell.castingTime || "1 Action";
  const profile = classifyCombatSpell({
    name: spell.name,
    slug: spell.slug,
    level: spell.level,
    rangeText: spell.rangeText,
    description: spell.description,
    casterLevel: opts?.casterLevel,
  });

  let effectLabel = "Utilitas / Buff";
  if (profile.category === "attack") {
    effectLabel = profile.diceFormula
      ? `${profile.diceFormula}${profile.damageType ? ` ${profile.damageType}` : ""}`
      : "Spell Attack";
  } else if (profile.category === "heal") {
    effectLabel = profile.diceFormula
      ? `Heal ${profile.diceFormula}${profile.addsSpellMod ? "+Mod" : ""}`
      : "Pulihkan HP";
  } else if (profile.category === "save") {
    const ab = (profile.saveAbility ?? "DEX").toUpperCase();
    effectLabel = profile.diceFormula
      ? `${ab} Save · ${profile.diceFormula}`
      : `${ab} Save${profile.appliesCondition ? ` · ${profile.appliesCondition}` : ""}`;
  } else if (profile.appliesCondition) {
    effectLabel = profile.appliesCondition;
  }

  return {
    economy,
    castingLabel,
    rangeLabel: opts?.rangeSqLabel ?? spell.rangeText ?? "Self",
    effectLabel,
  };
}

export type SpellTargetKind = "enemy" | "ally" | "self";

export interface AutoHitDartsSpec {
  baseCount: number;
  dieSides: number;
  bonusPerDart: number;
}

export interface SpellCombatProfile {
  category: CombatSpellCategory;
  /** Who this spell must target (`enemy`, `ally`, or `self`). Prevents Hunter's Mark / Hex / Bane from self-targeting! */
  targetKind: SpellTargetKind;
  /** Auto-hit multi-dart spec (e.g., Magic Missile: 3× 1d4+1 Force without d20 vs AC). */
  autoHitDarts: AutoHitDartsSpec | null;
  /** Base dice notation (already scaled by cantrip caster level if level === 0). */
  diceFormula: string | null;
  /** Whether to add the caster's spellcasting ability modifier (e.g. Cure Wounds, Healing Word). */
  addsSpellMod: boolean;
  damageType: string | null;
  saveAbility: "str" | "dex" | "con" | "int" | "wis" | "cha" | null;
  halfOnSave: boolean;
  isMelee: boolean;
  /** Automatic condition applied on hit / failed save (e.g. "Paralyzed", "Restrained", "Guiding Bolt", "Hunter's Mark"). */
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
  targetKind?: SpellTargetKind;
  autoHitDarts?: AutoHitDartsSpec | null;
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
    targetKind: "enemy",
    autoHitDarts: { baseCount: 3, dieSides: 4, bonusPerDart: 1 },
    diceFormula: "3×(1d4+1)",
    damageType: "force",
    effectNoteId:
      "Auto-Hit (tanpa d20 vs AC)! 3 anak panah Force (1d4+1 per panah, +1 panah per level slot di atas Lv 1).",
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

  // ── ENEMY-TARGETED MARKS & DEBUFFS (NEVER self-target!) ──
  {
    pattern: /hunter'?s[\s_-]?mark/i,
    category: "utility",
    targetKind: "enemy",
    diceFormula: null,
    appliesCondition: "Hunter's Mark",
    effectNoteId:
      "Tandai 1 MUSUH: +1d6 damage ekstra tiap serangan senjata kena! Jika target mati, pindah gratis pakai Bonus Action.",
  },
  {
    pattern: /^hex$/i,
    category: "utility",
    targetKind: "enemy",
    diceFormula: null,
    appliesCondition: "Hex",
    effectNoteId:
      "Kutuk 1 MUSUH: +1d6 Necrotic damage ekstra tiap serangan kena.",
  },
  {
    pattern: /^bane$/i,
    category: "save",
    targetKind: "enemy",
    diceFormula: null,
    saveAbility: "cha",
    halfOnSave: false,
    appliesCondition: "Bane",
    effectNoteId:
      "CHA Save gagal: musuh terkena -1d4 pada seluruh Attack Roll & Saving Throw.",
  },

  // ── UTILITY / BUFF ──
  {
    pattern: /^bless$/i,
    category: "utility",
    targetKind: "ally",
    diceFormula: null,
    appliesCondition: "Bless",
    effectNoteId: "Buff +1d4 otomatis pada Attack Roll & Saving Throw rekan selama 1 menit.",
  },
  {
    pattern: /^guidance$/i,
    category: "utility",
    targetKind: "ally",
    diceFormula: null,
    appliesCondition: "Guidance",
    effectNoteId: "Cantrip dukungan: +1d4 otomatis pada Ability/Skill Check berikutnya.",
  },
  {
    pattern: /^shield[\s_-]?of[\s_-]?faith$/i,
    category: "utility",
    targetKind: "ally",
    diceFormula: null,
    appliesCondition: "Shield of Faith (+2 AC)",
    effectNoteId: "Perisai cahaya suci: +2 AC untuk target selama konsentrasi aktif.",
  },
  {
    pattern: /^invisibility$/i,
    category: "utility",
    targetKind: "ally",
    diceFormula: null,
    appliesCondition: "Invisible",
    effectNoteId: "Target tak terlihat: Advantage saat menyerang & musuh Disadvantage.",
  },
  {
    pattern: /^spare[\s_-]?the[\s_-]?dying$/i,
    category: "utility",
    targetKind: "ally",
    diceFormula: null,
    appliesCondition: "Stabilized",
    effectNoteId: "Langsung menstabilkan rekan yang jatuh di 0 HP tanpa cek Medicine.",
  },
  {
    pattern: /^(light|mage[\s_-]?hand|prestidigitation|shield|mage[\s_-]?armor|detect[\s_-]?magic|misty[\s_-]?step|minor[\s_-]?illusion|thaumaturgy|druidcraft|detect[\s_-]?evil)$/i,
    category: "utility",
    targetKind: "self",
    diceFormula: null,
    effectNoteId: "Spell Utilitas / Buff aktif langsung tanpa lemparan serangan.",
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
      const defaultTargetKind: SpellTargetKind =
        rule.targetKind ??
        (rule.category === "attack" || rule.category === "save"
          ? "enemy"
          : rule.category === "heal"
            ? "ally"
            : "self");
      return {
        category: rule.category,
        targetKind: defaultTargetKind,
        autoHitDarts: rule.autoHitDarts ?? null,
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
      targetKind: "ally",
      autoHitDarts: null,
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
      targetKind: "enemy",
      autoHitDarts: null,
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
      targetKind: "enemy",
      autoHitDarts: null,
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
    targetKind: "self",
    autoHitDarts: null,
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
