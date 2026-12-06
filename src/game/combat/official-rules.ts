/**
 * Official D&D 5e Combat Rules helpers (v1.6.0):
 * - 3 Combat Phases (prep / initiative / active) + out-of-turn movement lock
 * - Reaction spell exception outside active turn
 * - 4 Basic Combat Actions (Dash, Dodge, Disengage, Help)
 * - Death Saving Throw resolution at 0 HP
 * - Client-side Pinch-to-Zoom clamping (1.0x – 3.0x)
 */

import { chebyshevGridDistance, percentToGridCell } from "@/game/rules/grid-units";

export type CombatBasicActionType = "dash" | "dodge" | "disengage" | "help";

export interface BasicActionMeta {
  type: CombatBasicActionType;
  emoji: string;
  labelId: string;
  labelEn: string;
  conditionTag: string;
  glossaryKey: "dash" | "dodge" | "disengage" | "help";
}

export const COMBAT_BASIC_ACTIONS: readonly BasicActionMeta[] = [
  {
    type: "dash",
    emoji: "🏃",
    labelId: "Dash",
    labelEn: "Dash",
    conditionTag: "Dashing",
    glossaryKey: "dash",
  },
  {
    type: "dodge",
    emoji: "🛡️",
    labelId: "Dodge",
    labelEn: "Dodge",
    conditionTag: "Dodging",
    glossaryKey: "dodge",
  },
  {
    type: "disengage",
    emoji: "💨",
    labelId: "Disengage",
    labelEn: "Disengage",
    conditionTag: "Disengaged",
    glossaryKey: "disengage",
  },
  {
    type: "help",
    emoji: "🤝",
    labelId: "Help",
    labelEn: "Help",
    conditionTag: "Helping",
    glossaryKey: "help",
  },
] as const;

export interface TokenMovePermissionInput {
  isDm: boolean;
  isOwnedToken: boolean;
  encounterStatus: "prep" | "active" | "completed" | string;
  isActiveTurn: boolean;
}

export interface TokenMovePermissionResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Official D&D 5e turn-based token movement rule:
 * - DM can always move any token (including Fase Formasi / `prep`).
 * - Players cannot move tokens during `prep` (DM arranges formation).
 * - In `active` combat, players may ONLY move their own token during their active turn.
 */
export function canPlayerMoveToken(
  input: TokenMovePermissionInput,
): TokenMovePermissionResult {
  if (input.isDm) return { allowed: true };
  if (input.encounterStatus === "prep") {
    return {
      allowed: false,
      reason: "Fase Formasi: hanya DM yang dapat mengatur posisi token.",
    };
  }
  if (!input.isOwnedToken) {
    return {
      allowed: false,
      reason: "Kamu hanya dapat memindahkan token karakter milikmu.",
    };
  }
  if (input.encounterStatus === "active") {
    if (input.isActiveTurn) return { allowed: true };
    return {
      allowed: false,
      reason: "Tunggu giliranmu untuk menggeser token.",
    };
  }
  return {
    allowed: false,
    reason: "Pertarungan sudah selesai.",
  };
}

/**
 * Checks whether a spell casting time is a Reaction (e.g. Shield, Counterspell, Absorb Elements).
 */
export function isReactionCastingTime(castingTime: string | null | undefined): boolean {
  return /reaction|reaksi/i.test(castingTime ?? "");
}

/**
 * During active combat, players may only cast normal spells/cantrips on their active turn,
 * EXCEPT Reaction spells (e.g. Shield / Counterspell) which can be used out of turn!
 */
export function canPlayerCastSpellInCombat(input: {
  hasActiveCombat: boolean;
  isMyActiveCombatTurn: boolean;
  castingTime: string | null | undefined;
}): { allowed: boolean; isReaction: boolean } {
  const isReaction = isReactionCastingTime(input.castingTime);
  if (!input.hasActiveCombat) return { allowed: true, isReaction };
  if (input.isMyActiveCombatTurn || isReaction) {
    return { allowed: true, isReaction };
  }
  return { allowed: false, isReaction };
}

export type DeathSaveOutcome =
  | "nat20_revive"
  | "stabilized"
  | "dead"
  | "success"
  | "failure"
  | "nat1_double_failure";

export interface DeathSaveResolution {
  naturalD20: number;
  outcome: DeathSaveOutcome;
  successes: number;
  failures: number;
  hpRestoredTo: number;
  stabilized: boolean;
  dead: boolean;
}

