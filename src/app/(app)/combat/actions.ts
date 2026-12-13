"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseDice, roll } from "@/game/dice";
import { abilityModifier, proficiencyBonus } from "@/game/rules/core";
import {
  spellAttackBonus,
  spellSaveDc,
  type SpellSlotsMap,
} from "@/game/character/calculations";
import {
  getActiveCombatClassFeatures,
  getClassFeatureMaxUses,
  type ClassCombatFeatureId,
} from "@/game/character/class-profiles";
import {
  collectAutoBonusDamageParts,
  formatAttackRollWithBlessBreakdown,
  rollBlessAttackBonus,
} from "@/game/combat/buff-auto-roll";
import {
  advanceCombatTurn,
  applyCombatantHpDelta,
  ATTACK_CONDITION_OPTIONS,
  computeAuthoritativePlayerAttack,
  computeConditionAttackModifiers,
  getIncapacitatingCondition,
  previousCombatTurn,
  resolveCombatAttack,
  sortCombatantsByInitiative,
  type CombatAttackResolution,
  type CombatantState,
} from "@/game/combat/engine";
import {
  applySecretPityToAttack,
  stripKoConditionsOnRevive,
} from "@/game/combat/pity-rng";
import {
  formatActiveSpellEffectDuration,
  mergeUserNotesPreservingSystemTags,
  parseSpellDurationRule,
  pruneActiveSpellEffectsForConditions,
  normalizeConditionList,
  readActiveSpellEffects,
  readClassFeatureUses,
  readFavoredEnemyUsed,
  readShieldRefundWindow,
  removeConcentrationEffectsByCaster,
  stripCombatantSystemNotes,
  tickActiveSpellEffectsOnRoundAdvance,
  upsertActiveSpellEffect,
  writeActiveSpellEffects,
  writeClassFeatureUses,
  writeFavoredEnemyUsed,
  writeShieldRefundWindow,
  type ActiveSpellEffect,
} from "@/game/combat/spell-duration";
import { getRangerFavoredEnemyFreeCasts } from "@/game/character/class-progression";
import {
  buildMercenaryNotesTag,
  computeMercenaryDexMod,
  findMercenaryPresetBySlug,
  findMercenaryPresetFromCombatant,
} from "@/game/combat/mercenary-presets";
import {
  buildCritDoubledDamageFormula,
  encodePvpDuelDescription,
  formatTwoStageCombatLog,
  isPvpDuelEncounter,
  readEncounterApprovalGrants,
  readEncounterApprovalPolicy,
  readEncounterBossLootPool,
  readEncounterOaWindow,
  readEncounterPendingAttackRequests,
  readEncounterPendingDamageRolls,
  resolveDuelVictory,
  resolveEncounterSessionNumber,
  writeEncounterSystemMeta,
  type DuelVictoryPayload,
  type PendingDamageBonusPart,
  type PendingDamageRoll,
  type PersistedPendingAttackRequest,
} from "@/game/combat/duel-rules";
import {
  buildMonsterSpellActionEntry,
  computeMonsterSpellcastingStats,
  extractMonsterSpells,
  type MonsterSpellEntry,
} from "@/game/combat/monster-spells";
import { extractCampaignSessionSummary } from "@/game/adventures/custom-story";
import { evaluateCombatAttackEffects } from "@/game/combat/attack-effect-hints";
import {
  classifyCombatSpell,
  getSpellActionEconomy,
  type CombatSpellCategory,
  type SpellActionEconomy,
} from "@/game/combat/spell-mechanics";
import {
  chebyshevGridDistance,
  evaluateDmRequestRangeBadge,
  evaluateTargetOptionRange,
  feetToSquares,
  getSpellRangeSquares,
  inspectWeaponForDmRequest,
  percentToGridCell,
  squaresToFeet,
} from "@/game/rules/grid-units";
import { getConditionSummary } from "@/game/rules/glossary";
import {
  buildEncounterLootClaimKey,
  checkCarryCapacityForLoot,
  hasEncounterLootClaim,
  type BossVictoryPayload,
} from "@/game/combat/boss-victory";
import {
  canPlayerMoveToken,
  COMBAT_BASIC_ACTIONS,
  countCharacterAmmunition,
  detectOpportunityAttackers,
  getRequiredAmmunitionForWeapon,
  HELPED_CONDITION_LABEL,
  matchesAmmunitionItemName,
  resolveDeathSaveRoll,
  type AmmunitionKind,
  type CharacterSpellSlotsSnapshot,
  type CombatantTurnSnapshot,
  type CombatBasicActionType,
  type DeathSaveOutcome,
  type OpportunityAttackTrigger,
} from "@/game/combat/official-rules";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { broadcastCampaignEventServer } from "@/lib/realtime/campaign-broadcast";

async function broadcastEncounterUpdate(
  encounterId: string,
  action: string,
  alsoCharacter = false,
  meta?: Record<string, unknown>,
) {
  const admin = createAdminSupabaseClient();
  const { data } = await admin
    .from("encounters")
    .select("campaign_id")
    .eq("id", encounterId)
    .maybeSingle();
  if (!data?.campaign_id) return;
  await broadcastCampaignEventServer(data.campaign_id, "combat", action, meta);
  if (alsoCharacter) {
    await broadcastCampaignEventServer(data.campaign_id, "character", action);
  }
}

/**
 * Removes all Concentration-bound spell effects owned by `casterId` across every
 * combatant in the encounter (called when Concentration breaks, caster hits 0 HP,
 * DM disables concentration, or caster casts another Concentration spell).
 */
async function clearConcentrationEffectsForCaster(
  admin: ReturnType<typeof createAdminSupabaseClient>,
  campaignId: string,
  encounterId: string,
  casterId: string,
) {
  const { data: rows } = await admin
    .from("encounter_combatants")
    .select("id, conditions, notes")
    .eq("encounter_id", encounterId);
  for (const row of rows ?? []) {
    const existing = readActiveSpellEffects(row.notes);
    if (existing.length === 0) continue;
    const { remaining, removedConditions } = removeConcentrationEffectsByCaster(
      existing,
      casterId,
    );
    if (removedConditions.length === 0) continue;
    const removedSet = new Set(
      removedConditions.map((c) => c.trim().toLowerCase()),
    );
    const nextConditions = (row.conditions ?? []).filter(
      (c) => !removedSet.has(c.trim().toLowerCase()),
    );
    const nextNotes = writeActiveSpellEffects(row.notes, remaining);
    await admin
      .from("encounter_combatants")
      .update({ conditions: nextConditions, notes: nextNotes })
      .eq("id", row.id);
    await broadcastCampaignEventServer(campaignId, "combat", "fields_updated", {
      combatantId: row.id,
      encounterId,
      patch: { conditions: nextConditions, notes: nextNotes },
    });
  }
}

/**
 * Non-Lethal Sparring completion check for PvP / Duel 1v1 encounters.
 * As soon as a participant reaches 0 HP, the duel ends immediately and broadcasts
 * 🏆 Pemenang Duel without permanent death.
 */
async function checkAndFinalizePvpDuelIfFallen(input: {
  admin: ReturnType<typeof createAdminSupabaseClient>;
  encounter: {
    id: string;
    campaign_id: string;
    name: string;
    description?: string | null;
    round_number: number;
    status: string;
  };
  fallenCombatantId: string;
  attackerCombatantId?: string | null;
  actorUserId: string;
}): Promise<DuelVictoryPayload | null> {
  if (!isPvpDuelEncounter(input.encounter)) return null;
  if (input.encounter.status === "completed") return null;

  const { data: allRows } = await input.admin
    .from("encounter_combatants")
    .select("id, name, kind, hp_current, hp_max, character_id, conditions")
    .eq("encounter_id", input.encounter.id);

  const duelResult = resolveDuelVictory({
    encounterId: input.encounter.id,
    encounterName: input.encounter.name,
    roundNumber: input.encounter.round_number,
    combatants: (allRows ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      kind: r.kind,
      hp_current: r.hp_current,
      hp_max: r.hp_max,
      character_id: r.character_id,
    })),
    fallenCombatantId: input.fallenCombatantId,
    attackerCombatantId: input.attackerCombatantId,
  });

  if (!duelResult) return null;

  // Enforce Non-Lethal Sparring: fallen duelist is Unconscious (0 failures, never dead)
  const fallenRow = (allRows ?? []).find((r) => r.id === duelResult.loserId);
  const nonLethalConditions = Array.from(
    new Set([...(fallenRow?.conditions ?? []), "Unconscious"]),
  );
  await input.admin
    .from("encounter_combatants")
    .update({
      death_save_failures: 0,
      death_save_successes: 3,
      conditions: nonLethalConditions,
    })
    .eq("id", duelResult.loserId);

  if (fallenRow?.kind === "pc" && fallenRow.character_id) {
    await syncPcCombatantToCharacter(fallenRow.character_id, {
      death_save_failures: 0,
      death_save_successes: 3,
    });
  }

  await input.admin
    .from("encounters")
    .update({ status: "completed" })
    .eq("id", input.encounter.id);

  await input.admin.from("activity_log").insert({
    campaign_id: input.encounter.campaign_id,
    actor_id: input.actorUserId,
    verb: "combat.duel_victory",
    entity_type: "encounter",
    entity_id: input.encounter.id,
    summary: `🏆 Pemenang Duel 1v1: ${duelResult.winnerName} mengalahkan ${duelResult.loserName} (Non-Lethal Sparring, Ronde ${duelResult.roundNumber})!`.slice(
      0,
      300,
    ),
    visibility: "party",
  });

  await broadcastCampaignEventServer(
    input.encounter.campaign_id,
    "combat",
    "duel_victory",
    {
      encounterId: input.encounter.id,
      duelVictory: duelResult,
    },
  );

  return duelResult;
}
import type {
  CombatantKindEnum,
  Database,
  EncounterCombatantRow,
  EncounterStatusEnum,
  Json,
} from "@/types/database";

export interface CombatActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

function rowToCombatantState(r: EncounterCombatantRow): CombatantState {
  return {
    id: r.id,
    name: r.name,
    kind: r.kind,
    initiative: r.initiative,
    dexTiebreaker: r.dex_tiebreaker,
    armorClass: r.armor_class,
    hpMax: r.hp_max,
    hpCurrent: r.hp_current,
    hpTemp: r.hp_temp,
    conditions: r.conditions,
    isConcentrating: r.is_concentrating,
    deathSaveSuccesses: r.death_save_successes,
    deathSaveFailures: r.death_save_failures,
    actionUsed: r.action_used,
    bonusActionUsed: r.bonus_action_used,
    reactionUsed: r.reaction_used,
    movementUsed: r.movement_used,
    movementMax: r.movement_max,
    isHidden: r.is_hidden,
  };
}

// =============================================================================
// Custom Monster Creation
// =============================================================================

const monsterSpellEntrySchema = z.object({
  spellId: z.string().min(1).max(80),
  slug: z.string().min(1).max(120),
  name: z.string().trim().min(1).max(120),
  level: z.number().int().min(0).max(9),
  school: z.string().trim().max(40),
  castingTime: z.string().trim().max(60),
  rangeText: z.string().trim().max(80),
  duration: z.string().trim().max(80),
  concentration: z.boolean(),
  description: z.string().max(2500),
});

const customMonsterSchema = z.object({
  name: z.string().trim().min(2, "Monster name must be at least 2 characters").max(120),
  creatureType: z.string().trim().min(2).max(60),
  size: z.enum(["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"]),
  alignment: z.string().trim().max(60),
  armorClass: z.number().int().min(1).max(35),
  hitPoints: z.number().int().min(1).max(2000),
  hitDice: z.string().trim().max(30),
  speed: z.string().trim().max(80),
  str: z.number().int().min(1).max(30),
  dex: z.number().int().min(1).max(30),
  con: z.number().int().min(1).max(30),
  int: z.number().int().min(1).max(30),
  wis: z.number().int().min(1).max(30),
  cha: z.number().int().min(1).max(30),
  challengeRating: z.number().min(0).max(30),
  xp: z.number().int().min(0).max(200000),
  actionName: z.string().trim().max(80).optional(),
  actionDesc: z.string().trim().max(600).optional(),
  description: z.string().trim().max(2000).optional(),
  tokenImageUrl: z.string().trim().max(1000).nullable().optional(),
  monsterSpells: z.array(monsterSpellEntrySchema).max(30).optional().default([]),
});

export type CustomMonsterInput = z.input<typeof customMonsterSchema>;

export async function createCustomMonsterAction(
  input: CustomMonsterInput,
): Promise<CombatActionResult<{ id: string }>> {
  const parsed = customMonsterSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid monster fields.",
    };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const slug =
    d.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) + `-${Date.now().toString(36)}`;

  const baseActions =
    d.actionName && d.actionDesc
      ? [{ name: d.actionName, desc: d.actionDesc }]
      : [];
  const spellActions = (d.monsterSpells ?? []).map((sp) =>
    buildMonsterSpellActionEntry(sp as MonsterSpellEntry),
  );
  const actions = [...baseActions, ...spellActions];

  const { data: created, error } = await supabase
    .from("monsters")
    .insert({
      ruleset_id: "dnd5e-2024",
      source_id: "homebrew",
      owner_id: user.id,
      slug,
      name: d.name,
      creature_type: d.creatureType,
      size: d.size,
      alignment: d.alignment || "Unaligned",
      armor_class: d.armorClass,
      hit_points: d.hitPoints,
      hit_dice: d.hitDice || "4d8",
      speed: d.speed || "30 ft.",
      str: d.str,
      dex: d.dex,
      con: d.con,
      int: d.int,
      wis: d.wis,
      cha: d.cha,
      challenge_rating: d.challengeRating,
      xp: d.xp,
      actions: actions as unknown as NonNullable<Json>,
      description: d.description || "",
      token_image_url: d.tokenImageUrl?.trim() || null,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, error: error?.message ?? "Failed to create monster." };
  }

  revalidatePath("/compendium");
  revalidatePath("/monsters");
  revalidatePath("/combat");
  return { ok: true, data: { id: created.id } };
}

export async function updateCustomMonsterAction(
  monsterId: string,
  input: CustomMonsterInput,
): Promise<CombatActionResult<{ id: string }>> {
  const parsed = customMonsterSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data monster tidak valid.",
    };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const baseActions =
    d.actionName && d.actionDesc
      ? [{ name: d.actionName, desc: d.actionDesc }]
      : [];
  const spellActions = (d.monsterSpells ?? []).map((sp) =>
    buildMonsterSpellActionEntry(sp as MonsterSpellEntry),
  );
  const actions = [...baseActions, ...spellActions];
  const nextTokenUrl = d.tokenImageUrl?.trim() || null;

  const { data: updated, error } = await supabase
    .from("monsters")
    .update({
      name: d.name,
      creature_type: d.creatureType,
      size: d.size,
      alignment: d.alignment || "Unaligned",
      armor_class: d.armorClass,
      hit_points: d.hitPoints,
      hit_dice: d.hitDice || "4d8",
      speed: d.speed || "30 ft.",
      str: d.str,
      dex: d.dex,
      con: d.con,
      int: d.int,
      wis: d.wis,
      cha: d.cha,
      challenge_rating: d.challengeRating,
      xp: d.xp,
      actions: actions as unknown as NonNullable<Json>,
      description: d.description || "",
      token_image_url: nextTokenUrl,
    })
    .eq("id", monsterId)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !updated) {
    return {
      ok: false,
      error: error?.message ?? "Gagal memperbarui monster kustom.",
    };
  }

  const admin = createAdminSupabaseClient();
  await admin
    .from("encounter_combatants")
    .update({ token_image: nextTokenUrl })
    .eq("monster_id", monsterId);

  revalidatePath("/compendium");
  revalidatePath("/monsters");
  revalidatePath("/combat");
  return { ok: true, data: { id: updated.id } };
}

// =============================================================================
// Encounter Creation & Management
// =============================================================================

async function resolveActiveCampaignSessionNumber(
  admin: ReturnType<typeof createAdminSupabaseClient>,
  campaignId: string,
): Promise<number> {
  const { data } = await admin
    .from("campaign_stories")
    .select("story_data")
    .eq("campaign_id", campaignId)
    .maybeSingle();
  return extractCampaignSessionSummary(data?.story_data ?? null).activeSessionNumber;
}

function isMissingSessionNumberColumnError(
  err: { message?: string | null; code?: string | null } | null | undefined,
): boolean {
  if (!err) return false;
  return (
    err.code === "42703" ||
    /session_number/i.test(err.message ?? "")
  );
}

const createEncounterSchema = z.object({
  campaignId: z.uuid(),
  name: z.string().trim().min(2, "Enter an encounter name").max(140),
  description: z.string().trim().max(4000).optional(),
  sessionNumber: z.number().int().min(1).max(999).optional(),
  useFormationPhase: z.boolean().optional().default(true),
  characterIds: z.array(z.uuid()).max(20),
  monsters: z
    .array(
      z.object({
        monsterId: z.uuid(),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .max(30),
});

export type CreateEncounterInput = z.input<typeof createEncounterSchema>;

export async function createEncounterAction(
  input: CreateEncounterInput,
): Promise<CombatActionResult<{ id: string }>> {
  const parsed = createEncounterSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid encounter data.",
    };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const admin = createAdminSupabaseClient();
  const resolvedSessionNumber =
    d.sessionNumber ??
    (await resolveActiveCampaignSessionNumber(admin, d.campaignId));
  const initialStatus: EncounterStatusEnum = d.useFormationPhase ? "prep" : "active";

  const basePayload = {
    campaign_id: d.campaignId,
    created_by: user.id,
    name: d.name,
    description: d.description || null,
    status: initialStatus,
    is_visible_to_players: !d.useFormationPhase,
    round_number: 1,
    active_turn_index: 0,
  };

  let { data: encounter, error: encErr } = await supabase
    .from("encounters")
    .insert({
      ...basePayload,
      session_number: resolvedSessionNumber,
    })
    .select("id")
    .single();

  // Zero-downtime fallback if SQL migration hasn't been applied on VPS yet
  if (encErr && isMissingSessionNumberColumnError(encErr)) {
    const fallbackDesc = writeEncounterSystemMeta(basePayload.description, {
      sessionNumberFallback: resolvedSessionNumber,
    });
    const retry = await supabase
      .from("encounters")
      .insert({
        ...basePayload,
        description: fallbackDesc,
      })
      .select("id")
      .single();
    encounter = retry.data;
    encErr = retry.error;
  }

  if (encErr || !encounter) {
    return {
      ok: false,
      error: encErr?.message ?? "Only the Dungeon Master can create encounters.",
    };
  }

  const inserts: Database["public"]["Tables"]["encounter_combatants"]["Insert"][] =
    [];

  if (d.characterIds.length > 0) {
    const admin = createAdminSupabaseClient();
    const [charsRes, abilsRes] = await Promise.all([
      admin
        .from("characters")
        .select(
          "id, name, armor_class, hit_points_max, hit_points_current, hit_points_temp, speed, portrait_path",
        )
        .in("id", d.characterIds),
      admin
        .from("character_abilities")
        .select("character_id, dex")
        .in("character_id", d.characterIds),
    ]);

    const dexMap = new Map((abilsRes.data ?? []).map((a) => [a.character_id, a.dex]));
    for (const c of charsRes.data ?? []) {
      const dexMod = abilityModifier(dexMap.get(c.id) ?? 10);
      const initRoll = roll("1d20").total + dexMod;
      inserts.push({
        encounter_id: encounter.id,
        campaign_id: d.campaignId,
        kind: "pc",
        character_id: c.id,
        name: c.name,
        initiative: initRoll,
        dex_tiebreaker: dexMod,
        armor_class: c.armor_class,
        hp_max: c.hit_points_max,
        hp_current: Math.max(0, c.hit_points_current),
        hp_temp: c.hit_points_temp,
        movement_max: c.speed,
        token_image: c.portrait_path ?? null,
      });
    }
  }

  if (d.monsters.length > 0) {
    const monsterIds = d.monsters.map((m) => m.monsterId);
    const { data: monsterRows } = await supabase
      .from("monsters")
      .select("id, name, armor_class, hit_points, dex, token_image_url")
      .in("id", monsterIds);
    const mMap = new Map((monsterRows ?? []).map((m) => [m.id, m]));

    for (const pick of d.monsters) {
      const mon = mMap.get(pick.monsterId);
      if (!mon) continue;
      const dexMod = abilityModifier(mon.dex);
      for (let i = 1; i <= pick.quantity; i++) {
        const initRoll = roll("1d20").total + dexMod;
        inserts.push({
          encounter_id: encounter.id,
          campaign_id: d.campaignId,
          kind: "monster",
          monster_id: mon.id,
          name: pick.quantity > 1 ? `${mon.name} #${i}` : mon.name,
          initiative: initRoll,
          dex_tiebreaker: dexMod,
          armor_class: mon.armor_class,
          hp_max: mon.hit_points,
          hp_current: mon.hit_points,
          hp_temp: 0,
          movement_max: 30,
          token_image: mon.token_image_url ?? null,
        });
      }
    }
  }

  if (inserts.length > 0) {
    await supabase.from("encounter_combatants").insert(inserts);
  }

  // Broadcast Phase 1 (Persiapan / Atur Formasi) announcement to all party players!
  await broadcastCampaignEventServer(d.campaignId, "combat", "phase_changed", {
    phase: "prep",
    encounterId: encounter.id,
    encounterName: d.name,
  });

  revalidatePath("/combat");
  revalidatePath("/compendium");
  return { ok: true, data: { id: encounter.id } };
}

export async function addPartyToEncounterAction(
  encounterId: string,
): Promise<CombatActionResult<{ addedCount: number; names: string[] }>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const { data: encounter } = await supabase
    .from("encounters")
    .select("id, campaign_id")
    .eq("id", encounterId)
    .maybeSingle();

  if (!encounter) {
    return { ok: false, error: "Encounter tidak ditemukan." };
  }

  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", encounter.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "dm") {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat memasukkan party ke encounter.",
    };
  }

  const admin = createAdminSupabaseClient();

  const [existingRes, membersRes, linkedCharsRes] = await Promise.all([
    admin
      .from("encounter_combatants")
      .select("character_id, kind")
      .eq("encounter_id", encounter.id),
    admin
      .from("campaign_members")
      .select("character_id")
      .eq("campaign_id", encounter.campaign_id)
      .not("character_id", "is", null),
    admin
      .from("characters")
      .select("id")
      .eq("campaign_id", encounter.campaign_id),
  ]);

  const existingCharIds = new Set(
    (existingRes.data ?? [])
      .map((r) => r.character_id)
      .filter((id): id is string => Boolean(id)),
  );
  const existingPcCount = (existingRes.data ?? []).filter(
    (r) => r.kind === "pc",
  ).length;

  const candidateIds = new Set<string>();
  for (const m of membersRes.data ?? []) {
    if (m.character_id) candidateIds.add(m.character_id);
  }
  for (const c of linkedCharsRes.data ?? []) {
    candidateIds.add(c.id);
  }

  const missingIds = Array.from(candidateIds).filter(
    (id) => !existingCharIds.has(id),
  );

  if (missingIds.length === 0) {
    return { ok: true, data: { addedCount: 0, names: [] } };
  }

  const [charsRes, abilsRes] = await Promise.all([
    admin
      .from("characters")
      .select(
        "id, name, armor_class, hit_points_max, hit_points_current, hit_points_temp, speed, portrait_path",
      )
      .in("id", missingIds),
    admin
      .from("character_abilities")
      .select("character_id, dex")
      .in("character_id", missingIds),
  ]);

  const chars = charsRes.data ?? [];
  if (chars.length === 0) {
    return { ok: true, data: { addedCount: 0, names: [] } };
  }

  const dexMap = new Map(
    (abilsRes.data ?? []).map((a) => [a.character_id, a.dex]),
  );

  const inserts: Database["public"]["Tables"]["encounter_combatants"]["Insert"][] =
    chars.map((c, idx) => {
      const slot = existingPcCount + idx;
      const dexMod = abilityModifier(dexMap.get(c.id) ?? 10);
      const initRoll = roll("1d20").total + dexMod;
      const col = slot % 2;
      const row = Math.floor(slot / 2);
      const tokenX = 16 + col * 10;
      const tokenY = Math.max(16, Math.min(84, 24 + row * 18));

      return {
        encounter_id: encounter.id,
        campaign_id: encounter.campaign_id,
        kind: "pc",
        character_id: c.id,
        name: c.name,
        initiative: initRoll,
        dex_tiebreaker: dexMod,
        armor_class: c.armor_class,
        hp_max: c.hit_points_max,
        hp_current: Math.max(0, c.hit_points_current),
        hp_temp: c.hit_points_temp,
        movement_max: c.speed,
        token_image: c.portrait_path ?? null,
        token_x: tokenX,
        token_y: tokenY,
      };
    });

  const { error: insertErr } = await admin
    .from("encounter_combatants")
    .insert(inserts);

  if (insertErr) {
    return { ok: false, error: insertErr.message };
  }

  await broadcastCampaignEventServer(
    encounter.campaign_id,
    "combat",
    "party_added",
  );

  return {
    ok: true,
    data: {
      addedCount: inserts.length,
      names: chars.map((c) => c.name),
    },
  };
}

export async function addMonsterToEncounterAction(
  encounterId: string,
  monsterId: string,
  quantity = 1,
  asAlly = false,
): Promise<CombatActionResult> {
  const qty = Math.min(Math.max(Math.trunc(quantity), 1), 12);
  const supabase = await createServerSupabaseClient();

  const [encRes, monRes] = await Promise.all([
    supabase
      .from("encounters")
      .select("id, campaign_id")
      .eq("id", encounterId)
      .maybeSingle(),
    supabase
      .from("monsters")
      .select("id, name, armor_class, hit_points, dex, token_image_url")
      .eq("id", monsterId)
      .maybeSingle(),
  ]);

  if (!encRes.data || !monRes.data) {
    return { ok: false, error: "Encounter or monster not found." };
  }

  const mon = monRes.data;
  const dexMod = abilityModifier(mon.dex);
  const inserts: Database["public"]["Tables"]["encounter_combatants"]["Insert"][] =
    [];

  for (let i = 1; i <= qty; i++) {
    inserts.push({
      encounter_id: encRes.data.id,
      campaign_id: encRes.data.campaign_id,
      kind: asAlly ? "npc" : "monster",
      monster_id: mon.id,
      name: qty > 1 ? `${mon.name} #${i}` : mon.name,
      initiative: roll("1d20").total + dexMod,
      dex_tiebreaker: dexMod,
      armor_class: mon.armor_class,
      hp_max: mon.hit_points,
      hp_current: mon.hit_points,
      hp_temp: 0,
      movement_max: 30,
      token_image: mon.token_image_url ?? null,
      token_x: asAlly ? 24 : null,
      token_y: asAlly ? Math.min(82, 24 + i * 12) : null,
      notes: asAlly ? "Sekutu Party (NPC)" : "",
    });
  }

  const { error } = await supabase.from("encounter_combatants").insert(inserts);
  if (error) return { ok: false, error: error.message };
  await broadcastEncounterUpdate(encounterId, asAlly ? "mercenary_added" : "monster_added");
  return { ok: true };
}

export async function addMercenaryToEncounterAction(
  encounterId: string,
  presetSlug: string,
  options?: { customName?: string; quantity?: number },
): Promise<CombatActionResult<{ addedCount: number; name: string }>> {
  const preset = findMercenaryPresetBySlug(presetSlug);
  if (!preset) {
    return { ok: false, error: "Preset Mercenary tidak ditemukan." };
  }

  const qty = Math.min(Math.max(Math.trunc(options?.quantity ?? 1), 1), 6);
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: enc } = await admin
    .from("encounters")
    .select("id, campaign_id")
    .eq("id", encounterId)
    .maybeSingle();

  if (!enc) return { ok: false, error: "Encounter tidak ditemukan." };

  const { data: member } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", enc.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (member?.role !== "dm") {
    return {
      ok: false,
      error: "Hanya DM yang dapat menambahkan Mercenary (Sekutu) ke Battle Map.",
    };
  }

  const { data: existingAllies } = await admin
    .from("encounter_combatants")
    .select("id")
    .eq("encounter_id", encounterId)
    .in("kind", ["pc", "npc"]);
  const allyOffset = existingAllies?.length ?? 0;

  const baseName = options?.customName?.trim() || preset.name;
  const dexMod = computeMercenaryDexMod(preset);
  const notesTag = buildMercenaryNotesTag(preset);

  const inserts: Database["public"]["Tables"]["encounter_combatants"]["Insert"][] =
    [];
  for (let i = 1; i <= qty; i++) {
    const slotIdx = allyOffset + i - 1;
    const tokenX = 22 + Math.floor(slotIdx / 5) * 8;
    const tokenY = Math.min(84, 22 + (slotIdx % 5) * 14);
    inserts.push({
      encounter_id: enc.id,
      campaign_id: enc.campaign_id,
      kind: "npc",
      name: qty > 1 ? `${baseName} #${i}` : baseName,
      initiative: roll("1d20").total + dexMod,
      dex_tiebreaker: dexMod,
      armor_class: preset.armorClass,
      hp_max: preset.hitPoints,
      hp_current: preset.hitPoints,
      hp_temp: 0,
      movement_max: preset.speedFt,
      token_image: preset.tokenImageUrl,
      token_x: tokenX,
      token_y: tokenY,
      notes: notesTag,
    });
  }

  const { error } = await admin.from("encounter_combatants").insert(inserts);
  if (error) return { ok: false, error: error.message };

  await broadcastEncounterUpdate(encounterId, "mercenary_added");
  revalidatePath("/combat");
  return { ok: true, data: { addedCount: inserts.length, name: baseName } };
}

export async function addAdHocCombatantAction(input: {
  encounterId: string;
  campaignId: string;
  name: string;
  kind: CombatantKindEnum;
  initiative: number;
  armorClass: number;
  hpMax: number;
  tokenImage?: string | null;
  tokenSize?: "small" | "medium" | "large" | "huge";
  tokenX?: number | null;
  tokenY?: number | null;
}): Promise<CombatActionResult> {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 120) {
    return { ok: false, error: "Enter a combatant name." };
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("encounter_combatants").insert({
    encounter_id: input.encounterId,
    campaign_id: input.campaignId,
    kind: input.kind,
    name,
    initiative: Math.trunc(input.initiative),
    armor_class: Math.min(Math.max(Math.trunc(input.armorClass), 1), 40),
    hp_max: Math.max(1, Math.trunc(input.hpMax)),
    hp_current: Math.max(1, Math.trunc(input.hpMax)),
    token_image: input.tokenImage?.trim() || null,
    token_size: input.tokenSize ?? "medium",
    token_x:
      typeof input.tokenX === "number"
        ? Math.max(4, Math.min(96, Math.round(input.tokenX * 100) / 100))
        : null,
    token_y:
      typeof input.tokenY === "number"
        ? Math.max(4, Math.min(96, Math.round(input.tokenY * 100) / 100))
        : null,
  });
  if (error) return { ok: false, error: error.message };
  await broadcastCampaignEventServer(
    input.campaignId,
    "combat",
    "combatant_added",
  );
  return { ok: true };
}

export async function updateEncounterMapAction(input: {
  encounterId: string;
  battleMapUrl?: string | null;
  showGrid?: boolean;
}): Promise<CombatActionResult> {
  const supabase = await createServerSupabaseClient();
  const patch: Database["public"]["Tables"]["encounters"]["Update"] = {};
  if (input.battleMapUrl !== undefined) {
    patch.battle_map_url = input.battleMapUrl?.trim() || null;
  }
  if (input.showGrid !== undefined) {
    patch.show_grid = input.showGrid;
  }
  const { error } = await supabase
    .from("encounters")
    .update(patch)
    .eq("id", input.encounterId);
  if (error) return { ok: false, error: error.message };
  await broadcastEncounterUpdate(input.encounterId, "map_updated");
  return { ok: true };
}

export async function updateCombatantPositionAction(input: {
  combatantId: string;
  x: number;
  y: number;
  /** Optional Undo/Redo restoration of movement_used within the current turn */
  movementUsedOverride?: number;
  isUndoRedo?: boolean;
}): Promise<
  CombatActionResult<{
    movementUsed?: number;
    opportunityAttacks?: OpportunityAttackTrigger[];
  }>
> {
  const clampedX = Math.max(3, Math.min(97, Math.round(input.x * 100) / 100));
  const clampedY = Math.max(4, Math.min(96, Math.round(input.y * 100) / 100));
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  // Always use createAdminSupabaseClient() so full encounter_combatants (including is_hidden monsters)
  // are sorted consistently against encounters.active_turn_index without off-by-one mismatches!
  const admin = createAdminSupabaseClient();
  const { data: comb } = await admin
    .from("encounter_combatants")
    .select(
      "id, name, encounter_id, campaign_id, kind, character_id, token_x, token_y, movement_used, movement_max, conditions",
    )
    .eq("id", input.combatantId)
    .maybeSingle();

  if (!comb) return { ok: false, error: "Token peserta tidak ditemukan." };

  const { data: membership } = await admin
    .from("campaign_members")
    .select("role, character_id")
    .eq("campaign_id", comb.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return { ok: false, error: "Kamu bukan anggota campaign ini." };
  }

  const isDm = membership.role === "dm";
  let nextMovementUsed = comb.movement_used;
  let cachedEncStatus: string | null = null;
  let cachedAllCombs:
    | Database["public"]["Tables"]["encounter_combatants"]["Row"][]
    | null = null;

  if (!isDm) {
    const [encRes, allCombsRes] = await Promise.all([
      admin
        .from("encounters")
        .select("status, active_turn_index, is_visible_to_players")
        .eq("id", comb.encounter_id)
        .maybeSingle(),
      admin
        .from("encounter_combatants")
        .select("*")
        .eq("encounter_id", comb.encounter_id),
    ]);
    cachedEncStatus = encRes.data?.status ?? "prep";
    cachedAllCombs = allCombsRes.data ?? [];

    let isOwnedToken = false;
    if (comb.kind === "pc" && comb.character_id) {
      if (membership.character_id === comb.character_id) {
        isOwnedToken = true;
      } else {
        const { data: ownedChar } = await admin
          .from("characters")
          .select("id")
          .eq("id", comb.character_id)
          .eq("owner_id", user.id)
          .maybeSingle();
        isOwnedToken = Boolean(ownedChar);
      }
    }

    // Formation Phase (prep + visible to players): free drag of own token without turn or speed checks!
    if (cachedEncStatus === "prep") {
      if (!isOwnedToken) {
        return {
          ok: false,
          error: "Kamu hanya dapat memindahkan token karakter milikmu.",
        };
      }
      if (!encRes.data?.is_visible_to_players) {
        return {
          ok: false,
          error: "Fase Formasi belum dibuka oleh Dungeon Master.",
        };
      }
      nextMovementUsed = 0;
    } else {
      const sortedCombs = sortCombatantsByInitiative(
        (allCombsRes.data ?? []).map(rowToCombatantState),
      );
      const activeTurnIdx = Math.min(
        encRes.data?.active_turn_index ?? 0,
        Math.max(0, sortedCombs.length - 1),
      );
      const activeTurnCombatant = sortedCombs[activeTurnIdx] ?? null;
      const isActiveTurn = activeTurnCombatant?.id === comb.id;

      const moveCheck = canPlayerMoveToken({
        isDm: false,
        isOwnedToken,
        encounterStatus: encRes.data?.status ?? "prep",
        isActiveTurn,
      });

      if (!moveCheck.allowed) {
        return {
          ok: false,
          error: moveCheck.reason ?? "Tunggu giliranmu untuk menggeser token.",
        };
      }
    }

    // Enforce Chebyshev grid movement limit during active combat (auto-doubled if Dashing!)
    if (cachedEncStatus === "active") {
      const incap = getIncapacitatingCondition(comb.conditions);
      if (incap) {
        return {
          ok: false,
          error: `Tidak bisa bergerak karena sedang ${incap}!`,
        };
      }
      const isDashing = (comb.conditions ?? []).includes("Dashing");
      const effectiveMaxFeet = isDashing ? comb.movement_max * 2 : comb.movement_max;
      const maxSq = feetToSquares(effectiveMaxFeet);

      if (input.isUndoRedo && typeof input.movementUsedOverride === "number") {
        nextMovementUsed = Math.max(
          0,
          Math.min(effectiveMaxFeet, Math.round(input.movementUsedOverride)),
        );
      } else {
        const usedSq = feetToSquares(comb.movement_used);
        const remainingSq = Math.max(0, maxSq - usedSq);
        if (remainingSq <= 0) {
          return {
            ok: false,
            error: "Sisa gerak habis (0 sq) — gunakan Dash atau Akhiri Giliran.",
          };
        }
        if (comb.token_x !== null && comb.token_y !== null) {
          const originCell = percentToGridCell(Number(comb.token_x), Number(comb.token_y));
          const destCell = percentToGridCell(clampedX, clampedY);
          const movedSq = chebyshevGridDistance(originCell, destCell);

          if (movedSq > remainingSq) {
            return {
              ok: false,
              error: `Jarak terlalu jauh! Sisa gerakmu hanya ${remainingSq} sq.`,
            };
          }
          nextMovementUsed = comb.movement_used + squaresToFeet(movedSq);
        }
      }
    }
  } else if (input.isUndoRedo && typeof input.movementUsedOverride === "number") {
    nextMovementUsed = Math.max(0, Math.round(input.movementUsedOverride));
  }

  const updatePatch: Database["public"]["Tables"]["encounter_combatants"]["Update"] = {
    token_x: clampedX,
    token_y: clampedY,
    ...(nextMovementUsed !== comb.movement_used
      ? { movement_used: nextMovementUsed }
      : {}),
  };

  const { error } = await admin
    .from("encounter_combatants")
    .update(updatePatch)
    .eq("id", comb.id);

  if (error) return { ok: false, error: error.message };

  await broadcastCampaignEventServer(comb.campaign_id, "combat", "token_moved", {
    combatantId: comb.id,
    encounterId: comb.encounter_id,
    x: clampedX,
    y: clampedY,
    pos_x: clampedX,
    pos_y: clampedY,
    movementUsed: nextMovementUsed,
    movement_used: nextMovementUsed,
  });

  // Official D&D 5e Opportunity Attack detection (BOTH PC leaving monster reach AND monster leaving PC reach!)
  let opportunityAttacks: OpportunityAttackTrigger[] = [];
  if (
    !input.isUndoRedo &&
    (comb.kind === "pc" || comb.kind === "monster") &&
    comb.token_x !== null &&
    comb.token_y !== null
  ) {
    if (cachedEncStatus === null || cachedAllCombs === null) {
      const [encRes, allCombsRes] = await Promise.all([
        admin
          .from("encounters")
          .select("status")
          .eq("id", comb.encounter_id)
          .maybeSingle(),
        admin
          .from("encounter_combatants")
          .select("*")
          .eq("encounter_id", comb.encounter_id),
      ]);
      cachedEncStatus = encRes.data?.status ?? "prep";
      cachedAllCombs = allCombsRes.data ?? [];
    }

    if (cachedEncStatus === "active" && cachedAllCombs) {
      opportunityAttacks = detectOpportunityAttackers({
        moverId: comb.id,
        moverKind: comb.kind,
        moverConditions: comb.conditions ?? [],
        fromX: Number(comb.token_x),
        fromY: Number(comb.token_y),
        toX: clampedX,
        toY: clampedY,
        combatants: cachedAllCombs,
      });

      if (opportunityAttacks.length > 0) {
        // Persist server-verified OA window on encounter.description so 1-sq melee OA passes post-move range check
        // AND forged client `isReaction: true` attacks outside a real OA window are rejected!
        const { data: oaEnc } = await admin
          .from("encounters")
          .select("description")
          .eq("id", comb.encounter_id)
          .maybeSingle();
        const nextDescWithOa = writeEncounterSystemMeta(oaEnc?.description, {
          oaWindow: {
            moverId: comb.id,
            reactorIds: opportunityAttacks.map((t) => t.enemyId),
            exp: Date.now() + 90_000,
          },
        });
        await admin
          .from("encounters")
          .update({ description: nextDescWithOa })
          .eq("id", comb.encounter_id);

        const combKindById = new Map(
          cachedAllCombs.map((c) => [c.id, c.kind]),
        );
        const enrichedTriggers = opportunityAttacks.map((t) => ({
          ...t,
          enemyKind: combKindById.get(t.enemyId) ?? "monster",
        }));
        await broadcastCampaignEventServer(
          comb.campaign_id,
          "combat",
          "opportunity_attack_prompt",
          {
            encounterId: comb.encounter_id,
            moverId: comb.id,
            moverKind: comb.kind,
            moverName: comb.name,
            triggers: enrichedTriggers,
          },
        );
      }
    }
  }

  return {
    ok: true,
    data: { movementUsed: nextMovementUsed, opportunityAttacks },
  };
}

