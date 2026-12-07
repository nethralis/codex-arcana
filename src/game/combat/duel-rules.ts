/**
 * PvP / Duel 1v1 (Non-Lethal Sparring) Rules for Codex Arcana.
 *
 * Encounters created via the "⚔️ Duel 1v1" DM modal carry a `[PVP_DUEL]` marker
 * inside `encounters.description` so no extra DB migration is required.
 */

export const PVP_DUEL_TAG = "[PVP_DUEL]";

export function isPvpDuelEncounter(
  encounter: { description?: string | null; name?: string | null } | null | undefined,
): boolean {
  if (!encounter) return false;
  const desc = encounter.description ?? "";
  return desc.includes(PVP_DUEL_TAG);
}

export function encodePvpDuelDescription(
  userDescription?: string | null,
): string {
  const clean = stripEncounterSystemTags(userDescription);
  return clean ? `${PVP_DUEL_TAG} ${clean}` : `${PVP_DUEL_TAG} Duel 1v1 Non-Lethal (Sparring)`;
}

export function stripEncounterSystemTags(
  description: string | null | undefined,
): string {
  if (!description) return "";
  return description.replace(/\[PVP_DUEL\]\s*/g, "").trim();
}

export interface DuelParticipantLike {
  id: string;
  name: string;
  kind: "pc" | "monster" | "npc";
  hp_current: number;
  hp_max: number;
  character_id?: string | null;
}

/**
 * Determines whether `target` is treated as an offensive opponent for `attacker`.
 * In normal PvE combat, players can only attack monsters (Anti Friendly-Fire).
 * In a PvP / Duel 1v1 encounter, any other combatant (`target.id !== attacker.id`)
 * is a valid offensive target!
 */
export function isOffensiveOpponent(input: {
  attackerKind: "pc" | "monster" | "npc";
  attackerId: string;
  targetKind: "pc" | "monster" | "npc";
  targetId: string;
  isPvpDuel: boolean;
}): boolean {
  if (input.attackerId === input.targetId) return false;
  if (input.isPvpDuel) return true;
  if (input.attackerKind === "monster") {
    return input.targetKind !== "monster";
  }
  return input.targetKind === "monster";
}

export interface DuelVictoryPayload {
  encounterId: string;
  encounterName: string;
  winnerId: string;
  winnerName: string;
  winnerHpCurrent: number;
  winnerHpMax: number;
  loserId: string;
  loserName: string;
  roundNumber: number;
}

/**
 * Evaluates Non-Lethal Sparring Victory:
 * As soon as any participant in a PvP Duel drops to 0 HP, the duel immediately ends
 * and the standing opponent (or attacker) is declared 🏆 Pemenang Duel!
 * The defeated duelist is merely knocked out (Unconscious / Kalah Duel), never permanently dead.
 */
export function resolveDuelVictory(input: {
  encounterId: string;
  encounterName: string;
  roundNumber: number;
  combatants: DuelParticipantLike[];
  fallenCombatantId: string;
  attackerCombatantId?: string | null;
}): DuelVictoryPayload | null {
  const fallen = input.combatants.find((c) => c.id === input.fallenCombatantId);
  if (!fallen || fallen.hp_current > 0) return null;

  const standing = input.combatants.filter(
    (c) => c.id !== fallen.id && c.hp_current > 0,
  );
  const winner =
    (input.attackerCombatantId
      ? standing.find((c) => c.id === input.attackerCombatantId)
      : null) ?? standing[0];

  if (!winner) return null;

  return {
    encounterId: input.encounterId,
    encounterName: input.encounterName,
    winnerId: winner.id,
    winnerName: winner.name,
    winnerHpCurrent: winner.hp_current,
    winnerHpMax: winner.hp_max,
    loserId: fallen.id,
    loserName: fallen.name,
    roundNumber: input.roundNumber,
  };
}
