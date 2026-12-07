import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, ItemCategory, ItemRarity, Json } from "@/types/database";
import { getShopForPack, type VillageShopCatalog } from "@/game/adventures/shops";
import {
  clampReputationTier,
  type CampaignFactionReputationSummary,
} from "@/game/world/faction-reputation";
import { getCachedSrdSpells } from "@/lib/data/srd-cache";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { sortCombatantsByInitiative } from "@/game/combat/engine";
import { feetToSquares } from "@/game/rules/grid-units";

export interface PlayerCharacterHudCompanion {
  name: string;
  source: string;
  description?: string | null;
}

export interface PlayerHudSkillItem {
  skillKey: string;
  proficient: boolean;
  expertise: boolean;
}

export interface PlayerHudSpellItem {
  id: string;
  spellId: string;
  slug: string;
  name: string;
  level: number;
  school: string;
  castingTime: string;
  rangeText: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  description: string;
  higherLevel: string | null;
  isPrepared: boolean;
}

export interface PlayerHudInventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  rarity: ItemRarity;
  quantity: number;
  weight: number;
  equipped: boolean;
  properties: string[];
  description: string | null;
  damageDice: string | null;
  damageType: string | null;
  armorClassBase: number | null;
}

export interface PlayerCharacterHudSnapshot {
  id: string;
  name: string;
  level: number;
  className: string | null;
  classSlug: string | null;
  speciesName: string | null;
  speciesSlug: string | null;
  portraitPath: string | null;
  appearanceConfig: Json | null;
  hpCurrent: number;
  hpMax: number;
  hpTemp: number;
  armorClass: number;
  speed: number;
  hitDie: number;
  hitDiceUsed: number;
  savingThrowProficiencies: string[];
  spellcastingAbility: string | null;
  spellcasterProgression: string;
  spellSlots: Record<string, { max: number; used: number }>;
  activeConditions: string[];
  pp: number;
  gp: number;
  sp: number;
  cp: number;
  abilities: {
    str: number;
    dex: number;
    con: number;
    int: number;
    wis: number;
    cha: number;
  };
  skills: PlayerHudSkillItem[];
  spells: PlayerHudSpellItem[];
  inventory: PlayerHudInventoryItem[];
  companion: PlayerCharacterHudCompanion | null;
}

export interface PlayerCombatLiveState {
  combatantId: string;
  movementUsedSq: number;
  movementMaxSq: number;
  actionUsed: boolean;
  bonusActionUsed: boolean;
}

export interface CampaignLiveExtras {
  campaignShop: VillageShopCatalog | null;
  hasActiveCombat: boolean;
  combatPhase?: "none" | "prep" | "active";
  activeEncounterId?: string | null;
  activeEncounterName: string | null;
  activeTurnCharacterId?: string | null;
  activeTurnCombatantId?: string | null;
  activeTurnCombatantName?: string | null;
  playerCombatState?: PlayerCombatLiveState | null;
  factionReputations?: CampaignFactionReputationSummary[];
}

const COMPANION_REGEX =
  /(companion|familiar|animal|beast|pendamping|hewan|steel defender|homunculus|drake|steed|mount)/i;

/**
 * Loads the compact HUD snapshot for a player's active character in a campaign.
 * Checks `campaign_members.character_id` first, then falls back to `characters.campaign_id`.
 */
