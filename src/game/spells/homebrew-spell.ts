import type { SpellSchool } from "@/types/database";

export const HOMEBREW_SPELL_SCHOOLS: readonly SpellSchool[] = [
  "Abjuration",
  "Conjuration",
  "Divination",
  "Enchantment",
  "Evocation",
  "Illusion",
  "Necromancy",
  "Transmutation",
] as const;

export const HOMEBREW_ALL_CASTER_CLASSES: readonly string[] = [
  "bard",
  "cleric",
  "druid",
  "paladin",
  "ranger",
  "sorcerer",
  "warlock",
  "wizard",
] as const;

export type HomebrewSpellEffectKind = "damage" | "heal" | "utility";

/**
 * Generates a DB-safe slug matching `^[a-z0-9-]+$` for a Homebrew Spell.
 */
export function buildHomebrewSpellSlug(name: string, suffix?: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  const cleanSuffix = (suffix ?? Math.random().toString(36).slice(2, 6))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 6);
  const slugBase = base || "custom-spell";
  return `hb-${slugBase}-${cleanSuffix || "1"}`;
}

/**
 * Enriches a homebrew spell's description with standardized D&D 5e dice phrasing
 * when a Damage or Heal formula is provided, so combat spell classifiers
 * (`classifyCombatSpell`) automatically detect dice, damage type, and attack/heal behavior.
 */
export function buildHomebrewSpellDescription(input: {
  description: string;
  diceFormula?: string;
  effectKind?: HomebrewSpellEffectKind;
  rangeText?: string;
}): string {
  const base = input.description.trim();
  const dice = (input.diceFormula ?? "").trim();
  if (!dice) return base;

  const alreadyHasDice = /\b\d+d\d+/i.test(base);
  if (alreadyHasDice) return base;

  if (input.effectKind === "heal") {
    const cleanHeal = dice.replace(/\b(heal|healing|hp)\b/gi, "").trim() || dice;
    const prefix = `Memulihkan ${cleanHeal} hit points (regains ${cleanHeal} hit points).`;
    return base ? `${base}\n\n${prefix}` : prefix;
  }

  if (input.effectKind === "damage") {
    const hasDamageType =
      /\b(acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder)\b/i.test(
        dice,
      );
    const dmgPhrase = hasDamageType ? `${dice} damage` : `${dice} force damage`;
    const isTouch = /^touch$/i.test((input.rangeText ?? "").trim());
    const atkPhrase = isTouch ? "melee spell attack" : "ranged spell attack";
    const prefix = `Serangan Spell (${atkPhrase}): menimbulkan ${dmgPhrase} (takes ${dmgPhrase}).`;
    return base ? `${base}\n\n${prefix}` : prefix;
  }

  const prefix = `Dadu efek: ${dice}.`;
  return base ? `${base}\n\n${prefix}` : prefix;
}
