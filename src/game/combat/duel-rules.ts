/**
 * PvP / Duel 1v1 (Non-Lethal Sparring) Rules for Codex Arcana.
 *
 * Encounters created via the "⚔️ Duel 1v1" DM modal carry a `[PVP_DUEL]` marker
 * inside `encounters.description` so no extra DB migration is required.
 */

import { formatTerms, parseDice } from "@/game/dice";

export const PVP_DUEL_TAG = "[PVP_DUEL]";

const DM_APPROVAL_TAG_RE = /^\s*\[DM_APPROVAL:(0|1)\]\s*$/gm;
const OA_WINDOW_TAG_RE = /^\s*\[OA:(\{.*\})\]\s*$/gm;
const APPROVAL_GRANT_TAG_RE = /^\s*\[APPR:(\[.*\])\]\s*$/gm;
const BOSS_LOOT_TAG_RE = /^\s*\[LOOT:(\{.*\})\]\s*$/gm;
const PENDING_DMG_TAG_RE = /^\s*\[DMG_PEND:(\[.*\])\]\s*$/gm;
const PENDING_ATK_REQ_TAG_RE = /^\s*\[ATK_REQ:(\[.*\])\]\s*$/gm;
const SESSION_NUM_TAG_RE = /^\s*\[SES:(\d+)\]\s*$/gm;

export interface PersistedPendingAttackRequest {
  requestId: string;
  campaignId: string;
  encounterId: string;
  requesterUserId: string;
  attackerId: string;
  attackerName: string;
  targetId: string;
  targetName: string;
  weaponName: string;
  inventoryItemId: string | null;
  spellId?: string | null;
  isReaction?: boolean;
  damageDice?: string | null;
  damageType?: string | null;
  rangeSummary?: string | null;
  propertiesText?: string | null;
  distanceSq?: number | null;
  rangeStatus?: "in_range" | "long_range" | "out_of_range" | "unknown";
  rangeBadgeLabel?: string | null;
  combatEffects?: Array<{
    label: string;
    detail?: string;
    tone?: "advantage" | "disadvantage" | "bonus" | "warning" | "info";
  }>;
  recommendedRollMode?: "normal" | "advantage" | "disadvantage";
  createdAt: string;
  exp: number;
}

export interface PendingDamageBonusPart {
  label: string;
  dice: string;
  consumeCondition?: string | null;
}

export interface PendingDamageRoll {
  pendingId: string;
  campaignId: string;
  encounterId: string;
  requesterUserId: string;
  attackerId: string;
  attackerCharId: string | null;
  attackerName: string;
  targetId: string;
  targetName: string;
  sourceKind: "weapon" | "spell";
  sourceName: string;
  hitNaturalD20: number;
  hitBonus: number;
  hitTotal: number;
  blessBonus?: number;
  hitBreakdown?: string | null;
  targetAc: number;
  isCrit: boolean;
  recommendedDamageDice: string;
  damageType: string;
  bonusTags: string[];
  bonusDamageParts: PendingDamageBonusPart[];
  approved: boolean;
  approvedDamageDice: string;
  damageMultiplier: 1 | 0.5 | 2;
  isMelee: boolean;
  isReaction: boolean;
  spellSpeedPenaltyFeet?: number;
  spellAppliesCondition?: string | null;
  spellDuration?: string | null;
  spellConcentration?: boolean;
  /** Epoch ms when Stage-1 Attack Roll HIT landed (powers DM 15s safety override). */
  createdAt?: number;
  /** Set true as soon as the player dismisses their Stage-1 Attack Roll dice modal. */
  attackResultDismissed?: boolean;
  exp: number;
}

export const DM_DAMAGE_APPROVAL_OVERRIDE_MS = 15_000;

export function evaluateDmDamageApprovalLock(
  req: Pick<PendingDamageRoll, "attackResultDismissed" | "createdAt">,
  nowMs: number,
  overrideTimeoutMs = DM_DAMAGE_APPROVAL_OVERRIDE_MS,
): {
  isLocked: boolean;
  canOverride: boolean;
  secondsUntilOverride: number;
} {
  if (req.attackResultDismissed === true) {
    return { isLocked: false, canOverride: false, secondsUntilOverride: 0 };
  }
  const createdAt = typeof req.createdAt === "number" ? req.createdAt : nowMs;
  const elapsed = Math.max(0, nowMs - createdAt);
  const remainingMs = Math.max(0, overrideTimeoutMs - elapsed);
  return {
    isLocked: true,
    canOverride: elapsed >= overrideTimeoutMs,
    secondsUntilOverride: Math.ceil(remainingMs / 1000),
  };
}

