/**
 * Round-based Spell Duration & Concentration Tracking (D&D 5e 2024).
 *
 * Persisted cleanly inside `encounter_combatants.notes` via a compact `[FX:...]`
 * tag so it survives page reloads & works immediately on live production DBs
 * without requiring an unapplied schema migration.
 */

export type SpellDurationKind = "rounds" | "until_rest" | "until_turn";

export interface ActiveSpellEffect {
  condition: string;
  spellName: string;
  casterId: string | null;
  casterName: string | null;
  durationKind: SpellDurationKind;
  remainingRounds: number | null;
  totalRounds: number | null;
  concentration: boolean;
}

export interface ParsedSpellDurationRule {
  durationKind: SpellDurationKind;
  rounds: number | null;
  concentration: boolean;
}

const FX_TAG_REGEX = /\n?\[FX:([\s\S]*?)\]\s*$/;
const FE_TAG_REGEX = /\n?\[FE:(\d+)\]/g;

/**
 * Parses an SRD spell duration string into a combat duration rule:
 * - "1 minute" / "Concentration, up to 1 minute" -> 10 rounds (decrements each round)
 * - "1 hour" / "8 hours" / "24 hours" -> until Short/Long Rest (or Concentration break / DM cancel)
 * - "1 round" / "N rounds" -> N rounds
 * - "Instantaneous" -> null
 */
export function parseSpellDurationRule(
  durationText: string | null | undefined,
  concentration = false,
): ParsedSpellDurationRule | null {
  const raw = (durationText ?? "").trim().toLowerCase();
  if (!raw || raw.includes("instantaneous")) return null;

  const isConc = concentration || raw.includes("concentration");

  const roundMatch = raw.match(/(\d+)\s*round/);
  if (roundMatch) {
    const n = Math.max(1, Number.parseInt(roundMatch[1]!, 10) || 1);
    return { durationKind: "rounds", rounds: n, concentration: isConc };
  }

  const minMatch = raw.match(/(\d+)\s*(?:minute|menit)/);
  if (minMatch) {
    const mins = Math.max(1, Number.parseInt(minMatch[1]!, 10) || 1);
    // 1 minute = 10 combat rounds in D&D 5e (6 seconds per round)
    return { durationKind: "rounds", rounds: mins * 10, concentration: isConc };
  }

  if (
    raw.includes("hour") ||
    raw.includes("jam") ||
    raw.includes("day") ||
    raw.includes("hari") ||
    raw.includes("until dispelled")
  ) {
    return { durationKind: "until_rest", rounds: null, concentration: isConc };
  }

  if (isConc) {
    return { durationKind: "rounds", rounds: 10, concentration: true };
  }

  return null;
}

/**
 * Strips the internal `[FX:...]` system payload from combatant notes for DM UI display.
 */
export function stripCombatantSystemNotes(
  notes: string | null | undefined,
): string {
  if (!notes) return "";
  return notes.replace(FX_TAG_REGEX, "").replace(FE_TAG_REGEX, "").trim();
}

/** Reads Ranger Favored Enemy free Hunter's Mark casts already spent on this combatant. */
export function readFavoredEnemyUsed(
  notes: string | null | undefined,
): number {
  if (!notes) return 0;
  const match = notes.match(/\[FE:(\d+)\]/);
  return match?.[1] ? Math.max(0, Number.parseInt(match[1], 10) || 0) : 0;
}

/** Writes Ranger Favored Enemy free cast count into combatant notes while preserving DM notes & `[FX:...]`. */
export function writeFavoredEnemyUsed(
  notes: string | null | undefined,
  usedCount: number,
): string | null {
  const existingFx = readActiveSpellEffects(notes);
  const cleanUser = stripCombatantSystemNotes(notes);
  const parts: string[] = [];
  if (cleanUser) parts.push(cleanUser);
  if (usedCount > 0) parts.push(`[FE:${Math.max(0, Math.trunc(usedCount))}]`);
  if (existingFx.length > 0) parts.push(`[FX:${JSON.stringify(existingFx)}]`);
  return parts.length > 0 ? parts.join("\n") : null;
}

/**
 * Reads structured active spell effects stored inside `encounter_combatants.notes`.
 */
export function readActiveSpellEffects(
  notes: string | null | undefined,
): ActiveSpellEffect[] {
  if (!notes) return [];
  const match = notes.match(FX_TAG_REGEX);
  if (!match?.[1]) return [];
  try {
    const parsed = JSON.parse(match[1]);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ActiveSpellEffect =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as ActiveSpellEffect).condition === "string" &&
        typeof (item as ActiveSpellEffect).durationKind === "string",
    );
  } catch {
    return [];
  }
}

/**
 * Serializes active spell effects back into `encounter_combatants.notes` while
 * preserving any user-written DM notes untouched.
 */