/**
 * Full Turn Undo / Redo Server Action (v1.10.0):
 * Restores combatant token positions, movement_used, action economy, conditions (Dash/Dodge/Disengage/Help),
 * target HP/TempHP/death saves (and PC character HP sync), AND any expended Spell Slots within the active turn!
 */
export async function restoreCombatTurnSnapshotAction(input: {
  encounterId: string;
  combatants: CombatantTurnSnapshot[];
  spellSlots?: CharacterSpellSlotsSnapshot[];
  label?: string;
}): Promise<
  CombatActionResult<{
    patches: Record<
      string,
      Partial<Database["public"]["Tables"]["encounter_combatants"]["Row"]>
    >;
    spellSlots: Record<string, Record<string, { max: number; used: number }>>;
    clearedActorIds: string[];
  }>
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [encRes, allCombsRes] = await Promise.all([
    admin
      .from("encounters")
      .select("id, name, description, campaign_id, status, round_number, active_turn_index")
      .eq("id", input.encounterId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("encounter_id", input.encounterId),
  ]);

  if (!encRes.data) return { ok: false, error: "Encounter tidak ditemukan." };
  const enc = encRes.data;
  const allRows = allCombsRes.data ?? [];

  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", enc.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!membership) return { ok: false, error: "Kamu bukan anggota campaign ini." };

  const isDm = membership.role === "dm";
  let activePlayerCombatantId: string | null = null;
  let activePlayerCharId: string | null = null;
  if (!isDm) {
    if (enc.status !== "active") {
      return {
        ok: false,
        error: "Hanya DM yang dapat melakukan Undo di luar pertarungan aktif.",
      };
    }
    const sorted = sortCombatantsByInitiative(allRows.map(rowToCombatantState));
    const activeIdx = Math.min(
      enc.active_turn_index,
      Math.max(0, sorted.length - 1),
    );
    const activeState = sorted[activeIdx] ?? null;
    const activeRow = allRows.find((r) => r.id === activeState?.id);
    if (!activeRow || activeRow.kind !== "pc" || !activeRow.character_id) {
      return {
        ok: false,
        error: "Hanya pemain yang sedang giliran aktif yang bisa Undo giliran.",
      };
    }
    const { data: ownedChar } = await admin
      .from("characters")
      .select("id")
      .eq("id", activeRow.character_id)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!ownedChar) {
      return {
        ok: false,
        error: "Hanya pemain pemilik giliran aktif yang bisa Undo.",
      };
    }
    activePlayerCombatantId = activeRow.id;
    activePlayerCharId = activeRow.character_id;
  }

  const rowById = new Map(allRows.map((r) => [r.id, r]));
  const restoredPatches: Record<
    string,
    Partial<Database["public"]["Tables"]["encounter_combatants"]["Row"]>
  > = {};

  for (const snap of input.combatants) {
    const existing = rowById.get(snap.combatantId);
    if (!existing) continue;

    // Non-DM active turn player may undo movement, Action/Bonus/Reaction economy flags,
    // and self-conditions on their OWN active combatant (never monsters or HP tampering!)
    if (!isDm) {
      if (existing.id !== activePlayerCombatantId) continue;
      const clampedMove = Math.max(
        0,
        Math.min(existing.movement_max * 2, Math.round(snap.movement_used)),
      );
      const prevHadShield = (existing.conditions ?? []).includes("Shield (+5 AC)");
      const snapConds = normalizeConditionList(snap.conditions);
      const snapHasShield = snapConds.includes("Shield (+5 AC)");
      const playerPatch: Database["public"]["Tables"]["encounter_combatants"]["Update"] = {
        token_x:
          snap.token_x !== null && snap.token_x !== undefined
            ? Math.max(2, Math.min(98, Number(snap.token_x)))
            : existing.token_x,
        token_y:
          snap.token_y !== null && snap.token_y !== undefined
            ? Math.max(4, Math.min(96, Number(snap.token_y)))
            : existing.token_y,
        movement_used: clampedMove,
        action_used: Boolean(snap.action_used),
        bonus_action_used: Boolean(snap.bonus_action_used),
        reaction_used: Boolean(snap.reaction_used),
        conditions: snapConds,
        is_concentrating: Boolean(snap.is_concentrating),
        // Anti-exploit: if undoing Shield (+5 AC), always revert the +5 AC boost!
        ...(prevHadShield && !snapHasShield
          ? { armor_class: Math.max(1, existing.armor_class - 5) }
          : {}),
      };
      await admin
        .from("encounter_combatants")
        .update(playerPatch)
        .eq("id", existing.id);
      restoredPatches[existing.id] = playerPatch;
      continue;
    }

    const patch: Database["public"]["Tables"]["encounter_combatants"]["Update"] = {
      token_x: snap.token_x,
      token_y: snap.token_y,
      movement_used: Math.max(0, Math.round(snap.movement_used)),
      action_used: snap.action_used,
      bonus_action_used: snap.bonus_action_used,
      reaction_used: snap.reaction_used,
      conditions: snap.conditions,
      hp_current: Math.max(0, Math.min(existing.hp_max, Math.round(snap.hp_current))),
      hp_temp: Math.max(0, Math.round(snap.hp_temp)),
      is_concentrating: snap.is_concentrating,
      death_save_successes: Math.max(0, Math.min(3, Math.round(snap.death_save_successes))),
      death_save_failures: Math.max(0, Math.min(3, Math.round(snap.death_save_failures))),
      ...(typeof snap.armor_class === "number"
        ? { armor_class: Math.max(1, Math.min(40, Math.round(snap.armor_class))) }
        : {}),
      ...(snap.notes !== undefined ? { notes: snap.notes } : {}),
    };

    await admin
      .from("encounter_combatants")
      .update(patch)
      .eq("id", existing.id);

    restoredPatches[existing.id] = patch;

    if (
      existing.kind === "pc" &&
      existing.character_id &&
      (existing.hp_current !== patch.hp_current ||
        existing.hp_temp !== patch.hp_temp ||
        existing.death_save_successes !== patch.death_save_successes ||
        existing.death_save_failures !== patch.death_save_failures)
    ) {
      await syncPcCombatantToCharacter(existing.character_id, {
        hit_points_current: patch.hp_current,
        hit_points_temp: patch.hp_temp,
        death_save_successes: patch.death_save_successes,
        death_save_failures: patch.death_save_failures,
      });
    }
  }

  const restoredSpellSlots: Record<string, Record<string, { max: number; used: number }>> = {};
  const validEncounterCharIds = new Set(
    allRows
      .map((r) => r.character_id)
      .filter((id): id is string => typeof id === "string"),
  );
  for (const slotSnap of input.spellSlots ?? []) {
    if (!validEncounterCharIds.has(slotSnap.characterId)) continue;
    // Non-DM player may only restore spell slots for their own active turn character
    if (!isDm && slotSnap.characterId !== activePlayerCharId) continue;

    const { data: currentCharRow } = await admin
      .from("characters")
      .select("spell_slots")
      .eq("id", slotSnap.characterId)
      .eq("campaign_id", enc.campaign_id)
      .maybeSingle();
    const serverSlots =
      (currentCharRow?.spell_slots as Record<string, { max: number; used: number }> | null) ??
      {};
    const sanitizedSlots: Record<string, { max: number; used: number }> = {};
    for (const [lvl, pool] of Object.entries(slotSnap.spellSlots)) {
      const serverMax = serverSlots[lvl]?.max ?? pool.max;
      const maxVal = Math.max(0, Math.trunc(serverMax));
      const usedVal = Math.min(maxVal, Math.max(0, Math.trunc(pool.used)));
      sanitizedSlots[lvl] = { max: maxVal, used: usedVal };
    }

    await admin
      .from("characters")
      .update({
        spell_slots:
          sanitizedSlots as unknown as Database["public"]["Tables"]["characters"]["Update"]["spell_slots"],
      })
      .eq("id", slotSnap.characterId)
      .eq("campaign_id", enc.campaign_id);
    restoredSpellSlots[slotSnap.characterId] = sanitizedSlots;
  }

  // Clear stale pending attack approval grants, pending attack requests & pending damage rolls for restored combatants
  const clearedActorIds = Object.keys(restoredPatches);
  if (clearedActorIds.length > 0) {
    const clearedSet = new Set(clearedActorIds);
    const currentGrants = readEncounterApprovalGrants(enc.description);
    const currentPendingDmg = readEncounterPendingDamageRolls(enc.description);
    const currentPendingAtk = readEncounterPendingAttackRequests(enc.description);
    const nextGrants = currentGrants.filter((g) => !clearedSet.has(g.attackerId));
    const nextPendingDmg = currentPendingDmg.filter(
      (p) => !clearedSet.has(p.attackerId),
    );
    const nextPendingAtk = currentPendingAtk.filter(
      (r) => !clearedSet.has(r.attackerId),
    );
    if (
      nextGrants.length !== currentGrants.length ||
      nextPendingDmg.length !== currentPendingDmg.length ||
      nextPendingAtk.length !== currentPendingAtk.length
    ) {
      await admin
        .from("encounters")
        .update({
          description: writeEncounterSystemMeta(enc.description, {
            approvalGrants: nextGrants,
            pendingDamageRolls: nextPendingDmg,
            pendingAttackRequests: nextPendingAtk,
          }),
        })
        .eq("id", enc.id);
    }
  }

  await broadcastCampaignEventServer(
    enc.campaign_id,
    "combat",
    "turn_snapshot_restored",
    {
      encounterId: enc.id,
      patches: restoredPatches,
      spellSlots: restoredSpellSlots,
      clearedActorIds,
      summary: input.label
        ? `↶ Undo giliran: ${input.label} dikembalikan.`
        : "↶ Undo giliran: status, posisi, aksi, & spell slot dikembalikan.",
    },
  );

  revalidatePath("/combat");
  return {
    ok: true,
    data: {
      patches: restoredPatches,
      spellSlots: restoredSpellSlots,
      clearedActorIds,
    },
  };
}

function nextCloneName(baseName: string, existingNames: string[]): string {
  // Strip trailing " #N" or " N"
  const cleanBase = baseName.replace(/\s+#?\d+$/, "").trim() || baseName;
  const escaped = cleanBase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^${escaped}\\s+#?(\\d+)$`, "i");
  let maxNum = 1;
  for (const n of existingNames) {
    const match = n.match(re);
    if (match?.[1]) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }
  return `${cleanBase} #${maxNum + 1}`;
}

export async function duplicateCombatantAction(
  combatantId: string,
): Promise<CombatActionResult<{ id: string; name: string }>> {
  const supabase = await createServerSupabaseClient();
  const { data: source } = await supabase
    .from("encounter_combatants")
    .select("*")
    .eq("id", combatantId)
    .maybeSingle();

  if (!source) {
    return { ok: false, error: "Peserta tidak ditemukan." };
  }

  const { data: siblings } = await supabase
    .from("encounter_combatants")
    .select("name")
    .eq("encounter_id", source.encounter_id);

  const clonedName = nextCloneName(
    source.name,
    (siblings ?? []).map((s) => s.name),
  );

  const baseX = typeof source.token_x === "number" ? source.token_x : 65;
  const baseY = typeof source.token_y === "number" ? source.token_y : 45;
  const nextX = baseX + 6 > 93 ? Math.max(8, baseX - 6) : baseX + 6;
  const nextY = baseY + 5 > 90 ? Math.max(10, baseY - 5) : baseY + 5;

  const { data: created, error } = await supabase
    .from("encounter_combatants")
    .insert({
      encounter_id: source.encounter_id,
      campaign_id: source.campaign_id,
      kind: source.kind === "pc" ? "npc" : source.kind,
      monster_id: source.monster_id,
      character_id: null,
      name: clonedName,
      initiative: source.initiative,
      dex_tiebreaker: source.dex_tiebreaker,
      armor_class: source.armor_class,
      hp_max: source.hp_max,
      hp_current: source.hp_max,
      hp_temp: 0,
      movement_max: source.movement_max,
      is_hidden: source.is_hidden,
      notes: source.notes,
      token_image: source.token_image,
      token_size: source.token_size,
      token_x: Math.round(nextX * 100) / 100,
      token_y: Math.round(nextY * 100) / 100,
    })
    .select("id, name")
    .single();

  if (error || !created) {
    return { ok: false, error: error?.message ?? "Gagal menduplikat peserta." };
  }

  await broadcastEncounterUpdate(source.encounter_id, "combatant_duplicated");
  return { ok: true, data: { id: created.id, name: created.name } };
}

export async function duplicateEncounterAction(
  encounterId: string,
): Promise<CombatActionResult<{ id: string; name: string }>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const [encRes, combRes] = await Promise.all([
    supabase
      .from("encounters")
      .select("*")
      .eq("id", encounterId)
      .maybeSingle(),
    supabase
      .from("encounter_combatants")
      .select("*")
      .eq("encounter_id", encounterId),
  ]);

  if (!encRes.data) {
    return { ok: false, error: "Encounter tidak ditemukan." };
  }

  const src = encRes.data;
  const copyName = `${src.name} (Salinan)`.slice(0, 140);
  const copySessionNumber = resolveEncounterSessionNumber(src);

  const dupPayload = {
    campaign_id: src.campaign_id,
    created_by: user.id,
    name: copyName,
    description: src.description,
    status: "prep" as EncounterStatusEnum,
    round_number: 1,
    active_turn_index: 0,
    battle_map_url: src.battle_map_url,
    show_grid: src.show_grid,
  };

  let { data: createdEnc, error: encErr } = await supabase
    .from("encounters")
    .insert({
      ...dupPayload,
      session_number: copySessionNumber,
    })
    .select("id, name")
    .single();

  if (encErr && isMissingSessionNumberColumnError(encErr)) {
    const retry = await supabase
      .from("encounters")
      .insert({
        ...dupPayload,
        description: writeEncounterSystemMeta(src.description, {
          sessionNumberFallback: copySessionNumber,
        }),
      })
      .select("id, name")
      .single();
    createdEnc = retry.data;
    encErr = retry.error;
  }

  if (encErr || !createdEnc) {
    return {
      ok: false,
      error: encErr?.message ?? "Gagal menduplikat encounter.",
    };
  }

  const rows = combRes.data ?? [];
  if (rows.length > 0) {
    const inserts: Database["public"]["Tables"]["encounter_combatants"]["Insert"][] =
      rows.map((c) => ({
        encounter_id: createdEnc.id,
        campaign_id: src.campaign_id,
        kind: c.kind,
        character_id: c.character_id,
        monster_id: c.monster_id,
        name: c.name,
        initiative: c.initiative,
        dex_tiebreaker: c.dex_tiebreaker,
        armor_class: c.armor_class,
        hp_max: c.hp_max,
        hp_current: c.hp_max,
        hp_temp: 0,
        movement_max: c.movement_max,
        is_hidden: c.is_hidden,
        notes: c.notes,
        token_image: c.token_image,
        token_size: c.token_size,
        token_x: c.token_x,
        token_y: c.token_y,
      }));
    await supabase.from("encounter_combatants").insert(inserts);
  }

  revalidatePath("/combat");
  return { ok: true, data: { id: createdEnc.id, name: createdEnc.name } };
}

export async function removeCombatantAction(
  combatantId: string,
): Promise<CombatActionResult> {
  const supabase = await createServerSupabaseClient();
  const { data: removed, error } = await supabase
    .from("encounter_combatants")
    .delete()
    .eq("id", combatantId)
    .select("campaign_id, encounter_id")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (removed?.campaign_id) {
    await broadcastCampaignEventServer(
      removed.campaign_id,
      "combat",
      "combatant_removed",
      { combatantId, encounterId: removed.encounter_id },
    );
  }
  return { ok: true };
}

export async function updateEncounterStatusAction(
  encounterId: string,
  status: EncounterStatusEnum,
): Promise<CombatActionResult> {
  const supabase = await createServerSupabaseClient();
  const patch: Database["public"]["Tables"]["encounters"]["Update"] = { status };
  if (status === "active") {
    patch.round_number = 1;
    patch.active_turn_index = 0;
  }
  const { data: updatedEnc, error } = await supabase
    .from("encounters")
    .update(patch)
    .eq("id", encounterId)
    .select("id, campaign_id, name")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (updatedEnc?.campaign_id) {
    let firstTurnCharId: string | null = null;
    let firstTurnCombId: string | null = null;
    let firstTurnName: string | null = null;
    if (status === "active") {
      const admin = createAdminSupabaseClient();
      const { data: combs } = await admin
        .from("encounter_combatants")
        .select("id, character_id, initiative, dex_tiebreaker, kind, name, is_hidden")
        .eq("encounter_id", encounterId);
      if (combs && combs.length > 0) {
        const sorted = sortCombatantsByInitiative(
          combs.map((c) => ({ ...c, dexTiebreaker: c.dex_tiebreaker })),
        );
        const first = sorted[0] ?? null;
        firstTurnCombId = first?.is_hidden ? null : (first?.id ?? null);
        firstTurnCharId = first?.is_hidden ? null : (first?.character_id ?? null);
        firstTurnName = first?.is_hidden
          ? "Musuh Tersembunyi"
          : (first?.name ?? null);
      }
    }
    await broadcastCampaignEventServer(
      updatedEnc.campaign_id,
      "combat",
      "phase_changed",
      {
        phase: status,
        encounterId: updatedEnc.id,
        encounterName: updatedEnc.name,
        roundNumber: status === "active" ? 1 : undefined,
        activeTurnIndex: status === "active" ? 0 : undefined,
        activeTurnCombatantId: firstTurnCombId,
        activeTurnCharacterId: firstTurnCharId,
        activeTurnName: firstTurnName,
      },
    );
  } else {
    await broadcastEncounterUpdate(encounterId, "status_changed");
  }
  return { ok: true };
}

export async function rerollMonsterInitiativesAction(
  encounterId: string,
): Promise<CombatActionResult<{ initiatives: Record<string, number> }>> {
  const supabase = await createServerSupabaseClient();
  const { data: rows } = await supabase
    .from("encounter_combatants")
    .select("id, dex_tiebreaker, kind")
    .eq("encounter_id", encounterId)
    .neq("kind", "pc");

  const initiatives: Record<string, number> = {};
  for (const row of rows ?? []) {
    const rolled = roll("1d20").total + row.dex_tiebreaker;
    initiatives[row.id] = rolled;
    await supabase
      .from("encounter_combatants")
      .update({ initiative: rolled })
      .eq("id", row.id);
  }

  await broadcastEncounterUpdate(encounterId, "initiative_rerolled", false, {
    encounterId,
    initiatives,
  });
  return { ok: true, data: { initiatives } };
}

export async function stepEncounterTurnAction(
  encounterId: string,
  direction: "next" | "prev" | "next_round",
): Promise<CombatActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [encRes, combRes] = await Promise.all([
    admin.from("encounters").select("*").eq("id", encounterId).maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("encounter_id", encounterId),
  ]);

  if (!encRes.data) return { ok: false, error: "Encounter tidak ditemukan." };
  const rawCombs = combRes.data ?? [];
  const sorted = sortCombatantsByInitiative(rawCombs.map(rowToCombatantState));
  if (sorted.length === 0) return { ok: false, error: "Belum ada peserta di encounter." };

  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", encRes.data.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) return { ok: false, error: "Kamu bukan anggota campaign ini." };
  const isDm = membership.role === "dm";

  const currentIdx = Math.min(encRes.data.active_turn_index, sorted.length - 1);
  const currentActiveState = sorted[currentIdx] ?? null;

  // Authorize: DM can step any direction; Active-turn Player can click "✅ Akhiri Giliran" (direction === "next")!
  if (!isDm) {
    if (direction !== "next") {
      return { ok: false, error: "Hanya DM yang dapat memundurkan giliran atau melompat ronde." };
    }
    if (encRes.data.status !== "active") {
      return { ok: false, error: "Pertarungan belum aktif." };
    }
    const currentRow = rawCombs.find((c) => c.id === currentActiveState?.id);
    if (!currentRow || currentRow.kind !== "pc" || !currentRow.character_id) {
      return { ok: false, error: "Hanya pemain yang sedang dalam giliran aktif yang dapat mengakhiri giliran." };
    }
    const { data: ownedChar } = await admin
      .from("characters")
      .select("id")
      .eq("id", currentRow.character_id)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!ownedChar) {
      return { ok: false, error: "Tunggu giliran aktifmu untuk mengakhiri giliran." };
    }
  }

  const currentState = {
    roundNumber: encRes.data.round_number,
    activeTurnIndex: currentIdx,
    combatants: sorted,
  };

  let nextState = currentState;
  if (direction === "next") {
    nextState = advanceCombatTurn(currentState);
  } else if (direction === "prev") {
    nextState = previousCombatTurn(currentState);
  } else {
    nextState = {
      roundNumber: currentState.roundNumber + 1,
      activeTurnIndex: 0,
      combatants: currentState.combatants.map((c) => ({
        ...c,
        actionUsed: false,
        bonusActionUsed: false,
        reactionUsed: false,
        movementUsed: 0,
      })),
    };
  }

  const { error } = await admin
    .from("encounters")
    .update({
      round_number: nextState.roundNumber,
      active_turn_index: nextState.activeTurnIndex,
    })
    .eq("id", encounterId);
  if (error) return { ok: false, error: error.message };

  let resetCombatantId: string | null = null;
  const activeComb = nextState.combatants[nextState.activeTurnIndex] ?? null;
  const prevActiveComb =
    currentState.combatants[
      Math.min(
        currentState.activeTurnIndex,
        Math.max(0, currentState.combatants.length - 1),
      )
    ] ?? null;

  // Fix Dash 1-turn rule: IMMEDIATELY clear "Dashing" & "Disengaged" from the combatant whose turn just ended!
  if (prevActiveComb && (direction === "next" || direction === "next_round")) {
    const rawPrevRow = rawCombs.find((c) => c.id === prevActiveComb.id);
    const prevConds = rawPrevRow?.conditions ?? [];
    if (prevConds.includes("Dashing") || prevConds.includes("Disengaged")) {
      const cleanedPrevConds = prevConds.filter(
        (c) => c !== "Dashing" && c !== "Disengaged",
      );
      await admin
        .from("encounter_combatants")
        .update({ conditions: cleanedPrevConds })
        .eq("id", prevActiveComb.id);
      await broadcastCampaignEventServer(
        encRes.data.campaign_id,
        "combat",
        "fields_updated",
        {
          combatantId: prevActiveComb.id,
          encounterId,
          patch: { conditions: cleanedPrevConds },
        },
      );
    }
  }

  const PER_TURN_EXPIRING_CONDS = new Set([
    "Helping",
    "Dashing",
    "Disengaged",
    "Dodging",
    "Shield (+5 AC)",
    "Reckless (Adv)",
    "Action Surge",
    "Flurry of Blows",
  ]);
  const latestConditionsById = new Map<string, string[]>(
    rawCombs.map((r) => [r.id, [...(r.conditions ?? [])]]),
  );

  if (direction === "next_round") {
    await admin
      .from("encounter_combatants")
      .update({
        action_used: false,
        bonus_action_used: false,
        reaction_used: false,
        movement_used: 0,
      })
      .eq("encounter_id", encounterId);
    // Clear expired per-turn statuses & Shield (+5 AC) across all combatants on full round advance
    for (const r of rawCombs) {
      const rConds = latestConditionsById.get(r.id) ?? [];
      const hadShield = rConds.includes("Shield (+5 AC)");
      const cleaned = rConds.filter((c) => !PER_TURN_EXPIRING_CONDS.has(c));
      if (cleaned.length !== rConds.length) {
        const nextAc = hadShield ? Math.max(1, r.armor_class - 5) : r.armor_class;
        latestConditionsById.set(r.id, cleaned);
        await admin
          .from("encounter_combatants")
          .update({ conditions: cleaned, armor_class: nextAc })
          .eq("id", r.id);
        await broadcastCampaignEventServer(
          encRes.data.campaign_id,
          "combat",
          "fields_updated",
          {
            combatantId: r.id,
            encounterId,
            patch: { conditions: cleaned, armor_class: nextAc },
          },
        );
      }
    }
  } else if (direction === "next" || direction === "prev") {
    // Both Next Turn AND Prev Turn ("< Sebelum" Undo!) reset action economy & movement!
    if (activeComb) {
      resetCombatantId = activeComb.id;
      const rawNextRow = rawCombs.find((c) => c.id === activeComb.id);
      const rawConds = latestConditionsById.get(activeComb.id) ?? rawNextRow?.conditions ?? [];
      const wasHelping = rawConds.includes("Helping");
      const hadShieldReaction = rawConds.includes("Shield (+5 AC)");
      const cleanedOwnConditions = rawConds.filter(
        (c) => !PER_TURN_EXPIRING_CONDS.has(c),
      );
      const condsChanged = cleanedOwnConditions.length !== rawConds.length;
      const nextAcAfterShield =
        hadShieldReaction && rawNextRow
          ? Math.max(1, rawNextRow.armor_class - 5)
          : undefined;
      if (condsChanged) {
        latestConditionsById.set(activeComb.id, cleanedOwnConditions);
      }
      await admin
        .from("encounter_combatants")
        .update({
          action_used: false,
          bonus_action_used: false,
          reaction_used: false,
          movement_used: 0,
          ...(condsChanged ? { conditions: cleanedOwnConditions } : {}),
          ...(nextAcAfterShield !== undefined
            ? { armor_class: nextAcAfterShield }
            : {}),
        })
        .eq("id", activeComb.id);

      if (condsChanged || nextAcAfterShield !== undefined) {
        await broadcastCampaignEventServer(
          encRes.data.campaign_id,
          "combat",
          "fields_updated",
          {
            combatantId: activeComb.id,
            encounterId,
            patch: {
              ...(nextAcAfterShield !== undefined
                ? { armor_class: nextAcAfterShield }
                : {}),
              ...(condsChanged ? { conditions: cleanedOwnConditions } : {}),
            },
          },
        );
      }

      // Official D&D 5e Help rule: if the helper's next turn starts and the Help wasn't used yet, clear "Dibantu (Advantage)"!
      if (wasHelping && direction === "next") {
        const helpedAllies = rawCombs.filter((c) =>
          (latestConditionsById.get(c.id) ?? c.conditions ?? []).includes(
            HELPED_CONDITION_LABEL,
          ),
        );
        for (const ally of helpedAllies) {
          const nextAllyConds = (
            latestConditionsById.get(ally.id) ?? ally.conditions ?? []
          ).filter((c) => c !== HELPED_CONDITION_LABEL);
          latestConditionsById.set(ally.id, nextAllyConds);
          await admin
            .from("encounter_combatants")
            .update({ conditions: nextAllyConds })
            .eq("id", ally.id);
          await broadcastCampaignEventServer(
            encRes.data.campaign_id,
            "combat",
            "fields_updated",
            {
              combatantId: ally.id,
              encounterId,
              patch: { conditions: nextAllyConds },
            },
          );
        }
      }
    }
  }

  // Tick round-based Spell Durations using post-cleanup `latestConditionsById` (never stale `rawCombs`!)
  const roundDelta = nextState.roundNumber - currentState.roundNumber;
  if (roundDelta > 0) {
    for (const r of rawCombs) {
      const effects = readActiveSpellEffects(r.notes);
      if (effects.length === 0) continue;
      const { remaining, expiredConditions } =
        tickActiveSpellEffectsOnRoundAdvance(effects, roundDelta);
      const nextNotes = writeActiveSpellEffects(r.notes, remaining);
      const expiredSet = new Set(
        expiredConditions.map((c) => c.trim().toLowerCase()),
      );
      const currentConds = latestConditionsById.get(r.id) ?? r.conditions ?? [];
      const hadShieldOfFaithExpired =
        expiredSet.has("shield of faith (+2 ac)") &&
        currentConds.some((c) => c.trim().toLowerCase() === "shield of faith (+2 ac)");
      const nextConds =
        expiredConditions.length > 0
          ? currentConds.filter(
              (c) => !expiredSet.has(c.trim().toLowerCase()),
            )
          : currentConds;
      latestConditionsById.set(r.id, nextConds);
      const nextAcOnExpire = hadShieldOfFaithExpired
        ? Math.max(1, r.armor_class - 2)
        : undefined;
      if (nextNotes !== r.notes || expiredConditions.length > 0) {
        await admin
          .from("encounter_combatants")
          .update({
            notes: nextNotes,
            ...(expiredConditions.length > 0 ? { conditions: nextConds } : {}),
            ...(nextAcOnExpire !== undefined ? { armor_class: nextAcOnExpire } : {}),
          })
          .eq("id", r.id);
        await broadcastCampaignEventServer(
          encRes.data.campaign_id,
          "combat",
          "fields_updated",
          {
            combatantId: r.id,
            encounterId,
            patch: {
              notes: nextNotes,
              ...(expiredConditions.length > 0 ? { conditions: nextConds } : {}),
              ...(nextAcOnExpire !== undefined ? { armor_class: nextAcOnExpire } : {}),
            },
          },
        );
      }
    }
  }

  const activeTurnRow = activeComb
    ? (combRes.data ?? []).find((c) => c.id === activeComb.id) ?? null
    : null;

  await broadcastCampaignEventServer(
    encRes.data.campaign_id,
    "combat",
    `turn_${direction}`,
    {
      encounterId,
      roundNumber: nextState.roundNumber,
      activeTurnIndex: nextState.activeTurnIndex,
      activeTurnCombatantId: activeComb?.id ?? null,
      activeTurnCharacterId: activeTurnRow?.character_id ?? null,
      activeTurnName: activeTurnRow?.name ?? activeComb?.name ?? null,
      resetAllActions: direction === "next_round",
      resetCombatantId,
    },
  );
  return { ok: true };
}

async function syncPcCombatantToCharacter(
  characterId: string | null,
  fields: {
    hit_points_current?: number;
    hit_points_temp?: number;
    death_save_successes?: number;
    death_save_failures?: number;
    active_conditions?: string[];
  },
) {
  if (!characterId) return;
  const admin = createAdminSupabaseClient();
  await admin.from("characters").update(fields).eq("id", characterId);
}

export async function applyCombatantHpAction(
  combatantId: string,
  delta: number,
): Promise<
  CombatActionResult<{
    hpCurrent: number;
    hpTemp: number;
    isConcentrating: boolean;
    deathSaveSuccesses: number;
    deathSaveFailures: number;
    concentrationCheckDc: number | null;
    instantDeath: boolean;
  }>
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const adminClient = createAdminSupabaseClient();
  const { data: row } = await adminClient
    .from("encounter_combatants")
    .select("*")
    .eq("id", combatantId)
    .maybeSingle();

  if (!row) return { ok: false, error: "Combatant not found." };

  const { data: membership } = await adminClient
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", row.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat mengubah HP peserta combat secara manual.",
    };
  }

  const computed = applyCombatantHpDelta(rowToCombatantState(row), delta);
  const nextConditions = stripKoConditionsOnRevive(
    row.hp_current,
    computed.hpCurrent,
    row.conditions,
  );

  const { error } = await adminClient
    .from("encounter_combatants")
    .update({
      hp_current: computed.hpCurrent,
      hp_temp: computed.hpTemp,
      is_concentrating: computed.isConcentrating,
      death_save_successes: computed.deathSaveSuccesses,
      death_save_failures: computed.deathSaveFailures,
      conditions: nextConditions,
    })
    .eq("id", combatantId);

  if (error) return { ok: false, error: error.message };

  if (row.kind === "pc" && row.character_id) {
    await syncPcCombatantToCharacter(row.character_id, {
      hit_points_current: computed.hpCurrent,
      hit_points_temp: computed.hpTemp,
      death_save_successes: computed.deathSaveSuccesses,
      death_save_failures: computed.deathSaveFailures,
      active_conditions: nextConditions,
    });
  }

  await broadcastCampaignEventServer(row.campaign_id, "combat", "hp_updated", {
    combatantId: row.id,
    encounterId: row.encounter_id,
    hpCurrent: computed.hpCurrent,
    hpTemp: computed.hpTemp,
    isConcentrating: computed.isConcentrating,
    deathSaveSuccesses: computed.deathSaveSuccesses,
    deathSaveFailures: computed.deathSaveFailures,
    concentrationCheckDc: computed.concentrationCheckDc,
    conditions: nextConditions,
  });
  if (row.kind === "pc" && row.character_id) {
    await broadcastCampaignEventServer(row.campaign_id, "character", "hp_updated", {
      characterId: row.character_id,
      hpCurrent: computed.hpCurrent,
      hpTemp: computed.hpTemp,
    });
  }

  if (computed.hpCurrent <= 0) {
    if (row.is_concentrating) {
      await clearConcentrationEffectsForCaster(
        adminClient,
        row.campaign_id,
        row.encounter_id,
        row.id,
      );
    }
    const { data: encRow } = await adminClient
      .from("encounters")
      .select("id, campaign_id, name, description, round_number, status")
      .eq("id", row.encounter_id)
      .maybeSingle();
    if (encRow && isPvpDuelEncounter(encRow)) {
      await checkAndFinalizePvpDuelIfFallen({
        admin: adminClient,
        encounter: encRow,
        fallenCombatantId: row.id,
        actorUserId: user.id,
      });
    }
  }

  return {
    ok: true,
    data: {
      hpCurrent: computed.hpCurrent,
      hpTemp: computed.hpTemp,
      isConcentrating: computed.isConcentrating,
      deathSaveSuccesses: computed.deathSaveSuccesses,
      deathSaveFailures: computed.deathSaveFailures,
      concentrationCheckDc: computed.concentrationCheckDc,
      instantDeath: computed.instantDeath,
    },
  };
}

const combatantFieldsPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    initiative: z.number().int().min(-10).max(50).optional(),
    hp_current: z.number().int().min(0).max(9999).optional(),
    hp_max: z.number().int().min(1).max(9999).optional(),
    hp_temp: z.number().int().min(0).max(9999).optional(),
    armor_class: z.number().int().min(0).max(60).optional(),
    conditions: z.array(z.string().max(80)).max(30).optional(),
    is_concentrating: z.boolean().optional(),
    is_hidden: z.boolean().optional(),
    notes: z.string().max(4000).nullable().optional(),
    action_used: z.boolean().optional(),
    bonus_action_used: z.boolean().optional(),
    reaction_used: z.boolean().optional(),
    movement_used: z.number().int().min(0).max(600).optional(),
    movement_max: z.number().int().min(0).max(600).optional(),
    death_save_successes: z.number().int().min(0).max(3).optional(),
    death_save_failures: z.number().int().min(0).max(3).optional(),
    token_x: z.number().min(0).max(100).nullable().optional(),
    token_y: z.number().min(0).max(100).nullable().optional(),
    token_image: z.string().max(1000).nullable().optional(),
    token_size: z.enum(["small", "medium", "large", "huge"]).optional(),
  })
  .strict();

export async function updateCombatantFieldsAction(
  combatantId: string,
  patch: Database["public"]["Tables"]["encounter_combatants"]["Update"],
): Promise<CombatActionResult> {
  const parsedPatch = combatantFieldsPatchSchema.safeParse(patch);
  if (!parsedPatch.success) {
    return { ok: false, error: "Perubahan field peserta combat tidak valid." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: existingRow } = await admin
    .from("encounter_combatants")
    .select("id, campaign_id, encounter_id, kind, character_id, notes, conditions")
    .eq("id", combatantId)
    .maybeSingle();

  if (!existingRow) {
    return { ok: false, error: "Peserta combat tidak ditemukan." };
  }

  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", existingRow.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  const isDm = membership?.role === "dm";
  if (!isDm) {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat mengubah data peserta combat secara langsung.",
    };
  }

  const effectivePatch: Database["public"]["Tables"]["encounter_combatants"]["Update"] =
    { ...parsedPatch.data };

  const normalizedConditions =
    parsedPatch.data.conditions !== undefined
      ? normalizeConditionList(parsedPatch.data.conditions)
      : undefined;

  if (normalizedConditions !== undefined) {
    effectivePatch.conditions = normalizedConditions;
  }

  // Synchronize `[FX:...]` active spell duration metadata inside `encounter_combatants.notes`:
  // 1) When DM edits plain notes AND/OR conditions, preserve ALL system tags (`[FE]`, `[CF]`, `[SHW]`, `[FX]`),
  // 2) Immediately prune any `[FX:...]` whose condition was removed (or cleared completely!).
  if (parsedPatch.data.notes !== undefined || normalizedConditions !== undefined) {
    const baseNotes =
      parsedPatch.data.notes !== undefined
        ? mergeUserNotesPreservingSystemTags(
            existingRow.notes,
            parsedPatch.data.notes,
          )
        : existingRow.notes;

    if (normalizedConditions !== undefined) {
      const pruned = pruneActiveSpellEffectsForConditions(
        baseNotes,
        normalizedConditions,
      );
      if (parsedPatch.data.notes !== undefined || pruned.removedCount > 0) {
        effectivePatch.notes = pruned.notes;
      }
    } else if (parsedPatch.data.notes !== undefined) {
      effectivePatch.notes = baseNotes;
    }
  }

  const { data: updated, error } = await admin
    .from("encounter_combatants")
    .update(effectivePatch)
    .eq("id", combatantId)
    .select(
      "campaign_id, encounter_id, kind, character_id, name, hp_current, hp_max, hp_temp, armor_class, conditions, is_concentrating, death_save_successes, death_save_failures, notes, token_image, token_size",
    )
    .maybeSingle();
  if (error || !updated) {
    return {
      ok: false,
      error: error?.message ?? "Gagal menyimpan perubahan peserta combat.",
    };
  }

  // If DM manually turns off Concentration, immediately clear all Concentration spell effects cast by this combatant
  if (parsedPatch.data.is_concentrating === false) {
    await clearConcentrationEffectsForCaster(
      admin,
      updated.campaign_id,
      updated.encounter_id,
      combatantId,
    );
  }

  if (updated.character_id) {
    if (
      parsedPatch.data.hp_current !== undefined ||
      parsedPatch.data.hp_temp !== undefined ||
      parsedPatch.data.death_save_successes !== undefined ||
      parsedPatch.data.death_save_failures !== undefined ||
      normalizedConditions !== undefined
    ) {
      await syncPcCombatantToCharacter(updated.character_id, {
        hit_points_current: updated.hp_current,
        hit_points_temp: updated.hp_temp,
        death_save_successes: updated.death_save_successes,
        death_save_failures: updated.death_save_failures,
        ...(normalizedConditions !== undefined
          ? { active_conditions: normalizedConditions }
          : {}),
      });
      await broadcastCampaignEventServer(
        updated.campaign_id,
        "character",
        "hp_updated",
        {
          characterId: updated.character_id,
          hpCurrent: updated.hp_current,
          hpTemp: updated.hp_temp,
          ...(normalizedConditions !== undefined
            ? { activeConditions: normalizedConditions }
            : {}),
        },
      );
    }

    // Build concise anti-clutter live pill notice for the owning player
    const { data: charRow } = await admin
      .from("characters")
      .select("owner_id, name")
      .eq("id", updated.character_id)
      .maybeSingle();

    if (charRow?.owner_id && updated.campaign_id) {
      const parts: string[] = [];
      if (
        parsedPatch.data.hp_current !== undefined ||
        parsedPatch.data.hp_temp !== undefined
      ) {
        parts.push(
          `HP ${updated.hp_current}/${updated.hp_max}${updated.hp_temp > 0 ? ` (+${updated.hp_temp})` : ""}`,
        );
      }
      if (normalizedConditions !== undefined) {
        const conds = Array.isArray(updated.conditions)
          ? updated.conditions
          : [];
        parts.push(
          conds.length > 0
            ? `Status ${conds.slice(0, 3).join(", ")}`
            : "Status dibersihkan",
        );
      }
      if (parsedPatch.data.armor_class !== undefined) {
        parts.push(`AC ${updated.armor_class}`);
      }
      if (parsedPatch.data.is_concentrating !== undefined) {
        parts.push(
          updated.is_concentrating ? "Konsentrasi Aktif" : "Konsentrasi Berhenti",
        );
      }
      const msg = `👑 DM memperbarui ${charRow.name || updated.name}${
        parts.length > 0 ? `: ${parts.join(" · ")}` : ""
      }`;
      await broadcastCampaignEventServer(
        updated.campaign_id,
        "character",
        "dm_quick_notice",
        {
          targetUserId: charRow.owner_id,
          characterId: updated.character_id,
          message: msg,
        },
      );
    }
  }

  if (updated.campaign_id) {
    const broadcastPatch: Record<string, unknown> = {
      ...effectivePatch,
      ...(normalizedConditions !== undefined
        ? { conditions: updated.conditions ?? normalizedConditions }
        : {}),
      ...(effectivePatch.notes !== undefined ? { notes: updated.notes } : {}),
    };
    await broadcastCampaignEventServer(
      updated.campaign_id,
      "combat",
      "fields_updated",
      {
        combatantId,
        encounterId: updated.encounter_id,
        patch: broadcastPatch,
      },
    );
  }

  return { ok: true };
}

