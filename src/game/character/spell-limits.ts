import type { SpellSlotsMap } from "./calculations";

export interface OfficialSpellLimits {
  maxSpellSlotLevel: number;
  maxCantrips: number;
  maxLeveledSpells: number;
  isSpellcaster: boolean;
}

const BARD_SPELLS_PREPARED_2024 = [
  4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 22, 22, 22,
];
const WIZARD_SPELLS_PREPARED_2024 = [
  4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25,
];
const CLERIC_DRUID_SPELLS_PREPARED_2024 = [
  4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25,
];
const SORCERER_SPELLS_PREPARED_2024 = [
  2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22,
];
const WARLOCK_SPELLS_PREPARED_2024 = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15,
];
const HALF_CASTER_SPELLS_PREPARED_2024 = [
  2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15,
];

function clampLevelIndex(level: number): number {
  return Math.max(0, Math.min(19, Math.floor(level) - 1));
}

/**
 * Computes official D&D 5e maximum Spell Slot Level, Cantrip quota, and Leveled Spell
 * (Known / Prepared / Spellbook) quota based on class, level, casting modifier, and slots.
 */
export function computeOfficialSpellLimits(params: {
  classSlug: string | null | undefined;
  level: number;
  castingAbilityMod: number;
  spellSlots: SpellSlotsMap | null | undefined;
  spellcasterProgression?: string | null;
}): OfficialSpellLimits {
  const slug = (params.classSlug ?? "").toLowerCase().trim();
  const lvl = Math.max(1, Math.min(20, Math.floor(params.level || 1)));
  const idx = clampLevelIndex(lvl);
  const mod = Math.floor(params.castingAbilityMod || 0);

  // Determine highest unlocked Spell Slot level from character's actual spell_slots first
  let slotMaxFromSheet = 0;
  if (params.spellSlots) {
    for (const [key, pool] of Object.entries(params.spellSlots)) {
      const n = Number(key);
      if (Number.isFinite(n) && n > slotMaxFromSheet && (pool?.max ?? 0) > 0) {
        slotMaxFromSheet = n;
      }
    }
  }

  let fallbackMaxSlot = 0;
  let maxCantrips = 0;
  let maxLeveledSpells = 0;

  switch (slug) {
    case "wizard": {
      fallbackMaxSlot = Math.min(9, Math.ceil(lvl / 2));
      maxCantrips = lvl >= 10 ? 5 : lvl >= 4 ? 4 : 3;
      maxLeveledSpells = WIZARD_SPELLS_PREPARED_2024[idx] ?? 4;
      break;
    }
    case "cleric": {
      fallbackMaxSlot = Math.min(9, Math.ceil(lvl / 2));
      maxCantrips = lvl >= 10 ? 5 : lvl >= 4 ? 4 : 3;
      maxLeveledSpells = CLERIC_DRUID_SPELLS_PREPARED_2024[idx] ?? 4;
      break;
    }
    case "druid": {
      fallbackMaxSlot = Math.min(9, Math.ceil(lvl / 2));
      maxCantrips = lvl >= 10 ? 4 : lvl >= 4 ? 3 : 2;
      maxLeveledSpells = CLERIC_DRUID_SPELLS_PREPARED_2024[idx] ?? 4;
      break;
    }
    case "bard": {
      fallbackMaxSlot = Math.min(9, Math.ceil(lvl / 2));
      maxCantrips = lvl >= 10 ? 4 : lvl >= 4 ? 3 : 2;
      maxLeveledSpells = BARD_SPELLS_PREPARED_2024[idx] ?? 4;
      break;
    }
    case "sorcerer": {
      fallbackMaxSlot = Math.min(9, Math.ceil(lvl / 2));
      maxCantrips = lvl >= 10 ? 6 : lvl >= 4 ? 5 : 4;
      maxLeveledSpells = SORCERER_SPELLS_PREPARED_2024[idx] ?? 2;
      break;
    }
    case "warlock": {
      fallbackMaxSlot = Math.min(5, Math.ceil(lvl / 2));
      maxCantrips = lvl >= 10 ? 4 : lvl >= 4 ? 3 : 2;
      maxLeveledSpells = WARLOCK_SPELLS_PREPARED_2024[idx] ?? 2;
      break;
    }
    case "paladin": {
      fallbackMaxSlot = Math.min(5, Math.ceil(lvl / 4));
      maxCantrips = 0;
      maxLeveledSpells = HALF_CASTER_SPELLS_PREPARED_2024[idx] ?? 2;
      break;
    }
    case "ranger": {
      fallbackMaxSlot = Math.min(5, Math.ceil(lvl / 4));
      maxCantrips = 0;
      maxLeveledSpells = HALF_CASTER_SPELLS_PREPARED_2024[idx] ?? 2;
      break;
    }
    default: {
      // Non-caster or third-caster subclass (e.g. Eldritch Knight / Arcane Trickster)
      if (params.spellcasterProgression === "full") {
        fallbackMaxSlot = Math.min(9, Math.ceil(lvl / 2));
        maxCantrips = lvl >= 10 ? 4 : lvl >= 4 ? 3 : 2;
        maxLeveledSpells = Math.max(1, lvl + mod);
      } else if (params.spellcasterProgression === "half") {
        fallbackMaxSlot = lvl >= 2 ? Math.min(5, Math.ceil(lvl / 4)) : 0;
        maxCantrips = 0;
        maxLeveledSpells = lvl >= 2 ? Math.max(1, Math.floor(lvl / 2) + mod) : 0;
      } else if (params.spellcasterProgression === "third") {
        fallbackMaxSlot = lvl >= 3 ? Math.min(4, Math.ceil((lvl - 1) / 6)) : 0;
        maxCantrips = lvl >= 10 ? 3 : lvl >= 3 ? 2 : 0;
        maxLeveledSpells = lvl >= 3 ? Math.max(3, Math.ceil(lvl * 0.7)) : 0;
      } else {
        fallbackMaxSlot = 0;
        maxCantrips = 0;
        maxLeveledSpells = 0;
      }
      break;
    }
  }

  const maxSpellSlotLevel =
    slotMaxFromSheet > 0 ? slotMaxFromSheet : fallbackMaxSlot;
  const isSpellcaster =
    maxSpellSlotLevel > 0 || maxCantrips > 0 || maxLeveledSpells > 0;

  return {
    maxSpellSlotLevel,
    maxCantrips,
    maxLeveledSpells,
    isSpellcaster,
  };
}