/**
 * Official D&D 5e Death Saving Throw resolution (1d20 at 0 HP):
 * - Nat 20: Regain 1 HP immediately & reset death saves.
 * - Nat 1: Counts as 2 failures.
 * - 10–19: +1 success (3 successes = Stabilized).
 * - 2–9: +1 failure (3 failures = Dead).
 */
export function resolveDeathSaveRoll(
  naturalD20: number,
  currentSuccesses: number,
  currentFailures: number,
): DeathSaveResolution {
  const d20 = Math.max(1, Math.min(20, Math.round(naturalD20)));
  const prevS = Math.max(0, Math.min(3, Math.round(currentSuccesses)));
  const prevF = Math.max(0, Math.min(3, Math.round(currentFailures)));

  if (d20 === 20) {
    return {
      naturalD20: 20,
      outcome: "nat20_revive",
      successes: 0,
      failures: 0,
      hpRestoredTo: 1,
      stabilized: false,
      dead: false,
    };
  }

  if (d20 === 1) {
    const nextF = Math.min(3, prevF + 2);
    return {
      naturalD20: 1,
      outcome: nextF >= 3 ? "dead" : "nat1_double_failure",
      successes: prevS,
      failures: nextF,
      hpRestoredTo: 0,
      stabilized: false,
      dead: nextF >= 3,
    };
  }

  if (d20 >= 10) {
    const nextS = Math.min(3, prevS + 1);
    return {
      naturalD20: d20,
      outcome: nextS >= 3 ? "stabilized" : "success",
      successes: nextS,
      failures: prevF,
      hpRestoredTo: 0,
      stabilized: nextS >= 3,
      dead: false,
    };
  }

  const nextF = Math.min(3, prevF + 1);
  return {
    naturalD20: d20,
    outcome: nextF >= 3 ? "dead" : "failure",
    successes: prevS,
    failures: nextF,
    hpRestoredTo: 0,
    stabilized: false,
    dead: nextF >= 3,
  };
}

export const MIN_MAP_ZOOM = 1.0;
export const MAX_MAP_ZOOM = 3.0;

export const HELPED_CONDITION_LABEL = "Dibantu (Advantage)";

export interface HelpCandidateCombatant {
  id: string;
  name: string;
  kind: "pc" | "npc" | "monster";
  hp_current: number;
  is_hidden?: boolean;
  token_x?: number | null;
  token_y?: number | null;
}

export interface HelpEligibleAlly {
  id: string;
  name: string;
  distanceSq: number;
  isAdjacentToHelper: boolean;
  hasAdjacentEnemyNearHelper: boolean;
}

/**
 * Official D&D 5e Help Action eligibility helper:
 * - Finds all alive allied PCs/NPCs (`hp_current > 0`, `id !== helper.id`).
 * - In strict mode (`freeMode === false`): eligible if either an alive enemy is within 1 sq
 *   of the helper (distracting the enemy for an ally's attack) OR the ally is within 1 sq of
 *   the helper (aiding an ability check).
 * - In free mode (`freeMode === true`): all alive allies are selectable regardless of distance.
 */
export function getHelpEligibleAllies(
  helper: HelpCandidateCombatant,
  combatants: readonly HelpCandidateCombatant[],
  freeMode = false,
): { allies: HelpEligibleAlly[]; hasAdjacentEnemy: boolean } {
  const helperCell =
    helper.token_x !== null &&
    helper.token_x !== undefined &&
    helper.token_y !== null &&
    helper.token_y !== undefined
      ? percentToGridCell(Number(helper.token_x), Number(helper.token_y))
      : null;

  const aliveEnemies = combatants.filter(
    (c) => c.kind === "monster" && c.hp_current > 0 && !c.is_hidden,
  );
  const hasAdjacentEnemy = Boolean(
    helperCell &&
      aliveEnemies.some((e) => {
        if (e.token_x == null || e.token_y == null) return false;
        const eCell = percentToGridCell(Number(e.token_x), Number(e.token_y));
        return chebyshevGridDistance(helperCell, eCell) <= 1;
      }),
  );

  const aliveAllies = combatants.filter(
    (c) =>
      c.id !== helper.id &&
      c.hp_current > 0 &&
      (c.kind === "pc" || c.kind === "npc"),
  );

  const mapped: HelpEligibleAlly[] = aliveAllies.map((ally) => {
    const distSq =
      helperCell && ally.token_x != null && ally.token_y != null
        ? chebyshevGridDistance(
            helperCell,
            percentToGridCell(Number(ally.token_x), Number(ally.token_y)),
          )
        : 1;
    return {
      id: ally.id,
      name: ally.name,
      distanceSq: distSq,
      isAdjacentToHelper: distSq <= 1,
      hasAdjacentEnemyNearHelper: hasAdjacentEnemy,
    };
  });

  if (freeMode || hasAdjacentEnemy) {
    return { allies: mapped, hasAdjacentEnemy };
  }

  const adjacentAllies = mapped.filter((a) => a.isAdjacentToHelper);
  return {
    allies: adjacentAllies,
    hasAdjacentEnemy,
  };
}

