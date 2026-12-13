import type { ItemCategory, ItemRarity } from "@/types/database";

export interface PlayerDamageSourceStat {
  sourceName: string;
  sourceKind: "weapon" | "spell" | "other";
  damage: number;
  hits: number;
  crits: number;
}

export interface PlayerCombatStats {
  characterId: string;
  userId: string;
  characterName: string;
  className: string | null;
  portraitPath: string | null;
  damageDealt: number;
  hits: number;
  criticalHits: number;
  totalHeal: number;
  damageTaken: number;
  utilitySuccesses: number;
  damageBreakdown?: PlayerDamageSourceStat[];
}

export interface VictoryLootPoolItem {
  lootId: string;
  name: string;
  category: ItemCategory;
  rarity: ItemRarity;
  weight: number;
  quantity: number;
  iconUrl: string;
  description: string;
  damageDice?: string | null;
  damageType?: string | null;
  armorClassBase?: number | null;
  magicBonus?: number;
  mvpOnly: boolean;
}

export interface BossVictoryPayload {
  victoryId: string;
  campaignId: string;
  encounterId: string;
  encounterName: string;
  bossName: string;
  bossPortraitUrl: string | null;
  bossCrLabel: string;
  roundsCount: number;
  xpEach: number;
  copperEach: number;
  mvpCharacterId: string | null;
  mvpUserId: string | null;
  mvpCharacterName: string | null;
  playerStats: PlayerCombatStats[];
  lootPool: VictoryLootPoolItem[];
  createdAt: string;
}

export function createEmptyPlayerCombatStats(init: {
  characterId: string;
  userId: string;
  characterName: string;
  className?: string | null;
  portraitPath?: string | null;
}): PlayerCombatStats {
  return {
    characterId: init.characterId,
    userId: init.userId,
    characterName: init.characterName,
    className: init.className ?? null,
    portraitPath: init.portraitPath ?? null,
    damageDealt: 0,
    hits: 0,
    criticalHits: 0,
    totalHeal: 0,
    damageTaken: 0,
    utilitySuccesses: 0,
    damageBreakdown: [],
  };
}

/** Computes weighted contribution score (prioritizing damage & hits, rewarding crit/heal/tank/utility). */
export function computeCombatContributionScore(s: PlayerCombatStats): number {
  return (
    s.damageDealt * 2 +
    s.hits * 10 +
    s.criticalHits * 25 +
    Math.round(s.totalHeal * 1.5) +
    Math.round(s.damageTaken * 0.5) +
    s.utilitySuccesses * 12
  );
}

/** Picks the MVP player (highest contribution, damage/hit tie-breakers). */
export function computeCombatMvp(
  stats: readonly PlayerCombatStats[],
): PlayerCombatStats | null {
  if (stats.length === 0) return null;
  const sorted = [...stats].sort((a, b) => {
    const scoreDiff =
      computeCombatContributionScore(b) - computeCombatContributionScore(a);
    if (scoreDiff !== 0) return scoreDiff;
    if (b.damageDealt !== a.damageDealt) return b.damageDealt - a.damageDealt;
    if (b.hits !== a.hits) return b.hits - a.hits;
    return a.characterName.localeCompare(b.characterName);
  });
  return sorted[0] ?? null;
}

/** Checks 5e carry capacity (`STR × 15 lb`) before claiming boss loot. */
export function checkCarryCapacityForLoot(opts: {
  strengthScore: number;
  currentCarriedWeightLb: number;
  incomingItemWeightLb: number;
}): {
  capacityLb: number;
  currentWeightLb: number;
  incomingWeightLb: number;
  projectedWeightLb: number;
  overByLb: number;
  canCarry: boolean;
} {
  const capacityLb = Math.max(15, Math.round(opts.strengthScore) * 15);
  const currentWeightLb = Number(
    Math.max(0, opts.currentCarriedWeightLb).toFixed(2),
  );
  const incomingWeightLb = Number(
    Math.max(0, opts.incomingItemWeightLb).toFixed(2),
  );
  const projectedWeightLb = Number(
    (currentWeightLb + incomingWeightLb).toFixed(2),
  );
  const overByLb = Number(Math.max(0, projectedWeightLb - capacityLb).toFixed(2));
  return {
    capacityLb,
    currentWeightLb,
    incomingWeightLb,
    projectedWeightLb,
    overByLb,
    canCarry: overByLb <= 0,
  };
}

/**
 * Scopes every loot claim strictly per `encounter_id + character_id + loot_item_id`
 * so every new encounter starts 100% fresh and owning an item of the same name from
 * a previous combat never blocks claiming in a new encounter!
 */
export function buildEncounterLootClaimKey(
  encounterId: string,
  characterId: string,
  lootItemId: string,
): string {
  return `${encounterId}:${characterId}:${lootItemId}`;
}

export function hasEncounterLootClaim(opts: {
  claimedKeys: readonly string[];
  encounterId: string;
  characterId: string;
  lootItemId: string;
  mvpOnly?: boolean;
}): boolean {
  const scopedKey = buildEncounterLootClaimKey(
    opts.encounterId,
    opts.characterId,
    opts.lootItemId,
  );
  if (opts.claimedKeys.includes(scopedKey)) return true;
  // For MVP-exclusive items, keep single-claim within this encounter only
  if (opts.mvpOnly) {
    const encounterPrefix = `${opts.encounterId}:`;
    const itemSuffix = `:${opts.lootItemId}`;
    if (
      opts.claimedKeys.some(
        (k) =>
          (k.startsWith(encounterPrefix) && k.endsWith(itemSuffix)) ||
          k === opts.lootItemId,
      )
    ) {
      return true;
    }
  }
  return false;
}

/** Validates whether a player is allowed to claim a given victory loot item. */
export function canPlayerClaimVictoryLoot(opts: {
  item: Pick<VictoryLootPoolItem, "lootId" | "mvpOnly">;
  characterId: string | null;
  mvpCharacterId: string | null;
  claimedLootIds: readonly string[];
}): { allowed: boolean; reason?: "no_character" | "already_claimed" | "mvp_only" } {
  if (!opts.characterId) {
    return { allowed: false, reason: "no_character" };
  }
  if (opts.claimedLootIds.includes(opts.item.lootId)) {
    return { allowed: false, reason: "already_claimed" };
  }
  if (
    opts.item.mvpOnly &&
    opts.mvpCharacterId &&
    opts.characterId !== opts.mvpCharacterId
  ) {
    return { allowed: false, reason: "mvp_only" };
  }
  return { allowed: true };
}