export interface SpellLearnEligibility {
  allowed: boolean;
  reasonLabel: string | null;
  blockCode:
    | "combat_locked"
    | "slot_level"
    | "cantrip_quota"
    | "spell_quota"
    | null;
}

/**
 * Evaluates whether a character can learn a given spell under official 5e limits
 * and Active Combat lock rules (bypassed when DM or Homebrew mode is active).
 */
export function evaluateSpellLearnEligibility(params: {
  spellLevel: number;
  currentCantrips: number;
  currentLeveledSpells: number;
  limits: OfficialSpellLimits;
  hasActiveCombat: boolean;
  isDm: boolean;
  allowHomebrew: boolean;
}): SpellLearnEligibility {
  if (params.isDm || params.allowHomebrew) {
    return { allowed: true, reasonLabel: null, blockCode: null };
  }

  if (params.hasActiveCombat) {
    return {
      allowed: false,
      reasonLabel: "Terkunci saat Combat",
      blockCode: "combat_locked",
    };
  }

  if (params.spellLevel === 0) {
    if (params.currentCantrips >= params.limits.maxCantrips) {
      return {
        allowed: false,
        reasonLabel:
          params.limits.maxCantrips === 0
            ? "Bukan Perapal Cantrip"
            : `Kuota Cantrip Penuh (${params.currentCantrips}/${params.limits.maxCantrips})`,
        blockCode: "cantrip_quota",
      };
    }
    return { allowed: true, reasonLabel: null, blockCode: null };
  }

  if (params.spellLevel > params.limits.maxSpellSlotLevel) {
    return {
      allowed: false,
      reasonLabel: `Butuh Slot Lv ${params.spellLevel}`,
      blockCode: "slot_level",
    };
  }

  if (params.currentLeveledSpells >= params.limits.maxLeveledSpells) {
    return {
      allowed: false,
      reasonLabel: `Kuota Penuh (${params.currentLeveledSpells}/${params.limits.maxLeveledSpells})`,
      blockCode: "spell_quota",
    };
  }

  return { allowed: true, reasonLabel: null, blockCode: null };
}