export async function deleteEncounterAction(
  encounterId: string,
): Promise<CombatActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("encounters")
    .delete()
    .eq("id", encounterId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/combat");
  return { ok: true };
}

// =============================================================================
// Attack Resolution ("Serang Target" — Auto Hit / Miss / Evade / Crit)
// =============================================================================

const resolveAttackSchema = z.object({
  encounterId: z.uuid(),
  attackerCombatantId: z.uuid(),
  targetCombatantId: z.uuid(),
  attackBonus: z.number().int().min(-10).max(30).optional().default(0),
  damageDice: z.string().trim().max(40).optional().default("1d4"),
  mode: z.enum(["normal", "advantage", "disadvantage"]).default("normal"),
  weaponName: z.string().trim().max(80).optional(),
  inventoryItemId: z.uuid().nullable().optional(),
  isRanged: z.boolean().optional(),
  damageType: z.string().trim().max(30).optional(),
  onHitCondition: z
    .enum(ATTACK_CONDITION_OPTIONS)
    .nullable()
    .optional(),
  isReaction: z.boolean().optional().default(false),
  /** 2-Stage Attack Roll (default true for Players): resolves d20 Hit Roll first, holding HP until Damage Roll! */
  twoStage: z.boolean().optional(),
});

export type ResolveAttackInput = z.input<typeof resolveAttackSchema>;

export interface ResolveAttackActionData {
  attackerName: string;
  targetName: string;
  weaponName: string | null;
  resolution: CombatAttackResolution;
  targetHpBefore: number;
  targetHpAfter: number;
  targetHpMax: number;
  concentrationCheckDc: number | null;
  instantDeath: boolean;
  appliedCondition: string | null;
  targetConditions: string[];
  /** Present on Stage-1 HIT/CRIT when awaiting DM damage approval or player's 🎲 Lempar Damage click! */
  pendingDamage?: PendingDamageRoll | null;
  ammoUsed?: {
    kind: AmmunitionKind;
    label: string;
    shortLabel: string;
    remaining: number;
  } | null;
  summary: string;
}

export async function resolveAttackAction(
  input: ResolveAttackInput,
): Promise<CombatActionResult<ResolveAttackActionData>> {
  const parsed = resolveAttackSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data serangan tidak valid.",
    };
  }
  const d = parsed.data;
  if (d.attackerCombatantId === d.targetCombatantId) {
    return { ok: false, error: "Target tidak boleh sama dengan penyerang." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const [encRes, combRes] = await Promise.all([
    supabase
      .from("encounters")
      .select("*")
      .eq("id", d.encounterId)
      .maybeSingle(),
    supabase
      .from("encounter_combatants")
      .select("*")
      .eq("encounter_id", d.encounterId),
  ]);

  const encounter = encRes.data;
  if (!encounter) {
    return { ok: false, error: "Encounter tidak ditemukan atau akses ditolak." };
  }

  const combatants = combRes.data ?? [];
  const attacker = combatants.find((c) => c.id === d.attackerCombatantId);
  const target = combatants.find((c) => c.id === d.targetCombatantId);
  if (!attacker || !target) {
    return { ok: false, error: "Penyerang atau target tidak ditemukan." };
  }

  // Verify role: DM may act for any combatant; Player may act ONLY for their own character on ACTIVE TURN
  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", encounter.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return { ok: false, error: "Kamu bukan anggota campaign ini." };
  }

  const admin = createAdminSupabaseClient();
  const isDm = membership.role === "dm";
  let effectiveAttackBonus = d.attackBonus;
  let effectiveDamageDice = d.damageDice.trim() || "1d4";
  let effectiveWeaponName: string | null = d.weaponName || null;
  let isMeleeAttack = !d.isRanged;

  let effectiveWeaponDamageType: string | null = d.damageType ?? null;
  if (!isDm) {
    if (encounter.status !== "active") {
      return {
        ok: false,
        error: "Serangan pemain hanya dapat dilakukan saat pertarungan aktif.",
      };
    }
    const incap = getIncapacitatingCondition(attacker.conditions);
    if (incap) {
      return {
        ok: false,
        error: `Tidak bisa beraksi karena sedang ${incap}!`,
      };
    }
    if (d.isReaction) {
      if (attacker.reaction_used) {
        return {
          ok: false,
          error: "Reaction ronde ini sudah terpakai! Tunggu giliran berikutnya.",
        };
      }
      // Verify server-side OA window so forged client `isReaction: true` cannot make free off-turn attacks!
      const oaWindow = readEncounterOaWindow(encounter.description);
      const validOa =
        oaWindow !== null &&
        oaWindow.exp > Date.now() &&
        oaWindow.moverId === target.id &&
        oaWindow.reactorIds.includes(attacker.id);
      if (!validOa) {
        return {
          ok: false,
          error:
            "Tidak ada Opportunity Attack yang aktif untuk target ini (atau jendela waktu telah berakhir).",
        };
      }
    } else {
      if (attacker.action_used) {
        return {
          ok: false,
          error: "Aksi giliranmu sudah terpakai! Tunggu giliran berikutnya.",
        };
      }
      // Always fetch FULL combatants list via admin so hidden monsters never cause off-by-one turn rejection!
      const { data: fullCombs } = await admin
        .from("encounter_combatants")
        .select("*")
        .eq("encounter_id", d.encounterId);
      const sorted = sortCombatantsByInitiative(
        (fullCombs ?? combatants).map(rowToCombatantState),
      );
      const activeTurn =
        sorted[Math.min(encounter.active_turn_index, Math.max(0, sorted.length - 1))];
      if (!activeTurn || activeTurn.id !== attacker.id) {
        return {
          ok: false,
          error: "Kamu hanya bisa menyerang saat giliran aktif karaktermu.",
        };
      }
      // Server-side enforcement of DM Attack Approval policy when enabled on the encounter
      if (readEncounterApprovalPolicy(encounter.description)) {
        const grants = readEncounterApprovalGrants(encounter.description);
        const matchIdx = grants.findIndex(
          (g) => g.attackerId === attacker.id && g.targetId === target.id,
        );
        if (matchIdx === -1) {
          return {
            ok: false,
            error:
              "Mode Wajib Izin Serang DM aktif — ajukan serangan ke DM terlebih dahulu!",
          };
        }
        const remainingGrants = grants.filter((_, i) => i !== matchIdx);
        await admin
          .from("encounters")
          .update({
            description: writeEncounterSystemMeta(encounter.description, {
              approvalGrants: remainingGrants,
            }),
          })
          .eq("id", encounter.id);
      }
    }
    if (!attacker.character_id) {
      return {
        ok: false,
        error: "Hanya DM yang dapat mengendalikan monster atau NPC.",
      };
    }
    const [ownedCharRes, abilRes, invRes] = await Promise.all([
      supabase
        .from("characters")
        .select("id, level, class_slug")
        .eq("id", attacker.character_id)
        .eq("owner_id", user.id)
        .maybeSingle(),
      supabase
        .from("character_abilities")
        .select("str, dex")
        .eq("character_id", attacker.character_id)
        .maybeSingle(),
      supabase
        .from("character_inventory")
        .select(
          "id, name, category, equipped, damage_dice, damage_type, weapon_finesse, weapon_ranged, magic_bonus",
        )
        .eq("character_id", attacker.character_id)
        .eq("category", "weapon"),
    ]);

    if (!ownedCharRes.data) {
      return {
        ok: false,
        error: "Kamu hanya dapat menyerang menggunakan karakter milikmu sendiri.",
      };
    }
    if (target.is_hidden) {
      return { ok: false, error: "Target tidak terlihat." };
    }
    const isPvpDuelAttack = isPvpDuelEncounter(encounter);
    if (target.kind !== "monster" && !isPvpDuelAttack) {
      return {
        ok: false,
        error:
          "Anti Friendly-Fire: pemain tidak dapat menyerang sesama anggota party atau sekutu.",
      };
    }
    if (target.id === attacker.id) {
      return {
        ok: false,
        error: "Tidak dapat menyerang diri sendiri.",
      };
    }

    // Server-authoritative weapon & stat calculation (anti-cheat: ignores client-forged bonus/dice!)
    const weapons = (invRes.data ?? []).filter(
      (w) => Boolean(w.damage_dice && w.damage_dice.trim().length > 0),
    );
    const chosenWeapon =
      (d.inventoryItemId
        ? weapons.find((w) => w.id === d.inventoryItemId)
        : null) ??
      weapons.find((w) => w.equipped) ??
      weapons[0] ??
      null;

    const computedAttack = computeAuthoritativePlayerAttack({
      level: ownedCharRes.data.level,
      classSlug: ownedCharRes.data.class_slug,
      abilities: {
        str: abilRes.data?.str ?? 10,
        dex: abilRes.data?.dex ?? 10,
      },
      weapon: chosenWeapon
        ? {
            name: chosenWeapon.name,
            damageDice: chosenWeapon.damage_dice!,
            damageType: chosenWeapon.damage_type ?? "slashing",
            finesse: chosenWeapon.weapon_finesse,
            ranged: chosenWeapon.weapon_ranged,
            magicBonus: chosenWeapon.magic_bonus,
          }
        : null,
    });

    effectiveAttackBonus = computedAttack.attackBonus;
    effectiveDamageDice = computedAttack.damageDice;
    effectiveWeaponName = computedAttack.weaponName;
    isMeleeAttack = !chosenWeapon?.weapon_ranged;
    effectiveWeaponDamageType = chosenWeapon?.damage_type ?? "bludgeoning";
    if (d.isReaction && !isMeleeAttack) {
      return {
        ok: false,
        error: "Opportunity Attack hanya dapat dilakukan menggunakan senjata Melee!",
      };
    }
  }

  // Server-side Attack Range validation (1 sq = 10 ft) for Players BEFORE ammo/action deduction!
  // Exempt server-verified Opportunity Attacks (`d.isReaction === true`) because the retreating target already moved out of 1 sq.
  if (!isDm && !d.isReaction) {
    const weaponRangeSpec = inspectWeaponForDmRequest({
      weaponName: effectiveWeaponName ?? "Serangan",
      isRanged: !isMeleeAttack,
    });
    const rangeCheck = evaluateTargetOptionRange({
      attackerX: attacker.token_x,
      attackerY: attacker.token_y,
      targetX: target.token_x,
      targetY: target.token_y,
      isDm: false,
      spec: weaponRangeSpec,
    });
    if (rangeCheck.disabled) {
      return {
        ok: false,
        error: `Target terlalu jauh (di luar jangkauan ${weaponRangeSpec.maxSq} sq).`,
      };
    }
  }

  if (!isDm) {
    if (d.isReaction) {
      // Atomic conditional lock on reaction_used = false (Opportunity Attack!)
      const { data: reactionClaimed } = await admin
        .from("encounter_combatants")
        .update({ reaction_used: true })
        .eq("id", attacker.id)
        .eq("reaction_used", false)
        .select("id")
        .maybeSingle();

      if (!reactionClaimed) {
        return {
          ok: false,
          error: "Reaction ronde ini sudah terpakai! Tunggu giliran berikutnya.",
        };
      }
    } else {
      // Atomic conditional lock on action_used = false -> blocks rapid double-click multi-attack exploit!
      const { data: actionClaimed } = await admin
        .from("encounter_combatants")
        .update({ action_used: true })
        .eq("id", attacker.id)
        .eq("action_used", false)
        .select("id")
        .maybeSingle();

      if (!actionClaimed) {
        return {
          ok: false,
          error: "Aksi giliranmu sudah terpakai! Tunggu giliran berikutnya.",
        };
      }
    }
  }

  // Official D&D 5e Ammunition Check & Auto-Deduction for PC Bow / Crossbow attacks (after range & atomic action lock!)
  let ammoUsedInfo: {
    kind: AmmunitionKind;
    label: string;
    shortLabel: string;
    remaining: number;
  } | null = null;

  const requiredAmmo =
    attacker.kind === "pc" && attacker.character_id && effectiveWeaponName
      ? getRequiredAmmunitionForWeapon(effectiveWeaponName)
      : null;

  if (requiredAmmo && attacker.character_id) {
    const { data: invAmmoRows } = await admin
      .from("character_inventory")
      .select("id, name, quantity")
      .eq("character_id", attacker.character_id);

    const rows = invAmmoRows ?? [];
    const totalAmmo = countCharacterAmmunition(rows, requiredAmmo.kind);
    if (totalAmmo <= 0) {
      // Release action lock if out of ammo
      if (!isDm) {
        await admin
          .from("encounter_combatants")
          .update(d.isReaction ? { reaction_used: false } : { action_used: false })
          .eq("id", attacker.id);
      }
      return {
        ok: false,
        error: "Amunisi habis! Ganti senjata atau isi ulang amunisi.",
      };
    }

    const matchingStack = rows.find(
      (item) =>
        matchesAmmunitionItemName(item.name, requiredAmmo.kind) &&
        item.quantity > 0,
    );
    if (matchingStack) {
      await admin
        .from("character_inventory")
        .update({ quantity: Math.max(0, matchingStack.quantity - 1) })
        .eq("id", matchingStack.id);
      ammoUsedInfo = {
        kind: requiredAmmo.kind,
        label: requiredAmmo.label,
        shortLabel: requiredAmmo.shortLabel,
        remaining: Math.max(0, totalAmmo - 1),
      };
    }
  }

  // Official 5e Ranged Attack in Melee Disadvantage: check adjacent living enemy within 1 sq BEFORE Adv/Dis cancellation!
  let hasAdjacentHostile = false;
  if (!isMeleeAttack && attacker.kind === "pc" && attacker.token_x !== null && attacker.token_y !== null) {
    const atkCell = percentToGridCell(Number(attacker.token_x), Number(attacker.token_y));
    hasAdjacentHostile = combatants.some((c) => {
      if (c.kind !== "monster" || c.hp_current <= 0 || c.token_x === null || c.token_y === null) {
        return false;
      }
      return chebyshevGridDistance(atkCell, percentToGridCell(Number(c.token_x), Number(c.token_y))) <= 1;
    });
  }

  // Apply official D&D 5e mechanical condition Advantage / Disadvantage / Melee Auto-Crit vs Paralyzed!
  const condMods = computeConditionAttackModifiers({
    baseMode: d.mode,
    attackerConditions: attacker.conditions,
    targetConditions: target.conditions,
    isMelee: isMeleeAttack,
    hasAdjacentHostile,
  });
  const finalAttackMode = condMods.effectiveMode;

  const useTwoStageHit = !isDm && (d.twoStage ?? true);
  let resolution: CombatAttackResolution;
  const consumedClassFeatureTags: string[] = [];
  try {
    resolution = resolveCombatAttack({
      attackBonus: effectiveAttackBonus,
      targetAc: target.armor_class,
      damageDice: effectiveDamageDice,
      mode: finalAttackMode,
      autoCritOnHit: condMods.autoCritOnHit,
    });
    // Secret server-side bad-luck protection for PCs (zero UI exposure!)
    if (attacker.kind === "pc") {
      resolution = applySecretPityToAttack({
        combatantId: attacker.id,
        resolution,
        attackBonus: effectiveAttackBonus,
        targetAc: target.armor_class,
        damageDice: effectiveDamageDice,
        autoCritOnHit: condMods.autoCritOnHit,
      });
    }
    // Auto-roll Bless (+1d4) on Attack Roll when attacker has Bless buff!
    const blessAtk = rollBlessAttackBonus(attacker.conditions);
    if (blessAtk.applied) {
      const nextTotal = resolution.attackTotal + blessAtk.bonus;
      const nextIsHit = resolution.isFumble
        ? false
        : resolution.isCrit || nextTotal >= resolution.targetAc;
      const becameCrit =
        resolution.isCrit || (nextIsHit && !resolution.isHit && Boolean(condMods.autoCritOnHit));
      let nextDamageTotal = resolution.damageTotal;
      let nextDamageBreakdown = resolution.damageBreakdown;
      if (nextIsHit && !resolution.isHit) {
        try {
          const dmgFormula = buildCritDoubledDamageFormula(effectiveDamageDice, becameCrit);
          const dmgRoll = roll(dmgFormula);
          nextDamageTotal = Math.max(1, dmgRoll.total);
          nextDamageBreakdown = `${dmgFormula}(${dmgRoll.total})`;
        } catch {
          nextDamageTotal = 1;
          nextDamageBreakdown = "1";
        }
      }
      resolution = {
        ...resolution,
        attackTotal: nextTotal,
        isHit: nextIsHit,
        isCrit: becameCrit,
        outcome: becameCrit
          ? "critical_hit"
          : resolution.isFumble
            ? "critical_miss"
            : nextIsHit
              ? "hit"
              : "miss",
        damageTotal: nextIsHit ? nextDamageTotal : 0,
        damageBreakdown: nextIsHit ? nextDamageBreakdown : null,
        blessBonus: blessAtk.bonus,
        attackBreakdown: formatAttackRollWithBlessBreakdown({
          naturalD20: resolution.naturalD20,
          attackBonus: resolution.attackBonus,
          bless: blessAtk,
          total: nextTotal,
        }),
      };
    }
    // Auto-roll Bonus Damage from active buffs ONLY for 1-stage attacks (2-stage rolls & consumes them in Stage 2!)
    if (!useTwoStageHit && resolution.isHit && attacker.kind === "pc") {
      const autoBonus = collectAutoBonusDamageParts({
        attackerConditions: attacker.conditions,
        targetConditions: target.conditions,
        isMelee: isMeleeAttack,
        isCrit: resolution.isCrit,
        attackerId: attacker.id,
        targetNotes: target.notes,
      });
      for (const part of autoBonus.bonusDamageParts) {
        try {
          const isFlat = /^\d+$/.test(part.dice.trim());
          const bonusVal = isFlat
            ? Number.parseInt(part.dice.trim(), 10)
            : Math.max(1, roll(part.dice).total);
          const partLabel = isFlat
            ? `${part.label} +${bonusVal}`
            : `${part.label} ${part.dice}(${bonusVal})`;
          resolution = {
            ...resolution,
            damageTotal: resolution.damageTotal + bonusVal,
            damageBreakdown: `${resolution.damageBreakdown ?? ""} + ${partLabel}`,
          };
          if (part.consumeCondition) {
            consumedClassFeatureTags.push(part.consumeCondition);
          }
        } catch {
          // Ignore malformed bonus die
        }
      }
    }

    // Mechanical Barbarian Rage Resistance: halve physical (bludgeoning/piercing/slashing) damage ONLY!
    if (
      !useTwoStageHit &&
      resolution.isHit &&
      resolution.damageTotal > 1 &&
      (target.conditions ?? []).some((c) => /^rage/i.test(c.trim()))
    ) {
      const dmgTypeLower = (effectiveWeaponDamageType ?? "slashing").toLowerCase();
      const isPhysical =
        dmgTypeLower === "bludgeoning" ||
        dmgTypeLower === "piercing" ||
        dmgTypeLower === "slashing";
      if (isPhysical) {
        const halved = Math.max(1, Math.floor(resolution.damageTotal / 2));
        resolution = {
          ...resolution,
          damageTotal: halved,
          damageBreakdown: `(${resolution.damageBreakdown}) ÷ 2 (Rage Resistensi)`,
        };
      }
    }
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Rumus dadu damage tidak valid: ${err.message}`
          : "Rumus dadu damage tidak valid (cth. 1d8+3).",
    };
  }

  // ── 2-STAGE ATTACK ROLL (STAGE 1: HIT d20 ONLY for Player Hits — HP untouched until Damage Roll!) ──
  if (useTwoStageHit && resolution.isHit) {
    // Consume Guiding Bolt & Dibantu (Advantage) upon Hit resolution
    let nextTargetCondsHit = Array.isArray(target.conditions)
      ? [...target.conditions]
      : [];
    if (condMods.consumeGuidingBolt) {
      nextTargetCondsHit = nextTargetCondsHit.filter(
        (c) => c.trim().toLowerCase() !== "guiding bolt",
      );
      await admin
        .from("encounter_combatants")
        .update({ conditions: nextTargetCondsHit })
        .eq("id", target.id);
    }
    if (condMods.consumeHelped) {
      const nextAtkConds = (attacker.conditions ?? []).filter(
        (c) =>
          c !== HELPED_CONDITION_LABEL && c.trim().toLowerCase() !== "helped",
      );
      await admin
        .from("encounter_combatants")
        .update({ conditions: nextAtkConds })
        .eq("id", attacker.id);
    }

    const recommendedDamageDice = buildCritDoubledDamageFormula(
      effectiveDamageDice,
      resolution.isCrit,
    );
    const damageTypeLabel = effectiveWeaponDamageType ?? "slashing";
    const { bonusTags, bonusDamageParts } = collectAutoBonusDamageParts({
      attackerConditions: attacker.conditions,
      targetConditions: target.conditions,
      isMelee: isMeleeAttack,
      isCrit: resolution.isCrit,
      attackerId: attacker.id,
      targetNotes: target.notes,
    });

    const { data: freshEnc } = await admin
      .from("encounters")
      .select("description")
      .eq("id", encounter.id)
      .maybeSingle();
    const currentDesc = freshEnc?.description ?? encounter.description;
    const needsDmDamageApproval = readEncounterApprovalPolicy(currentDesc);

    const pendingDamage: PendingDamageRoll = {
      pendingId: `dmg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      campaignId: encounter.campaign_id,
      encounterId: encounter.id,
      requesterUserId: user.id,
      attackerId: attacker.id,
      attackerCharId: attacker.character_id,
      attackerName: attacker.name,
      targetId: target.id,
      targetName: target.name,
      sourceKind: "weapon",
      sourceName: effectiveWeaponName ?? "Serangan Melee",
      hitNaturalD20: resolution.naturalD20,
      hitBonus: resolution.attackBonus,
      hitTotal: resolution.attackTotal,
      blessBonus: resolution.blessBonus,
      hitBreakdown: resolution.attackBreakdown ?? null,
      targetAc: resolution.targetAc,
      isCrit: resolution.isCrit,
      recommendedDamageDice,
      damageType: damageTypeLabel,
      bonusTags,
      bonusDamageParts,
      approved: !needsDmDamageApproval,
      approvedDamageDice: recommendedDamageDice,
      damageMultiplier: 1,
      isMelee: isMeleeAttack,
      isReaction: Boolean(d.isReaction),
      createdAt: Date.now(),
      attackResultDismissed: !needsDmDamageApproval,
      exp: Date.now() + 5 * 60_000,
    };

    const existingPending = readEncounterPendingDamageRolls(currentDesc);
    await admin
      .from("encounters")
      .update({
        description: writeEncounterSystemMeta(currentDesc, {
          pendingDamageRolls: [...existingPending, pendingDamage],
        }),
      })
      .eq("id", encounter.id);

    const hitTag = resolution.attackBreakdown
      ? `[Hit: ${resolution.attackBreakdown} vs AC ${resolution.targetAc}]`
      : formatTwoStageCombatLog({
          hitNaturalD20: resolution.naturalD20,
          hitBonus: resolution.attackBonus,
          hitTotal: resolution.attackTotal,
          targetAc: resolution.targetAc,
        });
    const hitSummary = `${attacker.name} (${pendingDamage.sourceName}) → ${target.name}: ${
      resolution.isCrit ? "CRITICAL HIT!" : "KENA!"
    } ${hitTag} — ${
      needsDmDamageApproval
        ? "Menunggu DM izinkan Roll Damage"
        : `Siap Lempar Damage (${recommendedDamageDice})`
    }`;

    await broadcastCampaignEventServer(
      encounter.campaign_id,
      "combat",
      "attack_hit_rolled",
      {
        encounterId: encounter.id,
        attackerName: attacker.name,
        targetName: target.name,
        sourceName: pendingDamage.sourceName,
        isCrit: resolution.isCrit,
        summary: hitSummary,
      },
    );

    await broadcastCampaignEventServer(
      encounter.campaign_id,
      "combat",
      needsDmDamageApproval ? "damage_approval_requested" : "damage_roll_approved",
      {
        pendingDamage,
        targetUserId: user.id,
      },
    );

    return {
      ok: true,
      data: {
        attackerName: attacker.name,
        targetName: target.name,
        weaponName: effectiveWeaponName ?? null,
        resolution: {
          ...resolution,
          damageTotal: 0,
          damageBreakdown: null,
          damageFormula: recommendedDamageDice,
        },
        targetHpBefore: target.hp_current,
        targetHpAfter: target.hp_current,
        targetHpMax: target.hp_max,
        concentrationCheckDc: null,
        instantDeath: false,
        appliedCondition: null,
        targetConditions: nextTargetCondsHit,
        pendingDamage,
        ammoUsed: ammoUsedInfo,
        summary: hitSummary,
      },
    };
  }

  // Strictly after server-side role & active-turn verification, apply authoritative HP update + condition + activity_log
  let targetHpAfter = target.hp_current;
  let targetHpTempAfter = target.hp_temp;
  let targetIsConcentrating = target.is_concentrating;
  let targetDeathSuccesses = target.death_save_successes;
  let targetDeathFailures = target.death_save_failures;
  let concentrationCheckDc: number | null = null;
  let instantDeath = false;
  let appliedCondition: string | null = null;
  let targetConditions: string[] = Array.isArray(target.conditions)
    ? [...target.conditions]
    : [];

  // Consume Guiding Bolt on target & Dibantu (Advantage) on attacker once the attack has been made
  if (condMods.consumeGuidingBolt) {
    targetConditions = targetConditions.filter(
      (c) => c.trim().toLowerCase() !== "guiding bolt",
    );
    await admin
      .from("encounter_combatants")
      .update({ conditions: targetConditions })
      .eq("id", target.id);
  }
  // Combine consumption of one-shot class features (Sneak Attack / Divine Smite) & Helped into ONE atomic update!
  if (condMods.consumeHelped || consumedClassFeatureTags.length > 0) {
    const nextAttackerConds = (attacker.conditions ?? []).filter(
      (c) =>
        (!condMods.consumeHelped ||
          (c !== HELPED_CONDITION_LABEL && c.trim().toLowerCase() !== "helped")) &&
        !consumedClassFeatureTags.includes(c),
    );
    await admin
      .from("encounter_combatants")
      .update({ conditions: nextAttackerConds })
      .eq("id", attacker.id);
    await broadcastCampaignEventServer(
      encounter.campaign_id,
      "combat",
      "fields_updated",
      {
        combatantId: attacker.id,
        encounterId: encounter.id,
        patch: { conditions: nextAttackerConds },
      },
    );
  }

  if (isDm && resolution.isHit && d.onHitCondition) {
    appliedCondition = d.onHitCondition;
    if (!targetConditions.includes(appliedCondition)) {
      targetConditions = [...targetConditions, appliedCondition];
    }
  }

  if (resolution.isHit && (resolution.damageTotal > 0 || appliedCondition)) {
    const computed =
      resolution.damageTotal > 0
        ? applyCombatantHpDelta(
            rowToCombatantState(target),
            -resolution.damageTotal,
            { isCriticalHit: resolution.isCrit },
          )
        : {
            hpCurrent: target.hp_current,
            hpTemp: target.hp_temp,
            isConcentrating: target.is_concentrating,
            deathSaveSuccesses: target.death_save_successes,
            deathSaveFailures: target.death_save_failures,
            concentrationCheckDc: null,
            instantDeath: false,
          };

    targetHpAfter = computed.hpCurrent;
    targetHpTempAfter = computed.hpTemp;
    targetIsConcentrating = computed.isConcentrating;
    targetDeathSuccesses = computed.deathSaveSuccesses;
    targetDeathFailures = computed.deathSaveFailures;
    concentrationCheckDc = computed.concentrationCheckDc;
    instantDeath = computed.instantDeath;

    const { error: hpErr } = await admin
      .from("encounter_combatants")
      .update({
        hp_current: computed.hpCurrent,
        hp_temp: computed.hpTemp,
        is_concentrating: computed.isConcentrating,
        death_save_successes: computed.deathSaveSuccesses,
        death_save_failures: computed.deathSaveFailures,
        conditions: targetConditions,
      })
      .eq("id", target.id);
    if (hpErr) {
      return { ok: false, error: hpErr.message };
    }

    if (target.kind === "pc" && target.character_id) {
      await syncPcCombatantToCharacter(target.character_id, {
        hit_points_current: computed.hpCurrent,
        hit_points_temp: computed.hpTemp,
        death_save_successes: computed.deathSaveSuccesses,
        death_save_failures: computed.deathSaveFailures,
        ...(appliedCondition ? { active_conditions: targetConditions } : {}),
      });
    }

    // If a concentrating target dropped to 0 HP, break and clear their Concentration spell effects
    if (target.is_concentrating && computed.hpCurrent <= 0) {
      await clearConcentrationEffectsForCaster(
        admin,
        encounter.campaign_id,
        encounter.id,
        target.id,
      );
    }

    // PvP / Duel 1v1 Non-Lethal Sparring Victory when target hits 0 HP!
    if (computed.hpCurrent <= 0 && isPvpDuelEncounter(encounter)) {
      await checkAndFinalizePvpDuelIfFallen({
        admin,
        encounter,
        fallenCombatantId: target.id,
        attackerCombatantId: attacker.id,
        actorUserId: user.id,
      });
    }
  }

  // Mark DM attacker's Action used (also triggers Realtime refresh for all clients even on Miss!)
  if (isDm) {
    await admin
      .from("encounter_combatants")
      .update({ action_used: true })
      .eq("id", attacker.id);
  }

  const weaponPart = effectiveWeaponName ? ` (${effectiveWeaponName})` : "";
  const twoDiceLog = formatTwoStageCombatLog({
    hitNaturalD20: resolution.naturalD20,
    hitBonus: resolution.attackBonus,
    hitTotal: resolution.attackTotal,
    targetAc: resolution.targetAc,
    damageBreakdown: resolution.isHit ? resolution.damageBreakdown : null,
    damageTotal: resolution.isHit ? resolution.damageTotal : null,
    damageType: effectiveWeaponDamageType,
  });
  const conditionSuffix = appliedCondition ? ` + ${appliedCondition}` : "";
  const outcomeTag =
    resolution.outcome === "critical_hit"
      ? `CRITICAL HIT! -${resolution.damageTotal} HP${conditionSuffix}`
      : resolution.outcome === "hit"
        ? `HIT! -${resolution.damageTotal} HP${conditionSuffix}`
        : resolution.outcome === "critical_miss"
          ? "CRITICAL MISS! (Nat 1)"
          : "MISS / DIHINDARI";

  const summary = `${attacker.name}${weaponPart} → ${target.name}: ${outcomeTag} ${twoDiceLog}`;

  await admin.from("activity_log").insert({
    campaign_id: encounter.campaign_id,
    actor_id: user.id,
    verb: "combat.attack",
    entity_type: "encounter",
    entity_id: encounter.id,
    summary: summary.slice(0, 300),
    visibility: attacker.is_hidden || target.is_hidden ? "dm" : "party",
  });

  // Per-character Combat & Item Usage log (shown on /characters/[id] "Riwayat Aksi & Item" for ALL characters)
  if (attacker.kind === "pc" && attacker.character_id) {
    const encLabel = encounter.name ? ` di ${encounter.name}` : "";
    const charLogs: Database["public"]["Tables"]["activity_log"]["Insert"][] = [];
    if (ammoUsedInfo) {
      charLogs.push({
        campaign_id: encounter.campaign_id,
        actor_id: user.id,
        verb: "character.item_used",
        entity_type: "character",
        entity_id: attacker.character_id,
        summary: `Memakai 1x ${ammoUsedInfo.label} — menyerang ${target.name}${encLabel} (${outcomeTag}, sisa ${ammoUsedInfo.remaining} ${ammoUsedInfo.shortLabel})`.slice(0, 300),
        visibility: "party",
      });
    } else {
      charLogs.push({
        campaign_id: encounter.campaign_id,
        actor_id: user.id,
        verb: "character.combat_attack",
        entity_type: "character",
        entity_id: attacker.character_id,
        summary: `Menyerang ${target.name}${weaponPart}${encLabel} — ${outcomeTag} ${twoDiceLog}`.slice(0, 300),
        visibility: "party",
      });
    }
    await admin.from("activity_log").insert(charLogs);
  }

  await broadcastCampaignEventServer(
    encounter.campaign_id,
    "combat",
    "attack_resolved",
    {
      encounterId: encounter.id,
      attackerId: attacker.id,
      attackerCharId: attacker.character_id,
      attackerKind: attacker.kind,
      attackerName: attacker.name,
      weaponName: effectiveWeaponName ?? "Serangan Melee",
      sourceKind: "weapon",
      targetId: target.id,
      targetCharId: target.character_id,
      targetKind: target.kind,
      targetName: target.name,
      outcome: resolution.outcome,
      isHit: resolution.isHit,
      isCrit: resolution.outcome === "critical_hit",
      damageTotal: resolution.isHit ? resolution.damageTotal : 0,
      summary,
      hpCurrent: targetHpAfter,
      hpTemp: targetHpTempAfter,
      isConcentrating: targetIsConcentrating,
      deathSaveSuccesses: targetDeathSuccesses,
      deathSaveFailures: targetDeathFailures,
      conditions: targetConditions,
      appliedCondition,
      concentrationCheckDc,
      ammoUsed: ammoUsedInfo,
      isReaction: Boolean(d.isReaction),
    },
  );
  // Conditional 🟣 Shield (+5 AC) prompt ONLY when a monster HITS (never on Natural 20 Critical Hit!)
  if (
    resolution.isHit &&
    !resolution.isCrit &&
    attacker.kind === "monster" &&
    target.kind === "pc" &&
    target.character_id &&
    !target.reaction_used &&
    !(target.conditions ?? []).includes("Shield (+5 AC)")
  ) {
    const nextNotesWithShw = writeShieldRefundWindow(target.notes, {
      attackTotal: resolution.attackTotal,
      targetAc: target.armor_class,
      damageTotal: resolution.damageTotal,
      hpBefore: target.hp_current,
      hpTempBefore: target.hp_temp,
      wasConcentrating: target.is_concentrating,
      deathSuccessesBefore: target.death_save_successes,
      deathFailuresBefore: target.death_save_failures,
      isCrit: resolution.isCrit,
      exp: Date.now() + 60_000,
    });
    await admin
      .from("encounter_combatants")
      .update({ notes: nextNotesWithShw })
      .eq("id", target.id);

    await broadcastCampaignEventServer(
      encounter.campaign_id,
      "combat",
      "shield_reaction_prompt",
      {
        encounterId: encounter.id,
        targetCombatantId: target.id,
        attackerName: attacker.name,
        attackTotal: resolution.attackTotal,
        targetAc: target.armor_class,
        damageTaken: resolution.damageTotal,
      },
    );
  }
  if (target.kind === "pc" && target.character_id) {
    await broadcastCampaignEventServer(
      encounter.campaign_id,
      "character",
      "pc_damaged",
      {
        characterId: target.character_id,
        hpCurrent: targetHpAfter,
        hpTemp: targetHpTempAfter,
        ...(appliedCondition ? { activeConditions: targetConditions } : {}),
      },
    );

    if (appliedCondition) {
      const { data: charRow } = await admin
        .from("characters")
        .select("owner_id, name")
        .eq("id", target.character_id)
        .maybeSingle();

      if (charRow?.owner_id) {
        await broadcastCampaignEventServer(
          encounter.campaign_id,
          "character",
          "condition_applied",
          {
            targetUserId: charRow.owner_id,
            characterId: target.character_id,
            characterName: charRow.name ?? target.name,
            attackerName: attacker.name,
            condition: appliedCondition,
            summary: getConditionSummary(appliedCondition, "id"),
          },
        );
      }
    }
  }

  return {
    ok: true,
    data: {
      attackerName: attacker.name,
      targetName: target.name,
      weaponName: effectiveWeaponName,
      resolution,
      targetHpBefore: target.hp_current,
      targetHpAfter,
      targetHpMax: target.hp_max,
      concentrationCheckDc,
      instantDeath,
      appliedCondition,
      targetConditions,
      ammoUsed: ammoUsedInfo,
      summary,
    },
  };
}

const distributeRewardsSchema = z.object({
  encounterId: z.string().uuid(),
  characterIds: z.array(z.string().uuid()).max(20),
  totalXp: z.number().int().min(0).max(500000).default(0),
  totalGp: z.number().int().min(0).max(1000000).default(0),
  totalSp: z.number().int().min(0).max(1000000).default(0),
  totalCp: z.number().int().min(0).max(1000000).default(0),
  completeEncounter: z.boolean().default(true),
  lootItems: z
    .array(
      z.object({
        characterId: z.string().uuid(),
        name: z.string().trim().min(1).max(140),
        category: z
          .enum([
            "weapon",
            "armor",
            "shield",
            "gear",
            "tool",
            "consumable",
            "magic",
            "treasure",
            "custom",
          ])
          .default("treasure"),
        rarity: z
          .enum([
            "common",
            "uncommon",
            "rare",
            "very_rare",
            "legendary",
            "artifact",
          ])
          .default("common"),
        quantity: z.number().int().min(1).max(999).default(1),
        description: z.string().trim().max(1000).optional().default(""),
      }),
    )
    .max(30)
    .default([]),
  bossVictory: z.custom<BossVictoryPayload>().optional(),
});

export interface CombatRewardsResultData {
  recipientCount: number;
  xpEach: number;
  copperEach: number;
  lootCount: number;
}

/**
 * DM-only atomic post-combat reward distribution:
 * Splits XP & Coins evenly among selected campaign characters, assigns optional loot items,
 * marks the encounter completed, logs party activity, and broadcasts realtime updates.
 */