export async function getPlayerCharacterHudSnapshot(
  supabase: SupabaseClient<Database>,
  userId: string,
  campaignId: string,
): Promise<PlayerCharacterHudSnapshot | null> {
  const { data: member } = await supabase
    .from("campaign_members")
    .select("character_id")
    .eq("campaign_id", campaignId)
    .eq("user_id", userId)
    .maybeSingle();

  let charId = member?.character_id ?? null;

  if (!charId) {
    const { data: fallback } = await supabase
      .from("characters")
      .select("id")
      .eq("campaign_id", campaignId)
      .eq("owner_id", userId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    charId = fallback?.id ?? null;
  }

  if (!charId) return null;

  const [charRes, abilRes, featRes, skillsRes, invRes, spellsRes, srdSpells] =
    await Promise.all([
      supabase
        .from("characters")
        .select(
          "id, name, level, class_name, class_slug, species_name, species_slug, portrait_path, appearance_config, hit_points_current, hit_points_max, hit_points_temp, armor_class, speed, hit_die, hit_dice_used, saving_throw_proficiencies, spellcasting_ability, spellcaster_progression, spell_slots, active_conditions, pp, gp, sp, cp",
        )
        .eq("id", charId)
        .eq("owner_id", userId)
        .maybeSingle(),
      supabase
        .from("character_abilities")
        .select("str, dex, con, int, wis, cha")
        .eq("character_id", charId)
        .maybeSingle(),
      supabase
        .from("character_features")
        .select("name, source, description")
        .eq("character_id", charId)
        .limit(25),
      supabase
        .from("character_skills")
        .select("skill_key, proficiency")
        .eq("character_id", charId),
      supabase
        .from("character_inventory")
        .select(
          "id, name, category, rarity, quantity, weight, equipped, properties, description, damage_dice, damage_type, armor_class_base",
        )
        .eq("character_id", charId)
        .order("equipped", { ascending: false })
        .order("name", { ascending: true })
        .limit(120),
      supabase
        .from("character_spells")
        .select("id, spell_id, is_prepared")
        .eq("character_id", charId)
        .limit(80),
      getCachedSrdSpells(),
    ]);

  const c = charRes.data;
  if (!c) return null;

  const matchedFeature = (featRes.data ?? []).find(
    (f) =>
      (f.source ?? "").toLowerCase().includes("companion") ||
      COMPANION_REGEX.test(f.name),
  );

  const spellById = new Map(srdSpells.map((s) => [s.id, s]));
  const spells: PlayerHudSpellItem[] = [];
  for (const cs of spellsRes.data ?? []) {
    const sp = spellById.get(cs.spell_id);
    if (!sp) continue;
    spells.push({
      id: cs.id,
      spellId: cs.spell_id,
      slug: sp.slug,
      name: sp.name,
      level: sp.level,
      school: String(sp.school),
      castingTime: sp.casting_time,
      rangeText: sp.range_text,
      duration: sp.duration,
      concentration: sp.concentration,
      ritual: sp.ritual,
      description: sp.description,
      higherLevel: sp.higher_level,
      isPrepared: cs.is_prepared,
    });
  }
  spells.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));

  const inventory: PlayerHudInventoryItem[] = (invRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    category: row.category,
    rarity: row.rarity,
    quantity: row.quantity,
    weight: Number(row.weight) || 0,
    equipped: row.equipped,
    properties: Array.isArray(row.properties) ? row.properties : [],
    description: row.description,
    damageDice: row.damage_dice,
    damageType: row.damage_type,
    armorClassBase: row.armor_class_base,
  }));

  const skills: PlayerHudSkillItem[] = (skillsRes.data ?? []).map((s) => ({
    skillKey: s.skill_key,
    proficient: s.proficiency === "proficient" || s.proficiency === "expertise",
    expertise: s.proficiency === "expertise",
  }));

  const normalizedSlots: Record<string, { max: number; used: number }> = {};
  if (
    c.spell_slots &&
    typeof c.spell_slots === "object" &&
    !Array.isArray(c.spell_slots)
  ) {
    for (const [lvl, entry] of Object.entries(
      c.spell_slots as Record<string, unknown>,
    )) {
      if (entry && typeof entry === "object" && !Array.isArray(entry)) {
        const rec = entry as { max?: unknown; used?: unknown };
        const max = typeof rec.max === "number" ? rec.max : 0;
        const used = typeof rec.used === "number" ? rec.used : 0;
        if (max > 0) {
          normalizedSlots[lvl] = { max, used };
        }
      }
    }
  }

  return {
    id: c.id,
    name: c.name,
    level: c.level,
    className: c.class_name,
    classSlug: c.class_slug,
    speciesName: c.species_name,
    speciesSlug: c.species_slug,
    portraitPath: c.portrait_path,
    appearanceConfig: c.appearance_config,
    hpCurrent: c.hit_points_current,
    hpMax: c.hit_points_max,
    hpTemp: c.hit_points_temp,
    armorClass: c.armor_class,
    speed: c.speed,
    hitDie: c.hit_die,
    hitDiceUsed: c.hit_dice_used,
    savingThrowProficiencies: Array.isArray(c.saving_throw_proficiencies)
      ? c.saving_throw_proficiencies
      : [],
    spellcastingAbility: c.spellcasting_ability,
    spellcasterProgression: c.spellcaster_progression,
    spellSlots: normalizedSlots,
    activeConditions: Array.isArray(c.active_conditions)
      ? c.active_conditions
      : [],
    pp: c.pp,
    gp: c.gp,
    sp: c.sp,
    cp: c.cp,
    abilities: abilRes.data ?? {
      str: 10,
      dex: 10,
      con: 10,
      int: 10,
      wis: 10,
      cha: 10,
    },
    skills,
    spells,
    inventory,
    companion: matchedFeature
      ? {
          name: matchedFeature.name,
          source: matchedFeature.source ?? "Companion",
          description: matchedFeature.description ?? null,
        }
      : null,
  };
}

/**
 * Loads player-safe live campaign extras for the Floating Action Hub:
 * - Campaign's shop catalog via lightweight RPC `get_campaign_shop` (NEVER selects full `campaign_stories.story_data`!)
 * - Active combat encounter indicator (so Players get a 1-tap jump to `/combat`)
 */