/** Doubles ONLY dice counts on Critical Hit (never flat ability/magic modifiers). */
export function buildCritDoubledDamageFormula(
  damageDice: string,
  isCrit: boolean,
): string {
  const trimmed = damageDice.trim() || "1d4";
  if (!isCrit) return trimmed;
  try {
    const parsed = parseDice(trimmed);
    const critTerms = parsed.terms.map((term) =>
      term.kind === "dice" ? { ...term, count: term.count * 2 } : term,
    );
    return formatTerms(critTerms);
  } catch {
    return trimmed;
  }
}

/**
 * Formats the transparent 2-dice breakdown for DM Live History & Combat Log:
 * `[Hit: d20(16)+3=19 vs AC 16 | Dmg: 1d10(6) = 6 Fire]`
 */
export function formatTwoStageCombatLog(input: {
  hitNaturalD20: number;
  hitBonus: number;
  hitTotal: number;
  targetAc: number;
  blessBonus?: number;
  hitBreakdown?: string | null;
  damageBreakdown?: string | null;
  damageTotal?: number | null;
  damageType?: string | null;
  multiplierLabel?: string | null;
}): string {
  const sign = input.hitBonus >= 0 ? "+" : "";
  const blessPart =
    typeof input.blessBonus === "number" && input.blessBonus > 0
      ? ` + Bless 1d4(${input.blessBonus})`
      : "";
  const hitPart = input.hitBreakdown
    ? `Hit: ${input.hitBreakdown} vs AC ${input.targetAc}`
    : `Hit: d20(${input.hitNaturalD20})${sign}${input.hitBonus}${blessPart}=${input.hitTotal} vs AC ${input.targetAc}`;
  if (
    input.damageTotal === undefined ||
    input.damageTotal === null ||
    !input.damageBreakdown
  ) {
    return `[${hitPart}]`;
  }
  const typeText = input.damageType ? ` ${input.damageType}` : "";
  const multText = input.multiplierLabel ? ` ${input.multiplierLabel}` : "";
  return `[${hitPart} | Dmg: ${input.damageBreakdown}${multText} = ${input.damageTotal}${typeText}]`;
}

export interface EncounterOaWindow {
  moverId: string;
  reactorIds: string[];
  exp: number;
}

export interface EncounterApprovalGrant {
  attackerId: string;
  targetId: string;
  exp: number;
}

export interface StoredBossLootItem {
  id: string;
  name: string;
  category:
    | "weapon"
    | "armor"
    | "shield"
    | "gear"
    | "tool"
    | "consumable"
    | "magic"
    | "treasure"
    | "custom";
  rarity:
    | "common"
    | "uncommon"
    | "rare"
    | "very_rare"
    | "legendary"
    | "artifact";
  quantity: number;
  weight: number;
  damageDice?: string | null;
  damageType?: string | null;
  armorClassBase?: number | null;
  magicBonus?: number;
  description?: string;
  mvpOnly?: boolean;
}

export interface StoredBossLootPool {
  victoryId: string;
  mvpCharacterId: string | null;
  items: StoredBossLootItem[];
  claimedIds: string[];
}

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
  return description
    .replace(/\[PVP_DUEL\]\s*/g, "")
    .replace(DM_APPROVAL_TAG_RE, "")
    .replace(OA_WINDOW_TAG_RE, "")
    .replace(APPROVAL_GRANT_TAG_RE, "")
    .replace(BOSS_LOOT_TAG_RE, "")
    .replace(PENDING_DMG_TAG_RE, "")
    .replace(PENDING_ATK_REQ_TAG_RE, "")
    .replace(SESSION_NUM_TAG_RE, "")
    .trim();
}

/**
 * Resolves an encounter's session number from the DB column `session_number`
 * (or fallback `[SES:N]` description tag if migration hasn't been applied yet),
 * defaulting cleanly to Session 1 (`1`).
 */