export async function distributeCombatRewardsAction(
  input: z.infer<typeof distributeRewardsSchema>,
): Promise<CombatActionResult<CombatRewardsResultData>> {
  const parsed = distributeRewardsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data hadiah combat tidak valid.",
    };
  }

  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const { data, error } = await supabase.rpc("distribute_combat_rewards", {
    p_encounter_id: d.encounterId,
    p_character_ids: d.characterIds,
    p_total_xp: d.totalXp,
    p_total_gp: d.totalGp,
    p_total_sp: d.totalSp,
    p_total_cp: d.totalCp,
    p_loot_items: d.lootItems as unknown as NonNullable<Json>,
    p_complete_encounter: d.completeEncounter,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const raw = (data ?? {}) as {
    campaign_id?: string;
    recipient_count?: number;
    xp_each?: number;
    copper_each?: number;
    loot_count?: number;
  };

  const recipientCount = raw.recipient_count ?? 0;
  const xpEach = raw.xp_each ?? 0;
  const copperEach = raw.copper_each ?? 0;
  const lootCount = raw.loot_count ?? 0;

  if (raw.campaign_id) {
    const parts: string[] = [];
    if (d.totalXp > 0 && recipientCount > 0) {
      parts.push(`${d.totalXp} XP (+${xpEach} XP/pemain)`);
    }
    const coinBits: string[] = [];
    if (d.totalGp > 0) coinBits.push(`${d.totalGp} GP`);
    if (d.totalSp > 0) coinBits.push(`${d.totalSp} SP`);
    if (d.totalCp > 0) coinBits.push(`${d.totalCp} CP`);
    if (coinBits.length > 0) {
      parts.push(coinBits.join(" "));
    }
    if (lootCount > 0) {
      parts.push(`${lootCount} item loot`);
    }

    const summary =
      parts.length > 0
        ? `Hadiah Pertarungan dibagikan ke ${recipientCount} karakter: ${parts.join(" · ")}.`
        : "Pertarungan diselesaikan oleh DM.";

    const admin = createAdminSupabaseClient();
    await admin.from("activity_log").insert({
      campaign_id: raw.campaign_id,
      actor_id: user.id,
      verb: "combat.rewards",
      entity_type: "encounter",
      entity_id: d.encounterId,
      summary: summary.slice(0, 300),
      visibility: "party",
    });

    await broadcastCampaignEventServer(raw.campaign_id, "combat", "rewards");
    await broadcastCampaignEventServer(raw.campaign_id, "character", "rewards");

    if (d.bossVictory) {
      const victoryPayload: BossVictoryPayload = {
        ...d.bossVictory,
        campaignId: raw.campaign_id,
        xpEach,
        copperEach,
      };
      // Persist authoritative loot pool on encounter.description so claimBossVictoryLootAction
      // validates item stats, MVP exclusivity, and single-claim idempotency server-side!
      const { data: lootEnc } = await admin
        .from("encounters")
        .select("description")
        .eq("id", d.encounterId)
        .maybeSingle();
      const nextDescWithLoot = writeEncounterSystemMeta(lootEnc?.description, {
        bossLootPool: {
          victoryId: victoryPayload.victoryId,
          mvpCharacterId: victoryPayload.mvpCharacterId ?? null,
          items: (victoryPayload.lootPool ?? []).map((it) => ({
            id: it.lootId,
            name: it.name,
            category: it.category,
            rarity: it.rarity,
            quantity: it.quantity,
            weight: it.weight,
            damageDice: it.damageDice ?? null,
            damageType: it.damageType ?? null,
            armorClassBase: it.armorClassBase ?? null,
            magicBonus: it.magicBonus ?? 0,
            description: it.description ?? "",
            mvpOnly: Boolean(it.mvpOnly),
          })),
          claimedIds: [],
        },
      });
      await admin
        .from("encounters")
        .update({ description: nextDescWithLoot })
        .eq("id", d.encounterId);

      await broadcastCampaignEventServer(
        raw.campaign_id,
        "combat",
        "boss_victory",
        { victory: victoryPayload },
      );
    }
  }

  return {
    ok: true,
    data: {
      recipientCount,
      xpEach,
      copperEach,
      lootCount,
    },
  };
}

// =============================================================================
// DM Attack Approval Workflow (Broadcast-Only, <50ms, Toggleable by DM)
// =============================================================================

const attackApprovalPolicySchema = z.object({
  campaignId: z.string().uuid(),
  encounterId: z.string().uuid(),
  requireApproval: z.boolean(),
});

export async function setCombatAttackApprovalModeAction(
  input: z.infer<typeof attackApprovalPolicySchema>,
): Promise<CombatActionResult<{ requireApproval: boolean }>> {
  const parsed = attackApprovalPolicySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Pengaturan izin serang tidak valid." };
  }
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", parsed.data.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (membership?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat mengubah mode izin serang." };
  }

  // Persist DM Attack Approval policy into encounters.description so refresh/late-join & server actions stay in sync!
  const admin = createAdminSupabaseClient();
  const { data: encRow } = await admin
    .from("encounters")
    .select("id, description")
    .eq("id", parsed.data.encounterId)
    .eq("campaign_id", parsed.data.campaignId)
    .maybeSingle();
  if (encRow) {
    await admin
      .from("encounters")
      .update({
        description: writeEncounterSystemMeta(encRow.description, {
          requireApproval: parsed.data.requireApproval,
        }),
      })
      .eq("id", encRow.id);
  }

  await broadcastCampaignEventServer(
    parsed.data.campaignId,
    "combat",
    "attack_policy",
    {
      encounterId: parsed.data.encounterId,
      requireApproval: parsed.data.requireApproval,
    },
  );
  return { ok: true, data: { requireApproval: parsed.data.requireApproval } };
}

const requestPlayerAttackSchema = z.object({
  campaignId: z.string().uuid(),
  encounterId: z.string().uuid(),
  attackerCombatantId: z.string().uuid(),
  targetCombatantId: z.string().uuid(),
  weaponName: z.string().trim().min(1).max(120),
  inventoryItemId: z.string().uuid().nullable().optional(),
  spellId: z.string().trim().max(100).nullable().optional(),
  isReaction: z.boolean().optional(),
});