export function writeActiveSpellEffects(
  notes: string | null | undefined,
  effects: ActiveSpellEffect[],
): string | null {
  const cleanUserNotes = stripCombatantSystemNotes(notes);
  const feUsed = readFavoredEnemyUsed(notes);
  const parts: string[] = [];
  if (cleanUserNotes.length > 0) parts.push(cleanUserNotes);
  if (feUsed > 0) parts.push(`[FE:${feUsed}]`);
  if (effects.length > 0) parts.push(`[FX:${JSON.stringify(effects)}]`);
  return parts.length > 0 ? parts.join("\n") : null;
}

/**
 * Upserts a spell effect on a combatant's notes by normalized condition key.
 */
export function upsertActiveSpellEffect(
  notes: string | null | undefined,
  effect: ActiveSpellEffect,
): string | null {
  const existing = readActiveSpellEffects(notes);
  const targetKey = effect.condition.trim().toLowerCase();
  const next = existing.filter(
    (e) => e.condition.trim().toLowerCase() !== targetKey,
  );
  next.push(effect);
  return writeActiveSpellEffects(notes, next);
}

/**
 * Decrements all round-based spell effects by 1 when the encounter advances a round.
 * `until_rest` effects (like 1-hour Hunter's Mark) are preserved until Short/Long Rest,
 * Concentration break, or manual DM removal.
 */
export function tickActiveSpellEffectsOnRoundAdvance(
  effects: ActiveSpellEffect[],
  roundsDelta = 1,
): {
  remaining: ActiveSpellEffect[];
  expiredConditions: string[];
} {
  if (roundsDelta <= 0) {
    return { remaining: effects, expiredConditions: [] };
  }
  const remaining: ActiveSpellEffect[] = [];
  const expiredConditions: string[] = [];

  for (const eff of effects) {
    if (eff.durationKind !== "rounds" || eff.remainingRounds === null) {
      remaining.push(eff);
      continue;
    }
    const nextRounds = eff.remainingRounds - roundsDelta;
    if (nextRounds <= 0) {
      expiredConditions.push(eff.condition);
    } else {
      remaining.push({ ...eff, remainingRounds: nextRounds });
    }
  }

  return { remaining, expiredConditions };
}

/**
 * Removes all Concentration-bound effects cast by a specific combatant
 * (called when Concentration breaks, caster drops to 0 HP, DM turns off
 * concentration, or caster casts another Concentration spell).
 */
export function removeConcentrationEffectsByCaster(
  effects: ActiveSpellEffect[],
  casterId: string,
): {
  remaining: ActiveSpellEffect[];
  removedConditions: string[];
} {
  const remaining: ActiveSpellEffect[] = [];
  const removedConditions: string[] = [];

  for (const eff of effects) {
    if (eff.concentration && eff.casterId === casterId) {
      removedConditions.push(eff.condition);
    } else {
      remaining.push(eff);
    }
  }

  return { remaining, removedConditions };
}

/**
 * Removes all `until_rest` effects (used on Short/Long Rest or Encounter Reset).
 */
export function removeUntilRestEffects(effects: ActiveSpellEffect[]): {
  remaining: ActiveSpellEffect[];
  removedConditions: string[];
} {
  const remaining: ActiveSpellEffect[] = [];
  const removedConditions: string[] = [];
  for (const eff of effects) {
    if (eff.durationKind === "until_rest") {
      removedConditions.push(eff.condition);
    } else {
      remaining.push(eff);
    }
  }
  return { remaining, removedConditions };
}

/**
 * Formats a human-friendly Indonesian remaining duration string for Combat Condition Badges.
 */
export function formatActiveSpellEffectDuration(
  effect: ActiveSpellEffect,
): string {
  const concSuffix = effect.concentration ? " · Konsentrasi" : "";
  if (effect.durationKind === "rounds" && effect.remainingRounds !== null) {
    const totalLabel =
      effect.totalRounds && effect.totalRounds > 1
        ? `/${effect.totalRounds}`
        : "";
    return `Sisa ${effect.remainingRounds}${totalLabel} Ronde${concSuffix}`;
  }
  if (effect.durationKind === "until_rest") {
    return effect.concentration
      ? "Sampai Short/Long Rest (atau Konsentrasi putus / dimatikan DM)"
      : "Sampai Short/Long Rest (atau dimatikan DM)";
  }
  return `Sampai awal giliran berikutnya${concSuffix}`;
}

/**
 * Finds matching active spell effect metadata for a specific condition badge.
 */
export function findActiveSpellEffectForCondition(
  notes: string | null | undefined,
  condition: string,
): ActiveSpellEffect | null {
  const targetKey = condition.trim().toLowerCase();
  const effects = readActiveSpellEffects(notes);
  return (
    effects.find((e) => e.condition.trim().toLowerCase() === targetKey) ?? null
  );
}