export function clampPinchZoom(scale: number): number {
  if (!Number.isFinite(scale)) return MIN_MAP_ZOOM;
  return Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, Math.round(scale * 100) / 100));
}

export interface TokenMoveSnapshot {
  combatantId: string;
  x: number;
  y: number;
  movementUsed: number;
}

export interface TokenMoveHistoryState {
  past: TokenMoveSnapshot[];
  future: TokenMoveSnapshot[];
}

export function pushTokenMoveHistory(
  history: TokenMoveHistoryState,
  beforeMove: TokenMoveSnapshot,
): TokenMoveHistoryState {
  return {
    past: [...history.past.slice(-19), beforeMove],
    future: [],
  };
}

export function undoTokenMoveHistory(
  history: TokenMoveHistoryState,
  current: TokenMoveSnapshot,
): { nextHistory: TokenMoveHistoryState; restore: TokenMoveSnapshot | null } {
  if (history.past.length === 0) return { nextHistory: history, restore: null };
  const restore = history.past[history.past.length - 1]!;
  return {
    nextHistory: {
      past: history.past.slice(0, -1),
      future: [current, ...history.future.slice(0, 19)],
    },
    restore,
  };
}

export function redoTokenMoveHistory(
  history: TokenMoveHistoryState,
  current: TokenMoveSnapshot,
): { nextHistory: TokenMoveHistoryState; restore: TokenMoveSnapshot | null } {
  if (history.future.length === 0) return { nextHistory: history, restore: null };
  const restore = history.future[0]!;
  return {
    nextHistory: {
      past: [...history.past.slice(-19), current],
      future: history.future.slice(1),
    },
    restore,
  };
}

export interface OpportunityAttackCandidate {
  id: string;
  name: string;
  kind: "pc" | "npc" | "monster";
  hp_current: number;
  is_hidden?: boolean;
  reaction_used?: boolean;
  token_x?: number | null;
  token_y?: number | null;
}

export interface OpportunityAttackTrigger {
  enemyId: string;
  enemyName: string;
}

/**
 * Official D&D 5e Opportunity Attack trigger detection:
 * Fires when a PC without Disengaged/Disengaging leaves 1 sq reach of an alive,
 * visible enemy whose Reaction has not been used this round.
 */
export function detectOpportunityAttackers(params: {
  moverId: string;
  moverKind: "pc" | "npc" | "monster";
  moverConditions: readonly string[];
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  combatants: readonly OpportunityAttackCandidate[];
}): OpportunityAttackTrigger[] {
  if (params.moverKind !== "pc" && params.moverKind !== "monster") return [];
  const isDisengaged = (params.moverConditions ?? []).some((c) =>
    /disengag/i.test(c),
  );
  if (isDisengaged) return [];

  const fromCell = percentToGridCell(params.fromX, params.fromY);
  const toCell = percentToGridCell(params.toX, params.toY);
  if (fromCell.col === toCell.col && fromCell.row === toCell.row) return [];

  const triggers: OpportunityAttackTrigger[] = [];
  for (const c of params.combatants) {
    if (c.id === params.moverId) continue;
    const isHostile =
      params.moverKind === "monster" ? c.kind === "pc" : c.kind === "monster";
    if (!isHostile) continue;
    if (c.hp_current <= 0) continue;
    if (c.is_hidden) continue;
    if (c.reaction_used) continue;
    if (c.token_x === null || c.token_x === undefined) continue;
    if (c.token_y === null || c.token_y === undefined) continue;

    const enemyCell = percentToGridCell(Number(c.token_x), Number(c.token_y));
    const distBefore = chebyshevGridDistance(fromCell, enemyCell);
    const distAfter = chebyshevGridDistance(toCell, enemyCell);
    if (distBefore <= 1 && distAfter > 1) {
      triggers.push({ enemyId: c.id, enemyName: c.name });
    }
  }
  return triggers;
}