export async function getCampaignLiveExtras(
  supabase: SupabaseClient<Database>,
  campaignId: string,
  playerCharacterId?: string | null,
): Promise<CampaignLiveExtras> {
  const [shopRpcRes, openEncsRes, factionsRes] = await Promise.all([
    supabase.rpc("get_campaign_shop", { p_campaign_id: campaignId }),
    supabase
      .from("encounters")
      .select("id, name, status, active_turn_index, is_visible_to_players")
      .eq("campaign_id", campaignId)
      .in("status", ["active", "prep"])
      .order("updated_at", { ascending: false })
      .limit(4),
    supabase
      .from("factions")
      .select("id, name, reputation_tier, shop_locked, standing")
      .eq("campaign_id", campaignId)
      .eq("is_dm_only", false)
      .order("name", { ascending: true }),
  ]);

  const factionReputations: CampaignFactionReputationSummary[] =
    factionsRes.error || !factionsRes.data
      ? []
      : factionsRes.data.map((f) => ({
          id: f.id,
          name: f.name,
          reputationTier: clampReputationTier(
            (f as { reputation_tier?: number }).reputation_tier,
          ),
          shopLocked: Boolean((f as { shop_locked?: boolean }).shop_locked),
          standing: f.standing,
        }));

  const openEncs = openEncsRes.data ?? [];
  const activeEnc = openEncs.find((e) => e.status === "active") ?? null;
  const prepEnc =
    openEncs.find((e) => e.status === "prep" && e.is_visible_to_players) ?? null;
  const chosenEnc = activeEnc ?? prepEnc;
  const combatPhase: "none" | "prep" | "active" = activeEnc
    ? "active"
    : prepEnc
      ? "prep"
      : "none";

  let activeTurnCharacterId: string | null = null;
  let activeTurnCombatantId: string | null = null;
  let activeTurnCombatantName: string | null = null;
  let playerCombatState: PlayerCombatLiveState | null = null;

  if (chosenEnc?.id) {
    const admin = createAdminSupabaseClient();
    const { data: combs } = await admin
      .from("encounter_combatants")
      .select(
        "id, character_id, initiative, dex_tiebreaker, kind, name, is_hidden, movement_used, movement_max, action_used, bonus_action_used, conditions",
      )
      .eq("encounter_id", chosenEnc.id);
    if (combs && combs.length > 0) {
      const sorted = sortCombatantsByInitiative(
        combs.map((c) => ({ ...c, dexTiebreaker: c.dex_tiebreaker })),
      );
      if (combatPhase === "active") {
        const idx = Math.min(
          chosenEnc.active_turn_index ?? 0,
          Math.max(0, sorted.length - 1),
        );
        const turnComb = sorted[idx] ?? null;
        activeTurnCharacterId = turnComb?.is_hidden
          ? null
          : (turnComb?.character_id ?? null);
        activeTurnCombatantId = turnComb?.is_hidden
          ? null
          : (turnComb?.id ?? null);
        activeTurnCombatantName = turnComb?.is_hidden
          ? "Musuh Tersembunyi"
          : (turnComb?.name ?? null);
      }
      if (playerCharacterId) {
        const myComb = combs.find((c) => c.character_id === playerCharacterId);
        if (myComb) {
          const isDashing = (myComb.conditions ?? []).includes("Dashing");
          const maxSq = feetToSquares(
            isDashing ? myComb.movement_max * 2 : myComb.movement_max,
          );
          const usedSq = feetToSquares(myComb.movement_used);
          playerCombatState = {
            combatantId: myComb.id,
            movementUsedSq: usedSq,
            movementMaxSq: maxSq,
            actionUsed: myComb.action_used,
            bonusActionUsed: myComb.bonus_action_used,
          };
        }
      }
    }
  }

  let campaignShop: VillageShopCatalog | null = null;
  const rawShop = shopRpcRes.data;
  if (
    rawShop &&
    typeof rawShop === "object" &&
    !Array.isArray(rawShop) &&
    Array.isArray((rawShop as { items?: unknown }).items)
  ) {
    campaignShop = rawShop as unknown as VillageShopCatalog;
  }

  // Lightweight fallback (column `base_pack_id` ONLY — never pulls giant `story_data` JSONB!)
  if (!campaignShop) {
    const { data: packMeta } = await supabase
      .from("campaign_stories")
      .select("base_pack_id")
      .eq("campaign_id", campaignId)
      .maybeSingle();
    if (packMeta?.base_pack_id) {
      campaignShop = getShopForPack(packMeta.base_pack_id);
    }
  }

  return {
    campaignShop,
    hasActiveCombat: Boolean(activeEnc),
    combatPhase,
    activeEncounterId: chosenEnc?.id ?? null,
    activeEncounterName: chosenEnc?.name ?? null,
    activeTurnCharacterId,
    activeTurnCombatantId,
    activeTurnCombatantName,
    playerCombatState,
    factionReputations,
  };
}
