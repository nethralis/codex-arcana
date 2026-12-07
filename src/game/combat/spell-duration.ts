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
  return notes.replace(FX_TAG_REGEX, "").trim();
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
  if (effects.length === 0) {
    return cleanUserNotes.length > 0 ? cleanUserNotes : null;
  }
  const serialized = `[FX:${JSON.stringify(effects)}]`;
  return cleanUserNotes.length > 0
    ? `${cleanUserNotes}\n${serialized}`
    : serialized;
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