export interface CombatantTurnSnapshot {
  combatantId: string;
  token_x: number | null;
  token_y: number | null;
  movement_used: number;
  action_used: boolean;
  bonus_action_used: boolean;
  reaction_used: boolean;
  conditions: string[];
  hp_current: number;
  hp_temp: number;
  is_concentrating: boolean;
  death_save_successes: number;
  death_save_failures: number;
}

export interface CharacterSpellSlotsSnapshot {
  characterId: string;
  spellSlots: Record<string, { max: number; used: number }>;
}

export interface FullTurnUndoSnapshot {
  label: string;
  combatants: CombatantTurnSnapshot[];
  spellSlots: CharacterSpellSlotsSnapshot[];
}

export interface FullTurnHistoryState {
  past: FullTurnUndoSnapshot[];
  future: FullTurnUndoSnapshot[];
}

export function pushFullTurnHistory(
  history: FullTurnHistoryState,
  beforeAction: FullTurnUndoSnapshot,
): FullTurnHistoryState {
  return {
    past: [...history.past.slice(-19), beforeAction],
    future: [],
  };
}

export function undoFullTurnHistory(
  history: FullTurnHistoryState,
  currentSnapshot: FullTurnUndoSnapshot,
): { nextHistory: FullTurnHistoryState; restore: FullTurnUndoSnapshot | null } {
  if (history.past.length === 0) return { nextHistory: history, restore: null };
  const restore = history.past[history.past.length - 1]!;
  return {
    nextHistory: {
      past: history.past.slice(0, -1),
      future: [currentSnapshot, ...history.future.slice(0, 19)],
    },
    restore,
  };
}

export function redoFullTurnHistory(
  history: FullTurnHistoryState,
  currentSnapshot: FullTurnUndoSnapshot,
): { nextHistory: FullTurnHistoryState; restore: FullTurnUndoSnapshot | null } {
  if (history.future.length === 0) return { nextHistory: history, restore: null };
  const restore = history.future[0]!;
  return {
    nextHistory: {
      past: [...history.past.slice(-19), currentSnapshot],
      future: history.future.slice(1),
    },
    restore,
  };
}

export const EDIT_COMBATANT_CONDITIONS = [
  "Stunned",
  "Poisoned",
  "Prone",
  "Blinded",
  "Frightened",
  "Restrained",
  "Paralyzed",
  "Grappled",
  "Incapacitated",
  "Invisible",
  "Charmed",
  "Deafened",
  "Exhaustion",
  "Stabilized",
  "Dashing",
  "Dodging",
  "Disengaging",
  "Helped",
] as const;

export type AmmunitionKind = "arrows" | "bolts";

export interface RequiredAmmunitionSpec {
  kind: AmmunitionKind;
  label: string;
  shortLabel: string;
}

/** Detects whether a weapon requires Arrows (Shortbow/Longbow) or Crossbow Bolts (Crossbow). */
export function getRequiredAmmunitionForWeapon(
  weaponName: string,
): RequiredAmmunitionSpec | null {
  const n = weaponName.toLowerCase();
  if (/crossbow/i.test(n)) {
    return { kind: "bolts", label: "Crossbow Bolts", shortLabel: "Bolts" };
  }
  if (/(shortbow|longbow|\bbow\b|busur)/i.test(n)) {
    return { kind: "arrows", label: "Arrows", shortLabel: "Arrows" };
  }
  return null;
}

export function matchesAmmunitionItemName(
  itemName: string,
  kind: AmmunitionKind,
): boolean {
  const n = itemName.toLowerCase();
  if (kind === "bolts") {
    return /(crossbow\s*bolts?|\bbolts?\b)/i.test(n);
  }
  return /(\barrows?\b|anak\s*panah)/i.test(n);
}

export function countCharacterAmmunition(
  inventory: readonly { name: string; quantity: number }[],
  kind: AmmunitionKind,
): number {
  return inventory.reduce(
    (sum, item) =>
      matchesAmmunitionItemName(item.name, kind)
        ? sum + Math.max(0, Math.trunc(item.quantity))
        : sum,
    0,
  );
}