export async function requestPlayerAttackApprovalAction(
  input: z.infer<typeof requestPlayerAttackSchema>,
): Promise<CombatActionResult<{ requestId: string }>> {
  const parsed = requestPlayerAttackSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Permintaan serangan tidak valid." };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [encRes, combatantsRes] = await Promise.all([
    admin
      .from("encounters")
      .select("id, campaign_id, status, active_turn_index")
      .eq("id", d.encounterId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("encounter_id", d.encounterId),
  ]);

  const enc = encRes.data;
  if (!enc || enc.status !== "active") {
    return { ok: false, error: "Pertarungan belum dimulai oleh DM." };
  }

  const ordered = sortCombatantsByInitiative(
    (combatantsRes.data ?? []).map((c) => ({
      ...c,
      dexTiebreaker: c.dex_tiebreaker,
    })),
  );
  const activeTurn =
    ordered[Math.min(enc.active_turn_index, Math.max(0, ordered.length - 1))];
  const attacker = ordered.find((c) => c.id === d.attackerCombatantId);
  const target = ordered.find((c) => c.id === d.targetCombatantId);

  if (!attacker || !target) {
    return { ok: false, error: "Penyerang atau target tidak ditemukan." };
  }
  if (d.isReaction) {
    if (attacker.reaction_used) {
      return { ok: false, error: "Reaction pada ronde ini sudah terpakai." };
    }
  } else {
    if (!activeTurn || activeTurn.id !== attacker.id) {
      return { ok: false, error: "Tunggu giliranmu sebelum mengajukan serangan." };
    }
    if (attacker.action_used && !d.spellId) {
      return { ok: false, error: "Action pada giliranmu sudah digunakan." };
    }
  }
  if (!attacker.character_id) {
    return { ok: false, error: "Hanya karakter milikmu yang bisa menyerang." };
  }

  const [charRes, abilRes, weaponRes, spellRes] = await Promise.all([
    admin
      .from("characters")
      .select("owner_id, level, class_slug")
      .eq("id", attacker.character_id)
      .maybeSingle(),
    admin
      .from("character_abilities")
      .select("str, dex")
      .eq("character_id", attacker.character_id)
      .maybeSingle(),
    d.inventoryItemId
      ? admin
          .from("character_inventory")
          .select("name, damage_dice, damage_type, weapon_finesse, weapon_ranged, magic_bonus")
          .eq("id", d.inventoryItemId)
          .eq("character_id", attacker.character_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    d.spellId
      ? admin
          .from("spells")
          .select("id, name, slug, level, range_text, casting_time, description")
          .eq("id", d.spellId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (charRes.data?.owner_id !== user.id) {
    return { ok: false, error: "Kamu tidak memiliki karakter ini." };
  }

  const chosenWeapon = weaponRes.data;
  const chosenSpell = spellRes.data;
  const computedAtk = computeAuthoritativePlayerAttack({
    level: charRes.data.level,
    classSlug: charRes.data.class_slug,
    abilities: {
      str: abilRes.data?.str ?? 10,
      dex: abilRes.data?.dex ?? 10,
    },
    weapon:
      chosenWeapon && chosenWeapon.damage_dice
        ? {
            name: chosenWeapon.name,
            damageDice: chosenWeapon.damage_dice,
            damageType: chosenWeapon.damage_type ?? "slashing",
            finesse: chosenWeapon.weapon_finesse,
            ranged: chosenWeapon.weapon_ranged,
            magicBonus: chosenWeapon.magic_bonus,
          }
        : null,
  });

  const distanceSq =
    attacker.token_x !== null &&
    attacker.token_y !== null &&
    target.token_x !== null &&
    target.token_y !== null
      ? chebyshevGridDistance(
          percentToGridCell(Number(attacker.token_x), Number(attacker.token_y)),
          percentToGridCell(Number(target.token_x), Number(target.token_y)),
        )
      : null;

  let resolvedDamageDice: string;
  let resolvedDamageType: string;
  let resolvedRangeSummary: string;
  let resolvedProperties: string;
  let rangeEval: { status: "in_range" | "long_range" | "out_of_range" | "unknown"; label: string };

  if (chosenSpell) {
    // Fix: Spell requests (e.g. Eldritch Blast 120 ft = 12 sq) MUST use actual spell range, NEVER 1 sq weapon fallback!
    const spellRangeSpec = getSpellRangeSquares(chosenSpell.range_text);
    const spellProfile = classifyCombatSpell({
      name: chosenSpell.name,
      slug: chosenSpell.slug,
      level: chosenSpell.level,
      rangeText: chosenSpell.range_text,
      description: chosenSpell.description,
      casterLevel: charRes.data.level,
    });
    const effectiveMaxSq = spellRangeSpec.maxSq === 0 ? 1 : spellRangeSpec.maxSq;
    resolvedDamageDice =
      spellProfile.diceFormula ??
      (spellProfile.category === "utility" ? "Efek / Debuff" : "1d8");
    resolvedDamageType =
      spellProfile.damageType ??
      (spellProfile.category === "heal" ? "healing" : "spell");
    resolvedRangeSummary =
      spellRangeSpec.maxSq === 0
        ? "Diri Sendiri / Sentuh (1 sq)"
        : `Jarak Spell ${spellRangeSpec.maxSq} sq`;
    resolvedProperties =
      chosenSpell.level === 0 ? "Cantrip" : `Spell Lv ${chosenSpell.level}`;
    rangeEval = evaluateDmRequestRangeBadge(distanceSq, {
      normalSq: effectiveMaxSq,
      maxSq: effectiveMaxSq,
      isThrown: false,
    });
  } else {
    const weaponInspect = inspectWeaponForDmRequest({
      weaponName: chosenWeapon?.name ?? d.weaponName,
      damageDice: computedAtk.damageDice,
      damageType: chosenWeapon?.damage_type ?? null,
      isRanged: chosenWeapon?.weapon_ranged ?? null,
      isFinesse: chosenWeapon?.weapon_finesse ?? null,
    });
    resolvedDamageDice = weaponInspect.damageDice;
    resolvedDamageType = weaponInspect.damageType;
    resolvedRangeSummary = weaponInspect.rangeSummary;
    resolvedProperties = weaponInspect.properties;
    rangeEval = evaluateDmRequestRangeBadge(distanceSq, weaponInspect);
  }

  const attackEffects = evaluateCombatAttackEffects({
    attacker,
    target,
    distanceSq,
    isRanged: chosenWeapon?.weapon_ranged ?? Boolean(chosenSpell),
  });

  const requestId = `atkreq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const createdAtIso = new Date().toISOString();
  const requestPayload: PersistedPendingAttackRequest = {
    requestId,
    campaignId: d.campaignId,
    encounterId: d.encounterId,
    requesterUserId: user.id,
    attackerId: attacker.id,
    attackerName: attacker.name,
    targetId: target.id,
    targetName: target.name,
    weaponName: chosenSpell?.name ?? d.weaponName,
    inventoryItemId: d.inventoryItemId ?? null,
    spellId: d.spellId ?? null,
    isReaction: Boolean(d.isReaction),
    damageDice: resolvedDamageDice,
    damageType: resolvedDamageType,
    rangeSummary: resolvedRangeSummary,
    propertiesText: resolvedProperties,
    distanceSq,
    rangeStatus: rangeEval.status,
    rangeBadgeLabel: rangeEval.label,
    combatEffects: attackEffects.hints,
    recommendedRollMode: attackEffects.recommendedRollMode,
    createdAt: createdAtIso,
    exp: Date.now() + 5 * 60_000,
  };

  // Persist to DB FIRST so DM never loses pending requests when switching tabs / reconnecting!
  const { data: freshEncDesc } = await admin
    .from("encounters")
    .select("description")
    .eq("id", d.encounterId)
    .maybeSingle();
  const existingAtkReqs = readEncounterPendingAttackRequests(freshEncDesc?.description);
  await admin
    .from("encounters")
    .update({
      description: writeEncounterSystemMeta(freshEncDesc?.description, {
        pendingAttackRequests: [
          ...existingAtkReqs.filter((r) => r.requestId !== requestId),
          requestPayload,
        ],
      }),
    })
    .eq("id", d.encounterId);

  await broadcastCampaignEventServer(
    d.campaignId,
    "combat",
    "attack_requested",
    requestPayload as unknown as Record<string, unknown>,
  );

  return { ok: true, data: { requestId } };
}

const respondPlayerAttackSchema = z.object({
  campaignId: z.string().uuid(),
  encounterId: z.string().uuid(),
  requestId: z.string().min(1).max(80),
  decision: z.enum(["approve", "reject"]),
  rollMode: z.enum(["normal", "advantage", "disadvantage"]).default("normal"),
  requesterUserId: z.string().uuid(),
  attackerId: z.string().uuid(),
  attackerName: z.string().trim().min(1).max(120),
  targetId: z.string().uuid(),
  targetName: z.string().trim().min(1).max(120),
  weaponName: z.string().trim().min(1).max(120),
  inventoryItemId: z.string().uuid().nullable().optional(),
  spellId: z.string().trim().max(100).nullable().optional(),
  isReaction: z.boolean().optional(),
});

export async function respondPlayerAttackApprovalAction(
  input: z.infer<typeof respondPlayerAttackSchema>,
): Promise<CombatActionResult<{ decision: "approve" | "reject" }>> {
  const parsed = respondPlayerAttackSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Keputusan izin serang tidak valid." };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", d.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (membership?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat menyetujui serangan." };
  }

  // Remove resolved requestId from DB & persist short-lived server approval grant when approved
  const admin = createAdminSupabaseClient();
  const { data: encRow } = await admin
    .from("encounters")
    .select("id, description")
    .eq("id", d.encounterId)
    .eq("campaign_id", d.campaignId)
    .maybeSingle();
  if (encRow) {
    const remainingAtkReqs = readEncounterPendingAttackRequests(
      encRow.description,
    ).filter((r) => r.requestId !== d.requestId);
    const existingGrants = readEncounterApprovalGrants(encRow.description);
    const nextGrants =
      d.decision === "approve"
        ? [
            ...existingGrants,
            {
              attackerId: d.attackerId,
              targetId: d.targetId,
              exp: Date.now() + 90_000,
            },
          ]
        : existingGrants;
    await admin
      .from("encounters")
      .update({
        description: writeEncounterSystemMeta(encRow.description, {
          pendingAttackRequests: remainingAtkReqs,
          approvalGrants: nextGrants,
        }),
      })
      .eq("id", encRow.id);
  }

  await broadcastCampaignEventServer(
    d.campaignId,
    "combat",
    d.decision === "approve" ? "attack_approved" : "attack_rejected",
    {
      requestId: d.requestId,
      encounterId: d.encounterId,
      targetUserId: d.requesterUserId,
      attackerId: d.attackerId,
      attackerName: d.attackerName,
      targetId: d.targetId,
      targetName: d.targetName,
      weaponName: d.weaponName,
      inventoryItemId: d.inventoryItemId ?? null,
      spellId: d.spellId ?? null,
      isReaction: Boolean(d.isReaction),
      rollMode: d.rollMode,
      summary:
        d.decision === "approve"
          ? `DM mengizinkan ${d.attackerName} menyerang ${d.targetName} (${d.weaponName})!`
          : `DM menolak ajuan serangan ${d.attackerName} ke ${d.targetName}.`,
    },
  );

  return { ok: true, data: { decision: d.decision } };
}

// =============================================================================
// Boss Victory Fair Loot Claim (MVP Rare Exclusive + Shared Loot + STR×15 lb Check)
// =============================================================================

const claimBossVictoryLootSchema = z.object({
  campaignId: z.string().uuid(),
  encounterId: z.string().uuid().optional(),
  characterId: z.string().uuid(),
  victoryId: z.string().min(1).max(80),
  lootId: z.string().min(1).max(80),
  mvpOnly: z.boolean().default(false),
  mvpCharacterId: z.string().uuid().nullable().optional(),
  item: z.object({
    name: z.string().trim().min(1).max(140),
    category: z.enum([
      "weapon",
      "armor",
      "shield",
      "gear",
      "tool",
      "consumable",
      "magic",
      "treasure",
      "custom",
    ]),
    rarity: z.enum([
      "common",
      "uncommon",
      "rare",
      "very_rare",
      "legendary",
      "artifact",
    ]),
    weight: z.number().min(0).max(500).default(1),
    quantity: z.number().int().min(1).max(99).default(1),
    description: z.string().trim().max(1000).optional().default(""),
    damageDice: z.string().trim().max(40).nullable().optional(),
    damageType: z.string().trim().max(40).nullable().optional(),
    armorClassBase: z.number().int().min(1).max(30).nullable().optional(),
    magicBonus: z.number().int().min(0).max(5).optional().default(0),
  }),
});

export interface OverweightInventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  weight: number;
  equipped: boolean;
}

export interface ClaimBossLootResultData {
  claimed: boolean;
  overweight?: boolean;
  capacityLb: number;
  currentWeightLb: number;
  incomingWeightLb: number;
  overByLb: number;
  inventoryItems?: OverweightInventoryItem[];
}

export async function claimBossVictoryLootAction(
  input: z.infer<typeof claimBossVictoryLootSchema>,
): Promise<CombatActionResult<ClaimBossLootResultData>> {
  const parsed = claimBossVictoryLootSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Data klaim loot tidak valid." };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [memberRes, charRes, abilRes, invRes, encsRes] = await Promise.all([
    admin
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", d.campaignId)
      .eq("user_id", user.id)
      .maybeSingle(),
    admin
      .from("characters")
      .select("id, owner_id, campaign_id, name")
      .eq("id", d.characterId)
      .maybeSingle(),
    admin
      .from("character_abilities")
      .select("str")
      .eq("character_id", d.characterId)
      .maybeSingle(),
    admin
      .from("character_inventory")
      .select("id, name, category, quantity, weight, equipped")
      .eq("character_id", d.characterId)
      .order("weight", { ascending: false }),
    admin
      .from("encounters")
      .select("id, description")
      .eq("campaign_id", d.campaignId)
      .order("updated_at", { ascending: false })
      .limit(12),
  ]);

  if (!memberRes.data) {
    return { ok: false, error: "Kamu bukan anggota campaign ini." };
  }
  if (!charRes.data || charRes.data.owner_id !== user.id) {
    return { ok: false, error: "Karakter tidak ditemukan atau bukan milikmu." };
  }

  // Server-authoritative Boss Victory Loot Pool scoped strictly per encounter_id + character_id + loot_item_id!
  const matchedEnc =
    (d.encounterId
      ? (encsRes.data ?? []).find((e) => e.id === d.encounterId)
      : undefined) ??
    (encsRes.data ?? []).find((e) => {
      const pool = readEncounterBossLootPool(e.description);
      return pool?.victoryId === d.victoryId;
    });
  const storedPool = matchedEnc
    ? readEncounterBossLootPool(matchedEnc.description)
    : null;

  if (!matchedEnc || !storedPool) {
    return {
      ok: false,
      error: "Pool Boss Loot tidak ditemukan atau sesi kemenangan sudah kadaluarsa.",
    };
  }

  const authoritativeItem = storedPool.items.find((it) => it.id === d.lootId);
  if (!authoritativeItem) {
    return { ok: false, error: "Item loot tidak ditemukan dalam daftar hadiah Boss." };
  }

  const isMvpOnly = Boolean(authoritativeItem.mvpOnly);
  const claimScopeKey = buildEncounterLootClaimKey(
    matchedEnc.id,
    d.characterId,
    d.lootId,
  );
  if (
    hasEncounterLootClaim({
      claimedKeys: storedPool.claimedIds,
      encounterId: matchedEnc.id,
      characterId: d.characterId,
      lootItemId: d.lootId,
      mvpOnly: isMvpOnly,
    })
  ) {
    return {
      ok: false,
      error: `Item "${authoritativeItem.name}" sudah diklaim pada pertarungan ini!`,
    };
  }

  if (
    isMvpOnly &&
    storedPool.mvpCharacterId &&
    d.characterId !== storedPool.mvpCharacterId
  ) {
    return {
      ok: false,
      error: "Item Rare eksklusif ini hanya bisa diklaim oleh MVP Pertarungan!",
    };
  }

  const strengthScore = abilRes.data?.str ?? 10;
  const currentInv = invRes.data ?? [];
  const currentCarriedWeightLb = currentInv.reduce(
    (sum, row) => sum + (Number(row.weight) || 0) * Math.max(1, row.quantity),
    0,
  );
  const incomingWeightLb =
    (Number(authoritativeItem.weight) || 0) * authoritativeItem.quantity;

  const cap = checkCarryCapacityForLoot({
    strengthScore,
    currentCarriedWeightLb,
    incomingItemWeightLb: incomingWeightLb,
  });

  if (!cap.canCarry) {
    return {
      ok: true,
      data: {
        claimed: false,
        overweight: true,
        capacityLb: cap.capacityLb,
        currentWeightLb: cap.currentWeightLb,
        incomingWeightLb: cap.incomingWeightLb,
        overByLb: cap.overByLb,
        inventoryItems: currentInv.map((row) => ({
          id: row.id,
          name: row.name,
          category: row.category,
          quantity: row.quantity,
          weight: Number(row.weight) || 0,
          equipped: row.equipped,
        })),
      },
    };
  }

  // Atomic compare-and-swap on encounters.description scoped by encounter_id + character_id + loot_item_id!
  const nextPool = {
    ...storedPool,
    claimedIds: [...storedPool.claimedIds, claimScopeKey],
  };
  const nextDesc = writeEncounterSystemMeta(matchedEnc.description, {
    bossLootPool: nextPool,
  });
  const { data: claimLocked } = await admin
    .from("encounters")
    .update({ description: nextDesc })
    .eq("id", matchedEnc.id)
    .eq("description", matchedEnc.description ?? "")
    .select("id")
    .maybeSingle();

  if (!claimLocked) {
    return {
      ok: false,
      error: `Klaim "${authoritativeItem.name}" sedang diproses — silakan coba sekali lagi!`,
    };
  }

  // Stack quantity for stackable categories (consumable/gear/treasure), or insert a new row for weapons/armor/magic
  const isStackable =
    authoritativeItem.category === "consumable" ||
    authoritativeItem.category === "gear" ||
    authoritativeItem.category === "treasure";
  const existingStack = isStackable
    ? currentInv.find(
        (row) =>
          row.name.trim().toLowerCase() ===
            authoritativeItem.name.trim().toLowerCase() &&
          row.category === authoritativeItem.category,
      )
    : undefined;

  let invWriteErr: { message: string } | null = null;
  if (existingStack) {
    const { error: updErr } = await admin
      .from("character_inventory")
      .update({ quantity: existingStack.quantity + authoritativeItem.quantity })
      .eq("id", existingStack.id);
    invWriteErr = updErr;
  } else {
    const { error: insErr } = await admin.from("character_inventory").insert({
      character_id: d.characterId,
      item_id: null,
      name: authoritativeItem.name,
      category: authoritativeItem.category,
      rarity: authoritativeItem.rarity,
      quantity: authoritativeItem.quantity,
      weight: authoritativeItem.weight,
      equipped: false,
      damage_dice: authoritativeItem.damageDice ?? null,
      damage_type: authoritativeItem.damageType ?? null,
      armor_class_base: authoritativeItem.armorClassBase ?? null,
      magic_bonus: authoritativeItem.magicBonus ?? 0,
      description:
        authoritativeItem.description || "Loot hasil kemenangan melawan Boss.",
      properties: isMvpOnly ? ["MVP Loot"] : ["Boss Loot"],
    });
    invWriteErr = insErr;
  }

  if (invWriteErr) {
    return { ok: false, error: invWriteErr.message };
  }

  await admin.from("activity_log").insert({
    campaign_id: d.campaignId,
    actor_id: user.id,
    verb: "combat.loot_claimed",
    entity_type: "character",
    entity_id: d.characterId,
    summary: `${charRes.data.name} mengklaim ${authoritativeItem.quantity}× ${authoritativeItem.name}${isMvpOnly ? " (👑 MVP Exclusive)" : ""}!`.slice(
      0,
      300,
    ),
    visibility: "party",
  });

  return {
    ok: true,
    data: {
      claimed: true,
      overweight: false,
      capacityLb: cap.capacityLb,
      currentWeightLb: cap.projectedWeightLb,
      incomingWeightLb: cap.incomingWeightLb,
      overByLb: 0,
    },
  };
}

// =============================================================================
// v1.6.0: Phase 2 Party Roll Initiative, DM Spell Slot Control,
//         4 Basic D&D 5e Combat Actions, & Death Save Roll (1d20)
// =============================================================================

export async function requestPartyInitiativeAction(input: {
  campaignId: string;
  encounterId: string;
}): Promise<CombatActionResult<{ sentCount: number }>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", input.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat meminta Roll Initiative party." };
  }

  const [encRes, pcCombsRes] = await Promise.all([
    admin
      .from("encounters")
      .select("id, name")
      .eq("id", input.encounterId)
      .eq("campaign_id", input.campaignId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("id, character_id, name")
      .eq("encounter_id", input.encounterId)
      .eq("kind", "pc"),
  ]);

  if (!encRes.data) {
    return { ok: false, error: "Encounter tidak ditemukan." };
  }

  const charIds = (pcCombsRes.data ?? [])
    .map((c) => c.character_id)
    .filter((id): id is string => Boolean(id));

  if (charIds.length === 0) {
    return {
      ok: false,
      error: "Belum ada karakter pemain (PC) di encounter ini. Tambahkan Party terlebih dahulu.",
    };
  }

  const { data: chars } = await admin
    .from("characters")
    .select("id, owner_id, name")
    .in("id", charIds);

  const validChars = (chars ?? []).filter((c) => Boolean(c.owner_id));
  if (validChars.length === 0) {
    return { ok: false, error: "Tidak ditemukan pemain aktif untuk karakter party ini." };
  }

  // Cancel any stale pending initiative prompts for this campaign first
  await admin
    .from("skill_check_requests")
    .update({ status: "cancelled" })
    .eq("campaign_id", input.campaignId)
    .eq("skill_key", "initiative")
    .eq("status", "pending");

  const inserts = validChars.map((c) => ({
    campaign_id: input.campaignId,
    requested_by: user.id,
    target_user_id: c.owner_id,
    character_id: c.id,
    check_type: "ability" as const,
    skill_key: "initiative",
    label: `Roll Initiative — ${encRes.data!.name}`,
    dc: null,
    hide_dc: false,
    roll_mode: "normal" as const,
    status: "pending" as const,
  }));

  const { error: insErr } = await admin
    .from("skill_check_requests")
    .insert(inserts);

  if (insErr) {
    return { ok: false, error: insErr.message };
  }

  await admin.from("activity_log").insert({
    campaign_id: input.campaignId,
    actor_id: user.id,
    verb: "combat.initiative_requested",
    entity_type: "encounter",
    entity_id: input.encounterId,
    summary: `DM meminta seluruh party (${validChars.length} pemain) melempar Roll Initiative (1d20 + DEX)!`.slice(
      0,
      300,
    ),
    visibility: "party",
  });

  await Promise.all([
    broadcastCampaignEventServer(input.campaignId, "skill_check", "created"),
    broadcastCampaignEventServer(input.campaignId, "combat", "phase_changed", {
      phase: "initiative",
      encounterId: input.encounterId,
      encounterName: encRes.data.name,
    }),
  ]);

  return { ok: true, data: { sentCount: validChars.length } };
}

export async function dmAdjustCharacterSpellSlotAction(input: {
  campaignId: string;
  characterId: string;
  spellLevel: string;
  /** +1 restores/adds 1 available slot; -1 spends 1 available slot */
  delta: 1 | -1;
}): Promise<
  CombatActionResult<{ spellSlots: Record<string, { max: number; used: number }> }>
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", input.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat mengatur Spell Slot pemain." };
  }

  const { data: charRow } = await admin
    .from("characters")
    .select("id, name, spell_slots")
    .eq("id", input.characterId)
    .eq("campaign_id", input.campaignId)
    .maybeSingle();

  if (!charRow) {
    return { ok: false, error: "Karakter tidak ditemukan di campaign ini." };
  }

  const currentSlots = {
    ...((charRow.spell_slots ?? {}) as Record<string, { max: number; used: number }>),
  };
  const slot = currentSlots[input.spellLevel] ?? { max: 0, used: 0 };
  let nextMax = Math.max(0, Number(slot.max) || 0);
  let nextUsed = Math.max(0, Number(slot.used) || 0);

  if (input.delta === 1) {
    // Restore 1 used slot; if already full, allow DM to grant +1 bonus max slot (up to 9)
    if (nextUsed > 0) {
      nextUsed -= 1;
    } else if (nextMax < 9) {
      nextMax += 1;
    }
  } else {
    // Spend 1 available slot
    if (nextUsed < nextMax) {
      nextUsed += 1;
    }
  }

  currentSlots[input.spellLevel] = { max: nextMax, used: nextUsed };

  const { error } = await admin
    .from("characters")
    .update({ spell_slots: currentSlots as unknown as NonNullable<Json> })
    .eq("id", charRow.id);

  if (error) return { ok: false, error: error.message };

  const remaining = Math.max(0, nextMax - nextUsed);
  await admin.from("activity_log").insert({
    campaign_id: input.campaignId,
    actor_id: user.id,
    verb: "character.spell_slot_adjusted",
    entity_type: "character",
    entity_id: charRow.id,
    summary: `DM ${input.delta > 0 ? "menambah" : "mengurangi"} Spell Slot Lv ${input.spellLevel} milik ${charRow.name} (sisa ${remaining}/${nextMax}).`.slice(
      0,
      300,
    ),
    visibility: "party",
  });

  await Promise.all([
    broadcastCampaignEventServer(input.campaignId, "character", "slots_updated", {
      characterId: charRow.id,
      spellSlots: currentSlots,
    }),
    broadcastCampaignEventServer(input.campaignId, "combat", "slots_updated", {
      characterId: charRow.id,
      spellSlots: currentSlots,
    }),
  ]);

  return { ok: true, data: { spellSlots: currentSlots } };
}

export async function performCombatBasicAction(input: {
  encounterId: string;
  combatantId: string;
  actionType: CombatBasicActionType;
  helpTargetCombatantId?: string | null;
}): Promise<
  CombatActionResult<{
    actionType: CombatBasicActionType;
    conditions: string[];
    actionUsed: boolean;
    helpedAllyId?: string | null;
    helpedAllyConditions?: string[];
  }>
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [encRes, allCombsRes] = await Promise.all([
    admin
      .from("encounters")
      .select("id, name, description, campaign_id, status, round_number, active_turn_index")
      .eq("id", input.encounterId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("encounter_id", input.encounterId),
  ]);

  if (!encRes.data) return { ok: false, error: "Encounter tidak ditemukan." };
  const comb = (allCombsRes.data ?? []).find((c) => c.id === input.combatantId);
  if (!comb) return { ok: false, error: "Peserta combat tidak ditemukan." };

  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", encRes.data.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) return { ok: false, error: "Bukan anggota campaign ini." };
  const isDm = membership.role === "dm";

  if (!isDm) {
    if (encRes.data.status !== "active") {
      return { ok: false, error: "Aksi tempur dasar hanya bisa dipakai saat pertarungan aktif." };
    }
    if (!comb.character_id) {
      return { ok: false, error: "Hanya DM yang dapat mengendalikan monster atau NPC." };
    }
    const incap = getIncapacitatingCondition(comb.conditions);
    if (incap) {
      return { ok: false, error: `Tidak bisa beraksi karena sedang ${incap}!` };
    }
    if (comb.action_used) {
      return { ok: false, error: "Action utama giliran ini sudah terpakai!" };
    }
    const sorted = sortCombatantsByInitiative(
      (allCombsRes.data ?? []).map(rowToCombatantState),
    );
    const activeTurn = sorted[Math.min(encRes.data.active_turn_index, Math.max(0, sorted.length - 1))];
    if (!activeTurn || activeTurn.id !== comb.id) {
      return { ok: false, error: "Tunggu giliran aktifmu untuk melakukan aksi ini." };
    }
    const { data: owned } = await admin
      .from("characters")
      .select("id")
      .eq("id", comb.character_id)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!owned) {
      return { ok: false, error: "Kamu hanya dapat mengontrol karaktermu sendiri." };
    }
  }

  const meta = COMBAT_BASIC_ACTIONS.find((a) => a.type === input.actionType);
  if (!meta) return { ok: false, error: "Aksi tidak dikenali." };

  // Strict server-side D&D 5e Help range validation (1 sq) for players
  const allCombatants = allCombsRes.data ?? [];
  let validatedHelpAlly:
    | (typeof allCombatants extends Array<infer T> ? T : never)
    | null = null;
  if (input.actionType === "help") {
    const helperCell =
      comb.token_x !== null && comb.token_y !== null
        ? percentToGridCell(Number(comb.token_x), Number(comb.token_y))
        : null;
    if (input.helpTargetCombatantId) {
      const foundAlly =
        allCombatants.find((c) => c.id === input.helpTargetCombatantId) ?? null;
      if (!foundAlly || foundAlly.id === comb.id || foundAlly.hp_current <= 0) {
        return {
          ok: false,
          error: "Target Help harus merupakan rekan yang masih hidup.",
        };
      }
      if (!isDm) {
        if (
          !helperCell ||
          foundAlly.token_x === null ||
          foundAlly.token_y === null
        ) {
          return {
            ok: false,
            error: "Aksi Help hanya bisa menargetkan rekan dalam jarak 1 sq.",
          };
        }
        const allyCell = percentToGridCell(
          Number(foundAlly.token_x),
          Number(foundAlly.token_y),
        );
        const distSq = chebyshevGridDistance(helperCell, allyCell);
        if (distSq > 1) {
          return {
            ok: false,
            error: `Aksi Help terkunci pada jarak 1 sq (${foundAlly.name} berada di ${distSq} sq — kurang ${distSq - 1} sq).`,
          };
        }
      }
      validatedHelpAlly = foundAlly;
    } else if (!isDm) {
      const hasAnyAdjacent =
        Boolean(helperCell) &&
        allCombatants.some((c) => {
          if (c.id === comb.id || c.hp_current <= 0 || c.is_hidden) return false;
          if (c.token_x === null || c.token_y === null) return false;
          const distSq = chebyshevGridDistance(
            helperCell!,
            percentToGridCell(Number(c.token_x), Number(c.token_y)),
          );
          return distSq <= 1;
        });
      if (!hasAnyAdjacent) {
        return {
          ok: false,
          error:
            "Aksi Help memerlukan rekan atau musuh berada dalam jarak 1 sq darimu.",
        };
      }
    }
  }

  const nextConditions = Array.from(
    new Set([...(comb.conditions ?? []), meta.conditionTag]),
  );

  const { error } = await admin
    .from("encounter_combatants")
    .update({
      action_used: true,
      conditions: nextConditions,
    })
    .eq("id", comb.id);

  if (error) return { ok: false, error: error.message };

  let helpedAlly: (typeof allCombsRes.data extends Array<infer T> | null ? T : never) | null = null;
  let helpedAllyConditions: string[] | undefined;

  if (input.actionType === "help" && validatedHelpAlly) {
    helpedAlly = validatedHelpAlly;
    helpedAllyConditions = Array.from(
      new Set([...(validatedHelpAlly.conditions ?? []), HELPED_CONDITION_LABEL]),
    );
    await admin
      .from("encounter_combatants")
      .update({ conditions: helpedAllyConditions })
      .eq("id", validatedHelpAlly.id);
  }

  const descByType: Record<CombatBasicActionType, string> = {
    dash: `${comb.name} menggunakan 🏃 Dash (gerak 2× sq giliran ini)!`,
    dodge: `${comb.name} menggunakan 🛡️ Dodge (serangan ke arahnya Disadvantage sampai giliran berikutnya)!`,
    disengage: `${comb.name} menggunakan 💨 Disengage (mundur aman tanpa Opportunity Attack)!`,
    help: helpedAlly
      ? `🤝 ${comb.name} membantu ${helpedAlly.name}! ${helpedAlly.name} mendapat status "${HELPED_CONDITION_LABEL}" pada serangan/cek skill berikutnya!`
      : `${comb.name} menggunakan 🤝 Help (memberi Advantage kepada 1 sekutu terdekat)!`,
  };

  await admin.from("activity_log").insert({
    campaign_id: encRes.data.campaign_id,
    actor_id: user.id,
    verb: `combat.basic_action.${input.actionType}`,
    entity_type: "encounter_combatant",
    entity_id: comb.id,
    summary: descByType[input.actionType].slice(0, 300),
    visibility: "party",
  });

  await broadcastCampaignEventServer(
    encRes.data.campaign_id,
    "combat",
    "fields_updated",
    {
      combatantId: comb.id,
      encounterId: encRes.data.id,
      patch: {
        action_used: true,
        conditions: nextConditions,
      },
      toastSummary: descByType[input.actionType],
    },
  );

  if (helpedAlly && helpedAllyConditions) {
    await broadcastCampaignEventServer(
      encRes.data.campaign_id,
      "combat",
      "fields_updated",
      {
        combatantId: helpedAlly.id,
        encounterId: encRes.data.id,
        patch: {
          conditions: helpedAllyConditions,
        },
      },
    );
  }

  return {
    ok: true,
    data: {
      actionType: input.actionType,
      conditions: nextConditions,
      actionUsed: true,
      helpedAllyId: helpedAlly?.id ?? null,
      helpedAllyConditions,
    },
  };
}

/**
 * Activates a class-specific tactical combat feature (Second Wind, Action Surge,
 * Rage, Cunning Action Dash/Disengage, Flurry of Blows, Divine Smite, Lay on Hands,
 * Bardic Inspiration, Arcane Recovery, Wild Shape, etc.) directly from the Battle Map ⭐ tray.
 */
export async function activateClassCombatFeatureAction(input: {
  encounterId: string;
  combatantId: string;
  featureId: ClassCombatFeatureId;
}): Promise<
  CombatActionResult<{
    featureName: string;
    summary: string;
    patch: Partial<EncounterCombatantRow>;
    spellSlots?: SpellSlotsMap;
  }>
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Harus login terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [encRes, combRes, allEncCombsRes] = await Promise.all([
    admin
      .from("encounters")
      .select("id, campaign_id, status, active_turn_index")
      .eq("id", input.encounterId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("id", input.combatantId)
      .eq("encounter_id", input.encounterId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("encounter_id", input.encounterId),
  ]);

  if (!encRes.data || !combRes.data) {
    return { ok: false, error: "Peserta pertarungan tidak ditemukan." };
  }

  const comb = combRes.data;
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", encRes.data.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return { ok: false, error: "Bukan anggota campaign ini." };
  }
  const isDm = membership.role === "dm";

  if (!comb.character_id) {
    return { ok: false, error: "Fitur kelas hanya berlaku untuk karakter pemain." };
  }

  if (!isDm) {
    if (encRes.data.status !== "active") {
      return {
        ok: false,
        error: "Fitur kelas tempur hanya bisa diaktifkan saat pertarungan aktif.",
      };
    }
    const incap = getIncapacitatingCondition(comb.conditions);
    if (incap) {
      return { ok: false, error: `Tidak bisa memakai fitur karena sedang ${incap}!` };
    }
    const sorted = sortCombatantsByInitiative(
      (allEncCombsRes.data ?? []).map(rowToCombatantState),
    );
    const activeTurn =
      sorted[Math.min(encRes.data.active_turn_index, Math.max(0, sorted.length - 1))];
    if (!activeTurn || activeTurn.id !== comb.id) {
      return { ok: false, error: "Tunggu giliran aktifmu untuk memakai fitur kelas ini." };
    }
  }

  const { data: charRow } = await admin
    .from("characters")
    .select("id, owner_id, name, class_slug, level, hit_points_current, hit_points_max, hit_points_temp, spell_slots")
    .eq("id", comb.character_id)
    .maybeSingle();

  if (!charRow) {
    return { ok: false, error: "Data karakter tidak ditemukan." };
  }

  if (!isDm && charRow.owner_id !== user.id) {
    return { ok: false, error: "Kamu hanya bisa memakai fitur kelas karaktermu sendiri." };
  }

  const unlocked = getActiveCombatClassFeatures(charRow.class_slug, charRow.level);
  const spec = unlocked.find((f) => f.id === input.featureId);
  if (!spec) {
    return {
      ok: false,
      error: "Fitur kelas ini belum terbuka di level karaktermu saat ini.",
    };
  }

  if (!isDm && spec.economy === "action" && comb.action_used) {
    return { ok: false, error: "Action utama giliran ini sudah terpakai." };
  }
  if (!isDm && spec.economy === "bonus_action" && comb.bonus_action_used) {
    return { ok: false, error: "Bonus Action giliran ini sudah terpakai." };
  }

  // Ranger Hunter's Mark MUST target an ENEMY token via Spell tab (never self-applied & never double-counted with [FE:N]!)
  if (spec.id === "ranger_hunters_mark") {
    return {
      ok: false,
      error:
        "Hunter's Mark wajib menargetkan MUSUH! Tap token musuh lalu pilih tab ✨ Spell → Hunter's Mark (kuota gratis Favored Enemy otomatis terpakai).",
    };
  }

  // Enforce official D&D 5e rest-cycle resource usage caps (with CHA mod for Bard & shared Focus Points pool for Monk)
  let chaModHint: number | undefined;
  if (spec.id === "bard_inspiration") {
    const { data: abilRow } = await admin
      .from("character_abilities")
      .select("cha")
      .eq("character_id", charRow.id)
      .maybeSingle();
    if (abilRow?.cha !== undefined) {
      chaModHint = Math.max(1, abilityModifier(abilRow.cha));
    }
  }
  const quotaKey =
    spec.id === "monk_flurry_of_blows" || spec.id === "monk_patient_defense"
      ? "monk_focus_points"
      : spec.id;
  const cfUses = readClassFeatureUses(comb.notes);
  const maxUses = getClassFeatureMaxUses(spec.id, charRow.level, chaModHint);
  const prevUses = cfUses[quotaKey] ?? 0;
  if (!isDm && maxUses !== undefined && maxUses !== null && prevUses >= maxUses) {
    return {
      ok: false,
      error: `Kuota ${spec.name} sudah terpakai (${prevUses}/${maxUses}) — pulih saat ${spec.restReset === "short" ? "Short/Long Rest" : "Long Rest"}!`,
    };
  }
  const nextCfUses =
    maxUses !== null ? { ...cfUses, [quotaKey]: prevUses + 1 } : cfUses;
  const nextNotesWithCf =
    maxUses !== null
      ? writeClassFeatureUses(comb.notes, nextCfUses)
      : comb.notes;

  const lvl = Math.max(1, charRow.level || 1);
  let nextConditions = [...(comb.conditions ?? [])];
  let nextHpCurrent = comb.hp_current;
  let nextHpTemp = comb.hp_temp;
  let nextActionUsed = comb.action_used;
  let nextBonusUsed = comb.bonus_action_used;
  let summary = `${comb.name} mengaktifkan ${spec.icon} ${spec.name}!`;
  let floatingText: string | null = null;
  let floatingKind: "heal" | "buff" = "buff";
  let updatedSpellSlots: SpellSlotsMap | undefined;
  let divineSmiteDiceCount = 2;

  // Divine Smite requires spending 1 available Spell Slot (+1d8 per slot level above Lv 1)!
  if (spec.id === "paladin_divine_smite" && !isDm) {
    const slots = (charRow.spell_slots ?? {}) as unknown as SpellSlotsMap;
    const nextSlots: SpellSlotsMap = { ...slots };
    let spentLvl: string | null = null;
    for (const lvlKey of Object.keys(nextSlots).sort((a, b) => Number(a) - Number(b))) {
      const pool = nextSlots[lvlKey];
      if (pool && pool.max - (pool.used ?? 0) > 0) {
        nextSlots[lvlKey] = { ...pool, used: (pool.used ?? 0) + 1 };
        spentLvl = lvlKey;
        break;
      }
    }
    if (!spentLvl) {
      return {
        ok: false,
        error: "Tidak ada Spell Slot tersisa untuk mengaktifkan Divine Smite!",
      };
    }
    divineSmiteDiceCount = Math.min(5, 1 + Math.max(1, Number(spentLvl) || 1));
    updatedSpellSlots = nextSlots;
    await admin
      .from("characters")
      .update({ spell_slots: nextSlots as unknown as NonNullable<Json> })
      .eq("id", charRow.id);
    await broadcastCampaignEventServer(
      encRes.data.campaign_id,
      "combat",
      "slots_updated",
      { characterId: charRow.id, spellSlots: nextSlots },
    );
  }

  if (spec.economy === "action") nextActionUsed = true;
  if (spec.economy === "bonus_action") nextBonusUsed = true;

  const addCond = (tag: string) => {
    if (!nextConditions.includes(tag)) nextConditions = [...nextConditions, tag];
  };

  switch (spec.id) {
    case "fighter_second_wind": {
      const roll = Math.floor(Math.random() * 10) + 1;
      const healAmt = roll + lvl;
      nextHpCurrent = Math.min(comb.hp_max, comb.hp_current + healAmt);
      summary = `${comb.name} memakai 💚 Second Wind (1d10[${roll}]+${lvl}) dan memulihkan +${healAmt} HP!`;
      floatingText = `+${healAmt} HP`;
      floatingKind = "heal";
      break;
    }
    case "fighter_action_surge": {
      nextActionUsed = false;
      addCond("Action Surge");
      summary = `${comb.name} mengaktifkan ⚡ Action Surge — mendapatkan +1 Action penuh di giliran ini!`;
      floatingText = "+1 Action!";
      break;
    }
    case "barbarian_rage": {
      const rageDmg = lvl >= 16 ? 4 : lvl >= 9 ? 3 : 2;
      addCond(`Rage (+${rageDmg} DMG)`);
      summary = `${comb.name} memasuki 🔥 Rage (+${rageDmg} damage melee & Resistensi damage fisik)!`;
      floatingText = "🔥 RAGE!";
      break;
    }
    case "barbarian_reckless_attack": {
      addCond("Reckless (Adv)");
      summary = `${comb.name} memakai 🪓 Reckless Attack — Advantage serangan melee giliran ini!`;
      floatingText = "ADV Melee!";
      break;
    }
    case "rogue_cunning_dash": {
      addCond("Dashing");
      summary = `${comb.name} memakai 💨 Cunning Action: Dash (gerak 2× sq via Bonus Action)!`;
      floatingText = "2× Speed!";
      break;
    }
    case "rogue_cunning_disengage": {
      addCond("Disengaged");
      summary = `${comb.name} memakai 🌀 Cunning Action: Disengage (mundur aman tanpa Opportunity Attack)!`;
      floatingText = "Aman OA!";
      break;
    }
    case "rogue_sneak_attack": {
      const sneakDice = Math.ceil(lvl / 2);
      addCond(`Sneak Attack (+${sneakDice}d6)`);
      summary = `${comb.name} menyiapkan 🗡️ Sneak Attack (+${sneakDice}d6 damage ekstra)!`;
      floatingText = `+${sneakDice}d6 Sneak`;
      break;
    }
    case "monk_flurry_of_blows": {
      addCond("Flurry of Blows");
      summary = `${comb.name} melancarkan 👊 Flurry of Blows (2× Unarmed Strike cepat via Bonus Action)!`;
      floatingText = "2× Unarmed!";
      break;
    }
    case "monk_patient_defense": {
      addCond("Dodging");
      addCond("Disengaged");
      summary = `${comb.name} memakai 🛡️ Patient Defense (Disengage + Dodge via Bonus Action)!`;
      floatingText = "Dodge+Safe";
      break;
    }
    case "paladin_lay_on_hands": {
      const pool = Math.max(5, lvl * 5);
      const healAmt = Math.min(pool, Math.max(1, comb.hp_max - comb.hp_current));
      nextHpCurrent = Math.min(comb.hp_max, comb.hp_current + healAmt);
      summary = `${comb.name} memakai ✨ Lay on Hands dan memulihkan +${healAmt} HP!`;
      floatingText = `+${healAmt} HP`;
      floatingKind = "heal";
      break;
    }
    case "paladin_divine_smite": {
      addCond(`Divine Smite (+${divineSmiteDiceCount}d8)`);
      summary = `${comb.name} menyalakan ⚡ Divine Smite (+${divineSmiteDiceCount}d8 Radiant pada serangan melee)!`;
      floatingText = `+${divineSmiteDiceCount}d8 Radiant`;
      break;
    }
    case "bard_inspiration": {
      const die = lvl >= 15 ? "1d12" : lvl >= 10 ? "1d10" : lvl >= 5 ? "1d8" : "1d6";
      addCond(`Inspiring (${die})`);
      summary = `${comb.name} memainkan 🎵 Bardic Inspiration (${die}) untuk menyemangati party!`;
      floatingText = `🎵 +${die}`;
      break;
    }
    case "wizard_arcane_recovery":
    case "warlock_magical_cunning": {
      const slots = (charRow.spell_slots ?? {}) as unknown as SpellSlotsMap;
      const nextSlots: SpellSlotsMap = { ...slots };
      let restoredLvl: string | null = null;
      for (const k of Object.keys(nextSlots).sort((a, b) => Number(a) - Number(b))) {
        const pool = nextSlots[k];
        if (pool && pool.used > 0) {
          nextSlots[k] = { ...pool, used: Math.max(0, pool.used - 1) };
          restoredLvl = k;
          break;
        }
      }
      if (!restoredLvl) {
        return {
          ok: false,
          error: `Semua Spell Slot sudah penuh — ${spec.name} tidak jadi terpakai!`,
        };
      }
      const { error: slotErr } = await admin
        .from("characters")
        .update({ spell_slots: nextSlots as unknown as NonNullable<Json> })
        .eq("id", charRow.id);
      if (slotErr) {
        return { ok: false, error: `Gagal memulihkan Spell Slot: ${slotErr.message}` };
      }
      updatedSpellSlots = nextSlots;
      await broadcastCampaignEventServer(
        encRes.data.campaign_id,
        "combat",
        "slots_updated",
        { characterId: charRow.id, spellSlots: nextSlots },
      );
      await broadcastCampaignEventServer(
        encRes.data.campaign_id,
        "character",
        "slots_updated",
        { characterId: charRow.id, spellSlots: nextSlots },
      );
      summary = `${comb.name} memakai ${spec.icon} ${spec.name} dan memulihkan +1 Spell Slot Lv ${restoredLvl}!`;
      floatingText = `+1 Slot Lv${restoredLvl}`;
      break;
    }
    case "cleric_channel_divinity": {
      const roll = Math.floor(Math.random() * 8) + 1;
      const healAmt = roll + lvl;
      nextHpCurrent = Math.min(comb.hp_max, comb.hp_current + healAmt);
      summary = `${comb.name} menyalurkan ☀️ Channel Divinity: Divine Spark (+${healAmt} HP)!`;
      floatingText = `+${healAmt} HP`;
      floatingKind = "heal";
      break;
    }
    case "druid_wild_shape": {
      const gainTemp = Math.max(4, lvl * 3);
      nextHpTemp = Math.max(comb.hp_temp, gainTemp);
      addCond("Wild Shape");
      summary = `${comb.name} berubah wujud dengan 🐻 Wild Shape (+${gainTemp} Temp HP)!`;
      floatingText = `+${gainTemp} Temp HP`;
      break;
    }
    case "sorcerer_innate_sorcery": {
      addCond("Innate Sorcery (+1 DC)");
      summary = `${comb.name} membangkitkan 🌟 Innate Sorcery (+1 Spell Save DC & Advantage Spell Attack)!`;
      floatingText = "+1 DC / Adv";
      break;
    }
  }

  const combatantPatch: Partial<EncounterCombatantRow> = {
    action_used: nextActionUsed,
    bonus_action_used: nextBonusUsed,
    conditions: nextConditions,
    hp_current: nextHpCurrent,
    hp_temp: nextHpTemp,
    notes: nextNotesWithCf,
  };

  const { error: updErr } = await admin
    .from("encounter_combatants")
    .update(combatantPatch)
    .eq("id", comb.id);

  if (updErr) return { ok: false, error: updErr.message };

  if (nextHpCurrent !== comb.hp_current || nextHpTemp !== comb.hp_temp) {
    await admin
      .from("characters")
      .update({
        hit_points_current: Math.min(charRow.hit_points_max, nextHpCurrent),
        hit_points_temp: nextHpTemp,
      })
      .eq("id", charRow.id);
  }

  await admin.from("activity_log").insert({
    campaign_id: encRes.data.campaign_id,
    actor_id: user.id,
    verb: `combat.class_feature.${spec.id}`,
    entity_type: "encounter_combatant",
    entity_id: comb.id,
    summary: summary.slice(0, 300),
    visibility: "party",
  });

  await broadcastCampaignEventServer(
    encRes.data.campaign_id,
    "combat",
    "fields_updated",
    {
      combatantId: comb.id,
      encounterId: encRes.data.id,
      patch: combatantPatch,
      toastSummary: summary,
      ...(floatingText
        ? {
            floatingFx: {
              id: `cfx-${Date.now()}`,
              combatantId: comb.id,
              text: floatingText,
              kind: floatingKind,
            },
          }
        : {}),
    },
  );

  return {
    ok: true,
    data: {
      featureName: spec.name,
      summary,
      patch: combatantPatch,
      ...(updatedSpellSlots ? { spellSlots: updatedSpellSlots } : {}),
    },
  };
}

/**
 * Official D&D 5e Shield Spell (🟣 Reaction):
 * Spends 1 available Spell Slot (Lv 1+) & Reaction to add +5 AC until the start of the caster's next turn.
 */
export async function castShieldReactionAction(input: {
  encounterId: string;
  combatantId: string;
}): Promise<
  CombatActionResult<{
    newAc: number;
    conditions: string[];
    summary: string;
  }>
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Harus login terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [encRes, combRes] = await Promise.all([
    admin
      .from("encounters")
      .select("id, campaign_id, status")
      .eq("id", input.encounterId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("id", input.combatantId)
      .eq("encounter_id", input.encounterId)
      .maybeSingle(),
  ]);

  if (!encRes.data || !combRes.data) {
    return { ok: false, error: "Peserta combat tidak ditemukan." };
  }
  const comb = combRes.data;
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", encRes.data.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!membership) return { ok: false, error: "Bukan anggota campaign ini." };
  const isDm = membership.role === "dm";

  if (!isDm && encRes.data.status !== "active") {
    return { ok: false, error: "Spell Shield hanya bisa dirapal saat pertarungan aktif." };
  }
  if (!isDm && comb.reaction_used) {
    return { ok: false, error: "Reaction ronde ini sudah terpakai." };
  }
  if ((comb.conditions ?? []).includes("Shield (+5 AC)")) {
    return { ok: false, error: "Spell Shield (+5 AC) sudah aktif!" };
  }

  let spentSlotLevel: string | null = null;
  let updatedSpellSlots: SpellSlotsMap | null = null;
  if (comb.character_id) {
    const [charRes, knownShieldRes] = await Promise.all([
      admin
        .from("characters")
        .select("id, owner_id, spell_slots")
        .eq("id", comb.character_id)
        .maybeSingle(),
      admin
        .from("character_spells")
        .select("spell_id, spells!inner(name, slug)")
        .eq("character_id", comb.character_id),
    ]);
    const charRow = charRes.data;
    if (!charRow) return { ok: false, error: "Karakter tidak ditemukan." };
    if (!isDm && charRow.owner_id !== user.id) {
      return { ok: false, error: "Hanya pemilik karakter yang bisa merapal Shield." };
    }
    if (!isDm) {
      const knowsShield = (knownShieldRes.data ?? []).some((row) => {
        const spJoin = (row as { spells?: { name?: string; slug?: string } | { name?: string; slug?: string }[] }).spells;
        const spObj = Array.isArray(spJoin) ? spJoin[0] : spJoin;
        return (
          spObj?.slug?.toLowerCase() === "shield" ||
          spObj?.name?.trim().toLowerCase() === "shield"
        );
      });
      if (!knowsShield) {
        return {
          ok: false,
          error: "Karaktermu tidak memiliki Spell Shield di Spellbook!",
        };
      }
    }
    const slots = (charRow.spell_slots ?? {}) as unknown as SpellSlotsMap;
    const nextSlots: SpellSlotsMap = { ...slots };
    for (const lvlKey of Object.keys(nextSlots).sort((a, b) => Number(a) - Number(b))) {
      const pool = nextSlots[lvlKey];
      if (pool && pool.max - (pool.used ?? 0) > 0) {
        nextSlots[lvlKey] = { ...pool, used: (pool.used ?? 0) + 1 };
        spentSlotLevel = lvlKey;
        break;
      }
    }
    if (!spentSlotLevel && !isDm) {
      return { ok: false, error: "Tidak ada Spell Slot tersisa untuk merapal Shield." };
    }
    if (spentSlotLevel) {
      updatedSpellSlots = nextSlots;
      await admin
        .from("characters")
        .update({ spell_slots: nextSlots as unknown as NonNullable<Json> })
        .eq("id", charRow.id);
      await broadcastCampaignEventServer(
        encRes.data.campaign_id,
        "combat",
        "slots_updated",
        { characterId: charRow.id, spellSlots: nextSlots },
      );
    }
  }

  const nextAc = comb.armor_class + 5;
  const nextConditions = Array.from(
    new Set([...(comb.conditions ?? []), "Shield (+5 AC)"]),
  );

  // Official 5e Shield Reaction: if the triggering hit's attackTotal is now < nextAc,
  // retroactively cancel/refund the damage & restore HP/TempHP/Concentration/Death Saves!
  const shw = readShieldRefundWindow(comb.notes);
  const blockedTriggeringHit = Boolean(
    shw && !shw.isCrit && shw.damageTotal > 0 && shw.attackTotal < nextAc,
  );
  const clearedNotes = writeShieldRefundWindow(comb.notes, null);
  const shieldPatch: Database["public"]["Tables"]["encounter_combatants"]["Update"] = {
    armor_class: nextAc,
    reaction_used: true,
    conditions: nextConditions,
    notes: clearedNotes,
    ...(blockedTriggeringHit && shw
      ? {
          hp_current: shw.hpBefore,
          hp_temp: shw.hpTempBefore,
          is_concentrating: shw.wasConcentrating,
          death_save_successes: shw.deathSuccessesBefore,
          death_save_failures: shw.deathFailuresBefore,
        }
      : {}),
  };

  const { error } = await admin
    .from("encounter_combatants")
    .update(shieldPatch)
    .eq("id", comb.id);

  if (error) return { ok: false, error: error.message };

  if (blockedTriggeringHit && shw && comb.character_id) {
    await syncPcCombatantToCharacter(comb.character_id, {
      hit_points_current: shw.hpBefore,
      hit_points_temp: shw.hpTempBefore,
      death_save_successes: shw.deathSuccessesBefore,
      death_save_failures: shw.deathFailuresBefore,
    });
  }

  const summary =
    blockedTriggeringHit && shw
      ? `🟣 ${comb.name} merapal Shield (Reaction)! AC naik +5 → AC ${nextAc} — Serangan (${shw.attackTotal}) TERTANGKIS! +${shw.damageTotal} HP dikembalikan!`
      : `🟣 ${comb.name} merapal Shield (Reaction)! AC naik +5 → AC ${nextAc} hingga awal giliran berikutnya!`;

  await admin.from("activity_log").insert({
    campaign_id: encRes.data.campaign_id,
    actor_id: user.id,
    verb: "combat.reaction.shield",
    entity_type: "encounter_combatant",
    entity_id: comb.id,
    summary: summary.slice(0, 300),
    visibility: "party",
  });

  await broadcastCampaignEventServer(
    encRes.data.campaign_id,
    "combat",
    "fields_updated",
    {
      combatantId: comb.id,
      encounterId: encRes.data.id,
      patch: shieldPatch,
      ...(updatedSpellSlots && comb.character_id
        ? { characterId: comb.character_id, spellSlots: updatedSpellSlots }
        : {}),
      toastSummary: summary,
      floatingFx: {
        id: `shd-${Date.now()}`,
        combatantId: comb.id,
        text:
          blockedTriggeringHit && shw
            ? `🛡️ TANGKIS! +${shw.damageTotal} HP`
            : `+5 AC (AC ${nextAc})`,
        kind: blockedTriggeringHit ? "heal" : "buff",
      },
    },
  );

  return {
    ok: true,
    data: { newAc: nextAc, conditions: nextConditions, summary },
  };
}

/**
 * Uses a consumable item (e.g. Potion of Healing as 🟠 Bonus Action in D&D 5e 2024)
 * from either Battle Map Combat OR the Character Avatar HUD:
 * deducts quantity (-1), rolls healing dice automatically, heals HP live & syncs to DB + Combat!
 */
export async function consumeInventoryItemAction(input: {
  characterId: string;
  inventoryItemId: string;
  encounterId?: string | null;
  combatantId?: string | null;
  /** Optional friendly ally combatant within 1 sq to administer Potion to (including K.O. at 0 HP!) */
  targetCombatantId?: string | null;
}): Promise<
  CombatActionResult<{
    itemName: string;
    remainingQty: number;
    healedAmount: number;
    newHp: number;
    hpMax: number;
    targetCombatantId: string | null;
    targetName: string;
    targetConditions: string[];
    rollBreakdown: string | null;
    summary: string;
  }>
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Harus login terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [charRes, itemRes] = await Promise.all([
    admin
      .from("characters")
      .select("id, owner_id, campaign_id, name, hit_points_current, hit_points_max")
      .eq("id", input.characterId)
      .maybeSingle(),
    admin
      .from("character_inventory")
      .select("id, character_id, name, category, quantity, description")
      .eq("id", input.inventoryItemId)
      .eq("character_id", input.characterId)
      .maybeSingle(),
  ]);

  if (!charRes.data || !itemRes.data) {
    return { ok: false, error: "Item atau karakter tidak ditemukan." };
  }

  const charRow = charRes.data;
  const itemRow = itemRes.data;
  let isDm = false;
  if (charRow.campaign_id) {
    const { data: mem } = await admin
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", charRow.campaign_id)
      .eq("user_id", user.id)
      .maybeSingle();
    isDm = mem?.role === "dm";
  }

  if (!isDm && charRow.owner_id !== user.id) {
    return { ok: false, error: "Hanya pemilik karakter atau DM yang bisa memakai item ini." };
  }

  if (itemRow.quantity <= 0) {
    return { ok: false, error: `Stok ${itemRow.name} sudah habis.` };
  }

  // If used inside active combat, check 🟠 Bonus Action (D&D 5e 2024 Drinking/Administering a Potion = Bonus Action!)
  let combRow: EncounterCombatantRow | null = null;
  let targetCombRow: EncounterCombatantRow | null = null;
  if (input.encounterId && input.combatantId) {
    const [encRowRes, allEncCombsRes] = await Promise.all([
      admin
        .from("encounters")
        .select("id, status, active_turn_index")
        .eq("id", input.encounterId)
        .maybeSingle(),
      admin
        .from("encounter_combatants")
        .select("*")
        .eq("encounter_id", input.encounterId),
    ]);
    const encData = encRowRes.data;
    const allCombs = allEncCombsRes.data ?? [];
    const c = allCombs.find((x) => x.id === input.combatantId) ?? null;
    if (c) {
      if (!isDm) {
        if (c.character_id !== input.characterId) {
          return {
            ok: false,
            error: "Item hanya dapat dipakai oleh karakter pemiliknya sendiri.",
          };
        }
        if (!encData || encData.status !== "active") {
          return {
            ok: false,
            error: "Memakai Potion di Battle Map hanya bisa saat pertarungan aktif.",
          };
        }
        if (c.hp_current <= 0) {
          return {
            ok: false,
            error: "Karakter yang sedang K.O. (0 HP) tidak dapat meminum atau memberi Potion sendiri!",
          };
        }
        const incap = getIncapacitatingCondition(c.conditions);
        if (incap) {
          return {
            ok: false,
            error: `Tidak dapat memakai item karena sedang ${incap}!`,
          };
        }
        const sorted = sortCombatantsByInitiative(allCombs.map(rowToCombatantState));
        const activeTurn =
          sorted[Math.min(encData.active_turn_index, Math.max(0, sorted.length - 1))];
        if (!activeTurn || activeTurn.id !== c.id) {
          return {
            ok: false,
            error: "Tunggu giliran aktifmu untuk memakai Potion di pertarungan.",
          };
        }
        if (c.bonus_action_used) {
          return {
            ok: false,
            error: "Bonus Action giliran ini sudah terpakai (memakai Potion butuh 🟠 Bonus Action).",
          };
        }
      }
      combRow = c;
    }

    if (input.targetCombatantId && input.targetCombatantId !== input.combatantId) {
      const { data: tc } = await admin
        .from("encounter_combatants")
        .select("*")
        .eq("id", input.targetCombatantId)
        .eq("encounter_id", input.encounterId)
        .maybeSingle();
      if (!tc) {
        return { ok: false, error: "Teman target tidak ditemukan di pertarungan." };
      }
      if (!isDm && tc.kind === "monster") {
        return { ok: false, error: "Potion hanya bisa diberikan ke dirimu atau rekan satu party." };
      }
      if (
        !isDm &&
        combRow &&
        combRow.token_x !== null &&
        combRow.token_y !== null &&
        tc.token_x !== null &&
        tc.token_y !== null
      ) {
        const distSq = chebyshevGridDistance(
          percentToGridCell(Number(combRow.token_x), Number(combRow.token_y)),
          percentToGridCell(Number(tc.token_x), Number(tc.token_y)),
        );
        if (distSq > 1) {
          return {
            ok: false,
            error: `${tc.name} terlalu jauh (${distSq} sq) — dekati sampai jarak 1 sq untuk memberi Potion!`,
          };
        }
      }
      targetCombRow = tc;
    }
  }

  const recipientComb = targetCombRow ?? combRow;
  const isFeedingAlly = Boolean(targetCombRow && combRow && targetCombRow.id !== combRow.id);

  // Determine healing formula for Healing Potions
  const lower = `${itemRow.name} ${itemRow.description ?? ""}`.toLowerCase();
  let healExpr: string | null = null;
  if (lower.includes("supreme")) {
    healExpr = "10d4+20";
  } else if (lower.includes("superior")) {
    healExpr = "8d4+8";
  } else if (lower.includes("greater")) {
    healExpr = "4d4+4";
  } else if (
    lower.includes("healing") ||
    lower.includes("penyembuh") ||
    lower.includes("heal") ||
    lower.includes("potion") ||
    lower.includes("ramuan")
  ) {
    healExpr = "2d4+2";
  }

  let healedAmount = 0;
  let rollBreakdown: string | null = null;

  if (healExpr) {
    const rolled = roll(healExpr);
    healedAmount = Math.max(1, rolled.total);
    rollBreakdown = `${healExpr} = ${rolled.total}`;
  }

  // Deduct quantity (-1) or remove when 0
  const remainingQty = Math.max(0, itemRow.quantity - 1);
  if (remainingQty === 0) {
    await admin.from("character_inventory").delete().eq("id", itemRow.id);
  } else {
    await admin
      .from("character_inventory")
      .update({ quantity: remainingQty })
      .eq("id", itemRow.id);
  }

  let finalHp = charRow.hit_points_current;
  let finalHpMax = charRow.hit_points_max;
  let finalTargetConditions: string[] = recipientComb?.conditions ?? [];
  const finalTargetName = recipientComb?.name ?? charRow.name;

  if (recipientComb) {
    const prevHp = recipientComb.hp_current;
    const combNextHp =
      healedAmount > 0
        ? Math.min(recipientComb.hp_max, recipientComb.hp_current + healedAmount)
        : recipientComb.hp_current;
    finalHp = combNextHp;
    finalHpMax = recipientComb.hp_max;
    const wokenFromKo = prevHp <= 0 && combNextHp > 0;
    finalTargetConditions = stripKoConditionsOnRevive(
      prevHp,
      combNextHp,
      recipientComb.conditions,
    );

    if (isFeedingAlly && combRow) {
      // Mark giver's Bonus Action used WITHOUT touching target's action_used / bonus_action_used!
      await admin
        .from("encounter_combatants")
        .update({ bonus_action_used: true })
        .eq("id", combRow.id);
      await admin
        .from("encounter_combatants")
        .update({
          hp_current: combNextHp,
          conditions: finalTargetConditions,
          ...(wokenFromKo
            ? { death_save_successes: 0, death_save_failures: 0 }
            : {}),
        })
        .eq("id", recipientComb.id);
    } else {
      await admin
        .from("encounter_combatants")
        .update({
          hp_current: combNextHp,
          bonus_action_used: true,
          conditions: finalTargetConditions,
          ...(wokenFromKo
            ? { death_save_successes: 0, death_save_failures: 0 }
            : {}),
        })
        .eq("id", recipientComb.id);
    }

    if (recipientComb.character_id && healedAmount > 0) {
      await syncPcCombatantToCharacter(recipientComb.character_id, {
        hit_points_current: combNextHp,
        active_conditions: finalTargetConditions,
        ...(wokenFromKo
          ? { death_save_successes: 0, death_save_failures: 0 }
          : {}),
      });
    }

    if (charRow.campaign_id) {
      if (isFeedingAlly && combRow) {
        await broadcastCampaignEventServer(
          charRow.campaign_id,
          "combat",
          "fields_updated",
          {
            combatantId: combRow.id,
            encounterId: combRow.encounter_id,
            patch: { bonus_action_used: true },
          },
        );
      }
      await broadcastCampaignEventServer(
        charRow.campaign_id,
        "combat",
        "fields_updated",
        {
          combatantId: recipientComb.id,
          encounterId: recipientComb.encounter_id,
          patch: {
            hp_current: combNextHp,
            conditions: finalTargetConditions,
            ...(!isFeedingAlly ? { bonus_action_used: true } : {}),
            ...(wokenFromKo
              ? { death_save_successes: 0, death_save_failures: 0 }
              : {}),
          },
          toastSummary: isFeedingAlly
            ? `🧪 ${charRow.name} memberi ${itemRow.name} ke ${recipientComb.name} (${rollBreakdown}) → +${healedAmount} HP${wokenFromKo ? " (BANGUN DARI K.O.!)" : ""}!`
            : healedAmount > 0
              ? `🧪 ${charRow.name} meminum ${itemRow.name} (${rollBreakdown}) → +${healedAmount} HP!`
              : `🧪 ${charRow.name} menggunakan ${itemRow.name}!`,
          ...(healedAmount > 0
            ? {
                floatingFx: {
                  id: `pot-${Date.now()}`,
                  combatantId: recipientComb.id,
                  text: wokenFromKo ? `BANGUN +${healedAmount} HP` : `+${healedAmount} HP`,
                  kind: "heal",
                },
              }
            : {}),
        },
      );
    }
  } else {
    if (healedAmount > 0) {
      finalHp = Math.min(
        charRow.hit_points_max,
        charRow.hit_points_current + healedAmount,
      );
      await admin
        .from("characters")
        .update({ hit_points_current: finalHp })
        .eq("id", charRow.id);
      // Sync HP into any open (prep/active) encounter combatant so Battle Map never desyncs!
      if (charRow.campaign_id) {
        const { data: openEncs } = await admin
          .from("encounters")
          .select("id")
          .eq("campaign_id", charRow.campaign_id)
          .in("status", ["prep", "active"]);
        const encIds = (openEncs ?? []).map((e) => e.id);
        if (encIds.length > 0) {
          await admin
            .from("encounter_combatants")
            .update({ hp_current: finalHp })
            .in("encounter_id", encIds)
            .eq("character_id", charRow.id);
          await broadcastCampaignEventServer(charRow.campaign_id, "combat", "pc_hp_synced", {
            characterId: charRow.id,
            hpCurrent: finalHp,
            hpMax: charRow.hit_points_max,
          });
        }
      }
    }
    if (charRow.campaign_id) {
      await broadcastCampaignEventServer(charRow.campaign_id, "character", "updated", {
        characterId: charRow.id,
        hpCurrent: finalHp,
        hpMax: charRow.hit_points_max,
      });
    }
  }

  const summary = isFeedingAlly
    ? `🧪 ${charRow.name} memberikan ${itemRow.name} kepada ${finalTargetName} (${rollBreakdown}) → pulih +${healedAmount} HP (${finalHp}/${finalHpMax})!`
    : healedAmount > 0
      ? `🧪 ${charRow.name} meminum ${itemRow.name} (${rollBreakdown}) → pulih +${healedAmount} HP (${finalHp}/${finalHpMax})!`
      : `🧪 ${charRow.name} menggunakan ${itemRow.name} (sisa ${remainingQty}×).`;

  if (charRow.campaign_id) {
    await admin.from("activity_log").insert({
      campaign_id: charRow.campaign_id,
      actor_id: user.id,
      verb: "character.use_consumable",
      entity_type: "character",
      entity_id: charRow.id,
      summary: summary.slice(0, 300),
      visibility: "party",
    });
  }

  return {
    ok: true,
    data: {
      itemName: itemRow.name,
      remainingQty,
      healedAmount,
      newHp: finalHp,
      hpMax: finalHpMax,
      targetCombatantId: recipientComb?.id ?? null,
      targetName: finalTargetName,
      targetConditions: finalTargetConditions,
      rollBreakdown,
      summary,
    },
  };
}

export async function rollCombatDeathSaveAction(input: {
  encounterId: string;
  combatantId: string;
}): Promise<
  CombatActionResult<{
    naturalD20: number;
    outcome: DeathSaveOutcome;
    successes: number;
    failures: number;
    hpCurrent: number;
    stabilized: boolean;
    dead: boolean;
    actionUsed: boolean;
    conditions: string[];
    summary: string;
  }>
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [encRes, allCombsRes] = await Promise.all([
    admin
      .from("encounters")
      .select("id, name, description, campaign_id, status, round_number, active_turn_index")
      .eq("id", input.encounterId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("encounter_id", input.encounterId),
  ]);

  if (!encRes.data) return { ok: false, error: "Encounter tidak ditemukan." };
  const comb = (allCombsRes.data ?? []).find((c) => c.id === input.combatantId);
  if (!comb) return { ok: false, error: "Peserta combat tidak ditemukan." };

  if (comb.hp_current > 0) {
    return { ok: false, error: "Death Save hanya dilempar saat HP berada di 0." };
  }

  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", encRes.data.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) return { ok: false, error: "Bukan anggota campaign ini." };
  const isDm = membership.role === "dm";

  if (!isDm) {
    if (encRes.data.status !== "active") {
      return { ok: false, error: "Death Save hanya dilempar saat pertarungan aktif." };
    }
    if (!comb.character_id) {
      return { ok: false, error: "Hanya karakter pemain yang dapat melempar Death Save." };
    }
    if (comb.death_save_failures >= 3) {
      return { ok: false, error: "Karakter ini sudah gugur (3× Gagal Death Save)." };
    }
    if (comb.death_save_successes >= 3) {
      return { ok: false, error: "Karakter ini sudah stabil (3× Berhasil Death Save)." };
    }
    if (comb.action_used) {
      return { ok: false, error: "Death Save giliran ini sudah dilempar! Tunggu giliran berikutnya." };
    }
    const sorted = sortCombatantsByInitiative(
      (allCombsRes.data ?? []).map(rowToCombatantState),
    );
    const activeTurn =
      sorted[Math.min(encRes.data.active_turn_index, Math.max(0, sorted.length - 1))];
    if (!activeTurn || activeTurn.id !== comb.id) {
      return { ok: false, error: "Death Save hanya dilempar pada giliran aktif karaktermu." };
    }
    const { data: owned } = await admin
      .from("characters")
      .select("id")
      .eq("id", comb.character_id)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!owned) {
      return { ok: false, error: "Kamu hanya dapat melempar Death Save untuk karaktermu." };
    }
  }

  const naturalD20 = roll("1d20").total;
  const resolved = resolveDeathSaveRoll(
    naturalD20,
    comb.death_save_successes,
    comb.death_save_failures,
  );

  let nextConditions = [...(comb.conditions ?? [])];
  if (resolved.hpRestoredTo > 0) {
    nextConditions = nextConditions.filter(
      (c) => c !== "Unconscious" && c !== "Stabilized" && c !== "Dead",
    );
  } else if (resolved.stabilized) {
    nextConditions = Array.from(new Set([...nextConditions, "Stabilized"]));
  } else if (resolved.dead) {
    nextConditions = Array.from(new Set([...nextConditions, "Dead"]));
  }

  const nextHp = resolved.hpRestoredTo > 0 ? resolved.hpRestoredTo : comb.hp_current;

  const { error } = await admin
    .from("encounter_combatants")
    .update({
      hp_current: nextHp,
      death_save_successes: resolved.successes,
      death_save_failures: resolved.failures,
      conditions: nextConditions,
      // Official 5e: Nat 20 revives with 1 HP at start of turn so the player can act normally!
      action_used: resolved.hpRestoredTo > 0 ? false : true,
    })
    .eq("id", comb.id);

  if (error) return { ok: false, error: error.message };

  const nextActionUsedOnDeathSave = resolved.hpRestoredTo > 0 ? false : true;
  if (comb.character_id) {
    await admin
      .from("characters")
      .update({
        hit_points_current: nextHp,
        death_save_successes: resolved.successes,
        death_save_failures: resolved.failures,
        active_conditions: nextConditions,
      })
      .eq("id", comb.character_id);
  }

  const outcomeLabel: Record<DeathSaveOutcome, string> = {
    nat20_revive: `✨ NAT 20! ${comb.name} langsung siuman dengan 1 HP!`,
    stabilized: `💚 Death Save (${naturalD20}) — ${comb.name} STABIL (3× Berhasil)!`,
    dead: `💀 Death Save (${naturalD20}) — ${comb.name} GUGUR (3× Gagal)!`,
    nat1_double_failure: `💀 NAT 1! ${comb.name} mendapat 2× Gagal (${resolved.successes}✓ / ${resolved.failures}✗).`,
    success: `🛡️ Death Save (${naturalD20}) — Berhasil (${resolved.successes}✓ / ${resolved.failures}✗).`,
    failure: `💔 Death Save (${naturalD20}) — Gagal (${resolved.successes}✓ / ${resolved.failures}✗).`,
  };
  const summary = outcomeLabel[resolved.outcome];

  await admin.from("activity_log").insert({
    campaign_id: encRes.data.campaign_id,
    actor_id: user.id,
    verb: "combat.death_save",
    entity_type: "encounter_combatant",
    entity_id: comb.id,
    summary: summary.slice(0, 300),
    visibility: "party",
  });

  await broadcastCampaignEventServer(
    encRes.data.campaign_id,
    "combat",
    "fields_updated",
    {
      combatantId: comb.id,
      encounterId: encRes.data.id,
      patch: {
        hp_current: nextHp,
        death_save_successes: resolved.successes,
        death_save_failures: resolved.failures,
        conditions: nextConditions,
        action_used: nextActionUsedOnDeathSave,
      },
      toastSummary: summary,
    },
  );

  return {
    ok: true,
    data: {
      naturalD20,
      outcome: resolved.outcome,
      successes: resolved.successes,
      failures: resolved.failures,
      hpCurrent: nextHp,
      stabilized: resolved.stabilized,
      dead: resolved.dead,
      actionUsed: nextActionUsedOnDeathSave,
      conditions: nextConditions,
      summary,
    },
  };
}

/**
 * Authoritative D&D 5e Concentration Saving Throw (`CON Save vs DC = max(10, floor(damage / 2))`):
 * Rolls `1d20 + CON Save Mod` on the server; if the roll fails (`total < dc`),
 * automatically clears `is_concentrating = false` and broadcasts live to all participants.
 */
export async function rollConcentrationCheckAction(input: {
  encounterId: string;
  combatantId: string;
  dc: number;
}): Promise<
  CombatActionResult<{
    naturalD20: number;
    modifier: number;
    total: number;
    dc: number;
    passed: boolean;
    combatantName: string;
    summary: string;
  }>
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [encRes, combRes] = await Promise.all([
    admin
      .from("encounters")
      .select("id, campaign_id")
      .eq("id", input.encounterId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("id", input.combatantId)
      .eq("encounter_id", input.encounterId)
      .maybeSingle(),
  ]);

  if (!encRes.data) return { ok: false, error: "Encounter tidak ditemukan." };
  const comb = combRes.data;
  if (!comb) return { ok: false, error: "Peserta combat tidak ditemukan." };

  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", encRes.data.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) return { ok: false, error: "Bukan anggota campaign ini." };
  const isDm = membership.role === "dm";

  let conSaveMod = 0;
  if (comb.character_id) {
    const [charRes, abilRes] = await Promise.all([
      admin
        .from("characters")
        .select("id, owner_id, level, saving_throw_proficiencies")
        .eq("id", comb.character_id)
        .maybeSingle(),
      admin
        .from("character_abilities")
        .select("con")
        .eq("character_id", comb.character_id)
        .maybeSingle(),
    ]);

    if (!isDm && charRes.data?.owner_id !== user.id) {
      return {
        ok: false,
        error: "Kamu hanya dapat melempar Cek Konsentrasi untuk karaktermu.",
      };
    }

    const conScore = abilRes.data?.con ?? 10;
    const baseMod = abilityModifier(conScore);
    const saveProfs = Array.isArray(charRes.data?.saving_throw_proficiencies)
      ? (charRes.data!.saving_throw_proficiencies as string[]).map((s) =>
          s.toLowerCase(),
        )
      : [];
    const profBonus = saveProfs.includes("con")
      ? proficiencyBonus(charRes.data?.level ?? 1)
      : 0;
    conSaveMod = baseMod + profBonus;
  } else if (!isDm) {
    return {
      ok: false,
      error: "Hanya DM yang dapat melempar Cek Konsentrasi untuk monster/NPC.",
    };
  } else if (comb.monster_id) {
    const { data: monCon } = await admin
      .from("monsters")
      .select("con")
      .eq("id", comb.monster_id)
      .maybeSingle();
    if (monCon?.con !== undefined) {
      conSaveMod = abilityModifier(monCon.con);
    }
  }

  const clampedDc = Math.max(10, Math.min(40, Math.trunc(input.dc) || 10));
  const naturalD20 = roll("1d20").total;
  const blessConc = rollBlessAttackBonus(comb.conditions);
  const total = naturalD20 + conSaveMod + blessConc.bonus;
  const passed = total >= clampedDc;

  if (!passed) {
    await admin
      .from("encounter_combatants")
      .update({ is_concentrating: false })
      .eq("id", comb.id);
    await clearConcentrationEffectsForCaster(
      admin,
      encRes.data.campaign_id,
      encRes.data.id,
      comb.id,
    );
  }

  const modLabel = conSaveMod >= 0 ? `+${conSaveMod}` : `${conSaveMod}`;
  const blessSuffix = blessConc.applied ? ` + ${blessConc.fragment}` : "";
  const summary = passed
    ? `🧠 Cek Konsentrasi ${comb.name}: d20(${naturalD20}) ${modLabel}${blessSuffix} = ${total} vs DC ${clampedDc} — BERTAHAN!`
    : `💔 Cek Konsentrasi ${comb.name}: d20(${naturalD20}) ${modLabel}${blessSuffix} = ${total} vs DC ${clampedDc} — KONSENTRASI PUTUS!`;

  await admin.from("activity_log").insert({
    campaign_id: encRes.data.campaign_id,
    actor_id: user.id,
    verb: "combat.concentration_check",
    entity_type: "encounter_combatant",
    entity_id: comb.id,
    summary: summary.slice(0, 300),
    visibility: "party",
  });

  await broadcastCampaignEventServer(
    encRes.data.campaign_id,
    "combat",
    "fields_updated",
    {
      combatantId: comb.id,
      encounterId: encRes.data.id,
      patch: passed ? {} : { is_concentrating: false },
      toastSummary: summary,
    },
  );

  return {
    ok: true,
    data: {
      naturalD20,
      modifier: conSaveMod,
      total,
      dc: clampedDc,
      passed,
      combatantName: comb.name,
      summary,
    },
  };
}

// =============================================================================
// v1.7.0: Per-Encounter Player Visibility Toggle, 4-Type SRD Spell Combat Roll,
//         & DM Quick Monster Saving Throw Roll
// =============================================================================

export async function toggleEncounterVisibilityAction(input: {
  encounterId: string;
  visible: boolean;
}): Promise<CombatActionResult<{ isVisibleToPlayers: boolean }>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: enc } = await admin
    .from("encounters")
    .select("id, campaign_id, name, status")
    .eq("id", input.encounterId)
    .maybeSingle();

  if (!enc) return { ok: false, error: "Encounter tidak ditemukan." };

  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", enc.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return {
      ok: false,
      error: "Hanya DM yang dapat mengatur visibilitas encounter ke pemain.",
    };
  }

  const { error } = await admin
    .from("encounters")
    .update({ is_visible_to_players: input.visible })
    .eq("id", enc.id);

  if (error) return { ok: false, error: error.message };

  if (input.visible && enc.status === "prep") {
    await broadcastCampaignEventServer(enc.campaign_id, "combat", "phase_changed", {
      phase: "prep",
      encounterId: enc.id,
      encounterName: enc.name,
      isVisibleToPlayers: true,
    });
  } else {
    await broadcastCampaignEventServer(
      enc.campaign_id,
      "combat",
      "visibility_changed",
      {
        encounterId: enc.id,
        isVisibleToPlayers: input.visible,
      },
    );
  }

  return { ok: true, data: { isVisibleToPlayers: input.visible } };
}

export interface CastCombatSpellMultiRollItem {
  label: string;
  dieSides: number;
  rolled: number;
  bonus: number;
  total: number;
}

export interface CastCombatSpellResultData {
  category: CombatSpellCategory;
  economy: SpellActionEconomy;
  spellName: string;
  spellLevel: number;
  casterId?: string | null;
  casterName: string;
  duration?: string | null;
  concentration?: boolean;
  targetId: string | null;
  targetName: string | null;
  attackResolution: CombatAttackResolution | null;
  /** Individual dart/beam damage rolls for auto-hit multi-roll spells like Magic Missile */
  multiRolls?: CastCombatSpellMultiRollItem[] | null;
  multiRollTotal?: number | null;
  healTotal: number | null;
  healBreakdown: string | null;
  saveDamageTotal: number | null;
  saveDamageBreakdown: string | null;
  spellSaveDc: number;
  saveAbility: "str" | "dex" | "con" | "int" | "wis" | "cha" | null;
  halfOnSave: boolean;
  appliesCondition: string | null;
  speedPenaltyFeet: number;
  targetHpAfter: number | null;
  targetConditions: string[];
  conditionNotes: string[];
  /** 2-Stage Spell Attack: present on Stage-1 HIT/CRIT when awaiting DM damage approval or player's 🎲 Lempar Damage click */
  pendingDamage?: PendingDamageRoll | null;
  summary: string;
}

export async function castCombatSpellAction(input: {
  campaignId: string;
  encounterId: string;
  casterCombatantId: string;
  spellId: string;
  targetCombatantId?: string | null;
  rollMode?: "normal" | "advantage" | "disadvantage";
  castSlotLevel?: number | null;
}): Promise<CombatActionResult<CastCombatSpellResultData>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [memberRes, encRes, allCombsRes, spellRes] = await Promise.all([
    admin
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", input.campaignId)
      .eq("user_id", user.id)
      .maybeSingle(),
    admin
      .from("encounters")
      .select("id, name, description, campaign_id, status, round_number, active_turn_index")
      .eq("id", input.encounterId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("encounter_id", input.encounterId),
    admin.from("spells").select("*").eq("id", input.spellId).maybeSingle(),
  ]);

  if (!memberRes.data) return { ok: false, error: "Bukan anggota campaign ini." };
  if (!encRes.data || encRes.data.campaign_id !== input.campaignId) {
    return { ok: false, error: "Encounter tidak ditemukan di campaign ini." };
  }
  if (!spellRes.data) return { ok: false, error: "Spell tidak ditemukan di database." };

  const isDm = memberRes.data.role === "dm";
  const allCombs = allCombsRes.data ?? [];
  const caster = allCombs.find((c) => c.id === input.casterCombatantId);
  if (!caster || !caster.character_id) {
    return { ok: false, error: "Perapal spell (PC) tidak ditemukan di encounter." };
  }

  const target = input.targetCombatantId
    ? allCombs.find((c) => c.id === input.targetCombatantId) ?? null
    : null;

  // Verify character ownership, active turn (except Reaction spells), and incapacitation
  const [charRes, abilRes] = await Promise.all([
    admin
      .from("characters")
      .select("id, owner_id, name, level, class_slug, spellcasting_ability, spell_slots")
      .eq("id", caster.character_id)
      .maybeSingle(),
    admin
      .from("character_abilities")
      .select("str, dex, con, int, wis, cha")
      .eq("character_id", caster.character_id)
      .maybeSingle(),
  ]);

  if (!charRes.data) return { ok: false, error: "Data karakter tidak ditemukan." };
  if (!isDm && charRes.data.owner_id !== user.id) {
    return { ok: false, error: "Kamu hanya dapat merapal spell karakter milikmu." };
  }

  const sp = spellRes.data;
  const spellEconomy = getSpellActionEconomy(sp.casting_time, sp.name);
  const isReaction = spellEconomy === "reaction";
  const isBonus = spellEconomy === "bonus_action";

  if (!isDm) {
    if (encRes.data.status !== "active") {
      return {
        ok: false,
        error: "Merapal spell di Battle Map hanya bisa dilakukan saat pertarungan aktif.",
      };
    }
    const incap = getIncapacitatingCondition(caster.conditions);
    if (incap) {
      return {
        ok: false,
        error: `Tidak bisa merapal spell karena sedang ${incap}!`,
      };
    }
    if (!isReaction) {
      const sorted = sortCombatantsByInitiative(allCombs.map(rowToCombatantState));
      const activeTurn =
        sorted[Math.min(encRes.data.active_turn_index, Math.max(0, sorted.length - 1))];
      if (!activeTurn || activeTurn.id !== caster.id) {
        return {
          ok: false,
          error: "Tunggu giliran aktifmu untuk merapal spell ini (kecuali Reaction).",
        };
      }
      if (spellEconomy === "action" && caster.action_used) {
        return {
          ok: false,
          error:
            "Action giliran ini sudah terpakai — hanya spell Bonus Action yang bisa dirapal!",
        };
      }
      if (spellEconomy === "bonus_action" && caster.bonus_action_used) {
        return {
          ok: false,
          error: "Bonus Action giliran ini sudah terpakai!",
        };
      }
      // Server-side enforcement of DM Attack Approval policy when enabled on encounter
      if (readEncounterApprovalPolicy(encRes.data.description)) {
        const grants = readEncounterApprovalGrants(encRes.data.description);
        const expectedTarget = target?.id ?? caster.id;
        const matchIdx = grants.findIndex(
          (g) =>
            g.attackerId === caster.id &&
            (g.targetId === expectedTarget || g.targetId === caster.id),
        );
        if (matchIdx === -1) {
          return {
            ok: false,
            error:
              "Mode Wajib Izin Serang DM aktif — ajukan rapalan spell ke DM terlebih dahulu!",
          };
        }
        const remainingGrants = grants.filter((_, i) => i !== matchIdx);
        await admin
          .from("encounters")
          .update({
            description: writeEncounterSystemMeta(encRes.data.description, {
              approvalGrants: remainingGrants,
            }),
          })
          .eq("id", encRes.data.id);
      }
    }
    if (isReaction && caster.reaction_used) {
      return {
        ok: false,
        error: "Reaction ronde ini sudah terpakai!",
      };
    }
  }

  const profile = classifyCombatSpell({
    name: sp.name,
    slug: sp.slug,
    level: sp.level,
    rangeText: sp.range_text,
    description: sp.description,
    casterLevel: charRes.data.level,
  });

  const isEnemyTargetedSpell =
    profile.targetKind === "enemy" ||
    profile.category === "attack" ||
    profile.category === "save";

  // Enemy-targeted spells (including Hunter's Mark, Hex, Bane, Magic Missile) MUST target an enemy — NEVER self!
  const isPvpDuelCast = isPvpDuelEncounter(encRes.data);
  if (isEnemyTargetedSpell) {
    if (!target || target.id === caster.id) {
      return {
        ok: false,
        error: `${sp.name} wajib menargetkan MUSUH (tidak bisa ke diri sendiri)!`,
      };
    }
    if (!isDm && target.kind !== "monster" && !isPvpDuelCast) {
      return {
        ok: false,
        error: `Anti Friendly-Fire: ${sp.name} hanya dapat ditujukan ke musuh (monster).`,
      };
    }
  }

  // Server-side Spell Range validation (1 sq = 10 ft) for Players (DM stays unrestricted)
  if (
    !isDm &&
    target &&
    target.id !== caster.id &&
    (profile.category !== "utility" || profile.targetKind === "enemy")
  ) {
    const spellRangeSpec = getSpellRangeSquares(sp.range_text);
    if (spellRangeSpec.normalSq > 0) {
      const rangeCheck = evaluateTargetOptionRange({
        attackerX: caster.token_x,
        attackerY: caster.token_y,
        targetX: target.token_x,
        targetY: target.token_y,
        isDm: false,
        spec: {
          normalSq: spellRangeSpec.normalSq,
          maxSq: spellRangeSpec.maxSq,
          isThrown: false,
        },
      });
      if (rangeCheck.disabled) {
        return {
          ok: false,
          error: `Target terlalu jauh (di luar jangkauan spell ${spellRangeSpec.maxSq} sq).`,
        };
      }
    }
  }

  // Official 5e Free Hunter's Mark / Hex Bonus Action Transfer when previously marked enemy is already dead (0 HP) while still Concentrating!
  const isMarkTransferSpell =
    profile.appliesCondition === "Hunter's Mark" ||
    profile.appliesCondition === "Hex";
  const deadMarkedEnemy = isMarkTransferSpell
    ? allCombs.find(
        (c) =>
          c.hp_current <= 0 &&
          (c.conditions ?? []).includes(profile.appliesCondition!),
      ) ?? null
    : null;
  const isFreeMarkTransfer = Boolean(
    isMarkTransferSpell && caster.is_concentrating && deadMarkedEnemy,
  );

  // Official D&D 5e 2024 Ranger Favored Enemy: 2× free casts of Hunter's Mark (3× at Lv 5, 4× at Lv 9) WITHOUT spending a Spell Slot!
  const isHuntersMarkSpell =
    profile.appliesCondition === "Hunter's Mark" ||
    /hunter'?s\s*mark/i.test(sp.name);
  const favoredEnemyQuota = isHuntersMarkSpell
    ? getRangerFavoredEnemyFreeCasts(charRes.data.class_slug, charRes.data.level)
    : 0;
  const favoredEnemyUsedBefore = isHuntersMarkSpell
    ? readFavoredEnemyUsed(caster.notes)
    : 0;
  const isFreeFavoredEnemyCast = Boolean(
    isHuntersMarkSpell &&
      !isFreeMarkTransfer &&
      favoredEnemyQuota > 0 &&
      favoredEnemyUsedBefore < favoredEnemyQuota,
  );

  // Verify character actually knows this spell in character_spells (exempt DM & Ranger Favored Enemy Hunter's Mark)
  if (!isDm && !isFreeFavoredEnemyCast && !isFreeMarkTransfer) {
    const { data: knownSpellRow } = await admin
      .from("character_spells")
      .select("id")
      .eq("character_id", charRes.data.id)
      .eq("spell_id", sp.id)
      .maybeSingle();
    if (!knownSpellRow) {
      return {
        ok: false,
        error: `Karaktermu belum mempelajari Spell "${sp.name}" di Spellbook!`,
      };
    }
  }

  // Spend 1 Spell Slot if level > 0 (unless this is a free Hunter's Mark transfer OR Ranger Favored Enemy free cast!)
  // Auto-selects the lowest available slot >= sp.level (e.g. Warlock Lv 3+ casting Lv 1 Hex spends Lv 2 Pact slot)
  // and STRICTLY rejects casting if no slot >= sp.level is available (never casts leveled spells for free!).
  const effectiveSlotLevel = Math.max(
    sp.level,
    Number(input.castSlotLevel ?? sp.level) || sp.level,
  );
  if (sp.level > 0 && !isFreeMarkTransfer && !isFreeFavoredEnemyCast) {
    const slots = {
      ...((charRes.data.spell_slots ?? {}) as Record<
        string,
        { max: number; used: number }
      >),
    };
    const requestedKey = String(effectiveSlotLevel);
    const requestedPool = slots[requestedKey];
    let chosenLvlKey: string | null = null;
    if (requestedPool && requestedPool.max - (requestedPool.used ?? 0) > 0) {
      chosenLvlKey = requestedKey;
    } else {
      const candidateKeys = Object.keys(slots)
        .filter((k) => Number(k) >= sp.level)
        .sort((a, b) => Number(a) - Number(b));
      for (const k of candidateKeys) {
        const p = slots[k];
        if (p && p.max - (p.used ?? 0) > 0) {
          chosenLvlKey = k;
          break;
        }
      }
    }
    if (!chosenLvlKey) {
      if (!isDm) {
        return {
          ok: false,
          error: `Tidak ada Spell Slot Level ${sp.level}+ yang tersisa untuk merapal ${sp.name}!`,
        };
      }
    } else {
      const chosenPool = slots[chosenLvlKey]!;
      slots[chosenLvlKey] = {
        max: chosenPool.max,
        used: (chosenPool.used ?? 0) + 1,
      };
      await admin
        .from("characters")
        .update({ spell_slots: slots as unknown as NonNullable<Json> })
        .eq("id", charRes.data.id);
      await broadcastCampaignEventServer(
        input.campaignId,
        "combat",
        "slots_updated",
        { characterId: charRes.data.id, spellSlots: slots },
      );
    }
  }

  // Compute caster's authoritative Spell Attack Bonus, Spell Mod, and Spell Save DC (+ Innate Sorcery +1 DC!)
  const hasInnateSorcery = (caster.conditions ?? []).some((c) =>
    /^innate sorcery/i.test(c.trim()),
  );
  const castAbilKey = (charRes.data.spellcasting_ability ?? "int") as
    | "str"
    | "dex"
    | "con"
    | "int"
    | "wis"
    | "cha";
  const castScore = abilRes.data?.[castAbilKey] ?? 14;
  const castMod = abilityModifier(castScore);
  const atkBonus = spellAttackBonus(castScore, charRes.data.level);
  const saveDc =
    spellSaveDc(castScore, charRes.data.level) + (hasInnateSorcery ? 1 : 0);

  // Mark caster action economy
  const actionPatch: Database["public"]["Tables"]["encounter_combatants"]["Update"] =
    isReaction
      ? { reaction_used: true }
      : isBonus
        ? { bonus_action_used: true }
        : { action_used: true };
  if (sp.concentration) {
    // Official 5e rule: casting a new Concentration spell replaces any prior Concentration spell by this caster
    if (!isFreeMarkTransfer) {
      await clearConcentrationEffectsForCaster(
        admin,
        input.campaignId,
        input.encounterId,
        caster.id,
      );
    }
    actionPatch.is_concentrating = true;
  }
  let nextCasterNotes = caster.notes ?? null;
  if (isFreeFavoredEnemyCast) {
    nextCasterNotes = writeFavoredEnemyUsed(
      caster.notes,
      favoredEnemyUsedBefore + 1,
    );
    actionPatch.notes = nextCasterNotes;
  }
  await admin
    .from("encounter_combatants")
    .update(actionPatch)
    .eq("id", caster.id);
  if (isFreeFavoredEnemyCast) {
    await broadcastCampaignEventServer(
      input.campaignId,
      "combat",
      "fields_updated",
      {
        combatantId: caster.id,
        encounterId: input.encounterId,
        patch: {
          notes: nextCasterNotes,
          is_concentrating: true,
          bonus_action_used: isBonus ? true : caster.bonus_action_used,
        },
      },
    );
  }

  // ── 1a. AUTO-HIT MULTI-DART SPELL (e.g. Magic Missile: 3× 1d4+1 Force, NO d20 vs AC!) ──
  if (profile.category === "attack" && profile.autoHitDarts) {
    if (!target) {
      return { ok: false, error: "Pilih target musuh terlebih dahulu." };
    }
    const dartCount =
      profile.autoHitDarts.baseCount + Math.max(0, effectiveSlotLevel - 1);
    const shielded = (target.conditions ?? []).includes("Shield (+5 AC)");

    const multiRolls: CastCombatSpellMultiRollItem[] = [];
    let totalForceDamage = 0;
    for (let i = 0; i < dartCount; i += 1) {
      const r = roll(`1d${profile.autoHitDarts.dieSides}`);
      const dTotal = r.total + profile.autoHitDarts.bonusPerDart;
      multiRolls.push({
        label: `Dart #${i + 1}`,
        dieSides: profile.autoHitDarts.dieSides,
        rolled: r.total,
        bonus: profile.autoHitDarts.bonusPerDart,
        total: shielded ? 0 : dTotal,
      });
      if (!shielded) {
        totalForceDamage += dTotal;
      }
    }

    let targetHpAfter = target.hp_current;
    const targetConditions = [...(target.conditions ?? [])];
    if (!shielded && totalForceDamage > 0) {
      const hpRes = applyCombatantHpDelta(
        rowToCombatantState(target),
        -totalForceDamage,
      );
      targetHpAfter = hpRes.hpCurrent;
      await admin
        .from("encounter_combatants")
        .update({
          hp_current: hpRes.hpCurrent,
          hp_temp: hpRes.hpTemp,
          is_concentrating: hpRes.isConcentrating,
          death_save_successes: hpRes.deathSaveSuccesses,
          death_save_failures: hpRes.deathSaveFailures,
        })
        .eq("id", target.id);
      if (target.kind === "pc" && target.character_id) {
        await syncPcCombatantToCharacter(target.character_id, {
          hit_points_current: hpRes.hpCurrent,
          hit_points_temp: hpRes.hpTemp,
        });
      }
      if (target.is_concentrating && hpRes.hpCurrent <= 0) {
        await clearConcentrationEffectsForCaster(
          admin,
          input.campaignId,
          input.encounterId,
          target.id,
        );
      }
      if (hpRes.hpCurrent <= 0 && isPvpDuelCast) {
        await checkAndFinalizePvpDuelIfFallen({
          admin,
          encounter: encRes.data,
          fallenCombatantId: target.id,
          attackerCombatantId: caster.id,
          actorUserId: user.id,
        });
      }
    }

    const breakdownStr = multiRolls
      .map((m) => `${m.rolled}+${m.bonus}=${m.total}`)
      .join(" · ");
    const summary = shielded
      ? `🟣 ${sp.name} dari ${caster.name} diblokir oleh Shield (+5 AC) milik ${target.name} (0 damage)!`
      : `✨ ${caster.name} menembakkan ${dartCount}× ${sp.name} (Auto-Hit) → ${target.name}: -${totalForceDamage} Force HP [${breakdownStr}]!`;

    await admin.from("activity_log").insert([
      {
        campaign_id: input.campaignId,
        actor_id: user.id,
        verb: "combat.attack",
        entity_type: "encounter",
        entity_id: input.encounterId,
        summary: summary.slice(0, 300),
        visibility: target.is_hidden ? "dm" : "party",
      },
      {
        campaign_id: input.campaignId,
        actor_id: user.id,
        verb: "character.combat_spell",
        entity_type: "character",
        entity_id: caster.character_id,
        summary: `${summary}${encRes.data.name ? ` (di ${encRes.data.name})` : ""}`.slice(0, 300),
        visibility: "party",
      },
    ]);

    await broadcastCampaignEventServer(
      input.campaignId,
      "combat",
      "attack_resolved",
      {
        encounterId: input.encounterId,
        attackerId: caster.id,
        attackerCharId: caster.character_id,
        attackerKind: caster.kind,
        attackerName: caster.name,
        weaponName: sp.name,
        sourceKind: "spell",
        targetId: target.id,
        targetCharId: target.character_id,
        targetKind: target.kind,
        targetName: target.name,
        outcome: shielded ? "miss" : "hit",
        isHit: !shielded,
        isCrit: false,
        damageTotal: totalForceDamage,
        summary,
        hpCurrent: targetHpAfter,
        conditions: targetConditions,
      },
    );

    return {
      ok: true,
      data: {
        category: "attack",
        economy: spellEconomy,
        spellName: sp.name,
        spellLevel: effectiveSlotLevel,
        casterName: caster.name,
        targetId: target.id,
        targetName: target.name,
        attackResolution: null,
        multiRolls,
        multiRollTotal: totalForceDamage,
        healTotal: null,
        healBreakdown: null,
        saveDamageTotal: null,
        saveDamageBreakdown: null,
        spellSaveDc: saveDc,
        saveAbility: null,
        halfOnSave: false,
        appliesCondition: null,
        speedPenaltyFeet: 0,
        targetHpAfter,
        targetConditions,
        conditionNotes: shielded ? ["Diblokir Shield (+5 AC)"] : ["Auto-Hit (Force)"],
        summary,
      },
    };
  }

  // ── 1. SPELL ATTACK ──
  if (profile.category === "attack") {
    if (!target) {
      return { ok: false, error: "Pilih target musuh terlebih dahulu." };
    }
    // Official 5e Ranged Spell Attack within 1 sq of a living hostile gives Disadvantage (cancelled cleanly if Advantage also applies!)
    let hasAdjacentHostileSpell = false;
    if (!profile.isMelee && caster.kind === "pc" && caster.token_x !== null && caster.token_y !== null) {
      const castCell = percentToGridCell(Number(caster.token_x), Number(caster.token_y));
      hasAdjacentHostileSpell = allCombs.some((c) => {
        if (c.kind !== "monster" || c.hp_current <= 0 || c.token_x === null || c.token_y === null) {
          return false;
        }
        return chebyshevGridDistance(castCell, percentToGridCell(Number(c.token_x), Number(c.token_y))) <= 1;
      });
    }
    const condMods = computeConditionAttackModifiers({
      baseMode: input.rollMode ?? "normal",
      attackerConditions: caster.conditions,
      targetConditions: target.conditions,
      isMelee: profile.isMelee,
      hasAdjacentHostile: hasAdjacentHostileSpell,
      hasInnateSorcery,
    });
    let resolution = resolveCombatAttack({
      attackBonus: atkBonus,
      targetAc: target.armor_class,
      damageDice: profile.diceFormula ?? "1d8",
      mode: condMods.effectiveMode,
      autoCritOnHit: condMods.autoCritOnHit,
    });
    if (caster.kind === "pc") {
      resolution = applySecretPityToAttack({
        combatantId: caster.id,
        resolution,
        attackBonus: atkBonus,
        targetAc: target.armor_class,
        damageDice: profile.diceFormula ?? "1d8",
        autoCritOnHit: condMods.autoCritOnHit,
      });
    }
    // Auto-roll Bless (+1d4) on Spell Attack Roll when caster has Bless buff!
    const blessSpellAtk = rollBlessAttackBonus(caster.conditions);
    if (blessSpellAtk.applied) {
      const nextTotal = resolution.attackTotal + blessSpellAtk.bonus;
      const nextIsHit = resolution.isFumble
        ? false
        : resolution.isCrit || nextTotal >= resolution.targetAc;
      const becameCrit =
        resolution.isCrit || (nextIsHit && !resolution.isHit && Boolean(condMods.autoCritOnHit));
      let nextDamageTotal = resolution.damageTotal;
      let nextDamageBreakdown = resolution.damageBreakdown;
      if (nextIsHit && !resolution.isHit) {
        try {
          const spellFormula = buildCritDoubledDamageFormula(
            profile.diceFormula ?? "1d8",
            becameCrit,
          );
          const dmgRoll = roll(spellFormula);
          nextDamageTotal = Math.max(1, dmgRoll.total);
          nextDamageBreakdown = `${spellFormula}(${dmgRoll.total})`;
        } catch {
          nextDamageTotal = 1;
          nextDamageBreakdown = "1";
        }
      }
      resolution = {
        ...resolution,
        attackTotal: nextTotal,
        isHit: nextIsHit,
        isCrit: becameCrit,
        outcome: becameCrit
          ? "critical_hit"
          : resolution.isFumble
            ? "critical_miss"
            : nextIsHit
              ? "hit"
              : "miss",
        damageTotal: nextIsHit ? nextDamageTotal : 0,
        damageBreakdown: nextIsHit ? nextDamageBreakdown : null,
        blessBonus: blessSpellAtk.bonus,
        attackBreakdown: formatAttackRollWithBlessBreakdown({
          naturalD20: resolution.naturalD20,
          attackBonus: atkBonus,
          bless: blessSpellAtk,
          total: nextTotal,
        }),
      };
    }

    let targetHpAfter = target.hp_current;
    let targetConditions = [...(target.conditions ?? [])];
    if (condMods.consumeGuidingBolt) {
      targetConditions = targetConditions.filter(
        (c) => c.trim().toLowerCase() !== "guiding bolt",
      );
    }
    if (condMods.consumeHelped) {
      const nextCasterConds = (caster.conditions ?? []).filter(
        (c) => c !== HELPED_CONDITION_LABEL && c.trim().toLowerCase() !== "helped",
      );
      await admin
        .from("encounter_combatants")
        .update({ conditions: nextCasterConds })
        .eq("id", caster.id);
      await broadcastCampaignEventServer(
        input.campaignId,
        "combat",
        "fields_updated",
        {
          combatantId: caster.id,
          encounterId: input.encounterId,
          patch: { conditions: nextCasterConds },
        },
      );
    }

    // ── 2-STAGE SPELL ATTACK (STAGE 1: HIT d20 ONLY for Player Hits — HP untouched until Damage Roll!) ──
    if (!isDm && resolution.isHit) {
      if (condMods.consumeGuidingBolt) {
        await admin
          .from("encounter_combatants")
          .update({ conditions: targetConditions })
          .eq("id", target.id);
      }

      const baseSpellDice = profile.diceFormula ?? "1d8";
      const recommendedDamageDice = buildCritDoubledDamageFormula(
        baseSpellDice,
        resolution.isCrit,
      );
      const spellDmgType = profile.damageType ?? "spell";
      const bonusTags: string[] = [];
      const bonusDamageParts: PendingDamageBonusPart[] = [];
      if (
        (target.conditions ?? []).some(
          (c) => c.trim().toLowerCase() === "hex",
        )
      ) {
        const hexDice = resolution.isCrit ? "2d6" : "1d6";
        bonusTags.push(`Hex +${hexDice} Necrotic`);
        bonusDamageParts.push({ label: "Hex", dice: hexDice });
      }

      const { data: freshEnc } = await admin
        .from("encounters")
        .select("description")
        .eq("id", input.encounterId)
        .maybeSingle();
      const currentDesc = freshEnc?.description ?? encRes.data.description;
      const needsDmDamageApproval = readEncounterApprovalPolicy(currentDesc);

      const pendingDamage: PendingDamageRoll = {
        pendingId: `dmg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        campaignId: input.campaignId,
        encounterId: input.encounterId,
        requesterUserId: user.id,
        attackerId: caster.id,
        attackerCharId: caster.character_id,
        attackerName: caster.name,
        targetId: target.id,
        targetName: target.name,
        sourceKind: "spell",
        sourceName: sp.name,
        hitNaturalD20: resolution.naturalD20,
        hitBonus: atkBonus,
        hitTotal: resolution.attackTotal,
        blessBonus: resolution.blessBonus,
        hitBreakdown: resolution.attackBreakdown ?? null,
        targetAc: target.armor_class,
        isCrit: resolution.isCrit,
        recommendedDamageDice,
        damageType: spellDmgType,
        bonusTags,
        bonusDamageParts,
        approved: !needsDmDamageApproval,
        approvedDamageDice: recommendedDamageDice,
        damageMultiplier: 1,
        isMelee: profile.isMelee,
        isReaction: false,
        spellSpeedPenaltyFeet: profile.speedPenaltyFeet,
        spellAppliesCondition: profile.appliesCondition,
        spellDuration: sp.duration ?? null,
        spellConcentration: Boolean(sp.concentration),
        createdAt: Date.now(),
        attackResultDismissed: !needsDmDamageApproval,
        exp: Date.now() + 5 * 60_000,
      };

      const existingPending = readEncounterPendingDamageRolls(currentDesc);
      await admin
        .from("encounters")
        .update({
          description: writeEncounterSystemMeta(currentDesc, {
            pendingDamageRolls: [...existingPending, pendingDamage],
          }),
        })
        .eq("id", input.encounterId);

      const hitTag = resolution.attackBreakdown
        ? `[Hit: ${resolution.attackBreakdown} vs AC ${target.armor_class}]`
        : formatTwoStageCombatLog({
            hitNaturalD20: resolution.naturalD20,
            hitBonus: atkBonus,
            hitTotal: resolution.attackTotal,
            targetAc: target.armor_class,
          });
      const hitSummary = `✨ ${caster.name} merapal ${sp.name} → ${target.name}: ${
        resolution.isCrit ? "CRITICAL HIT!" : "KENA!"
      } ${hitTag} — ${
        needsDmDamageApproval
          ? "Menunggu DM izinkan Roll Damage"
          : `Siap Lempar Damage (${recommendedDamageDice})`
      }`;

      await broadcastCampaignEventServer(
        input.campaignId,
        "combat",
        "attack_hit_rolled",
        {
          encounterId: input.encounterId,
          attackerName: caster.name,
          targetName: target.name,
          sourceName: sp.name,
          isCrit: resolution.isCrit,
          summary: hitSummary,
        },
      );
      await broadcastCampaignEventServer(
        input.campaignId,
        "combat",
        needsDmDamageApproval ? "damage_approval_requested" : "damage_roll_approved",
        {
          pendingDamage,
          targetUserId: user.id,
        },
      );

      return {
        ok: true,
        data: {
          category: "attack",
          economy: spellEconomy,
          spellName: sp.name,
          spellLevel: sp.level,
          casterId: caster.id,
          casterName: caster.name,
          targetId: target.id,
          targetName: target.name,
          attackResolution: {
            ...resolution,
            damageTotal: 0,
            damageBreakdown: null,
            damageFormula: recommendedDamageDice,
          },
          healTotal: null,
          healBreakdown: null,
          saveDamageTotal: null,
          saveDamageBreakdown: null,
          spellSaveDc: saveDc,
          saveAbility: null,
          halfOnSave: false,
          appliesCondition: profile.appliesCondition,
          speedPenaltyFeet: profile.speedPenaltyFeet,
          targetHpAfter: target.hp_current,
          targetConditions,
          conditionNotes: condMods.reasons,
          pendingDamage,
          summary: hitSummary,
        },
      };
    }

    let nextMoveUsed = target.movement_used;
    if (resolution.isHit) {
      // Auto-roll Hex (+1d6 / +2d6 on Crit) on 1-stage spell attack hits as well!
      if ((target.conditions ?? []).some((c) => c.trim().toLowerCase().startsWith("hex"))) {
        const hexDice = resolution.isCrit ? "2d6" : "1d6";
        const hexRoll = roll(hexDice);
        resolution = {
          ...resolution,
          damageTotal: resolution.damageTotal + Math.max(1, hexRoll.total),
          damageBreakdown: `${resolution.damageBreakdown ?? resolution.damageFormula} + Hex ${hexDice}(${hexRoll.total})`,
        };
      }
      const hpRes = applyCombatantHpDelta(
        rowToCombatantState(target),
        -resolution.damageTotal,
        { isCriticalHit: resolution.isCrit },
      );
      targetHpAfter = hpRes.hpCurrent;

      if (profile.appliesCondition && !targetConditions.includes(profile.appliesCondition)) {
        targetConditions.push(profile.appliesCondition);
      }
      if (profile.speedPenaltyFeet > 0) {
        nextMoveUsed = Math.min(
          target.movement_max,
          target.movement_used + profile.speedPenaltyFeet,
        );
      }

      await admin
        .from("encounter_combatants")
        .update({
          hp_current: hpRes.hpCurrent,
          hp_temp: hpRes.hpTemp,
          is_concentrating: hpRes.isConcentrating,
          death_save_successes: hpRes.deathSaveSuccesses,
          death_save_failures: hpRes.deathSaveFailures,
          conditions: targetConditions,
          movement_used: nextMoveUsed,
        })
        .eq("id", target.id);

      if (target.kind === "pc" && target.character_id) {
        await syncPcCombatantToCharacter(target.character_id, {
          hit_points_current: hpRes.hpCurrent,
          hit_points_temp: hpRes.hpTemp,
        });
      }
      if (target.is_concentrating && hpRes.hpCurrent <= 0) {
        await clearConcentrationEffectsForCaster(
          admin,
          input.campaignId,
          input.encounterId,
          target.id,
        );
      }
      if (hpRes.hpCurrent <= 0 && isPvpDuelCast) {
        await checkAndFinalizePvpDuelIfFallen({
          admin,
          encounter: encRes.data,
          fallenCombatantId: target.id,
          attackerCombatantId: caster.id,
          actorUserId: user.id,
        });
      }
    } else if (condMods.consumeGuidingBolt) {
      await admin
        .from("encounter_combatants")
        .update({ conditions: targetConditions })
        .eq("id", target.id);
    }

    const effectTag = resolution.isHit
      ? [
          profile.appliesCondition ? `+${profile.appliesCondition}` : null,
          profile.speedPenaltyFeet > 0
            ? `-${feetToSquares(profile.speedPenaltyFeet)} sq gerak`
            : null,
        ]
          .filter(Boolean)
          .join(", ")
      : "";
    const summary = `✨ ${caster.name} merapal ${sp.name} → ${target.name}: ${
      resolution.isCrit
        ? `CRITICAL HIT! -${resolution.damageTotal} HP`
        : resolution.isHit
          ? `KENA! -${resolution.damageTotal} HP`
          : "MELESET!"
    }${effectTag ? ` (${effectTag})` : ""} [d20=${resolution.naturalD20}+${atkBonus}=${resolution.attackTotal} vs AC ${target.armor_class}]`;

    await admin.from("activity_log").insert([
      {
        campaign_id: input.campaignId,
        actor_id: user.id,
        verb: "combat.attack",
        entity_type: "encounter",
        entity_id: input.encounterId,
        summary: summary.slice(0, 300),
        visibility: target.is_hidden ? "dm" : "party",
      },
      {
        campaign_id: input.campaignId,
        actor_id: user.id,
        verb: "character.combat_spell",
        entity_type: "character",
        entity_id: caster.character_id,
        summary: `${summary}${encRes.data.name ? ` (di ${encRes.data.name})` : ""}`.slice(0, 300),
        visibility: "party",
      },
    ]);

    await broadcastCampaignEventServer(
      input.campaignId,
      "combat",
      "attack_resolved",
      {
        encounterId: input.encounterId,
        attackerId: caster.id,
        attackerCharId: caster.character_id,
        attackerKind: caster.kind,
        attackerName: caster.name,
        weaponName: sp.name,
        sourceKind: "spell",
        targetId: target.id,
        targetCharId: target.character_id,
        targetKind: target.kind,
        targetName: target.name,
        outcome: resolution.outcome,
        isHit: resolution.isHit,
        isCrit: resolution.isCrit,
        damageTotal: resolution.damageTotal,
        summary,
        hpCurrent: targetHpAfter,
        conditions: targetConditions,
      },
    );

    return {
      ok: true,
      data: {
        category: "attack",
        economy: spellEconomy,
        spellName: sp.name,
        spellLevel: sp.level,
        casterName: caster.name,
        targetId: target.id,
        targetName: target.name,
        attackResolution: resolution,
        healTotal: null,
        healBreakdown: null,
        saveDamageTotal: null,
        saveDamageBreakdown: null,
        spellSaveDc: saveDc,
        saveAbility: null,
        halfOnSave: false,
        appliesCondition: resolution.isHit ? profile.appliesCondition : null,
        speedPenaltyFeet: resolution.isHit ? profile.speedPenaltyFeet : 0,
        targetHpAfter,
        targetConditions,
        conditionNotes: condMods.reasons,
        summary,
      },
    };
  }

  // ── 2. SPELL HEAL ──
  if (profile.category === "heal") {
    const healTarget = target ?? caster;
    const baseDice = profile.diceFormula ?? "1d8";
    const healFormula =
      profile.addsSpellMod && castMod !== 0
        ? `${baseDice}${castMod >= 0 ? `+${castMod}` : castMod}`
        : baseDice;
    const rolled = roll(healFormula);
    const healTotal = Math.max(1, rolled.total);

    const hpRes = applyCombatantHpDelta(rowToCombatantState(healTarget), healTotal);
    const healedConditions = stripKoConditionsOnRevive(
      healTarget.hp_current,
      hpRes.hpCurrent,
      healTarget.conditions,
    );
    await admin
      .from("encounter_combatants")
      .update({
        hp_current: hpRes.hpCurrent,
        death_save_successes: hpRes.deathSaveSuccesses,
        death_save_failures: hpRes.deathSaveFailures,
        conditions: healedConditions,
      })
      .eq("id", healTarget.id);

    if (healTarget.kind === "pc" && healTarget.character_id) {
      await syncPcCombatantToCharacter(healTarget.character_id, {
        hit_points_current: hpRes.hpCurrent,
        death_save_successes: hpRes.deathSaveSuccesses,
        death_save_failures: hpRes.deathSaveFailures,
        active_conditions: healedConditions,
      });
    }

    const summary = `💚 ${caster.name} merapal ${sp.name} pada ${healTarget.name}: pulih +${healTotal} HP (${rolled.breakdown}) → ${hpRes.hpCurrent}/${healTarget.hp_max} HP!`;

    await admin.from("activity_log").insert([
      {
        campaign_id: input.campaignId,
        actor_id: user.id,
        verb: "combat.spell_heal",
        entity_type: "encounter",
        entity_id: input.encounterId,
        summary: summary.slice(0, 300),
        visibility: "party",
      },
      {
        campaign_id: input.campaignId,
        actor_id: user.id,
        verb: "character.combat_spell",
        entity_type: "character",
        entity_id: caster.character_id,
        summary: `${summary}${encRes.data.name ? ` (di ${encRes.data.name})` : ""}`.slice(0, 300),
        visibility: "party",
      },
    ]);

    await broadcastCampaignEventServer(
      input.campaignId,
      "combat",
      "fields_updated",
      {
        combatantId: healTarget.id,
        encounterId: input.encounterId,
        casterCharId: caster.character_id,
        healTotal,
        spellName: sp.name,
        patch: {
          hp_current: hpRes.hpCurrent,
          death_save_successes: hpRes.deathSaveSuccesses,
          death_save_failures: hpRes.deathSaveFailures,
          conditions: healedConditions,
        },
        toastSummary: summary,
      },
    );

    return {
      ok: true,
      data: {
        category: "heal",
        economy: spellEconomy,
        spellName: sp.name,
        spellLevel: sp.level,
        casterName: caster.name,
        targetId: healTarget.id,
        targetName: healTarget.name,
        attackResolution: null,
        healTotal,
        healBreakdown: rolled.breakdown,
        saveDamageTotal: null,
        saveDamageBreakdown: null,
        spellSaveDc: saveDc,
        saveAbility: null,
        halfOnSave: false,
        appliesCondition: null,
        speedPenaltyFeet: 0,
        targetHpAfter: hpRes.hpCurrent,
        targetConditions: healedConditions,
        conditionNotes: [],
        summary,
      },
    };
  }

  // ── 3. SPELL SAVING THROW ──
  if (profile.category === "save") {
    let saveDamageTotal: number | null = null;
    let saveDamageBreakdown: string | null = null;
    if (profile.diceFormula) {
      const dmgRoll = roll(profile.diceFormula);
      saveDamageTotal = Math.max(0, dmgRoll.total);
      saveDamageBreakdown = dmgRoll.breakdown;
    }

    const saveAbLabel = (profile.saveAbility ?? "dex").toUpperCase();
    const dmgPart =
      saveDamageTotal !== null
        ? ` · Damage ${saveDamageTotal} (${saveDamageBreakdown})${profile.halfOnSave ? " [Save=½]" : ""}`
        : "";
    const condPart = profile.appliesCondition
      ? ` · Efek gagal: ${profile.appliesCondition}`
      : "";
    const targetPart = target ? ` ke ${target.name}` : "";
    const summary = `🔥 ${caster.name} merapal ${sp.name}${targetPart}! Target wajib ${saveAbLabel} Save DC ${saveDc}${dmgPart}${condPart}`;

    await admin.from("activity_log").insert([
      {
        campaign_id: input.campaignId,
        actor_id: user.id,
        verb: "combat.spell_save",
        entity_type: "encounter",
        entity_id: input.encounterId,
        summary: summary.slice(0, 300),
        visibility: "party",
      },
      {
        campaign_id: input.campaignId,
        actor_id: user.id,
        verb: "character.combat_spell",
        entity_type: "character",
        entity_id: caster.character_id,
        summary: `${summary}${encRes.data.name ? ` (di ${encRes.data.name})` : ""}`.slice(0, 300),
        visibility: "party",
      },
    ]);

    await broadcastCampaignEventServer(
      input.campaignId,
      "combat",
      "spell_save_cast",
      {
        encounterId: input.encounterId,
        casterId: caster.id,
        casterName: caster.name,
        spellName: sp.name,
        duration: sp.duration ?? null,
        concentration: Boolean(sp.concentration),
        targetId: target?.id ?? null,
        targetName: target?.name ?? null,
        spellSaveDc: saveDc,
        saveAbility: profile.saveAbility ?? "dex",
        damageTotal: saveDamageTotal ?? 0,
        halfOnSave: profile.halfOnSave,
        appliesCondition: profile.appliesCondition,
        summary,
      },
    );

    return {
      ok: true,
      data: {
        category: "save",
        economy: spellEconomy,
        spellName: sp.name,
        spellLevel: sp.level,
        casterId: caster.id,
        casterName: caster.name,
        duration: sp.duration ?? null,
        concentration: Boolean(sp.concentration),
        targetId: target?.id ?? null,
        targetName: target?.name ?? null,
        attackResolution: null,
        healTotal: null,
        healBreakdown: null,
        saveDamageTotal,
        saveDamageBreakdown,
        spellSaveDc: saveDc,
        saveAbility: profile.saveAbility ?? "dex",
        halfOnSave: profile.halfOnSave,
        appliesCondition: profile.appliesCondition,
        speedPenaltyFeet: 0,
        targetHpAfter: target?.hp_current ?? null,
        targetConditions: target?.conditions ?? [],
        conditionNotes: [],
        summary,
      },
    };
  }

  // ── 4. SPELL UTILITY / BUFF / ENEMY MARK (e.g. Shield, Hunter's Mark, Hex, Bless) ──
  if (sp.slug?.toLowerCase() === "shield" || /^shield$/i.test(sp.name.trim())) {
    const alreadyShielded = (caster.conditions ?? []).includes("Shield (+5 AC)");
    const nextAc = alreadyShielded ? caster.armor_class : caster.armor_class + 5;
    const nextCasterConds = Array.from(
      new Set([...(caster.conditions ?? []), "Shield (+5 AC)"]),
    );
    const shw = !alreadyShielded ? readShieldRefundWindow(caster.notes) : null;
    const blockedHit = Boolean(shw && !shw.isCrit && shw.damageTotal > 0 && shw.attackTotal < nextAc);
    const clearedNotes = writeShieldRefundWindow(caster.notes, null);
    const shieldPatch: Database["public"]["Tables"]["encounter_combatants"]["Update"] = {
      armor_class: nextAc,
      conditions: nextCasterConds,
      notes: clearedNotes,
      ...(blockedHit && shw
        ? {
            hp_current: shw.hpBefore,
            hp_temp: shw.hpTempBefore,
            is_concentrating: shw.wasConcentrating,
            death_save_successes: shw.deathSuccessesBefore,
            death_save_failures: shw.deathFailuresBefore,
          }
        : {}),
    };
    await admin
      .from("encounter_combatants")
      .update(shieldPatch)
      .eq("id", caster.id);
    if (blockedHit && shw && caster.character_id) {
      await syncPcCombatantToCharacter(caster.character_id, {
        hit_points_current: shw.hpBefore,
        hit_points_temp: shw.hpTempBefore,
        death_save_successes: shw.deathSuccessesBefore,
        death_save_failures: shw.deathFailuresBefore,
      });
    }
    const shieldSummary =
      blockedHit && shw
        ? `🟣 ${caster.name} merapal Shield! AC naik +5 → AC ${nextAc} — Serangan (${shw.attackTotal}) TERTANGKIS! +${shw.damageTotal} HP dikembalikan!`
        : `🟣 ${caster.name} merapal Shield! AC naik +5 → AC ${nextAc} hingga awal giliran berikutnya!`;
    await broadcastCampaignEventServer(
      input.campaignId,
      "combat",
      "fields_updated",
      {
        combatantId: caster.id,
        encounterId: input.encounterId,
        patch: shieldPatch,
        toastSummary: shieldSummary,
      },
    );
    return {
      ok: true,
      data: {
        category: "utility",
        economy: spellEconomy,
        spellName: sp.name,
        spellLevel: sp.level,
        casterName: caster.name,
        targetId: caster.id,
        targetName: caster.name,
        attackResolution: null,
        healTotal: blockedHit && shw ? shw.damageTotal : null,
        healBreakdown: null,
        saveDamageTotal: null,
        saveDamageBreakdown: null,
        spellSaveDc: saveDc,
        saveAbility: null,
        halfOnSave: false,
        appliesCondition: "Shield (+5 AC)",
        speedPenaltyFeet: 0,
        targetHpAfter: blockedHit && shw ? shw.hpBefore : caster.hp_current,
        targetConditions: nextCasterConds,
        conditionNotes: [`AC +5 → AC ${nextAc}`],
        summary: shieldSummary,
      },
    };
  }
  const appliedUtilCond = profile.appliesCondition ?? (/^bless$/i.test(sp.name) ? "Bless" : null);
  const utilTarget = target ?? (profile.targetKind !== "enemy" ? caster : null);
  let nextUtilityTargetConds = utilTarget?.conditions ?? [];
  if (appliedUtilCond && utilTarget) {
    // If transferring Hunter's Mark / Hex, clear the old mark from any previously marked combatant
    if (isMarkTransferSpell) {
      for (const prevMarked of allCombs) {
        if (
          prevMarked.id !== utilTarget.id &&
          (prevMarked.conditions ?? []).includes(appliedUtilCond)
        ) {
          const stripped = (prevMarked.conditions ?? []).filter(
            (c) => c !== appliedUtilCond,
          );
          await admin
            .from("encounter_combatants")
            .update({ conditions: stripped })
            .eq("id", prevMarked.id);
          await broadcastCampaignEventServer(
            input.campaignId,
            "combat",
            "fields_updated",
            {
              combatantId: prevMarked.id,
              encounterId: input.encounterId,
              patch: { conditions: stripped },
            },
          );
        }
      }
    }
    const alreadyHadCond = (utilTarget.conditions ?? []).includes(appliedUtilCond);
    nextUtilityTargetConds = alreadyHadCond
      ? [...(utilTarget.conditions ?? [])]
      : [...(utilTarget.conditions ?? []), appliedUtilCond];
    const isShieldOfFaith = appliedUtilCond === "Shield of Faith (+2 AC)";
    const nextUtilAc =
      isShieldOfFaith && !alreadyHadCond
        ? utilTarget.armor_class + 2
        : utilTarget.armor_class;

    // Persist round-based / until-rest Spell Duration metadata inside utilTarget.notes (`[FX:...]`)
    const parsedDur = parseSpellDurationRule(sp.duration, sp.concentration);
    let nextTargetNotes = utilTarget.notes ?? null;
    let formattedDurationText = sp.duration || "Konsentrasi";
    if (parsedDur) {
      const fxPayload: ActiveSpellEffect = {
        condition: appliedUtilCond,
        spellName: sp.name,
        casterId: caster.id,
        casterName: caster.name,
        durationKind: parsedDur.durationKind,
        remainingRounds: parsedDur.rounds,
        totalRounds: parsedDur.rounds,
        concentration: parsedDur.concentration,
      };
      nextTargetNotes = upsertActiveSpellEffect(utilTarget.notes, fxPayload);
      formattedDurationText = formatActiveSpellEffectDuration(fxPayload);
    }

    await admin
      .from("encounter_combatants")
      .update({
        conditions: nextUtilityTargetConds,
        notes: nextTargetNotes,
        ...(isShieldOfFaith && !alreadyHadCond ? { armor_class: nextUtilAc } : {}),
      })
      .eq("id", utilTarget.id);
    if (utilTarget.kind === "pc" && utilTarget.character_id) {
      await syncPcCombatantToCharacter(utilTarget.character_id, {
        active_conditions: nextUtilityTargetConds,
      });
    }
    await broadcastCampaignEventServer(
      input.campaignId,
      "combat",
      "fields_updated",
      {
        combatantId: utilTarget.id,
        encounterId: input.encounterId,
        patch: {
          conditions: nextUtilityTargetConds,
          notes: nextTargetNotes,
          ...(isShieldOfFaith && !alreadyHadCond ? { armor_class: nextUtilAc } : {}),
        },
        conditionOrigin: {
          combatantId: utilTarget.id,
          condition: appliedUtilCond,
          sourceName: `${caster.name} (${sp.name})`,
          durationText: formattedDurationText,
        },
      },
    );
  }

  const targetPart = target ? ` pada ${target.name}` : "";
  const favoredEnemyRemaining = Math.max(
    0,
    favoredEnemyQuota - (favoredEnemyUsedBefore + 1),
  );
  const summary = isFreeMarkTransfer
    ? `🎯 ${caster.name} memindahkan ${sp.name} (Gratis · Bonus Action)${targetPart}!`
    : isFreeFavoredEnemyCast
      ? `🎯 ${caster.name} menandai ${target?.name ?? "musuh"} dengan ${sp.name} (Favored Enemy Gratis — sisa ${favoredEnemyRemaining}/${favoredEnemyQuota}×)!`
      : `✨ ${caster.name} mengaktifkan ${sp.name}${targetPart}!`;

  await admin.from("activity_log").insert([
    {
      campaign_id: input.campaignId,
      actor_id: user.id,
      verb: "combat.spell_utility",
      entity_type: "encounter",
      entity_id: input.encounterId,
      summary: summary.slice(0, 300),
      visibility: "party",
    },
    {
      campaign_id: input.campaignId,
      actor_id: user.id,
      verb: "character.combat_spell",
      entity_type: "character",
      entity_id: caster.character_id,
      summary: `${summary}${encRes.data.name ? ` (di ${encRes.data.name})` : ""}`.slice(0, 300),
      visibility: "party",
    },
  ]);

  await broadcastCampaignEventServer(
    input.campaignId,
    "combat",
    "spell_cast",
    {
      encounterId: input.encounterId,
      characterId: caster.character_id,
      spellName: sp.name,
      targetId: target?.id ?? null,
      appliedCondition: appliedUtilCond,
      casterName: caster.name,
      durationText: sp.duration || null,
      summary,
    },
  );

  return {
    ok: true,
    data: {
      category: "utility",
      economy: spellEconomy,
      spellName: sp.name,
      spellLevel: sp.level,
      casterName: caster.name,
      targetId: target?.id ?? null,
      targetName: target?.name ?? null,
      attackResolution: null,
      healTotal: null,
      healBreakdown: null,
      saveDamageTotal: null,
      saveDamageBreakdown: null,
      spellSaveDc: saveDc,
      saveAbility: null,
      halfOnSave: false,
      appliesCondition: appliedUtilCond,
      speedPenaltyFeet: 0,
      targetHpAfter: target?.hp_current ?? null,
      targetConditions: nextUtilityTargetConds,
      conditionNotes: isFreeMarkTransfer ? ["Pindah Gratis (Konsentrasi Aktif)"] : [],
      summary,
    },
  };
}

export async function rollMonsterSpellSaveAction(input: {
  encounterId: string;
  targetCombatantId: string;
  spellName: string;
  spellSaveDc: number;
  saveAbility: "str" | "dex" | "con" | "int" | "wis" | "cha";
  baseDamage: number;
  halfOnSave: boolean;
  appliesCondition?: string | null;
  casterId?: string | null;
  casterName?: string | null;
  duration?: string | null;
  concentration?: boolean;
}): Promise<
  CombatActionResult<{
    naturalD20: number;
    saveMod: number;
    saveTotal: number;
    saved: boolean;
    appliedDamage: number;
    hpCurrent: number;
    conditions: string[];
    summary: string;
  }>
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: target } = await admin
    .from("encounter_combatants")
    .select("*")
    .eq("id", input.targetCombatantId)
    .eq("encounter_id", input.encounterId)
    .maybeSingle();

  if (!target) return { ok: false, error: "Target tidak ditemukan." };

  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", target.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat melempar Saving Throw musuh." };
  }

  let saveMod = input.saveAbility === "dex" ? target.dex_tiebreaker : 0;
  if (target.monster_id) {
    const { data: mon } = await admin
      .from("monsters")
      .select("str, dex, con, int, wis, cha")
      .eq("id", target.monster_id)
      .maybeSingle();
    if (mon) {
      saveMod = abilityModifier(mon[input.saveAbility] ?? 10);
    }
  } else if (target.character_id) {
    const [pcCharRes, pcAbilRes] = await Promise.all([
      admin
        .from("characters")
        .select("level, saving_throw_proficiencies")
        .eq("id", target.character_id)
        .maybeSingle(),
      admin
        .from("character_abilities")
        .select("str, dex, con, int, wis, cha")
        .eq("character_id", target.character_id)
        .maybeSingle(),
    ]);
    if (pcAbilRes.data) {
      const base = abilityModifier(pcAbilRes.data[input.saveAbility] ?? 10);
      const saveProfs = Array.isArray(pcCharRes.data?.saving_throw_proficiencies)
        ? (pcCharRes.data!.saving_throw_proficiencies as string[]).map((s) =>
            s.toLowerCase(),
          )
        : [];
      const prof = saveProfs.includes(input.saveAbility)
        ? proficiencyBonus(pcCharRes.data?.level ?? 1)
        : 0;
      saveMod = base + prof;
    }
  }

  const naturalD20 = roll("1d20").total;
  const blessSave = rollBlessAttackBonus(target.conditions);
  const saveTotal = naturalD20 + saveMod + blessSave.bonus;
  const saved = saveTotal >= input.spellSaveDc;
  const appliedDamage = saved
    ? input.halfOnSave
      ? Math.floor(Math.max(0, input.baseDamage) / 2)
      : 0
    : Math.max(0, input.baseDamage);

  let nextConditions = [...(target.conditions ?? [])];
  let nextNotes = target.notes ?? null;
  if (!saved && input.appliesCondition) {
    if (!nextConditions.includes(input.appliesCondition)) {
      nextConditions = [...nextConditions, input.appliesCondition];
    }
    // Persist `[FX:...]` metadata on failed Save spells (e.g. Hold Person, Entangle, Bane)
    // so round duration ticks down AND Concentration break cleanly clears the condition!
    const parsedDur = parseSpellDurationRule(
      input.duration ?? (input.concentration ? "1 minute" : null),
      Boolean(input.concentration),
    );
    if (parsedDur) {
      nextNotes = upsertActiveSpellEffect(nextNotes, {
        condition: input.appliesCondition,
        spellName: input.spellName,
        casterId: input.casterId ?? null,
        casterName: input.casterName ?? null,
        durationKind: parsedDur.durationKind,
        remainingRounds: parsedDur.rounds,
        totalRounds: parsedDur.rounds,
        concentration: parsedDur.concentration,
      });
    }
  }

  const hpRes =
    appliedDamage > 0
      ? applyCombatantHpDelta(rowToCombatantState(target), -appliedDamage)
      : {
          hpCurrent: target.hp_current,
          hpTemp: target.hp_temp,
          isConcentrating: target.is_concentrating,
          deathSaveSuccesses: target.death_save_successes,
          deathSaveFailures: target.death_save_failures,
        };

  await admin
    .from("encounter_combatants")
    .update({
      hp_current: hpRes.hpCurrent,
      hp_temp: hpRes.hpTemp,
      is_concentrating: hpRes.isConcentrating,
      death_save_successes: hpRes.deathSaveSuccesses,
      death_save_failures: hpRes.deathSaveFailures,
      conditions: nextConditions,
      notes: nextNotes,
    })
    .eq("id", target.id);

  if (target.kind === "pc" && target.character_id) {
    await syncPcCombatantToCharacter(target.character_id, {
      hit_points_current: hpRes.hpCurrent,
      hit_points_temp: hpRes.hpTemp,
      death_save_successes: hpRes.deathSaveSuccesses,
      death_save_failures: hpRes.deathSaveFailures,
      ...(!saved && input.appliesCondition
        ? { active_conditions: nextConditions }
        : {}),
    });
    await broadcastCampaignEventServer(target.campaign_id, "character", "pc_damaged", {
      characterId: target.character_id,
      hpCurrent: hpRes.hpCurrent,
      hpTemp: hpRes.hpTemp,
    });
  }
  if (hpRes.hpCurrent <= 0) {
    if (target.is_concentrating) {
      await clearConcentrationEffectsForCaster(
        admin,
        target.campaign_id,
        input.encounterId,
        target.id,
      );
    }
    const { data: encRow } = await admin
      .from("encounters")
      .select("id, campaign_id, name, description, round_number, status")
      .eq("id", input.encounterId)
      .maybeSingle();
    if (encRow && isPvpDuelEncounter(encRow)) {
      await checkAndFinalizePvpDuelIfFallen({
        admin,
        encounter: encRow,
        fallenCombatantId: target.id,
        actorUserId: user.id,
      });
    }
  }

  const sign = saveMod >= 0 ? "+" : "";
  const summary = `🎲 ${target.name} ${input.saveAbility.toUpperCase()} Save vs ${input.spellName} (DC ${input.spellSaveDc}): d20=${naturalD20}${sign}${saveMod}=${saveTotal} → ${
    saved ? "BERHASIL" : "GAGAL"
  }${appliedDamage > 0 ? ` (-${appliedDamage} HP)` : ""}${
    !saved && input.appliesCondition ? ` + ${input.appliesCondition}` : ""
  }`;

  await admin.from("activity_log").insert({
    campaign_id: target.campaign_id,
    actor_id: user.id,
    verb: "combat.spell_save_result",
    entity_type: "encounter",
    entity_id: input.encounterId,
    summary: summary.slice(0, 300),
    visibility: target.is_hidden ? "dm" : "party",
  });

  await broadcastCampaignEventServer(
    target.campaign_id,
    "combat",
    "fields_updated",
    {
      combatantId: target.id,
      encounterId: input.encounterId,
      patch: {
        hp_current: hpRes.hpCurrent,
        hp_temp: hpRes.hpTemp,
        is_concentrating: hpRes.isConcentrating,
        death_save_successes: hpRes.deathSaveSuccesses,
        death_save_failures: hpRes.deathSaveFailures,
        conditions: nextConditions,
        notes: nextNotes,
      },
      toastSummary: summary,
    },
  );

  return {
    ok: true,
    data: {
      naturalD20,
      saveMod,
      saveTotal,
      saved,
      appliedDamage,
      hpCurrent: hpRes.hpCurrent,
      conditions: nextConditions,
      summary,
    },
  };
}

// =============================================================================
// v1.17.0: DM Quick Summon to Battle Map, Reset Encounter, & Force-Close Victory
// =============================================================================

export async function summonPlayersToBattleMapAction(input: {
  campaignId: string;
  encounterId: string;
}): Promise<CombatActionResult<{ encounterName: string }>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", input.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat menarik pemain ke Battle Map." };
  }

  const { data: enc } = await admin
    .from("encounters")
    .select("id, name, status, is_visible_to_players, campaign_id")
    .eq("id", input.encounterId)
    .eq("campaign_id", input.campaignId)
    .maybeSingle();

  if (!enc) return { ok: false, error: "Encounter tidak ditemukan." };

  // Auto-open player visibility if DM summons party during Formation so players see the map immediately
  if (!enc.is_visible_to_players && enc.status !== "completed") {
    await admin
      .from("encounters")
      .update({ is_visible_to_players: true })
      .eq("id", enc.id);
  }

  await broadcastCampaignEventServer(
    input.campaignId,
    "combat",
    "summon_battle_map",
    {
      encounterId: enc.id,
      encounterName: enc.name,
      status: enc.status,
      isVisibleToPlayers: true,
    },
  );

  return { ok: true, data: { encounterName: enc.name } };
}

export async function resetEncounterAction(
  encounterId: string,
): Promise<CombatActionResult<{ encounterName: string }>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: enc } = await admin
    .from("encounters")
    .select("id, name, description, campaign_id")
    .eq("id", encounterId)
    .maybeSingle();

  if (!enc) return { ok: false, error: "Encounter tidak ditemukan." };

  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", enc.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat mereset encounter." };
  }

  // 1. Reset encounter header back to Fase Formasi / Round 1
  const { error: encErr } = await admin
    .from("encounters")
    .update({
      status: "prep",
      round_number: 1,
      active_turn_index: 0,
    })
    .eq("id", enc.id);

  if (encErr) return { ok: false, error: encErr.message };

  // 2. Restore monsters (and downed/duel PCs) + revert Shield (+5 AC) + clear system tags ([FX]/[FE]/[CF]/[SHW])!
  const { data: combatants } = await admin
    .from("encounter_combatants")
    .select("id, kind, character_id, hp_current, hp_max, armor_class, conditions, notes")
    .eq("encounter_id", enc.id);

  const isDuelReset = isPvpDuelEncounter(enc);
  const allPcsDown =
    (combatants ?? []).some((c) => c.kind === "pc") &&
    (combatants ?? [])
      .filter((c) => c.kind === "pc")
      .every((c) => c.hp_current <= 0);

  for (const c of combatants ?? []) {
    const hadShield = (c.conditions ?? []).includes("Shield (+5 AC)");
    const cleanNotes = stripCombatantSystemNotes(c.notes) || null;
    const patch: Database["public"]["Tables"]["encounter_combatants"]["Update"] = {
      initiative: 0,
      conditions: [],
      notes: cleanNotes,
      action_used: false,
      bonus_action_used: false,
      reaction_used: false,
      movement_used: 0,
      is_concentrating: false,
      ...(hadShield ? { armor_class: Math.max(1, c.armor_class - 5) } : {}),
    };
    if (c.kind === "monster" || isDuelReset || allPcsDown) {
      patch.hp_current = c.hp_max;
      patch.hp_temp = 0;
      patch.death_save_successes = 0;
      patch.death_save_failures = 0;
    }
    await admin.from("encounter_combatants").update(patch).eq("id", c.id);
    if (c.kind === "pc" && c.character_id && (isDuelReset || allPcsDown)) {
      await syncPcCombatantToCharacter(c.character_id, {
        hit_points_current: c.hp_max,
        hit_points_temp: 0,
        death_save_successes: 0,
        death_save_failures: 0,
      });
    }
  }

  await broadcastCampaignEventServer(
    enc.campaign_id,
    "combat",
    "encounter_reset",
    {
      encounterId: enc.id,
      encounterName: enc.name,
      status: "prep",
      roundNumber: 1,
      activeTurnIndex: 0,
    },
  );

  return { ok: true, data: { encounterName: enc.name } };
}

export async function forceCloseBossVictoryAction(input: {
  campaignId: string;
  victoryId: string;
}): Promise<CombatActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", input.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat menutup paksa layar kemenangan." };
  }

  await broadcastCampaignEventServer(
    input.campaignId,
    "combat",
    "boss_victory_force_close",
    {
      victoryId: input.victoryId,
    },
  );

  return { ok: true };
}

export interface PartyGameOverPayload {
  gameOverId: string;
  campaignId: string;
  encounterId: string;
  encounterName: string;
  roundsSurvived: number;
  playerStats: Array<{
    characterId: string;
    characterName: string;
    className: string | null;
    damageDealt: number;
    damageTaken: number;
    hits: number;
    criticalHits: number;
  }>;
  triggeredAt: string;
}

/**
 * DM-only Force Game Over / TPK ("💀 Party Gugur — Game Over"):
 * Marks encounter completed WITHOUT distributing XP/gold/loot and broadcasts dramatic Game Over modal to all players.
 */
export async function triggerPartyGameOverAction(input: {
  campaignId: string;
  encounterId: string;
  encounterName: string;
  roundsSurvived: number;
  playerStats: PartyGameOverPayload["playerStats"];
}): Promise<CombatActionResult<{ payload: PartyGameOverPayload }>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", input.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat mengakhiri pertarungan sebagai Game Over." };
  }

  await admin
    .from("encounters")
    .update({ status: "completed" })
    .eq("id", input.encounterId);

  const payload: PartyGameOverPayload = {
    gameOverId: `tpk-${Date.now().toString(36)}`,
    campaignId: input.campaignId,
    encounterId: input.encounterId,
    encounterName: input.encounterName,
    roundsSurvived: Math.max(1, input.roundsSurvived),
    playerStats: input.playerStats,
    triggeredAt: new Date().toISOString(),
  };

  await admin.from("activity_log").insert({
    campaign_id: input.campaignId,
    actor_id: user.id,
    verb: "combat.game_over",
    entity_type: "encounter",
    entity_id: input.encounterId,
    summary: `💀 PARTY GUGUR — Game Over di ${input.encounterName} (bertahan ${payload.roundsSurvived} ronde).`.slice(0, 300),
    visibility: "party",
  });

  await broadcastCampaignEventServer(
    input.campaignId,
    "combat",
    "party_game_over",
    { gameOver: payload },
  );

  return { ok: true, data: { payload } };
}

/**
 * DM Quick Action: Create a PvP / Duel 1v1 (Non-Lethal Sparring) Encounter!
 * Picks Player 1 vs Player 2 + Arena Map, marks encounter `[PVP_DUEL]` to relax
 * Anti Friendly-Fire, positions them facing off, rolls Initiative, and starts live.
 */
export async function createPvpDuelEncounterAction(input: {
  campaignId: string;
  player1CharacterId: string;
  player2CharacterId: string;
  mapImageUrl?: string | null;
  arenaName?: string | null;
  sessionNumber?: number;
}): Promise<CombatActionResult<{ id: string }>> {
  if (
    !input.player1CharacterId ||
    !input.player2CharacterId ||
    input.player1CharacterId === input.player2CharacterId
  ) {
    return {
      ok: false,
      error: "Pilih 2 pemain berbeda untuk memulai Duel 1v1.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", input.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat memulai Duel 1v1.",
    };
  }

  const [charsRes, abilsRes] = await Promise.all([
    admin
      .from("characters")
      .select(
        "id, name, armor_class, hit_points_max, hit_points_current, hit_points_temp, speed, portrait_path",
      )
      .in("id", [input.player1CharacterId, input.player2CharacterId]),
    admin
      .from("character_abilities")
      .select("character_id, dex")
      .in("character_id", [input.player1CharacterId, input.player2CharacterId]),
  ]);

  const char1 = (charsRes.data ?? []).find(
    (c) => c.id === input.player1CharacterId,
  );
  const char2 = (charsRes.data ?? []).find(
    (c) => c.id === input.player2CharacterId,
  );
  if (!char1 || !char2) {
    return { ok: false, error: "Karakter peserta duel tidak ditemukan." };
  }

  const duelTitle =
    input.arenaName?.trim() || `⚔️ Duel 1v1: ${char1.name} vs ${char2.name}`;
  const duelSessionNumber =
    input.sessionNumber ??
    (await resolveActiveCampaignSessionNumber(admin, input.campaignId));
  const duelBaseDesc = encodePvpDuelDescription(
    `Duel 1v1 Non-Lethal Sparring antara ${char1.name} melawan ${char2.name}.`,
  );

  const duelInsertBase = {
    campaign_id: input.campaignId,
    created_by: user.id,
    name: duelTitle.slice(0, 120),
    description: duelBaseDesc,
    status: "active" as EncounterStatusEnum,
    is_visible_to_players: true,
    battle_map_url: input.mapImageUrl?.trim() || null,
    round_number: 1,
    active_turn_index: 0,
  };

  let { data: encounter, error: encErr } = await admin
    .from("encounters")
    .insert({
      ...duelInsertBase,
      session_number: duelSessionNumber,
    })
    .select("id")
    .single();

  if (encErr && isMissingSessionNumberColumnError(encErr)) {
    const retry = await admin
      .from("encounters")
      .insert({
        ...duelInsertBase,
        description: writeEncounterSystemMeta(duelBaseDesc, {
          sessionNumberFallback: duelSessionNumber,
        }),
      })
      .select("id")
      .single();
    encounter = retry.data;
    encErr = retry.error;
  }

  if (encErr || !encounter) {
    return {
      ok: false,
      error: encErr?.message ?? "Gagal membuat arena Duel 1v1.",
    };
  }

  const dexMap = new Map(
    (abilsRes.data ?? []).map((a) => [a.character_id, a.dex]),
  );

  const duelists = [
    { char: char1, x: 25, y: 50 },
    { char: char2, x: 75, y: 50 },
  ];

  const inserts: Database["public"]["Tables"]["encounter_combatants"]["Insert"][] =
    duelists.map(({ char, x, y }) => {
      const dexMod = abilityModifier(dexMap.get(char.id) ?? 10);
      const initRoll = roll("1d20").total + dexMod;
      const startHp =
        char.hit_points_current > 0
          ? char.hit_points_current
          : Math.max(1, char.hit_points_max);
      return {
        encounter_id: encounter.id,
        campaign_id: input.campaignId,
        kind: "pc",
        character_id: char.id,
        name: char.name,
        initiative: initRoll,
        dex_tiebreaker: dexMod,
        armor_class: char.armor_class,
        hp_max: char.hit_points_max,
        hp_current: startHp,
        hp_temp: char.hit_points_temp,
        movement_max: char.speed,
        token_image: char.portrait_path ?? null,
        token_x: x,
        token_y: y,
      };
    });

  const { error: combErr } = await admin
    .from("encounter_combatants")
    .insert(inserts);

  if (combErr) {
    await admin.from("encounters").delete().eq("id", encounter.id);
    return { ok: false, error: combErr.message };
  }

  await admin.from("activity_log").insert({
    campaign_id: input.campaignId,
    actor_id: user.id,
    verb: "combat.duel_started",
    entity_type: "encounter",
    entity_id: encounter.id,
    summary: `⚔️ Duel 1v1 dimulai: ${char1.name} vs ${char2.name} (Mode Non-Lethal Sparring)!`.slice(
      0,
      300,
    ),
    visibility: "party",
  });

  await broadcastCampaignEventServer(
    input.campaignId,
    "combat",
    "encounter_created",
    {
      encounterId: encounter.id,
      isPvpDuel: true,
    },
  );

  revalidatePath("/combat");
  return { ok: true, data: { id: encounter.id } };
}

/**
 * DM 1-Click Action: Reset active player's 30-second combat turn timer without
 * stepping backwards/forwards in turn order. Broadcasts `turn_timer_reset` live.
 */
export async function resetCombatTurnTimerAction(input: {
  campaignId: string;
  encounterId: string;
}): Promise<CombatActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", input.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat mereset timer giliran." };
  }

  await broadcastCampaignEventServer(
    input.campaignId,
    "combat",
    "turn_timer_reset",
    {
      encounterId: input.encounterId,
      resetAt: Date.now(),
    },
  );

  return { ok: true };
}

/**
 * DM Action: Configure custom turn timer duration (e.g. 15s / 30s / 60s / 90s / custom)
 * and toggle the turn timer ON or OFF in real time for all connected players.
 */
export async function updateCombatTurnTimerConfigAction(input: {
  campaignId: string;
  encounterId: string;
  enabled: boolean;
  durationSeconds: number;
}): Promise<CombatActionResult<{ enabled: boolean; durationSeconds: number }>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", input.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return {
      ok: false,
      error: "Hanya DM yang dapat mengatur durasi atau ON/OFF timer giliran.",
    };
  }

  const clampedDuration = Math.max(
    5,
    Math.min(600, Math.trunc(Number(input.durationSeconds) || 30)),
  );
  const enabled = Boolean(input.enabled);

  await broadcastCampaignEventServer(
    input.campaignId,
    "combat",
    "turn_timer_config",
    {
      encounterId: input.encounterId,
      enabled,
      durationSeconds: clampedDuration,
      updatedAt: Date.now(),
    },
  );

  return {
    ok: true,
    data: { enabled, durationSeconds: clampedDuration },
  };
}

// =============================================================================
// v1.29.0: 2-Stage Attack Roll (DM Damage Approval + Player Damage Roll)
//          & Free All-Level Monster/Boss Spell Casting
// =============================================================================

export async function acknowledgeAttackRollDismissedAction(input: {
  campaignId: string;
  encounterId: string;
  pendingId: string;
}): Promise<CombatActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [memberRes, encRes] = await Promise.all([
    admin
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", input.campaignId)
      .eq("user_id", user.id)
      .maybeSingle(),
    admin
      .from("encounters")
      .select("id, description, campaign_id")
      .eq("id", input.encounterId)
      .eq("campaign_id", input.campaignId)
      .maybeSingle(),
  ]);

  if (!memberRes.data || !encRes.data) {
    return { ok: false, error: "Encounter tidak ditemukan." };
  }

  const list = readEncounterPendingDamageRolls(encRes.data.description);
  const idx = list.findIndex((p) => p.pendingId === input.pendingId);
  if (idx !== -1) {
    const target = list[idx]!;
    const isDm = memberRes.data.role === "dm";
    if (!isDm && target.requesterUserId !== user.id) {
      return { ok: false, error: "Tidak memiliki izin memperbarui pending roll ini." };
    }
    const nextList = list.map((p, i) =>
      i === idx ? { ...p, attackResultDismissed: true } : p,
    );
    await admin
      .from("encounters")
      .update({
        description: writeEncounterSystemMeta(encRes.data.description, {
          pendingDamageRolls: nextList,
        }),
      })
      .eq("id", input.encounterId);
  }

  await broadcastCampaignEventServer(
    input.campaignId,
    "combat",
    "attack_roll_dismissed",
    {
      encounterId: input.encounterId,
      pendingId: input.pendingId,
    },
  );
  return { ok: true };
}

export async function approveDamageRollAction(input: {
  campaignId: string;
  encounterId: string;
  pendingId: string;
  decision: "approve" | "reject";
  damageMultiplier?: 1 | 0.5 | 2;
  customDamageDice?: string;
}): Promise<CombatActionResult<{ pendingDamage?: PendingDamageRoll | null }>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [memberRes, encRes] = await Promise.all([
    admin
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", input.campaignId)
      .eq("user_id", user.id)
      .maybeSingle(),
    admin
      .from("encounters")
      .select("id, campaign_id, description")
      .eq("id", input.encounterId)
      .eq("campaign_id", input.campaignId)
      .maybeSingle(),
  ]);

  if (memberRes.data?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat mengizinkan Roll Damage." };
  }
  if (!encRes.data) {
    return { ok: false, error: "Encounter tidak ditemukan." };
  }

  const allPending = readEncounterPendingDamageRolls(encRes.data.description);
  const existing = allPending.find((p) => p.pendingId === input.pendingId);
  if (!existing) {
    return {
      ok: false,
      error: "Permintaan Roll Damage sudah tidak aktif atau telah diselesaikan.",
    };
  }

  if (input.decision === "reject") {
    const remaining = allPending.filter((p) => p.pendingId !== input.pendingId);
    await admin
      .from("encounters")
      .update({
        description: writeEncounterSystemMeta(encRes.data.description, {
          pendingDamageRolls: remaining,
        }),
      })
      .eq("id", encRes.data.id);
    await broadcastCampaignEventServer(
      input.campaignId,
      "combat",
      "damage_roll_rejected",
      {
        pendingId: existing.pendingId,
        encounterId: encRes.data.id,
        targetUserId: existing.requesterUserId,
        summary: `DM membatalkan Roll Damage ${existing.attackerName} (${existing.sourceName}).`,
      },
    );
    return { ok: true, data: { pendingDamage: null } };
  }

  const rawFormula = (input.customDamageDice ?? "").trim() || existing.recommendedDamageDice;
  try {
    parseDice(rawFormula);
  } catch {
    return {
      ok: false,
      error: `Rumus dadu "${rawFormula}" tidak valid (contoh: 1d10, 2d8+3).`,
    };
  }

  const mult: 1 | 0.5 | 2 =
    input.damageMultiplier === 0.5 || input.damageMultiplier === 2
      ? input.damageMultiplier
      : 1;

  const updatedPending: PendingDamageRoll = {
    ...existing,
    approved: true,
    approvedDamageDice: rawFormula,
    damageMultiplier: mult,
    exp: Date.now() + 5 * 60_000,
  };

  const nextList = allPending.map((p) =>
    p.pendingId === existing.pendingId ? updatedPending : p,
  );
  await admin
    .from("encounters")
    .update({
      description: writeEncounterSystemMeta(encRes.data.description, {
        pendingDamageRolls: nextList,
      }),
    })
    .eq("id", encRes.data.id);

  await broadcastCampaignEventServer(
    input.campaignId,
    "combat",
    "damage_roll_approved",
    {
      pendingDamage: updatedPending,
      targetUserId: updatedPending.requesterUserId,
    },
  );

  return { ok: true, data: { pendingDamage: updatedPending } };
}

export interface ResolveDamageRollResultData {
  pendingId: string;
  attackerName: string;
  targetName: string;
  sourceName: string;
  sourceKind: "weapon" | "spell";
  isCrit: boolean;
  damageFormula: string;
  damageBreakdown: string;
  damageTotal: number;
  damageType: string;
  damageMultiplier: 1 | 0.5 | 2;
  targetHpBefore: number;
  targetHpAfter: number;
  targetHpMax: number;
  targetConditions: string[];
  concentrationCheckDc: number | null;
  summary: string;
}

export async function resolveApprovedDamageRollAction(input: {
  campaignId: string;
  encounterId: string;
  pendingId: string;
}): Promise<CombatActionResult<ResolveDamageRollResultData>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [memberRes, encRes, combsRes] = await Promise.all([
    admin
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", input.campaignId)
      .eq("user_id", user.id)
      .maybeSingle(),
    admin
      .from("encounters")
      .select("*")
      .eq("id", input.encounterId)
      .eq("campaign_id", input.campaignId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("encounter_id", input.encounterId),
  ]);

  if (!memberRes.data) {
    return { ok: false, error: "Bukan anggota campaign ini." };
  }
  if (!encRes.data) {
    return { ok: false, error: "Encounter tidak ditemukan." };
  }
  const isDm = memberRes.data.role === "dm";
  const allPending = readEncounterPendingDamageRolls(encRes.data.description);
  const pending = allPending.find((p) => p.pendingId === input.pendingId);
  if (!pending) {
    return {
      ok: false,
      error: "Roll Damage ini sudah diselesaikan atau kadaluarsa.",
    };
  }
  if (!isDm && pending.requesterUserId !== user.id) {
    return {
      ok: false,
      error: "Hanya pemain penyerang atau DM yang dapat melempar damage ini.",
    };
  }
  if (!isDm && !pending.approved) {
    return {
      ok: false,
      error: "Menunggu DM mengklik ✅ Izinkan Roll Damage terlebih dahulu!",
    };
  }

  // Atomic compare-and-swap removal so double-clicking "Lempar Damage" can NEVER apply damage twice!
  const remaining = allPending.filter((p) => p.pendingId !== pending.pendingId);
  const nextDesc = writeEncounterSystemMeta(encRes.data.description, {
    pendingDamageRolls: remaining,
  });
  const { data: lockedEnc } = await admin
    .from("encounters")
    .update({ description: nextDesc })
    .eq("id", encRes.data.id)
    .eq("description", encRes.data.description ?? "")
    .select("id")
    .maybeSingle();

  if (!lockedEnc) {
    return {
      ok: false,
      error: "Roll Damage ini sedang atau sudah diproses.",
    };
  }

  const allCombs = combsRes.data ?? [];
  const attacker = allCombs.find((c) => c.id === pending.attackerId) ?? null;
  const target = allCombs.find((c) => c.id === pending.targetId) ?? null;
  if (!target) {
    return { ok: false, error: "Target sudah tidak ada di encounter." };
  }

  // Roll primary approved damage formula
  let rawDamageTotal = 0;
  const breakdownParts: string[] = [];
  try {
    const mainRoll = roll(pending.approvedDamageDice);
    rawDamageTotal += Math.max(1, mainRoll.total);
    breakdownParts.push(`${pending.approvedDamageDice}(${mainRoll.total})`);
  } catch {
    rawDamageTotal += 1;
    breakdownParts.push("1");
  }

  // Roll any bonus parts (Hunter's Mark, Hex, Rage, Sneak Attack, Divine Smite)
  const consumeConds: string[] = [];
  for (const part of pending.bonusDamageParts ?? []) {
    try {
      const isFlat = /^\d+$/.test(part.dice.trim());
      if (isFlat) {
        const flatVal = Number.parseInt(part.dice.trim(), 10) || 0;
        rawDamageTotal += flatVal;
        breakdownParts.push(`${part.label} +${flatVal}`);
      } else {
        const bonusRoll = roll(part.dice);
        const bonusVal = Math.max(1, bonusRoll.total);
        rawDamageTotal += bonusVal;
        breakdownParts.push(`${part.label} ${part.dice}(${bonusVal})`);
      }
      if (part.consumeCondition) consumeConds.push(part.consumeCondition);
    } catch {
      // Ignore malformed bonus part
    }
  }

  let finalDamage = Math.max(1, rawDamageTotal);
  let multLabel: string | null = null;
  if (pending.damageMultiplier === 0.5) {
    finalDamage = Math.max(1, Math.floor(rawDamageTotal / 2));
    multLabel = "×½ Resistensi";
  } else if (pending.damageMultiplier === 2) {
    finalDamage = rawDamageTotal * 2;
    multLabel = "×2 Rentan";
  }

  // Apply Barbarian Rage physical resistance if target is raging & DM left multiplier at Normal
  if (
    pending.damageMultiplier === 1 &&
    finalDamage > 1 &&
    (target.conditions ?? []).some((c) => /^rage/i.test(c.trim()))
  ) {
    const dt = (pending.damageType ?? "").toLowerCase();
    if (dt === "bludgeoning" || dt === "piercing" || dt === "slashing") {
      finalDamage = Math.max(1, Math.floor(finalDamage / 2));
      multLabel = "×½ Rage Resistensi";
    }
  }

  // Consume one-shot class feature conditions (Sneak Attack / Divine Smite) on attacker
  if (attacker && consumeConds.length > 0) {
    const nextAtkConds = (attacker.conditions ?? []).filter(
      (c) => !consumeConds.includes(c),
    );
    await admin
      .from("encounter_combatants")
      .update({ conditions: nextAtkConds })
      .eq("id", attacker.id);
    await broadcastCampaignEventServer(
      encRes.data.campaign_id,
      "combat",
      "fields_updated",
      {
        combatantId: attacker.id,
        encounterId: encRes.data.id,
        patch: { conditions: nextAtkConds },
      },
    );
  }

  const hpRes = applyCombatantHpDelta(rowToCombatantState(target), -finalDamage, {
    isCriticalHit: pending.isCrit,
  });

  const nextTargetConds = [...(target.conditions ?? [])];
  let nextTargetNotes = target.notes ?? null;
  if (
    pending.spellAppliesCondition &&
    !nextTargetConds.includes(pending.spellAppliesCondition)
  ) {
    nextTargetConds.push(pending.spellAppliesCondition);
    const parsedDur = parseSpellDurationRule(
      pending.spellDuration ?? null,
      Boolean(pending.spellConcentration),
    );
    if (parsedDur) {
      nextTargetNotes = upsertActiveSpellEffect(nextTargetNotes, {
        condition: pending.spellAppliesCondition,
        spellName: pending.sourceName,
        casterId: pending.attackerId,
        casterName: pending.attackerName,
        durationKind: parsedDur.durationKind,
        remainingRounds: parsedDur.rounds,
        totalRounds: parsedDur.rounds,
        concentration: parsedDur.concentration,
      });
    }
  }

  const nextMoveUsed =
    pending.spellSpeedPenaltyFeet && pending.spellSpeedPenaltyFeet > 0
      ? Math.min(target.movement_max, target.movement_used + pending.spellSpeedPenaltyFeet)
      : target.movement_used;

  await admin
    .from("encounter_combatants")
    .update({
      hp_current: hpRes.hpCurrent,
      hp_temp: hpRes.hpTemp,
      is_concentrating: hpRes.isConcentrating,
      death_save_successes: hpRes.deathSaveSuccesses,
      death_save_failures: hpRes.deathSaveFailures,
      conditions: nextTargetConds,
      notes: nextTargetNotes,
      movement_used: nextMoveUsed,
    })
    .eq("id", target.id);

  if (target.kind === "pc" && target.character_id) {
    await syncPcCombatantToCharacter(target.character_id, {
      hit_points_current: hpRes.hpCurrent,
      hit_points_temp: hpRes.hpTemp,
      death_save_successes: hpRes.deathSaveSuccesses,
      death_save_failures: hpRes.deathSaveFailures,
      ...(pending.spellAppliesCondition
        ? { active_conditions: nextTargetConds }
        : {}),
    });
    await broadcastCampaignEventServer(encRes.data.campaign_id, "character", "pc_damaged", {
      characterId: target.character_id,
      hpCurrent: hpRes.hpCurrent,
      hpTemp: hpRes.hpTemp,
    });
  }

  if (target.is_concentrating && hpRes.hpCurrent <= 0) {
    await clearConcentrationEffectsForCaster(
      admin,
      encRes.data.campaign_id,
      encRes.data.id,
      target.id,
    );
  }

  if (hpRes.hpCurrent <= 0 && isPvpDuelEncounter(encRes.data)) {
    await checkAndFinalizePvpDuelIfFallen({
      admin,
      encounter: encRes.data,
      fallenCombatantId: target.id,
      attackerCombatantId: pending.attackerId,
      actorUserId: user.id,
    });
  }

  const dmgBreakdownStr = breakdownParts.join(" + ");
  const typeCapitalized = pending.damageType
    ? pending.damageType.charAt(0).toUpperCase() + pending.damageType.slice(1)
    : "";
  const twoDiceTag = formatTwoStageCombatLog({
    hitNaturalD20: pending.hitNaturalD20,
    hitBonus: pending.hitBonus,
    hitTotal: pending.hitTotal,
    blessBonus: pending.blessBonus,
    hitBreakdown: pending.hitBreakdown ?? null,
    targetAc: pending.targetAc,
    damageBreakdown: dmgBreakdownStr,
    damageTotal: finalDamage,
    damageType: typeCapitalized,
    multiplierLabel: multLabel,
  });

  const summary = `${pending.sourceKind === "spell" ? "✨ " : ""}${pending.attackerName} (${pending.sourceName}) → ${target.name}: ${
    pending.isCrit ? "CRITICAL HIT!" : "HIT!"
  } -${finalDamage} HP ${twoDiceTag}`;

  await admin.from("activity_log").insert([
    {
      campaign_id: encRes.data.campaign_id,
      actor_id: user.id,
      verb: "combat.attack",
      entity_type: "encounter",
      entity_id: encRes.data.id,
      summary: summary.slice(0, 300),
      visibility: target.is_hidden ? "dm" : "party",
    },
    ...(pending.attackerCharId
      ? [
          {
            campaign_id: encRes.data.campaign_id,
            actor_id: user.id,
            verb:
              pending.sourceKind === "spell"
                ? "character.combat_spell"
                : "character.combat_attack",
            entity_type: "character",
            entity_id: pending.attackerCharId,
            summary: summary.slice(0, 300),
            visibility: "party" as const,
          },
        ]
      : []),
  ]);

  await broadcastCampaignEventServer(
    encRes.data.campaign_id,
    "combat",
    "attack_resolved",
    {
      encounterId: encRes.data.id,
      pendingId: pending.pendingId,
      attackerId: pending.attackerId,
      attackerCharId: pending.attackerCharId,
      attackerKind: "pc",
      attackerName: pending.attackerName,
      weaponName: pending.sourceName,
      sourceKind: pending.sourceKind,
      targetId: target.id,
      targetCharId: target.character_id,
      targetKind: target.kind,
      targetName: target.name,
      outcome: pending.isCrit ? "critical_hit" : "hit",
      isHit: true,
      isCrit: pending.isCrit,
      damageTotal: finalDamage,
      summary,
      hpCurrent: hpRes.hpCurrent,
      hpTemp: hpRes.hpTemp,
      isConcentrating: hpRes.isConcentrating,
      deathSaveSuccesses: hpRes.deathSaveSuccesses,
      deathSaveFailures: hpRes.deathSaveFailures,
      conditions: nextTargetConds,
      concentrationCheckDc: hpRes.concentrationCheckDc,
      isReaction: pending.isReaction,
    },
  );

  return {
    ok: true,
    data: {
      pendingId: pending.pendingId,
      attackerName: pending.attackerName,
      targetName: target.name,
      sourceName: pending.sourceName,
      sourceKind: pending.sourceKind,
      isCrit: pending.isCrit,
      damageFormula: pending.approvedDamageDice,
      damageBreakdown: dmgBreakdownStr,
      damageTotal: finalDamage,
      damageType: typeCapitalized,
      damageMultiplier: pending.damageMultiplier,
      targetHpBefore: target.hp_current,
      targetHpAfter: hpRes.hpCurrent,
      targetHpMax: target.hp_max,
      targetConditions: nextTargetConds,
      concentrationCheckDc: hpRes.concentrationCheckDc,
      summary,
    },
  };
}

/**
 * DM-Only Free All-Level Monster / Boss Spell Casting (0 Spell Slot limit!).
 * Supports Spell Attack vs AC, Saving Throw Spells, Auto-Hit Multi-Roll (Magic Missile), and Heal/Buff/Shield.
 */
export async function castMonsterCombatSpellAction(input: {
  campaignId: string;
  encounterId: string;
  casterCombatantId: string;
  spellId: string;
  targetCombatantId?: string | null;
  rollMode?: "normal" | "advantage" | "disadvantage";
}): Promise<CombatActionResult<CastCombatSpellResultData>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [memberRes, encRes, allCombsRes] = await Promise.all([
    admin
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", input.campaignId)
      .eq("user_id", user.id)
      .maybeSingle(),
    admin
      .from("encounters")
      .select("*")
      .eq("id", input.encounterId)
      .eq("campaign_id", input.campaignId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("*")
      .eq("encounter_id", input.encounterId),
  ]);

  if (memberRes.data?.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat merapal Spell monster." };
  }
  if (!encRes.data) {
    return { ok: false, error: "Encounter tidak ditemukan." };
  }

  const allCombs = allCombsRes.data ?? [];
  const caster = allCombs.find((c) => c.id === input.casterCombatantId);
  if (!caster || caster.kind === "pc") {
    return { ok: false, error: "Monster/Boss perapal tidak ditemukan." };
  }
  const target = input.targetCombatantId
    ? allCombs.find((c) => c.id === input.targetCombatantId) ?? null
    : null;

  let monsterRow: {
    int: number;
    wis: number;
    cha: number;
    challenge_rating: number;
    actions: Json;
  } | null = null;
  if (caster.monster_id) {
    const { data: mRow } = await admin
      .from("monsters")
      .select("int, wis, cha, challenge_rating, actions")
      .eq("id", caster.monster_id)
      .maybeSingle();
    monsterRow = mRow;
  }

  const mercPreset =
    caster.kind === "npc" && !monsterRow
      ? findMercenaryPresetFromCombatant(caster)
      : null;

  // Look up spell from DB `spells` first, fallback to embedded monster/mercenary spell entry
  const embeddedSpells = monsterRow
    ? extractMonsterSpells(monsterRow.actions)
    : (mercPreset?.spells ?? []);
  const embeddedSpell = embeddedSpells.find(
    (s) => s.spellId === input.spellId || s.slug === input.spellId,
  );
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      input.spellId,
    );
  const { data: dbSpell } = isUuid
    ? await admin
        .from("spells")
        .select("*")
        .eq("id", input.spellId)
        .maybeSingle()
    : { data: null };

  const sp = dbSpell
    ? {
        id: dbSpell.id,
        slug: dbSpell.slug,
        name: dbSpell.name,
        level: dbSpell.level,
        casting_time: dbSpell.casting_time,
        range_text: dbSpell.range_text,
        duration: dbSpell.duration,
        concentration: dbSpell.concentration,
        description: dbSpell.description,
      }
    : embeddedSpell
      ? {
          id: embeddedSpell.spellId,
          slug: embeddedSpell.slug,
          name: embeddedSpell.name,
          level: embeddedSpell.level,
          casting_time: embeddedSpell.castingTime,
          range_text: embeddedSpell.rangeText,
          duration: embeddedSpell.duration,
          concentration: embeddedSpell.concentration,
          description: embeddedSpell.description,
        }
      : null;

  if (!sp) {
    return { ok: false, error: "Spell monster tidak ditemukan." };
  }

  const stats = computeMonsterSpellcastingStats({
    int: monsterRow?.int ?? mercPreset?.int ?? 14,
    wis: monsterRow?.wis ?? mercPreset?.wis ?? 12,
    cha: monsterRow?.cha ?? mercPreset?.cha ?? 14,
    challenge_rating:
      monsterRow?.challenge_rating ?? mercPreset?.challengeRating ?? 2,
  });
  const casterLevelApprox = Math.max(
    1,
    Math.min(
      20,
      Math.round(
        Number(
          monsterRow?.challenge_rating ?? mercPreset?.challengeRating ?? 1,
        ) * 1.5,
      ),
    ),
  );
  const profile = classifyCombatSpell({
    name: sp.name,
    slug: sp.slug,
    level: sp.level,
    rangeText: sp.range_text,
    description: sp.description,
    casterLevel: casterLevelApprox,
  });
  const spellEconomy = getSpellActionEconomy(sp.casting_time, sp.name);

  // Mark monster action economy & Concentration (0 Spell Slot cost — free for Monsters/Bosses!)
  const casterPatch: Database["public"]["Tables"]["encounter_combatants"]["Update"] =
    spellEconomy === "reaction"
      ? { reaction_used: true }
      : spellEconomy === "bonus_action"
        ? { bonus_action_used: true }
        : { action_used: true };
  if (sp.concentration) {
    await clearConcentrationEffectsForCaster(
      admin,
      input.campaignId,
      input.encounterId,
      caster.id,
    );
    casterPatch.is_concentrating = true;
  }
  await admin
    .from("encounter_combatants")
    .update(casterPatch)
    .eq("id", caster.id);

  // ── 0. AUTO-HIT MULTI-ROLL (Magic Missile: 3× 1d4+1 Force, blocked by Shield!) ──
  if (profile.category === "attack" && profile.autoHitDarts) {
    if (!target) return { ok: false, error: "Pilih target terlebih dahulu." };
    const dartCount = profile.autoHitDarts.baseCount;
    const shielded = (target.conditions ?? []).includes("Shield (+5 AC)");
    const multiRolls: CastCombatSpellMultiRollItem[] = [];
    let totalForceDamage = 0;
    for (let i = 1; i <= dartCount; i++) {
      const r = roll(`1d${profile.autoHitDarts.dieSides}`);
      const dTotal = r.total + profile.autoHitDarts.bonusPerDart;
      multiRolls.push({
        label: `Dart #${i}`,
        dieSides: profile.autoHitDarts.dieSides,
        rolled: r.total,
        bonus: profile.autoHitDarts.bonusPerDart,
        total: shielded ? 0 : dTotal,
      });
      if (!shielded) {
        totalForceDamage += dTotal;
      }
    }
    const hpRes = applyCombatantHpDelta(rowToCombatantState(target), -totalForceDamage);
    await admin
      .from("encounter_combatants")
      .update({
        hp_current: hpRes.hpCurrent,
        hp_temp: hpRes.hpTemp,
        is_concentrating: hpRes.isConcentrating,
        death_save_successes: hpRes.deathSaveSuccesses,
        death_save_failures: hpRes.deathSaveFailures,
      })
      .eq("id", target.id);
    if (target.kind === "pc" && target.character_id) {
      await syncPcCombatantToCharacter(target.character_id, {
        hit_points_current: hpRes.hpCurrent,
        hit_points_temp: hpRes.hpTemp,
        death_save_successes: hpRes.deathSaveSuccesses,
        death_save_failures: hpRes.deathSaveFailures,
      });
    }
    const summary = `🐉✨ ${caster.name} merapal ${sp.name} → ${target.name}: AUTO-HIT -${totalForceDamage} Force HP (${multiRolls.map((m) => m.total).join("+")})`;
    await admin.from("activity_log").insert({
      campaign_id: input.campaignId,
      actor_id: user.id,
      verb: "combat.attack",
      entity_type: "encounter",
      entity_id: input.encounterId,
      summary: summary.slice(0, 300),
      visibility: "party",
    });
    await broadcastCampaignEventServer(input.campaignId, "combat", "attack_resolved", {
      encounterId: input.encounterId,
      attackerId: caster.id,
      attackerKind: caster.kind,
      attackerName: caster.name,
      weaponName: sp.name,
      sourceKind: "spell",
      targetId: target.id,
      targetCharId: target.character_id,
      targetKind: target.kind,
      targetName: target.name,
      outcome: "hit",
      isHit: true,
      isCrit: false,
      damageTotal: totalForceDamage,
      summary,
      hpCurrent: hpRes.hpCurrent,
      hpTemp: hpRes.hpTemp,
      conditions: target.conditions ?? [],
      concentrationCheckDc: hpRes.concentrationCheckDc,
    });
    return {
      ok: true,
      data: {
        category: "attack",
        economy: spellEconomy,
        spellName: sp.name,
        spellLevel: sp.level,
        casterId: caster.id,
        casterName: caster.name,
        targetId: target.id,
        targetName: target.name,
        attackResolution: null,
        multiRolls,
        multiRollTotal: totalForceDamage,
        healTotal: null,
        healBreakdown: null,
        saveDamageTotal: null,
        saveDamageBreakdown: null,
        spellSaveDc: stats.spellSaveDc,
        saveAbility: null,
        halfOnSave: false,
        appliesCondition: null,
        speedPenaltyFeet: 0,
        targetHpAfter: hpRes.hpCurrent,
        targetConditions: target.conditions ?? [],
        conditionNotes: ["Auto-Hit Force"],
        summary,
      },
    };
  }

  // ── 1. MONSTER SPELL ATTACK vs AC ──
  if (profile.category === "attack") {
    if (!target) return { ok: false, error: "Pilih target serangan spell." };
    const condMods = computeConditionAttackModifiers({
      baseMode: input.rollMode ?? "normal",
      attackerConditions: caster.conditions,
      targetConditions: target.conditions,
      isMelee: profile.isMelee,
    });
    const resolution = resolveCombatAttack({
      attackBonus: stats.spellAttackBonus,
      targetAc: target.armor_class,
      damageDice: profile.diceFormula ?? "2d8",
      mode: condMods.effectiveMode,
      autoCritOnHit: condMods.autoCritOnHit,
    });

    let targetHpAfter = target.hp_current;
    let targetHpTempAfter = target.hp_temp;
    let concDc: number | null = null;
    const nextConds = [...(target.conditions ?? [])];
    if (resolution.isHit) {
      const hpRes = applyCombatantHpDelta(
        rowToCombatantState(target),
        -resolution.damageTotal,
        { isCriticalHit: resolution.isCrit },
      );
      targetHpAfter = hpRes.hpCurrent;
      targetHpTempAfter = hpRes.hpTemp;
      concDc = hpRes.concentrationCheckDc;
      if (profile.appliesCondition && !nextConds.includes(profile.appliesCondition)) {
        nextConds.push(profile.appliesCondition);
      }
      await admin
        .from("encounter_combatants")
        .update({
          hp_current: hpRes.hpCurrent,
          hp_temp: hpRes.hpTemp,
          is_concentrating: hpRes.isConcentrating,
          death_save_successes: hpRes.deathSaveSuccesses,
          death_save_failures: hpRes.deathSaveFailures,
          conditions: nextConds,
        })
        .eq("id", target.id);
      if (target.kind === "pc" && target.character_id) {
        await syncPcCombatantToCharacter(target.character_id, {
          hit_points_current: hpRes.hpCurrent,
          hit_points_temp: hpRes.hpTemp,
          death_save_successes: hpRes.deathSaveSuccesses,
          death_save_failures: hpRes.deathSaveFailures,
        });
      }
      // Shield Reaction Window for hit PC
      if (
        target.kind === "pc" &&
        target.character_id &&
        !target.reaction_used &&
        !nextConds.includes("Shield (+5 AC)")
      ) {
        const nextShwNotes = writeShieldRefundWindow(target.notes, {
          attackTotal: resolution.attackTotal,
          targetAc: target.armor_class,
          damageTotal: resolution.damageTotal,
          hpBefore: target.hp_current,
          hpTempBefore: target.hp_temp,
          wasConcentrating: target.is_concentrating,
          deathSuccessesBefore: target.death_save_successes,
          deathFailuresBefore: target.death_save_failures,
          exp: Date.now() + 60_000,
        });
        await admin
          .from("encounter_combatants")
          .update({ notes: nextShwNotes })
          .eq("id", target.id);
        await broadcastCampaignEventServer(
          input.campaignId,
          "combat",
          "shield_reaction_prompt",
          {
            encounterId: input.encounterId,
            targetCombatantId: target.id,
            attackerName: caster.name,
            attackTotal: resolution.attackTotal,
            targetAc: target.armor_class,
            damageTaken: resolution.damageTotal,
          },
        );
      }
    }

    const twoDiceLog = formatTwoStageCombatLog({
      hitNaturalD20: resolution.naturalD20,
      hitBonus: stats.spellAttackBonus,
      hitTotal: resolution.attackTotal,
      targetAc: target.armor_class,
      damageBreakdown: resolution.isHit ? resolution.damageBreakdown : null,
      damageTotal: resolution.isHit ? resolution.damageTotal : null,
      damageType: profile.damageType ?? "Spell",
    });
    const summary = `🐉✨ ${caster.name} merapal ${sp.name} → ${target.name}: ${
      resolution.isCrit
        ? `CRITICAL HIT! -${resolution.damageTotal} HP`
        : resolution.isHit
          ? `KENA! -${resolution.damageTotal} HP`
          : "MELESET!"
    } ${twoDiceLog}`;

    await admin.from("activity_log").insert({
      campaign_id: input.campaignId,
      actor_id: user.id,
      verb: "combat.attack",
      entity_type: "encounter",
      entity_id: input.encounterId,
      summary: summary.slice(0, 300),
      visibility: "party",
    });
    await broadcastCampaignEventServer(input.campaignId, "combat", "attack_resolved", {
      encounterId: input.encounterId,
      attackerId: caster.id,
      attackerKind: caster.kind,
      attackerName: caster.name,
      weaponName: sp.name,
      sourceKind: "spell",
      targetId: target.id,
      targetCharId: target.character_id,
      targetKind: target.kind,
      targetName: target.name,
      outcome: resolution.outcome,
      isHit: resolution.isHit,
      isCrit: resolution.isCrit,
      damageTotal: resolution.isHit ? resolution.damageTotal : 0,
      summary,
      hpCurrent: targetHpAfter,
      hpTemp: targetHpTempAfter,
      conditions: nextConds,
      concentrationCheckDc: concDc,
    });

    return {
      ok: true,
      data: {
        category: "attack",
        economy: spellEconomy,
        spellName: sp.name,
        spellLevel: sp.level,
        casterId: caster.id,
        casterName: caster.name,
        targetId: target.id,
        targetName: target.name,
        attackResolution: resolution,
        healTotal: null,
        healBreakdown: null,
        saveDamageTotal: null,
        saveDamageBreakdown: null,
        spellSaveDc: stats.spellSaveDc,
        saveAbility: null,
        halfOnSave: false,
        appliesCondition: profile.appliesCondition,
        speedPenaltyFeet: profile.speedPenaltyFeet,
        targetHpAfter,
        targetConditions: nextConds,
        conditionNotes: condMods.reasons,
        summary,
      },
    };
  }

  // ── 2. MONSTER / NPC ALLY HEAL SPELL (properly revives KO PCs & syncs characters table!) ──
  if (profile.category === "heal") {
    const healTarget = target ?? caster;
    const healFormula = profile.diceFormula ?? "2d8";
    const hRoll = roll(healFormula);
    const healTotal = Math.max(1, hRoll.total + stats.castMod);
    const hpRes = applyCombatantHpDelta(rowToCombatantState(healTarget), healTotal);
    const nextHealConds = stripKoConditionsOnRevive(
      healTarget.hp_current,
      hpRes.hpCurrent,
      healTarget.conditions,
    );
    const healPatch = {
      hp_current: hpRes.hpCurrent,
      hp_temp: hpRes.hpTemp,
      death_save_successes: hpRes.deathSaveSuccesses,
      death_save_failures: hpRes.deathSaveFailures,
      conditions: nextHealConds,
    };
    await admin
      .from("encounter_combatants")
      .update(healPatch)
      .eq("id", healTarget.id);
    if (healTarget.kind === "pc" && healTarget.character_id) {
      await syncPcCombatantToCharacter(healTarget.character_id, {
        hit_points_current: hpRes.hpCurrent,
        hit_points_temp: hpRes.hpTemp,
        death_save_successes: hpRes.deathSaveSuccesses,
        death_save_failures: hpRes.deathSaveFailures,
        active_conditions: nextHealConds,
      });
      await broadcastCampaignEventServer(input.campaignId, "character", "hp_updated", {
        characterId: healTarget.character_id,
        hpCurrent: hpRes.hpCurrent,
        hpTemp: hpRes.hpTemp,
        activeConditions: nextHealConds,
      });
    }
    const summary = `🐉💚 ${caster.name} merapal ${sp.name} → ${healTarget.name}: +${healTotal} HP (${hRoll.breakdown}+${stats.castMod})!`;
    await admin.from("activity_log").insert({
      campaign_id: input.campaignId,
      actor_id: user.id,
      verb: "combat.heal",
      entity_type: "encounter",
      entity_id: input.encounterId,
      summary: summary.slice(0, 300),
      visibility: "party",
    });
    await broadcastCampaignEventServer(input.campaignId, "combat", "fields_updated", {
      combatantId: healTarget.id,
      encounterId: input.encounterId,
      patch: healPatch,
      toastSummary: summary,
      floatingFx: {
        id: `mheal-${Date.now()}`,
        combatantId: healTarget.id,
        text: `+${healTotal} HP`,
        kind: "heal",
      },
    });
    return {
      ok: true,
      data: {
        category: "heal",
        economy: spellEconomy,
        spellName: sp.name,
        spellLevel: sp.level,
        casterId: caster.id,
        casterName: caster.name,
        targetId: healTarget.id,
        targetName: healTarget.name,
        attackResolution: null,
        healTotal,
        healBreakdown: `${hRoll.breakdown}+${stats.castMod}`,
        saveDamageTotal: null,
        saveDamageBreakdown: null,
        spellSaveDc: stats.spellSaveDc,
        saveAbility: null,
        halfOnSave: false,
        appliesCondition: null,
        speedPenaltyFeet: 0,
        targetHpAfter: hpRes.hpCurrent,
        targetConditions: nextHealConds,
        conditionNotes: [],
        summary,
      },
    };
  }

  // ── 3. MONSTER SAVING THROW SPELL (e.g. Fireball, Hold Person, Lightning Bolt) ──
  if (profile.category === "save") {
    let saveDmg: number | null = null;
    let saveBreakdown: string | null = null;
    if (profile.diceFormula) {
      const r = roll(profile.diceFormula);
      saveDmg = Math.max(1, r.total);
      saveBreakdown = r.breakdown;
    }
    const saveAbil = (profile.saveAbility ?? "dex").toUpperCase();
    const summary = `🐉🔥 ${caster.name} merapal ${sp.name} (DC ${stats.spellSaveDc} ${saveAbil} Save${
      saveDmg ? ` · ${saveDmg} ${profile.damageType ?? ""} dmg` : ""
    }${profile.appliesCondition ? ` · ${profile.appliesCondition}` : ""})!`;
    await admin.from("activity_log").insert({
      campaign_id: input.campaignId,
      actor_id: user.id,
      verb: "combat.spell_save",
      entity_type: "encounter",
      entity_id: input.encounterId,
      summary: summary.slice(0, 300),
      visibility: "party",
    });
    await broadcastCampaignEventServer(input.campaignId, "combat", "spell_save_cast", {
      encounterId: input.encounterId,
      casterId: caster.id,
      casterName: caster.name,
      spellName: sp.name,
      duration: sp.duration ?? null,
      concentration: Boolean(sp.concentration),
      targetId: target?.id ?? null,
      targetName: target?.name ?? null,
      spellSaveDc: stats.spellSaveDc,
      saveAbility: profile.saveAbility ?? "dex",
      damageTotal: saveDmg ?? 0,
      halfOnSave: profile.halfOnSave,
      appliesCondition: profile.appliesCondition,
      summary,
    });
    return {
      ok: true,
      data: {
        category: "save",
        economy: spellEconomy,
        spellName: sp.name,
        spellLevel: sp.level,
        casterId: caster.id,
        casterName: caster.name,
        duration: sp.duration ?? null,
        concentration: Boolean(sp.concentration),
        targetId: target?.id ?? null,
        targetName: target?.name ?? null,
        attackResolution: null,
        healTotal: null,
        healBreakdown: null,
        saveDamageTotal: saveDmg,
        saveDamageBreakdown: saveBreakdown,
        spellSaveDc: stats.spellSaveDc,
        saveAbility: profile.saveAbility ?? "dex",
        halfOnSave: profile.halfOnSave,
        appliesCondition: profile.appliesCondition,
        speedPenaltyFeet: 0,
        targetHpAfter: target?.hp_current ?? null,
        targetConditions: target?.conditions ?? [],
        conditionNotes: [],
        summary,
      },
    };
  }

  // ── 4. MONSTER BUFF / UTILITY SPELL (e.g. Shield, Bless, Hex) ──
  const buffTarget = target ?? caster;
  const isShield = sp.slug.toLowerCase() === "shield" || /^shield$/i.test(sp.name.trim());
  const appliedCond = isShield
    ? "Shield (+5 AC)"
    : profile.appliesCondition ?? sp.name;
  const nextConds = Array.from(new Set([...(buffTarget.conditions ?? []), appliedCond]));
  const nextAc =
    isShield && !(buffTarget.conditions ?? []).includes("Shield (+5 AC)")
      ? buffTarget.armor_class + 5
      : buffTarget.armor_class;
  const parsedDur = parseSpellDurationRule(sp.duration, sp.concentration);
  const nextNotes = parsedDur
    ? upsertActiveSpellEffect(buffTarget.notes, {
        condition: appliedCond,
        spellName: sp.name,
        casterId: caster.id,
        casterName: caster.name,
        durationKind: parsedDur.durationKind,
        remainingRounds: parsedDur.rounds,
        totalRounds: parsedDur.rounds,
        concentration: parsedDur.concentration,
      })
    : buffTarget.notes;
  await admin
    .from("encounter_combatants")
    .update({
      armor_class: nextAc,
      conditions: nextConds,
      notes: nextNotes,
    })
    .eq("id", buffTarget.id);
  const summary = `🐉✨ ${caster.name} merapal ${sp.name} pada ${buffTarget.name}${
    isShield ? ` (AC +5 → ${nextAc})` : ` (${appliedCond})`
  }!`;
  await admin.from("activity_log").insert({
    campaign_id: input.campaignId,
    actor_id: user.id,
    verb: "combat.spell_utility",
    entity_type: "encounter",
    entity_id: input.encounterId,
    summary: summary.slice(0, 300),
    visibility: "party",
  });
  await broadcastCampaignEventServer(input.campaignId, "combat", "fields_updated", {
    combatantId: buffTarget.id,
    encounterId: input.encounterId,
    patch: { armor_class: nextAc, conditions: nextConds, notes: nextNotes },
    toastSummary: summary,
  });

  return {
    ok: true,
    data: {
      category: "utility",
      economy: spellEconomy,
      spellName: sp.name,
      spellLevel: sp.level,
      casterId: caster.id,
      casterName: caster.name,
      targetId: buffTarget.id,
      targetName: buffTarget.name,
      attackResolution: null,
      healTotal: null,
      healBreakdown: null,
      saveDamageTotal: null,
      saveDamageBreakdown: null,
      spellSaveDc: stats.spellSaveDc,
      saveAbility: null,
      halfOnSave: false,
      appliesCondition: appliedCond,
      speedPenaltyFeet: 0,
      targetHpAfter: buffTarget.hp_current,
      targetConditions: nextConds,
      conditionNotes: [],
      summary,
    },
  };
}