export function resolveEncounterSessionNumber(enc: {
  session_number?: number | null;
  description?: string | null;
}): number {
  if (
    typeof enc.session_number === "number" &&
    Number.isFinite(enc.session_number) &&
    enc.session_number >= 1
  ) {
    return Math.trunc(enc.session_number);
  }
  if (enc.description) {
    const m = enc.description.match(/^\s*\[SES:(\d+)\]\s*$/m);
    if (m?.[1]) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n >= 1) return n;
    }
  }
  return 1;
}

/** Reads persisted DM Attack Approval policy from `encounters.description` (default: `true`). */
export function readEncounterApprovalPolicy(
  description: string | null | undefined,
): boolean {
  if (!description) return true;
  const m = description.match(/\[DM_APPROVAL:(0|1)\]/);
  if (!m) return true;
  return m[1] === "1";
}

export function readEncounterOaWindow(
  description: string | null | undefined,
): EncounterOaWindow | null {
  if (!description) return null;
  const m = description.match(/^\s*\[OA:(\{.*\})\]\s*$/m);
  if (!m?.[1]) return null;
  try {
    const parsed = JSON.parse(m[1]) as Partial<EncounterOaWindow>;
    if (
      typeof parsed.moverId === "string" &&
      Array.isArray(parsed.reactorIds) &&
      typeof parsed.exp === "number"
    ) {
      return {
        moverId: parsed.moverId,
        reactorIds: parsed.reactorIds.filter((x): x is string => typeof x === "string"),
        exp: parsed.exp,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function readEncounterApprovalGrants(
  description: string | null | undefined,
): EncounterApprovalGrant[] {
  if (!description) return [];
  const m = description.match(/^\s*\[APPR:(\[.*\])\]\s*$/m);
  if (!m?.[1]) return [];
  try {
    const parsed = JSON.parse(m[1]);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (g): g is EncounterApprovalGrant =>
        Boolean(g) &&
        typeof g === "object" &&
        typeof (g as EncounterApprovalGrant).attackerId === "string" &&
        typeof (g as EncounterApprovalGrant).targetId === "string" &&
        typeof (g as EncounterApprovalGrant).exp === "number" &&
        (g as EncounterApprovalGrant).exp > now,
    );
  } catch {
    return [];
  }
}

export function readEncounterBossLootPool(
  description: string | null | undefined,
): StoredBossLootPool | null {
  if (!description) return null;
  const m = description.match(/^\s*\[LOOT:(\{.*\})\]\s*$/m);
  if (!m?.[1]) return null;
  try {
    const parsed = JSON.parse(m[1]) as Partial<StoredBossLootPool>;
    if (
      typeof parsed.victoryId === "string" &&
      Array.isArray(parsed.items) &&
      Array.isArray(parsed.claimedIds)
    ) {
      return {
        victoryId: parsed.victoryId,
        mvpCharacterId:
          typeof parsed.mvpCharacterId === "string" ? parsed.mvpCharacterId : null,
        items: parsed.items as StoredBossLootItem[],
        claimedIds: parsed.claimedIds.filter((x): x is string => typeof x === "string"),
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function readEncounterPendingDamageRolls(
  description: string | null | undefined,
): PendingDamageRoll[] {
  if (!description) return [];
  const m = description.match(/^\s*\[DMG_PEND:(\[.*\])\]\s*$/m);
  if (!m?.[1]) return [];
  try {
    const parsed = JSON.parse(m[1]);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (item): item is PendingDamageRoll =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as PendingDamageRoll).pendingId === "string" &&
        typeof (item as PendingDamageRoll).attackerId === "string" &&
        typeof (item as PendingDamageRoll).targetId === "string" &&
        typeof (item as PendingDamageRoll).exp === "number" &&
        (item as PendingDamageRoll).exp > now,
    );
  } catch {
    return [];
  }
}

export function readEncounterPendingAttackRequests(
  description: string | null | undefined,
): PersistedPendingAttackRequest[] {
  if (!description) return [];
  const m = description.match(/^\s*\[ATK_REQ:(\[.*\])\]\s*$/m);
  if (!m?.[1]) return [];
  try {
    const parsed = JSON.parse(m[1]);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (item): item is PersistedPendingAttackRequest =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as PersistedPendingAttackRequest).requestId === "string" &&
        typeof (item as PersistedPendingAttackRequest).attackerId === "string" &&
        typeof (item as PersistedPendingAttackRequest).targetId === "string" &&
        typeof (item as PersistedPendingAttackRequest).exp === "number" &&
        (item as PersistedPendingAttackRequest).exp > now,
    );
  } catch {
    return [];
  }
}

/**
 * Rebuilds `encounters.description` preserving user text + `[PVP_DUEL]` + all encounter system tags.
 */
export function writeEncounterSystemMeta(
  description: string | null | undefined,
  updates: {
    requireApproval?: boolean;
    oaWindow?: EncounterOaWindow | null;
    approvalGrants?: EncounterApprovalGrant[];
    bossLootPool?: StoredBossLootPool | null;
    pendingDamageRolls?: PendingDamageRoll[];
    pendingAttackRequests?: PersistedPendingAttackRequest[];
    sessionNumberFallback?: number;
  },
): string | null {
  const isDuel = (description ?? "").includes(PVP_DUEL_TAG);
  const cleanUser = stripEncounterSystemTags(description);
  const existingSesMatch = description?.match(/^\s*\[SES:(\d+)\]\s*$/m);
  const existingSesNum = existingSesMatch?.[1]
    ? Number.parseInt(existingSesMatch[1], 10)
    : undefined;
  const nextSesNum =
    updates.sessionNumberFallback !== undefined
      ? updates.sessionNumberFallback
      : existingSesNum;
  const nextApproval =
    updates.requireApproval !== undefined
      ? updates.requireApproval
      : description && /\[DM_APPROVAL:(0|1)\]/.test(description)
        ? readEncounterApprovalPolicy(description)
        : undefined;
  const nextOa =
    updates.oaWindow !== undefined
      ? updates.oaWindow
      : readEncounterOaWindow(description);
  const nextGrants =
    updates.approvalGrants !== undefined
      ? updates.approvalGrants
      : readEncounterApprovalGrants(description);
  const nextLoot =
    updates.bossLootPool !== undefined
      ? updates.bossLootPool
      : readEncounterBossLootPool(description);
  const nextPendingDmg =
    updates.pendingDamageRolls !== undefined
      ? updates.pendingDamageRolls
      : readEncounterPendingDamageRolls(description);
  const nextPendingAtk =
    updates.pendingAttackRequests !== undefined
      ? updates.pendingAttackRequests
      : readEncounterPendingAttackRequests(description);

  const parts: string[] = [];
  if (isDuel) {
    parts.push(cleanUser ? `${PVP_DUEL_TAG} ${cleanUser}` : PVP_DUEL_TAG);
  } else if (cleanUser) {
    parts.push(cleanUser);
  }
  if (nextApproval !== undefined) {
    parts.push(`[DM_APPROVAL:${nextApproval ? "1" : "0"}]`);
  }
  if (nextOa && nextOa.exp > Date.now()) {
    parts.push(`[OA:${JSON.stringify(nextOa)}]`);
  }
  const activeGrants = nextGrants.filter((g) => g.exp > Date.now()).slice(-10);
  if (activeGrants.length > 0) {
    parts.push(`[APPR:${JSON.stringify(activeGrants)}]`);
  }
  if (nextLoot) {
    parts.push(`[LOOT:${JSON.stringify(nextLoot)}]`);
  }
  const activePendingDmg = nextPendingDmg
    .filter((p) => p.exp > Date.now())
    .slice(-8);
  if (activePendingDmg.length > 0) {
    parts.push(`[DMG_PEND:${JSON.stringify(activePendingDmg)}]`);
  }
  const activePendingAtk = nextPendingAtk
    .filter((p) => p.exp > Date.now())
    .slice(-10);
  if (activePendingAtk.length > 0) {
    parts.push(`[ATK_REQ:${JSON.stringify(activePendingAtk)}]`);
  }
  if (typeof nextSesNum === "number" && Number.isFinite(nextSesNum) && nextSesNum >= 1) {
    parts.push(`[SES:${Math.trunc(nextSesNum)}]`);
  }
  return parts.length > 0 ? parts.join("\n") : null;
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
