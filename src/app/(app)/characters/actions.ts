"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  applyHpDelta,
  buildEquippedArmorInputs,
  buildSpellSlots,
  calculateArmorClass,
  calculateMaxHp,
  calculatePerLevelHpBonus,
  computeLevelUpPreview,
  validateAbilityAllocation,
  type AbilityScores,
  type SpellSlotsMap,
  type SpellcasterProgression,
} from "@/game/character/calculations";
import { abilityModifier } from "@/game/rules/core";
import {
  getClassStarterPackItems,
  getRecommendedStarterSpellIds,
} from "@/game/character/starter-packs";
import {
  computeOfficialSpellLimits,
  evaluateSpellLearnEligibility,
} from "@/game/character/spell-limits";
import { matchEquipmentPack } from "@/game/items/equipment-packs";
import { findEssentialSrdItemById } from "@/game/items/essential-srd-items";
import { RULESET_IDS, isRulesetId, type RulesetId } from "@/game/rulesets";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { broadcastCampaignEventServer } from "@/lib/realtime/campaign-broadcast";
import {
  normalizeConditionList,
  pruneActiveSpellEffectsForConditions,
} from "@/game/combat/spell-duration";
import {
  buildHomebrewSpellDescription,
  buildHomebrewSpellSlug,
  HOMEBREW_ALL_CASTER_CLASSES,
  HOMEBREW_SPELL_SCHOOLS,
} from "@/game/spells/homebrew-spell";
import type { Database, ItemCategory, ItemRarity, Json, SpellRow, SpellSchool } from "@/types/database";

async function syncCharacterToActiveCombats(
  characterId: string,
  campaignId: string | null,
  fields: {
    hp_current?: number;
    hp_max?: number;
    hp_temp?: number;
    armor_class?: number;
    dex_tiebreaker?: number;
    death_save_successes?: number;
    death_save_failures?: number;
  },
) {
  const admin = createAdminSupabaseClient();
  // Find active/prep encounter combatants linked to this character
  const { data: linked } = await admin
    .from("encounter_combatants")
    .select("id, encounter_id, campaign_id")
    .eq("character_id", characterId);

  const encIds = Array.from(new Set((linked ?? []).map((l) => l.encounter_id)));
  const touchedCampaigns = new Set<string>();
  if (campaignId) touchedCampaigns.add(campaignId);

  if (encIds.length > 0) {
    const { data: openEncs } = await admin
      .from("encounters")
      .select("id, campaign_id")
      .in("id", encIds)
      .neq("status", "completed");

    const openIds = new Set((openEncs ?? []).map((e) => e.id));
    for (const e of openEncs ?? []) {
      touchedCampaigns.add(e.campaign_id);
    }

    if (openIds.size > 0) {
      await admin
        .from("encounter_combatants")
        .update(fields)
        .eq("character_id", characterId)
        .in("encounter_id", Array.from(openIds));
    }
  }

  for (const cid of touchedCampaigns) {
    await broadcastCampaignEventServer(cid, "character", "hp_synced", {
      characterId,
      ...(fields.hp_current !== undefined ? { hpCurrent: fields.hp_current } : {}),
      ...(fields.hp_max !== undefined ? { hpMax: fields.hp_max } : {}),
      ...(fields.hp_temp !== undefined ? { hpTemp: fields.hp_temp } : {}),
    });
    await broadcastCampaignEventServer(cid, "combat", "pc_hp_synced", {
      characterId,
      ...(fields.hp_current !== undefined ? { hpCurrent: fields.hp_current } : {}),
      ...(fields.hp_max !== undefined ? { hpMax: fields.hp_max } : {}),
      ...(fields.hp_temp !== undefined ? { hpTemp: fields.hp_temp } : {}),
    });
  }
}

export interface CharacterActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

const abilityScoresSchema = z.object({
  str: z.number().int().min(1).max(30),
  dex: z.number().int().min(1).max(30),
  con: z.number().int().min(1).max(30),
  int: z.number().int().min(1).max(30),
  wis: z.number().int().min(1).max(30),
  cha: z.number().int().min(1).max(30),
});

const fullCharacterCreateSchema = z.object({
  // Step 1: Identity
  name: z.string().trim().min(2, "Character name must be at least 2 characters").max(80),
  portraitUrl: z.string().trim().max(500).optional(),
  genderPresentation: z.string().trim().max(60).optional(),
  alignment: z.string().trim().max(30).optional(),
  age: z.string().trim().max(40).optional(),
  appearance: z.string().trim().max(2000).optional(),
  personalityTraits: z.string().trim().max(2000).optional(),
  backstory: z.string().trim().max(8000).optional(),
  // Step 2–4: Species, Class, Background
  rulesetId: z.enum(RULESET_IDS as [string, ...string[]]),
  campaignId: z.uuid().nullable().optional(),
  level: z.number().int().min(1).max(20),
  speciesSlug: z.string().trim().min(1, "Select a species"),
  classSlug: z.string().trim().min(1, "Select a class"),
  subclassSlug: z.string().trim().optional(),
  backgroundSlug: z.string().trim().min(1, "Select a background"),
  // Step 5: Ability Scores
  allocationMethod: z.enum(["standard_array", "point_buy", "manual"]),
  abilities: abilityScoresSchema,
  // Step 6: Skills & Proficiencies
  proficientSkills: z.array(z.string().regex(/^[a-z_]+$/)).max(18),
  expertiseSkills: z.array(z.string().regex(/^[a-z_]+$/)).max(8),
  toolProficiencies: z.array(z.string().trim().max(60)).max(12),
  languages: z.array(z.string().trim().max(60)).min(1).max(12),
  // Step 7: Equipment & Spells (supports both DB UUIDs and built-in `srd-essential:` slugs)
  startingItemIds: z.array(z.string().trim().min(1).max(120)).max(30),
  startingGold: z.number().int().min(0).max(50000),
  initialSpellIds: z.array(z.uuid()).max(40).optional(),
  appearanceConfig: z.record(z.string(), z.unknown()).optional(),
  privateNotes: z.string().trim().max(20000).optional(),
});

export type FullCharacterCreateInput = z.infer<typeof fullCharacterCreateSchema>;

async function recomputeAndSaveArmorClass(characterId: string): Promise<number | null> {
  const admin = createAdminSupabaseClient();
  const [charRes, abilRes, invRes] = await Promise.all([
    admin
      .from("characters")
      .select("campaign_id, class_slug")
      .eq("id", characterId)
      .maybeSingle(),
    admin
      .from("character_abilities")
      .select("dex, con, wis")
      .eq("character_id", characterId)
      .maybeSingle(),
    admin
      .from("character_inventory")
      .select("name, category, armor_class_base, dex_cap, magic_bonus, equipped")
      .eq("character_id", characterId)
      .eq("equipped", true),
  ]);

  if (!charRes.data || !abilRes.data) return null;

  const equippedArmor = buildEquippedArmorInputs(invRes.data ?? []);
  const nextAc = calculateArmorClass(
    abilRes.data,
    equippedArmor,
    charRes.data.class_slug,
  );

  await admin
    .from("characters")
    .update({ armor_class: nextAc })
    .eq("id", characterId);

  await syncCharacterToActiveCombats(characterId, charRes.data.campaign_id, {
    armor_class: nextAc,
    dex_tiebreaker: abilityModifier(abilRes.data.dex),
  });

  return nextAc;
}

export async function createFullCharacterAction(
  input: FullCharacterCreateInput,
): Promise<CharacterActionResult<{ id: string }>> {
  const parsed = fullCharacterCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid character configuration.",
    };
  }

  const data = parsed.data;
  const rulesetId: RulesetId = isRulesetId(data.rulesetId)
    ? data.rulesetId
    : "dnd5e-2024";

  const allocationCheck = validateAbilityAllocation(
    data.abilities,
    data.allocationMethod,
    rulesetId,
  );
  if (!allocationCheck.valid) {
    return { ok: false, error: allocationCheck.error };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const dbStartingItemIds = data.startingItemIds.filter(
    (id) => !id.startsWith("srd-essential:"),
  );
  const essentialStartingItems = data.startingItemIds
    .map((id) => findEssentialSrdItemById(id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const [speciesRes, classRes, subclassRes, bgRes, itemsRes] = await Promise.all([
    supabase
      .from("species")
      .select("*")
      .eq("slug", data.speciesSlug)
      .maybeSingle(),
    supabase
      .from("classes")
      .select("*")
      .eq("slug", data.classSlug)
      .maybeSingle(),
    data.subclassSlug
      ? supabase
          .from("subclasses")
          .select("*")
          .eq("slug", data.subclassSlug)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("backgrounds")
      .select("*")
      .eq("slug", data.backgroundSlug)
      .maybeSingle(),
    dbStartingItemIds.length > 0
      ? supabase.from("items").select("*").in("id", dbStartingItemIds)
      : Promise.resolve({ data: [] }),
  ]);

  if (!speciesRes.data || !classRes.data || !bgRes.data) {
    return {
      ok: false,
      error: "Selected species, class, or background could not be found.",
    };
  }

  const speciesRow = speciesRes.data;
  const classRow = classRes.data;
  const subclassRow = subclassRes.data;
  const bgRow = bgRes.data;
  const chosenItems = itemsRes.data ?? [];

  // Dwarf Dwarven Toughness (+1 HP/level); Draconic Sorcery (+1 HP/level at lv 3+)
  const perLevelBonus =
    (speciesRow.slug === "dwarf" ? 1 : 0) +
    (subclassRow?.slug === "draconic" && data.level >= 3 ? 1 : 0);

  const maxHp = calculateMaxHp(
    classRow.hit_die,
    data.level,
    data.abilities.con,
    perLevelBonus,
  );

  // Determine initial equipped gear (first armor, first shield, and weapons)
  let equippedBodyArmorAssigned = false;
  let equippedShieldAssigned = false;

  const inventoryDrafts = chosenItems.map((item) => {
    let equipped = false;
    if (item.category === "armor" && !equippedBodyArmorAssigned) {
      equipped = true;
      equippedBodyArmorAssigned = true;
    } else if (item.category === "shield" && !equippedShieldAssigned) {
      equipped = true;
      equippedShieldAssigned = true;
    } else if (item.category === "weapon") {
      equipped = true;
    }
    return { item, equipped };
  });

  const equippedArmorForAc = buildEquippedArmorInputs(
    inventoryDrafts.map(({ item, equipped }) => ({
      name: item.name,
      category: item.category,
      equipped,
      armor_class_base: item.armor_class_base,
      dex_cap: item.dex_cap,
      magic_bonus: item.magic_bonus,
    })),
  );

  const initialAc = calculateArmorClass(
    data.abilities,
    equippedArmorForAc,
    classRow.slug,
  );

  const initialSlots = buildSpellSlots(
    classRow.spellcaster_progression as SpellcasterProgression,
    data.level,
    {},
    rulesetId,
  );

  const campaignId = data.campaignId ?? null;

  const { data: character, error: charError } = await supabase
    .from("characters")
    .insert({
      owner_id: user.id,
      campaign_id: campaignId,
      ruleset_id: rulesetId,
      name: data.name,
      portrait_path: data.portraitUrl || null,
      appearance_config: (data.appearanceConfig ?? null) as Json,
      gender_presentation: data.genderPresentation || null,
      alignment: data.alignment || null,
      age: data.age || null,
      appearance: data.appearance || null,
      personality_traits: data.personalityTraits || null,
      backstory: data.backstory || null,
      level: data.level,
      species_slug: speciesRow.slug,
      species_name: speciesRow.name,
      class_slug: classRow.slug,
      class_name: classRow.name,
      subclass_slug: subclassRow?.slug ?? null,
      subclass_name: subclassRow?.name ?? null,
      background_slug: bgRow.slug,
      background_name: bgRow.name,
      size: speciesRow.size,
      speed: speciesRow.speed,
      hit_die: classRow.hit_die,
      hit_points_max: maxHp,
      hit_points_current: maxHp,
      armor_class: initialAc,
      saving_throw_proficiencies: classRow.saving_throw_proficiencies,
      tool_proficiencies: data.toolProficiencies,
      languages: data.languages,
      spellcasting_ability: classRow.spellcasting_ability,
      spellcaster_progression: classRow.spellcaster_progression,
      spell_slots: initialSlots as unknown as NonNullable<Json>,
      gp: data.startingGold,
    })
    .select("id")
    .single();

  if (charError || !character) {
    return {
      ok: false,
      error: charError?.message ?? "Failed to create character record.",
    };
  }

  // 1. Abilities
  await supabase
    .from("character_abilities")
    .upsert({
      character_id: character.id,
      ...data.abilities,
    });

  // 2. Skills (proficient + expertise override)
  const expertiseSet = new Set(data.expertiseSkills);
  const allSkillKeys = Array.from(
    new Set([...data.proficientSkills, ...data.expertiseSkills]),
  );
  if (allSkillKeys.length > 0) {
    await supabase.from("character_skills").insert(
      allSkillKeys.map((key) => ({
        character_id: character.id,
        skill_key: key,
        proficiency: expertiseSet.has(key)
          ? ("expertise" as const)
          : ("proficient" as const),
      })),
    );
  }

  // 3. Features (Species traits + Class features + Subclass features + Background feature)
  type TraitJson = { name: string; summary?: string; description?: string; level?: number };
  const speciesTraits = Array.isArray(speciesRow.traits)
    ? (speciesRow.traits as unknown as TraitJson[])
    : [];
  const classFeatures = Array.isArray(classRow.features)
    ? (classRow.features as unknown as TraitJson[])
    : [];
  const subclassFeatures =
    subclassRow && Array.isArray(subclassRow.features)
      ? (subclassRow.features as unknown as TraitJson[])
      : [];

  const featureInserts = [
    ...speciesTraits.map((t) => ({
      character_id: character.id,
      name: t.name,
      source: `Species (${speciesRow.name})`,
      level_gained: 1,
      description: t.summary ?? t.description ?? "",
    })),
    ...classFeatures
      .filter((f) => (f.level ?? 1) <= data.level)
      .map((f) => ({
        character_id: character.id,
        name: f.name,
        source: `Class (${classRow.name})`,
        level_gained: f.level ?? 1,
        description: f.description ?? f.summary ?? "",
      })),
    ...subclassFeatures
      .filter((f) => (f.level ?? 3) <= data.level)
      .map((f) => ({
        character_id: character.id,
        name: f.name,
        source: `Subclass (${subclassRow!.name})`,
        level_gained: f.level ?? 3,
        description: f.description ?? f.summary ?? "",
      })),
    {
      character_id: character.id,
      name: bgRow.feature_name,
      source: `Background (${bgRow.name})`,
      level_gained: 1,
      description: bgRow.feature_description,
    },
  ];

  if (featureInserts.length > 0) {
    await supabase.from("character_features").insert(featureInserts);
  }

  // 4. Starting Inventory (SRD picks + Essential SRD picks + unpacked Class Starting Equipment Pack)
  const autoStarterPack = getClassStarterPackItems(classRow.slug, {
    selectedItemSlugs: [
      ...inventoryDrafts.map(({ item }) => item.slug),
      ...essentialStartingItems.map((e) => e.slug),
    ],
    existingItemNames: [
      ...inventoryDrafts.map(({ item }) => item.name),
      ...essentialStartingItems.map((e) => e.name),
    ],
  });

  const inventoryInserts: Database["public"]["Tables"]["character_inventory"]["Insert"][] =
    [
      ...inventoryDrafts.map(({ item, equipped }) => ({
        character_id: character.id,
        item_id: item.id,
        name: item.name,
        category: item.category,
        rarity: item.rarity,
        quantity: 1,
        weight: item.weight,
        equipped,
        armor_class_base: item.armor_class_base,
        dex_cap: item.dex_cap,
        damage_dice: item.damage_dice,
        damage_type: item.damage_type,
        weapon_finesse: item.weapon_finesse,
        weapon_ranged: item.weapon_ranged,
        magic_bonus: item.magic_bonus,
        properties: item.properties,
        description: item.description,
      })),
      ...essentialStartingItems.map((ess) => ({
        character_id: character.id,
        item_id: null,
        name: ess.name,
        category: ess.category,
        rarity: ess.rarity,
        quantity: ess.defaultQuantity,
        weight: ess.weight,
        equipped: false,
        armor_class_base: null,
        dex_cap: null,
        damage_dice: null,
        damage_type: null,
        weapon_finesse: false,
        weapon_ranged: false,
        magic_bonus: 0,
        properties: ess.properties,
        description: ess.description,
      })),
      ...autoStarterPack.map((packItem) => ({
        character_id: character.id,
        item_id: null,
        name: packItem.name,
        category: packItem.category,
        rarity: "common" as const,
        quantity: packItem.quantity,
        weight: packItem.weight,
        equipped: false,
        armor_class_base: null,
        dex_cap: null,
        damage_dice: null,
        damage_type: null,
        weapon_finesse: false,
        weapon_ranged: false,
        magic_bonus: 0,
        properties: packItem.properties,
        description: packItem.description,
      })),
    ];

  if (inventoryInserts.length > 0) {
    await supabase.from("character_inventory").insert(inventoryInserts);
  }

  // 5. Initial Spells (respect explicit wizard choices; auto-fill starter spells if spellcaster omitted them)
  let resolvedSpellIds = Array.from(new Set(data.initialSpellIds ?? []));
  if (
    resolvedSpellIds.length === 0 &&
    data.initialSpellIds === undefined &&
    classRow.spellcaster_progression !== "none"
  ) {
    const { data: srdSpells } = await supabase
      .from("spells")
      .select("id, slug, level, classes")
      .lte("level", 1);
    resolvedSpellIds = getRecommendedStarterSpellIds(
      classRow.slug,
      srdSpells ?? [],
    );
  }
  if (resolvedSpellIds.length > 0) {
    await supabase.from("character_spells").insert(
      resolvedSpellIds.map((spellId) => ({
        character_id: character.id,
        spell_id: spellId,
        is_prepared: true,
      })),
    );
  }

  // 6. Owner-only Private Notes
  if (data.privateNotes) {
    await supabase.from("character_private_notes").upsert({
      character_id: character.id,
      owner_id: user.id,
      notes: data.privateNotes,
    });
  }

  // 7. Link to Campaign Membership
  if (campaignId) {
    await supabase
      .from("campaign_members")
      .update({ character_id: character.id })
      .eq("campaign_id", campaignId)
      .eq("user_id", user.id);
  }

  revalidatePath("/", "layout");
  return { ok: true, data: { id: character.id } };
}

// =============================================================================
// Interactive Character Sheet Mutations
// =============================================================================

export async function adjustCharacterHpAction(
  characterId: string,
  delta: number,
): Promise<CharacterActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const { data: char } = await supabase
    .from("characters")
    .select("campaign_id, hit_points_current, hit_points_max, hit_points_temp")
    .eq("id", characterId)
    .maybeSingle();

  if (!char) return { ok: false, error: "Character not found." };

  // Anti-cheat: only DM can manually edit HP on a campaign character
  if (char.campaign_id) {
    const { data: membership } = await supabase
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", char.campaign_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (membership?.role !== "dm") {
      return {
        ok: false,
        error: "Hanya DM yang dapat mengubah HP secara manual. Gunakan Potion, Spell Heal, atau Rest.",
      };
    }
  }

  const next = applyHpDelta(
    {
      current: char.hit_points_current,
      max: char.hit_points_max,
      temp: char.hit_points_temp,
    },
    delta,
  );

  const patch: Database["public"]["Tables"]["characters"]["Update"] = {
    hit_points_current: next.current,
    hit_points_temp: next.temp,
  };
  if (next.current > 0) {
    patch.death_save_successes = 0;
    patch.death_save_failures = 0;
  }

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("characters")
    .update(patch)
    .eq("id", characterId);

  if (error) return { ok: false, error: error.message };

  await syncCharacterToActiveCombats(characterId, char.campaign_id, {
    hp_current: next.current,
    hp_temp: next.temp,
    ...(next.current > 0
      ? { death_save_successes: 0, death_save_failures: 0 }
      : {}),
  });

  if (char.campaign_id) {
    await broadcastCampaignEventServer(char.campaign_id, "character", "hp_updated", {
      characterId,
      hpCurrent: next.current,
      hpTemp: next.temp,
    });
  }

  return { ok: true };
}

export async function setCharacterTempHpAction(
  characterId: string,
  tempHp: number,
): Promise<CharacterActionResult> {
  const clamped = Math.min(Math.max(Math.trunc(tempHp), 0), 500);
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const { data: charMeta } = await supabase
    .from("characters")
    .select("owner_id, campaign_id")
    .eq("id", characterId)
    .maybeSingle();
  if (!charMeta) return { ok: false, error: "Karakter tidak ditemukan." };
  if (charMeta.campaign_id) {
    const { data: membership } = await supabase
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", charMeta.campaign_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (membership?.role !== "dm") {
      return {
        ok: false,
        error: "Hanya DM yang dapat mengatur Temp HP secara manual.",
      };
    }
  } else if (charMeta.owner_id !== user.id) {
    return { ok: false, error: "Akses ditolak." };
  }

  const admin = createAdminSupabaseClient();
  const { data: updated, error } = await admin
    .from("characters")
    .update({ hit_points_temp: clamped })
    .eq("id", characterId)
    .select("campaign_id")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };

  await syncCharacterToActiveCombats(characterId, updated?.campaign_id ?? null, {
    hp_temp: clamped,
  });

  if (updated?.campaign_id) {
    await broadcastCampaignEventServer(updated.campaign_id, "character", "hp_updated", {
      characterId,
      hpTemp: clamped,
    });
  }

  return { ok: true };
}

export async function longRestCharacterAction(
  characterId: string,
): Promise<CharacterActionResult> {
  const supabase = await createServerSupabaseClient();
  const { data: char } = await supabase
    .from("characters")
    .select(
      "campaign_id, ruleset_id, level, hit_points_current, hit_points_max, hit_dice_used, death_save_failures, spell_slots",
    )
    .eq("id", characterId)
    .maybeSingle();

  if (!char) return { ok: false, error: "Character not found." };
  if (char.hit_points_current <= 0 && char.death_save_failures >= 3) {
    return {
      ok: false,
      error: "Karakter yang gugur (3 Death Save Failures) tidak dapat pulih dengan Long Rest.",
    };
  }

  const nextHitDiceUsed =
    char.ruleset_id === "dnd5e-2024"
      ? 0
      : Math.max(0, char.hit_dice_used - Math.max(1, Math.floor(char.level / 2)));

  const rawSlots = (char.spell_slots ?? {}) as Record<string, { max: number; used: number }>;
  const refreshedSlots: SpellSlotsMap = {};
  for (const [lvl, pool] of Object.entries(rawSlots)) {
    if (pool && typeof pool.max === "number") {
      refreshedSlots[lvl] = { max: pool.max, used: 0 };
    }
  }

  const perm = await checkCharacterInventoryPermission(characterId);
  if (!perm.ok) return { ok: false, error: perm.error ?? "Akses ditolak." };

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("characters")
    .update({
      hit_points_current: char.hit_points_max,
      hit_points_temp: 0,
      hit_dice_used: nextHitDiceUsed,
      spell_slots: refreshedSlots as unknown as NonNullable<Json>,
      death_save_successes: 0,
      death_save_failures: 0,
    })
    .eq("id", characterId);

  if (error) return { ok: false, error: error.message };

  await syncCharacterToActiveCombats(characterId, char.campaign_id, {
    hp_current: char.hit_points_max,
    hp_max: char.hit_points_max,
    hp_temp: 0,
    death_save_successes: 0,
    death_save_failures: 0,
  });

  if (char.campaign_id) {
    // Also clear [CF] / [FE] quotas & concentration on open encounters for this character
    const { data: openEncs } = await admin
      .from("encounters")
      .select("id")
      .eq("campaign_id", char.campaign_id)
      .in("status", ["prep", "active"]);
    const encIds = (openEncs ?? []).map((e) => e.id);
    if (encIds.length > 0) {
      const { data: combs } = await admin
        .from("encounter_combatants")
        .select("id, encounter_id, notes")
        .in("encounter_id", encIds)
        .eq("character_id", characterId);
      for (const c of combs ?? []) {
        const cleanedNotes = (c.notes ?? "")
          .replace(/^\s*\[CF:\{.*\}\]\s*$/gm, "")
          .replace(/^\s*\[FE:\d+\]\s*$/gm, "")
          .trim() || null;
        await admin
          .from("encounter_combatants")
          .update({ notes: cleanedNotes, is_concentrating: false })
          .eq("id", c.id);
        await broadcastCampaignEventServer(char.campaign_id, "combat", "fields_updated", {
          combatantId: c.id,
          encounterId: c.encounter_id,
          patch: { notes: cleanedNotes, is_concentrating: false },
        });
      }
    }
    await broadcastCampaignEventServer(char.campaign_id, "combat", "slots_updated", {
      characterId,
      spellSlots: refreshedSlots,
    });
    await broadcastCampaignEventServer(char.campaign_id, "character", "slots_updated", {
      characterId,
      spellSlots: refreshedSlots,
    });
  }

  return { ok: true };
}

export interface LevelUpResultData {
  characterName: string;
  newLevel: number;
  hpGain: number;
  newMaxHp: number;
  newCurrentHp: number;
  newProfBonus: number;
}

/**
 * Authoritative D&D 5e Level Up action:
 * - Character Owner may level up once XP >= threshold for next level.
 * - Campaign DM may also grant Milestone Level Up regardless of XP.
 * Automatically computes HP Max gain (`calculateMaxHp`), increases Current HP by the gain,
 * refreshes Spell Slots (`buildSpellSlots`), syncs HP to active combats, and logs party activity.
 */
export async function levelUpCharacterAction(input: {
  characterId: string;
  milestone?: boolean;
}): Promise<CharacterActionResult<LevelUpResultData>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const [charRes, abilRes] = await Promise.all([
    admin.from("characters").select("*").eq("id", input.characterId).maybeSingle(),
    admin
      .from("character_abilities")
      .select("con")
      .eq("character_id", input.characterId)
      .maybeSingle(),
  ]);

  const char = charRes.data;
  if (!char) return { ok: false, error: "Karakter tidak ditemukan." };

  const isOwner = char.owner_id === user.id;
  let isCampaignDm = false;
  if (char.campaign_id) {
    const { data: mem } = await admin
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", char.campaign_id)
      .eq("user_id", user.id)
      .maybeSingle();
    isCampaignDm = mem?.role === "dm";
  }

  if (!isOwner && !isCampaignDm) {
    return { ok: false, error: "Kamu tidak memiliki izin menaikkan level karakter ini." };
  }

  const rulesetId: RulesetId = isRulesetId(char.ruleset_id)
    ? char.ruleset_id
    : "dnd5e-2024";

  const preview = computeLevelUpPreview({
    level: char.level,
    experiencePoints: char.experience_points,
    hitDie: char.hit_die,
    hitPointsCurrent: char.hit_points_current,
    hitPointsMax: char.hit_points_max,
    conScore: abilRes.data?.con ?? 10,
    spellcasterProgression: char.spellcaster_progression as SpellcasterProgression,
    currentSpellSlots: char.spell_slots,
    rulesetId,
    speciesSlug: char.species_slug,
    subclassSlug: char.subclass_slug,
  });

  if (!preview) {
    return { ok: false, error: "Karakter sudah mencapai Level maksimal (Lv. 20)." };
  }

  if (!preview.canLevelUpByXp && !(isCampaignDm && input.milestone)) {
    return {
      ok: false,
      error: `XP belum cukup untuk naik ke Level ${preview.nextLevel} (butuh ${preview.nextLevelXp} XP, saat ini ${char.experience_points} XP).`,
    };
  }

  const { error: updErr } = await admin
    .from("characters")
    .update({
      level: preview.nextLevel,
      hit_points_max: preview.newMaxHp,
      hit_points_current: preview.newCurrentHp,
      spell_slots: preview.newSpellSlots as unknown as NonNullable<Json>,
    })
    .eq("id", char.id);

  if (updErr) return { ok: false, error: updErr.message };

  await syncCharacterToActiveCombats(char.id, char.campaign_id, {
    hp_max: preview.newMaxHp,
    hp_current: preview.newCurrentHp,
  });

  if (char.campaign_id) {
    await admin.from("activity_log").insert({
      campaign_id: char.campaign_id,
      actor_id: user.id,
      verb: "character.level_up",
      entity_type: "character",
      entity_id: char.id,
      summary: `${char.name} naik ke Level ${preview.nextLevel}! (+${preview.hpGain} HP Max → ${preview.newMaxHp} HP${
        preview.newProfBonus > preview.oldProfBonus
          ? `, Proficiency +${preview.newProfBonus}`
          : ""
      })`,
      visibility: "party",
    });
  }

  revalidatePath(`/characters/${char.id}`);
  revalidatePath("/characters");
  revalidatePath("/dashboard");
  revalidatePath("/party");

  return {
    ok: true,
    data: {
      characterName: char.name,
      newLevel: preview.nextLevel,
      hpGain: preview.hpGain,
      newMaxHp: preview.newMaxHp,
      newCurrentHp: preview.newCurrentHp,
      newProfBonus: preview.newProfBonus,
    },
  };
}

export async function updateCharacterProgressionAction(
  characterId: string,
  input: { level: number; experiencePoints: number; hitDiceUsed: number },
): Promise<CharacterActionResult> {
  const level = Math.min(Math.max(Math.trunc(input.level), 1), 20);
  const xp = Math.max(0, Math.trunc(input.experiencePoints));
  const hdUsed = Math.min(Math.max(Math.trunc(input.hitDiceUsed), 0), level);

  const supabase = await createServerSupabaseClient();
  const [charRes, abilRes] = await Promise.all([
    supabase
      .from("characters")
      .select(
        "hit_die, hit_points_current, hit_points_max, species_slug, subclass_slug, spellcaster_progression, spell_slots, ruleset_id",
      )
      .eq("id", characterId)
      .maybeSingle(),
    supabase
      .from("character_abilities")
      .select("con")
      .eq("character_id", characterId)
      .maybeSingle(),
  ]);

  if (!charRes.data || !abilRes.data) {
    return { ok: false, error: "Character not found." };
  }

  const c = charRes.data;
  const perLevelBonus =
    (c.species_slug === "dwarf" ? 1 : 0) +
    (c.subclass_slug === "draconic" && level >= 3 ? 1 : 0);

  const newMaxHp = calculateMaxHp(
    c.hit_die,
    level,
    abilRes.data.con,
    perLevelBonus,
  );
  const hpGain = Math.max(0, newMaxHp - c.hit_points_max);
  const nextCurrent = Math.min(newMaxHp, c.hit_points_current + hpGain);

  const rulesetId: RulesetId = isRulesetId(c.ruleset_id)
    ? c.ruleset_id
    : "dnd5e-2024";
  const nextSlots = buildSpellSlots(
    c.spellcaster_progression as SpellcasterProgression,
    level,
    (c.spell_slots ?? {}) as unknown as SpellSlotsMap,
    rulesetId,
  );

  const { error } = await supabase
    .from("characters")
    .update({
      level,
      experience_points: xp,
      hit_dice_used: hdUsed,
      hit_points_max: newMaxHp,
      hit_points_current: nextCurrent,
      spell_slots: nextSlots as unknown as NonNullable<Json>,
    })
    .eq("id", characterId);

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/characters/${characterId}`);
  revalidatePath("/characters");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function updateCharacterAbilitiesAction(
  characterId: string,
  scores: AbilityScores,
): Promise<CharacterActionResult> {
  const parsed = abilityScoresSchema.safeParse(scores);
  if (!parsed.success) {
    return { ok: false, error: "Ability scores must be integers between 1 and 30." };
  }

  const supabase = await createServerSupabaseClient();
  const { data: char } = await supabase
    .from("characters")
    .select(
      "campaign_id, level, hit_die, hit_points_current, hit_points_max, species_slug, subclass_slug",
    )
    .eq("id", characterId)
    .maybeSingle();

  const { error } = await supabase
    .from("character_abilities")
    .upsert({
      character_id: characterId,
      ...parsed.data,
    });

  if (error) return { ok: false, error: error.message };

  if (char) {
    const perLevelBonus = calculatePerLevelHpBonus(
      char.species_slug,
      char.subclass_slug,
      char.level,
    );
    const nextMaxHp = calculateMaxHp(
      char.hit_die,
      char.level,
      parsed.data.con,
      perLevelBonus,
    );
    const hpDiff = nextMaxHp - char.hit_points_max;
    const nextCurrentHp =
      char.hit_points_current <= 0
        ? 0
        : Math.max(1, Math.min(nextMaxHp, char.hit_points_current + hpDiff));

    if (nextMaxHp !== char.hit_points_max || nextCurrentHp !== char.hit_points_current) {
      await supabase
        .from("characters")
        .update({
          hit_points_max: nextMaxHp,
          hit_points_current: nextCurrentHp,
        })
        .eq("id", characterId);

      await syncCharacterToActiveCombats(characterId, char.campaign_id, {
        hp_max: nextMaxHp,
        hp_current: nextCurrentHp,
      });
    }
  }

  await recomputeAndSaveArmorClass(characterId);
  revalidatePath(`/characters/${characterId}`);
  revalidatePath("/combat");
  return { ok: true };
}

export async function setCharacterSkillProficiencyAction(
  characterId: string,
  skillKey: string,
  level: "none" | "proficient" | "expertise",
): Promise<CharacterActionResult> {
  if (!/^[a-z_]+$/.test(skillKey)) {
    return { ok: false, error: "Invalid skill key." };
  }
  const supabase = await createServerSupabaseClient();

  if (level === "none") {
    const { error } = await supabase
      .from("character_skills")
      .delete()
      .eq("character_id", characterId)
      .eq("skill_key", skillKey);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("character_skills").upsert({
      character_id: characterId,
      skill_key: skillKey,
      proficiency: level,
    });
    if (error) return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function updateConditionsAndDeathSavesAction(
  characterId: string,
  input: {
    conditions: string[];
    deathSaveSuccesses: number;
    deathSaveFailures: number;
  },
): Promise<CharacterActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: charMeta } = await admin
    .from("characters")
    .select("id, owner_id, campaign_id, hit_points_current, hit_points_temp")
    .eq("id", characterId)
    .maybeSingle();
  if (!charMeta) return { ok: false, error: "Karakter tidak ditemukan." };

  if (charMeta.campaign_id) {
    const { data: membership } = await admin
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", charMeta.campaign_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (membership?.role !== "dm") {
      return {
        ok: false,
        error: "Hanya DM yang dapat mengubah kondisi atau Death Saves secara manual.",
      };
    }
  } else if (charMeta.owner_id !== user.id) {
    return {
      ok: false,
      error: "Kamu tidak memiliki izin mengubah karakter ini.",
    };
  }

  const nextConditions = normalizeConditionList(input.conditions).slice(0, 30);
  const nextSucc = Math.min(Math.max(Math.trunc(input.deathSaveSuccesses), 0), 3);
  const nextFail = Math.min(Math.max(Math.trunc(input.deathSaveFailures), 0), 3);

  const { error } = await admin
    .from("characters")
    .update({
      active_conditions: nextConditions,
      death_save_successes: nextSucc,
      death_save_failures: nextFail,
    })
    .eq("id", characterId);

  if (error) return { ok: false, error: error.message };

  if (charMeta.campaign_id) {
    const { data: linkedCombatants } = await admin
      .from("encounter_combatants")
      .select("id, encounter_id, notes")
      .eq("character_id", characterId)
      .eq("campaign_id", charMeta.campaign_id);

    for (const row of linkedCombatants ?? []) {
      const pruned = pruneActiveSpellEffectsForConditions(
        row.notes,
        nextConditions,
      );
      const combPatch: {
        conditions: string[];
        death_save_successes: number;
        death_save_failures: number;
        notes?: string | null;
      } = {
        conditions: nextConditions,
        death_save_successes: nextSucc,
        death_save_failures: nextFail,
        ...(pruned.removedCount > 0 ? { notes: pruned.notes } : {}),
      };
      await admin
        .from("encounter_combatants")
        .update(combPatch)
        .eq("id", row.id);
      await broadcastCampaignEventServer(
        charMeta.campaign_id,
        "combat",
        "fields_updated",
        {
          combatantId: row.id,
          encounterId: row.encounter_id,
          patch: combPatch,
        },
      );
    }

    await broadcastCampaignEventServer(
      charMeta.campaign_id,
      "character",
      "hp_updated",
      {
        characterId,
        hpCurrent: charMeta.hit_points_current,
        hpTemp: charMeta.hit_points_temp,
        activeConditions: nextConditions,
      },
    );
  }

  return { ok: true };
}

export async function saveCharacterPrivateNotesAction(
  characterId: string,
  notes: string,
): Promise<CharacterActionResult> {
  if (notes.length > 20000) {
    return { ok: false, error: "Notes exceed maximum length." };
  }
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const { error } = await supabase.from("character_private_notes").upsert({
    character_id: characterId,
    owner_id: user.id,
    notes,
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function addCharacterFeatureAction(
  characterId: string,
  input: { name: string; source: string; levelGained: number; description: string },
): Promise<CharacterActionResult> {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 120) {
    return { ok: false, error: "Feature name must be 2–120 characters." };
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("character_features").insert({
    character_id: characterId,
    name,
    source: input.source.trim().slice(0, 80) || "Custom",
    level_gained: Math.min(Math.max(Math.trunc(input.levelGained), 1), 20),
    description: input.description.trim().slice(0, 4000),
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteCharacterAction(
  characterId: string,
): Promise<CharacterActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("characters")
    .delete()
    .eq("id", characterId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

// =============================================================================
// Inventory & Equipment Mutations
// =============================================================================

async function checkCharacterInventoryPermission(characterId: string): Promise<{
  ok: boolean;
  error?: string;
  isDm: boolean;
  isOwner: boolean;
  campaignId: string | null;
  userId?: string;
}> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      error: "Kamu harus masuk terlebih dahulu.",
      isDm: false,
      isOwner: false,
      campaignId: null,
    };
  }

  const admin = createAdminSupabaseClient();
  const { data: char } = await admin
    .from("characters")
    .select("id, owner_id, campaign_id")
    .eq("id", characterId)
    .maybeSingle();

  if (!char) {
    return {
      ok: false,
      error: "Karakter tidak ditemukan.",
      isDm: false,
      isOwner: false,
      campaignId: null,
    };
  }

  const isOwner = char.owner_id === user.id;
  let campaignId = char.campaign_id;
  if (!campaignId) {
    const { data: link } = await admin
      .from("campaign_members")
      .select("campaign_id")
      .eq("character_id", characterId)
      .limit(1)
      .maybeSingle();
    campaignId = link?.campaign_id ?? null;
  }

  let isDm = false;
  if (campaignId) {
    const { data: member } = await admin
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", campaignId)
      .eq("user_id", user.id)
      .maybeSingle();
    isDm = member?.role === "dm";
  }

  if (!isDm && !isOwner) {
    return {
      ok: false,
      error: "Kamu tidak memiliki izin mengubah inventaris karakter ini.",
      isDm: false,
      isOwner: false,
      campaignId,
      userId: user.id,
    };
  }

  return { ok: true, isDm, isOwner, campaignId, userId: user.id };
}

export async function addSrdItemToCharacterAction(
  characterId: string,
  itemId: string,
  quantity = 1,
): Promise<CharacterActionResult> {
  const perm = await checkCharacterInventoryPermission(characterId);
  if (!perm.ok) return { ok: false, error: perm.error ?? "Akses ditolak." };
  if (!perm.isDm) {
    return {
      ok: false,
      error:
        "Hanya DM yang dapat menambahkan item secara manual. Pemain mendapatkan item dari Toko atau diberikan oleh DM.",
    };
  }

  const qty = Math.min(Math.max(Math.trunc(quantity), 1), 999);
  const admin = createAdminSupabaseClient();

  // Support guaranteed built-in Essential SRD fallback items seamlessly
  const essential = findEssentialSrdItemById(itemId);
  if (essential) {
    const addQty = essential.defaultQuantity > 1 && qty === 1
      ? essential.defaultQuantity
      : qty;
    const { data: existingByName } = await admin
      .from("character_inventory")
      .select("id, quantity")
      .eq("character_id", characterId)
      .ilike("name", essential.name)
      .eq("equipped", false)
      .maybeSingle();

    if (existingByName) {
      const { error } = await admin
        .from("character_inventory")
        .update({ quantity: Math.min(9999, existingByName.quantity + addQty) })
        .eq("id", existingByName.id);
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await admin.from("character_inventory").insert({
        character_id: characterId,
        name: essential.name,
        category: essential.category,
        rarity: essential.rarity,
        quantity: addQty,
        weight: essential.weight,
        equipped: false,
        properties: essential.properties,
        description: essential.description,
      });
      if (error) return { ok: false, error: error.message };
    }
    revalidatePath(`/characters/${characterId}`);
    return { ok: true };
  }

  const { data: item } = await admin
    .from("items")
    .select("*")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) return { ok: false, error: "Item not found in SRD catalog." };

  const { data: existing } = await admin
    .from("character_inventory")
    .select("id, quantity")
    .eq("character_id", characterId)
    .eq("item_id", item.id)
    .eq("equipped", false)
    .maybeSingle();

  if (existing && item.category !== "armor" && item.category !== "shield" && item.category !== "weapon") {
    const { error } = await admin
      .from("character_inventory")
      .update({ quantity: existing.quantity + qty })
      .eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await admin.from("character_inventory").insert({
      character_id: characterId,
      item_id: item.id,
      name: item.name,
      category: item.category,
      rarity: item.rarity,
      quantity: qty,
      weight: item.weight,
      equipped: false,
      armor_class_base: item.armor_class_base,
      dex_cap: item.dex_cap,
      damage_dice: item.damage_dice,
      damage_type: item.damage_type,
      weapon_finesse: item.weapon_finesse,
      weapon_ranged: item.weapon_ranged,
      magic_bonus: item.magic_bonus,
      properties: item.properties,
      description: item.description,
    });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath(`/characters/${characterId}`);
  return { ok: true };
}

const customItemSchema = z.object({
  name: z.string().trim().min(1, "Enter an item name").max(120),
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
  quantity: z.number().int().min(1).max(9999),
  weight: z.number().min(0).max(2000),
  damageDice: z.string().trim().max(30).optional(),
  damageType: z.string().trim().max(30).optional(),
  weaponFinesse: z.boolean().optional(),
  weaponRanged: z.boolean().optional(),
  armorClassBase: z.number().int().min(1).max(30).nullable().optional(),
  dexCap: z.number().int().min(0).max(10).nullable().optional(),
  magicBonus: z.number().int().min(0).max(5).optional(),
  description: z.string().trim().max(2000).optional(),
  priceGp: z.number().min(0).max(1000000).optional(),
  imageUrl: z.string().trim().max(600).optional(),
});

export type CustomItemInput = z.infer<typeof customItemSchema>;

export async function addCustomInventoryItemAction(
  characterId: string,
  input: CustomItemInput,
): Promise<CharacterActionResult> {
  const perm = await checkCharacterInventoryPermission(characterId);
  if (!perm.ok) return { ok: false, error: perm.error ?? "Akses ditolak." };
  if (!perm.isDm) {
    return {
      ok: false,
      error:
        "Hanya DM yang dapat menambahkan item kustom secara manual. Pemain mendapatkan item dari Toko atau diberikan oleh DM.",
    };
  }

  const parsed = customItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid item fields.",
    };
  }
  const d = parsed.data;
  const admin = createAdminSupabaseClient();

  const customProperties: string[] = [];
  if (d.imageUrl && (d.imageUrl.startsWith("/") || d.imageUrl.startsWith("http"))) {
    customProperties.push(`img:${d.imageUrl}`);
  }
  if (typeof d.priceGp === "number" && d.priceGp > 0) {
    customProperties.push(`Harga: ${d.priceGp} GP`);
  }

  const { error } = await admin.from("character_inventory").insert({
    character_id: characterId,
    name: d.name,
    category: d.category as ItemCategory,
    rarity: d.rarity as ItemRarity,
    quantity: d.quantity,
    weight: d.weight,
    equipped: false,
    damage_dice: d.damageDice || null,
    damage_type: d.damageType || null,
    weapon_finesse: Boolean(d.weaponFinesse),
    weapon_ranged: Boolean(d.weaponRanged),
    armor_class_base: d.armorClassBase ?? null,
    dex_cap: d.dexCap ?? null,
    magic_bonus: d.magicBonus ?? 0,
    description: d.description || "",
    ...(customProperties.length > 0 ? { properties: customProperties } : {}),
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/characters/${characterId}`);
  return { ok: true };
}

export async function toggleEquipInventoryItemAction(
  characterId: string,
  inventoryId: string,
  equipped: boolean,
): Promise<CharacterActionResult> {
  const perm = await checkCharacterInventoryPermission(characterId);
  if (!perm.ok) return { ok: false, error: perm.error ?? "Akses ditolak." };

  const admin = createAdminSupabaseClient();
  const { data: target } = await admin
    .from("character_inventory")
    .select("id, category")
    .eq("id", inventoryId)
    .eq("character_id", characterId)
    .maybeSingle();

  if (!target) return { ok: false, error: "Inventory item not found." };

  // Unequip any existing armor/shield of the same slot when equipping a new one
  if (equipped && (target.category === "armor" || target.category === "shield")) {
    await admin
      .from("character_inventory")
      .update({ equipped: false })
      .eq("character_id", characterId)
      .eq("category", target.category);
  }

  const { error } = await admin
    .from("character_inventory")
    .update({ equipped })
    .eq("id", inventoryId)
    .eq("character_id", characterId);

  if (error) return { ok: false, error: error.message };

  await recomputeAndSaveArmorClass(characterId);
  revalidatePath(`/characters/${characterId}`);
  revalidatePath("/combat");
  return { ok: true };
}

export async function updateInventoryQuantityAction(
  characterId: string,
  inventoryId: string,
  quantity: number,
  usageContext?: string,
): Promise<CharacterActionResult> {
  const perm = await checkCharacterInventoryPermission(characterId);
  if (!perm.ok) return { ok: false, error: perm.error ?? "Akses ditolak." };

  const nextQty = Math.trunc(quantity);
  const admin = createAdminSupabaseClient();

  const { data: existing } = await admin
    .from("character_inventory")
    .select("name, quantity, category")
    .eq("id", inventoryId)
    .eq("character_id", characterId)
    .maybeSingle();

  if (!existing) return { ok: false, error: "Item tidak ditemukan di inventaris." };

  if (!perm.isDm && nextQty > existing.quantity) {
    return {
      ok: false,
      error:
        "Hanya DM yang dapat menambah jumlah item secara manual. Pemain dapat mengurangi, memakai, atau membuang item.",
    };
  }

  if (nextQty <= 0) {
    const { error } = await admin
      .from("character_inventory")
      .delete()
      .eq("id", inventoryId)
      .eq("character_id", characterId);
    if (error) return { ok: false, error: error.message };
    await recomputeAndSaveArmorClass(characterId);
  } else {
    const { error } = await admin
      .from("character_inventory")
      .update({ quantity: Math.min(nextQty, 9999) })
      .eq("id", inventoryId)
      .eq("character_id", characterId);
    if (error) return { ok: false, error: error.message };
  }

  // Automatically record item consumption in Character History ("Riwayat Aksi & Item")
  if (nextQty < existing.quantity) {
    const usedDelta = existing.quantity - Math.max(0, nextQty);
    const ctx = usageContext?.trim()
      ? ` ${usageContext.trim()}`
      : " (dipakai dari Tas Karakter)";
    await admin.from("activity_log").insert({
      campaign_id: perm.campaignId ?? null,
      actor_id: perm.userId ?? null,
      verb: "character.item_used",
      entity_type: "character",
      entity_id: characterId,
      summary: `Memakai ${usedDelta}x ${existing.name}${ctx}`.slice(0, 300),
      visibility: "party",
    });
  }

  return { ok: true };
}

export async function removeInventoryItemAction(
  characterId: string,
  inventoryId: string,
): Promise<CharacterActionResult> {
  const perm = await checkCharacterInventoryPermission(characterId);
  if (!perm.ok) return { ok: false, error: perm.error ?? "Akses ditolak." };

  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("character_inventory")
    .delete()
    .eq("id", inventoryId)
    .eq("character_id", characterId);
  if (error) return { ok: false, error: error.message };

  await recomputeAndSaveArmorClass(characterId);
  revalidatePath(`/characters/${characterId}`);
  return { ok: true };
}

const inventoryUndoSnapshotSchema = z.object({
  id: z.string().uuid(),
  item_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1).max(120),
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
  quantity: z.number().int().min(1).max(9999),
  weight: z.number().min(0).max(2000),
  equipped: z.boolean().default(false),
  armor_class_base: z.number().int().min(1).max(30).nullable().optional(),
  dex_cap: z.number().int().min(0).max(10).nullable().optional(),
  damage_dice: z.string().max(30).nullable().optional(),
  damage_type: z.string().max(30).nullable().optional(),
  weapon_finesse: z.boolean().default(false),
  weapon_ranged: z.boolean().default(false),
  magic_bonus: z.number().int().min(0).max(5).default(0),
  properties: z.array(z.string()).default([]),
  description: z.string().max(2000).default(""),
});

export type InventoryUndoSnapshotInput = z.infer<
  typeof inventoryUndoSnapshotSchema
>;

/**
 * Authoritatively persists an Inventory Undo / Redo operation (restore deleted/consumed item
 * or re-apply delete/quantity decrease) back to `character_inventory`.
 */
export async function syncInventoryUndoEntryAction(input: {
  characterId: string;
  mode: "restore" | "delete" | "set_quantity";
  inventoryId?: string;
  quantity?: number;
  snapshot?: InventoryUndoSnapshotInput;
}): Promise<
  CharacterActionResult<{
    inventory: Database["public"]["Tables"]["character_inventory"]["Row"][];
  }>
> {
  const perm = await checkCharacterInventoryPermission(input.characterId);
  if (!perm.ok) return { ok: false, error: perm.error ?? "Akses ditolak." };

  const admin = createAdminSupabaseClient();

  if (input.mode === "delete") {
    if (!input.inventoryId) {
      return { ok: false, error: "ID item tidak valid." };
    }
    const { error } = await admin
      .from("character_inventory")
      .delete()
      .eq("id", input.inventoryId)
      .eq("character_id", input.characterId);
    if (error) return { ok: false, error: error.message };
  } else if (input.mode === "set_quantity") {
    if (!input.inventoryId) {
      return { ok: false, error: "ID item tidak valid." };
    }
    const qty = Math.min(9999, Math.max(0, Math.trunc(input.quantity ?? 0)));
    if (qty <= 0) {
      const { error } = await admin
        .from("character_inventory")
        .delete()
        .eq("id", input.inventoryId)
        .eq("character_id", input.characterId);
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await admin
        .from("character_inventory")
        .update({ quantity: qty })
        .eq("id", input.inventoryId)
        .eq("character_id", input.characterId);
      if (error) return { ok: false, error: error.message };
    }
  } else if (input.mode === "restore") {
    const parsed = inventoryUndoSnapshotSchema.safeParse(input.snapshot);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Snapshot inventaris tidak valid.",
      };
    }
    const s = parsed.data;
    // Anti-cheat guard: NEVER allow ON CONFLICT(id) to steal an inventory row belonging to another character!
    const { data: existingRow } = await admin
      .from("character_inventory")
      .select("id, character_id")
      .eq("id", s.id)
      .maybeSingle();
    if (existingRow && existingRow.character_id !== input.characterId) {
      return {
        ok: false,
        error: "Item tersebut bukan milik karakter ini.",
      };
    }
    const { error } = await admin.from("character_inventory").upsert(
      {
        id: s.id,
        character_id: input.characterId,
        item_id: s.item_id ?? null,
        name: s.name,
        category: s.category as ItemCategory,
        rarity: s.rarity as ItemRarity,
        quantity: s.quantity,
        weight: s.weight,
        equipped: s.equipped,
        armor_class_base: s.armor_class_base ?? null,
        dex_cap: s.dex_cap ?? null,
        damage_dice: s.damage_dice ?? null,
        damage_type: s.damage_type ?? null,
        weapon_finesse: s.weapon_finesse,
        weapon_ranged: s.weapon_ranged,
        magic_bonus: s.magic_bonus,
        properties: s.properties,
        description: s.description,
      },
      { onConflict: "id" },
    );
    if (error) return { ok: false, error: error.message };
  }

  await recomputeAndSaveArmorClass(input.characterId);
  const { data: latestInv } = await admin
    .from("character_inventory")
    .select("*")
    .eq("character_id", input.characterId)
    .order("equipped", { ascending: false })
    .order("name", { ascending: true });

  revalidatePath(`/characters/${input.characterId}`);
  return { ok: true, data: { inventory: latestInv ?? [] } };
}

/**
 * Unpacks a D&D equipment pack (Explorer's Pack, Dungeoneer's Pack, Burglar's Pack,
 * Priest's Pack, Scholar's Pack, etc.) into its canonical individual inventory items.
 */
export async function unpackInventoryPackAction(
  characterId: string,
  inventoryId: string,
): Promise<
  CharacterActionResult<{
    packLabel: string;
    addedCount: number;
    inventory: Database["public"]["Tables"]["character_inventory"]["Row"][];
  }>
> {
  const perm = await checkCharacterInventoryPermission(characterId);
  if (!perm.ok || !perm.userId) {
    return { ok: false, error: perm.error ?? "Akses ditolak." };
  }
  const admin = createAdminSupabaseClient();

  const { data: packRow } = await admin
    .from("character_inventory")
    .select("*")
    .eq("id", inventoryId)
    .eq("character_id", characterId)
    .maybeSingle();

  if (!packRow) {
    return { ok: false, error: "Item paket tidak ditemukan di inventory." };
  }

  const packSpec = matchEquipmentPack(packRow.name);
  if (!packSpec) {
    return {
      ok: false,
      error: `"${packRow.name}" bukan paket perlengkapan yang dapat dibuka.`,
    };
  }

  // Decrement pack quantity (or delete row if quantity <= 1)
  if (packRow.quantity > 1) {
    const { error: decErr } = await admin
      .from("character_inventory")
      .update({ quantity: packRow.quantity - 1 })
      .eq("id", packRow.id)
      .eq("character_id", characterId);
    if (decErr) return { ok: false, error: decErr.message };
  } else {
    const { error: delErr } = await admin
      .from("character_inventory")
      .delete()
      .eq("id", packRow.id)
      .eq("character_id", characterId);
    if (delErr) return { ok: false, error: delErr.message };
  }

  // Merge with existing inventory rows of matching name (case-insensitive)
  const { data: existingRows } = await admin
    .from("character_inventory")
    .select("id, name, quantity")
    .eq("character_id", characterId);

  const byLowerName = new Map(
    (existingRows ?? []).map((r) => [r.name.toLowerCase().trim(), r]),
  );

  const toInsert: Database["public"]["Tables"]["character_inventory"]["Insert"][] =
    [];

  for (const item of packSpec.items) {
    const existing = byLowerName.get(item.name.toLowerCase().trim());
    if (existing) {
      await admin
        .from("character_inventory")
        .update({ quantity: Math.min(9999, existing.quantity + item.quantity) })
        .eq("id", existing.id)
        .eq("character_id", characterId);
    } else {
      toInsert.push({
        character_id: characterId,
        name: item.name,
        category: item.category,
        rarity: "common",
        quantity: item.quantity,
        weight: item.weight,
        equipped: false,
        description: item.description,
      });
    }
  }

  if (toInsert.length > 0) {
    const { error: insErr } = await admin
      .from("character_inventory")
      .insert(toInsert);
    if (insErr) return { ok: false, error: insErr.message };
  }

  const [updatedInvRes, charMetaRes] = await Promise.all([
    admin
      .from("character_inventory")
      .select("*")
      .eq("character_id", characterId)
      .order("equipped", { ascending: false })
      .order("name", { ascending: true }),
    admin
      .from("characters")
      .select("campaign_id")
      .eq("id", characterId)
      .maybeSingle(),
  ]);

  await admin.from("activity_log").insert({
    campaign_id: charMetaRes.data?.campaign_id ?? null,
    actor_id: perm.userId,
    verb: "character.item_unpacked",
    entity_type: "character",
    entity_id: characterId,
    summary: `Membuka ${packSpec.label} (+${packSpec.items.length} jenis perlengkapan)`.slice(0, 300),
    visibility: "party",
  });

  return {
    ok: true,
    data: {
      packLabel: packSpec.label,
      addedCount: packSpec.items.length,
      inventory: updatedInvRes.data ?? [],
    },
  };
}

export async function updateCharacterCurrencyAction(
  characterId: string,
  currency: { cp: number; sp: number; ep: number; gp: number; pp: number },
): Promise<CharacterActionResult> {
  const perm = await checkCharacterInventoryPermission(characterId);
  if (!perm.ok) return { ok: false, error: perm.error ?? "Akses ditolak." };
  const clamp = (n: number) => Math.min(Math.max(Math.trunc(n || 0), 0), 9_999_999);
  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("characters")
    .update({
      cp: clamp(currency.cp),
      sp: clamp(currency.sp),
      ep: clamp(currency.ep),
      gp: clamp(currency.gp),
      pp: clamp(currency.pp),
    })
    .eq("id", characterId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// =============================================================================
// Spellbook & Spell Slot Mutations
// =============================================================================

async function checkCharacterSpellEditPermission(characterId: string): Promise<{
  ok: boolean;
  error?: string;
  isDm?: boolean;
  hasActiveCombat?: boolean;
  char?: {
    id: string;
    owner_id: string;
    campaign_id: string | null;
    class_slug: string | null;
    level: number;
    spellcasting_ability: string | null;
    spellcaster_progression: string;
    spell_slots: unknown;
  };
}> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: char } = await admin
    .from("characters")
    .select(
      "id, owner_id, campaign_id, class_slug, level, spellcasting_ability, spellcaster_progression, spell_slots",
    )
    .eq("id", characterId)
    .maybeSingle();

  if (!char) return { ok: false, error: "Karakter tidak ditemukan." };

  let isDm = false;
  if (char.campaign_id) {
    const { data: member } = await admin
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", char.campaign_id)
      .eq("user_id", user.id)
      .maybeSingle();
    isDm = member?.role === "dm";
  }

  if (!isDm && char.owner_id !== user.id) {
    return {
      ok: false,
      error: "Kamu tidak memiliki izin mengubah Spellbook karakter ini.",
    };
  }

  let hasActiveCombat = false;
  if (char.campaign_id) {
    const { data: activeComb } = await admin
      .from("encounter_combatants")
      .select("encounter_id, encounters!inner(status)")
      .eq("character_id", characterId)
      .eq("encounters.status", "active")
      .limit(1);
    hasActiveCombat = (activeComb?.length ?? 0) > 0;
  }

  return { ok: true, isDm, hasActiveCombat, char };
}

export async function addSpellToCharacterAction(
  characterId: string,
  spellId: string,
): Promise<CharacterActionResult> {
  const perm = await checkCharacterSpellEditPermission(characterId);
  if (!perm.ok || !perm.char) {
    return { ok: false, error: perm.error ?? "Akses ditolak." };
  }

  const admin = createAdminSupabaseClient();
  if (!perm.isDm) {
    if (perm.hasActiveCombat) {
      return {
        ok: false,
        error:
          "Spellbook terkunci selama pertarungan aktif. Tunggu hingga combat selesai atau minta DM.",
      };
    }

    const [spellRes, knownRes, abilRes] = await Promise.all([
      admin
        .from("spells")
        .select("id, name, level, classes")
        .eq("id", spellId)
        .maybeSingle(),
      admin
        .from("character_spells")
        .select("spell_id, spells!inner(level)")
        .eq("character_id", characterId),
      admin
        .from("character_abilities")
        .select("str, dex, con, int, wis, cha")
        .eq("character_id", characterId)
        .maybeSingle(),
    ]);

    const targetSpell = spellRes.data;
    if (!targetSpell) return { ok: false, error: "Spell tidak ditemukan." };

    const knownRows = knownRes.data ?? [];
    if (!knownRows.some((r) => r.spell_id === spellId)) {
      const normalizedClass = (perm.char.class_slug ?? "").trim().toLowerCase();
      const spellClasses = Array.isArray(targetSpell.classes)
        ? targetSpell.classes.map((c) => String(c).toLowerCase())
        : [];
      if (
        spellClasses.length > 0 &&
        normalizedClass &&
        !spellClasses.includes(normalizedClass)
      ) {
        return {
          ok: false,
          error: `Spell "${targetSpell.name}" bukan bagian dari daftar Spell kelas karaktermu.`,
        };
      }

      const castAbil = (perm.char.spellcasting_ability ?? "int") as
        | "str"
        | "dex"
        | "con"
        | "int"
        | "wis"
        | "cha";
      const castMod = abilityModifier(abilRes.data?.[castAbil] ?? 10);
      const limits = computeOfficialSpellLimits({
        classSlug: perm.char.class_slug,
        level: perm.char.level,
        castingAbilityMod: castMod,
        spellSlots: (perm.char.spell_slots ?? {}) as Record<
          string,
          { max: number; used: number }
        >,
        spellcasterProgression: perm.char.spellcaster_progression,
      });

      let currentCantrips = 0;
      let currentLeveled = 0;
      for (const row of knownRows) {
        const spJoin = (row as { spells?: { level?: number } | { level?: number }[] }).spells;
        const lv = Array.isArray(spJoin)
          ? (spJoin[0]?.level ?? 0)
          : (spJoin?.level ?? 0);
        if (lv === 0) currentCantrips += 1;
        else currentLeveled += 1;
      }

      const elig = evaluateSpellLearnEligibility({
        spellLevel: targetSpell.level,
        currentCantrips,
        currentLeveledSpells: currentLeveled,
        limits,
        hasActiveCombat: false,
        isDm: false,
        allowHomebrew: false,
      });

      if (!elig.allowed) {
        return {
          ok: false,
          error:
            elig.reasonLabel ??
            "Kuota Cantrip atau Spell untuk level karaktermu sudah penuh.",
        };
      }
    }
  }

  const { error } = await admin.from("character_spells").upsert(
    {
      character_id: characterId,
      spell_id: spellId,
      is_prepared: true,
    },
    { onConflict: "character_id,spell_id" },
  );
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/characters/${characterId}`);
  revalidatePath("/spells");
  return { ok: true };
}

export async function removeSpellFromCharacterAction(
  characterId: string,
  characterSpellId: string,
): Promise<CharacterActionResult> {
  const perm = await checkCharacterSpellEditPermission(characterId);
  if (!perm.ok) return { ok: false, error: perm.error ?? "Akses ditolak." };
  if (!perm.isDm && perm.hasActiveCombat) {
    return {
      ok: false,
      error: "Tidak dapat menghapus Spell selama pertarungan aktif.",
    };
  }
  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("character_spells")
    .delete()
    .eq("id", characterSpellId)
    .eq("character_id", characterId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function toggleCharacterSpellStateAction(
  characterId: string,
  characterSpellId: string,
  patch: { is_prepared?: boolean; is_favorite?: boolean },
): Promise<CharacterActionResult> {
  const perm = await checkCharacterSpellEditPermission(characterId);
  if (!perm.ok) return { ok: false, error: perm.error ?? "Akses ditolak." };
  if (!perm.isDm && perm.hasActiveCombat && patch.is_prepared !== undefined) {
    return {
      ok: false,
      error: "Tidak dapat mengubah status Prepared Spell selama pertarungan aktif.",
    };
  }
  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("character_spells")
    .update(patch)
    .eq("id", characterSpellId)
    .eq("character_id", characterId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function updateCharacterSpellSlotAction(
  characterId: string,
  slotLevel: string,
  usedCount: number,
): Promise<CharacterActionResult> {
  const perm = await checkCharacterSpellEditPermission(characterId);
  if (!perm.ok) return { ok: false, error: perm.error ?? "Akses ditolak." };

  const admin = createAdminSupabaseClient();
  const { data: char } = await admin
    .from("characters")
    .select("campaign_id, spell_slots")
    .eq("id", characterId)
    .maybeSingle();

  if (!char) return { ok: false, error: "Character not found." };

  const current = {
    ...((char.spell_slots ?? {}) as Record<string, { max: number; used: number }>),
  };
  const pool = current[slotLevel];
  if (!pool) return { ok: false, error: "Invalid spell slot level." };

  current[slotLevel] = {
    max: pool.max,
    used: Math.min(Math.max(Math.trunc(usedCount), 0), pool.max),
  };

  const { error } = await admin
    .from("characters")
    .update({ spell_slots: current as unknown as NonNullable<Json> })
    .eq("id", characterId);

  if (error) return { ok: false, error: error.message };

  if (char.campaign_id) {
    await broadcastCampaignEventServer(char.campaign_id, "combat", "slots_updated", {
      characterId,
      spellSlots: current,
    });
    await broadcastCampaignEventServer(char.campaign_id, "character", "slots_updated", {
      characterId,
      spellSlots: current,
    });
  }

  return { ok: true };
}

export async function toggleGlobalSpellFavoriteAction(
  spellId: string,
  makeFavorite: boolean,
): Promise<CharacterActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  if (makeFavorite) {
    const { error } = await supabase.from("user_favorite_spells").upsert({
      user_id: user.id,
      spell_id: spellId,
    });
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase
      .from("user_favorite_spells")
      .delete()
      .eq("user_id", user.id)
      .eq("spell_id", spellId);
    if (error) return { ok: false, error: error.message };
  }

  return { ok: true };
}

const createCustomSpellSchema = z.object({
  name: z.string().trim().min(2, "Nama Spell minimal 2 karakter").max(100),
  level: z.number().int().min(0).max(9),
  school: z.enum(HOMEBREW_SPELL_SCHOOLS as unknown as [SpellSchool, ...SpellSchool[]]),
  castingTime: z.string().trim().min(1).max(60),
  rangeText: z.string().trim().min(1).max(60),
  components: z.string().trim().min(1).max(80).default("V, S"),
  duration: z.string().trim().min(1).max(60),
  concentration: z.boolean().default(false),
  ritual: z.boolean().default(false),
  effectKind: z.enum(["damage", "heal", "utility"]).default("damage"),
  diceFormula: z.string().trim().max(60).optional(),
  classes: z.array(z.string().trim().toLowerCase()).optional(),
  description: z.string().trim().min(4, "Isi deskripsi efek Spell").max(3000),
  higherLevel: z.string().trim().max(1000).optional(),
});

export type CreateCustomSpellInput = z.infer<typeof createCustomSpellSchema>;

export async function createCustomSpellAction(
  input: CreateCustomSpellInput,
): Promise<CharacterActionResult<{ spell: SpellRow }>> {
  const parsed = createCustomSpellSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data Spell kustom tidak valid.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: dmRows } = await admin
    .from("campaign_members")
    .select("campaign_id")
    .eq("user_id", user.id)
    .eq("role", "dm")
    .limit(1);

  if (!dmRows || dmRows.length === 0) {
    return {
      ok: false,
      error: "Hanya Dungeon Master (DM) yang dapat membuat Spell Kustom (Homebrew).",
    };
  }

  const d = parsed.data;
  const slug = buildHomebrewSpellSlug(d.name);
  const fullDesc = buildHomebrewSpellDescription({
    description: d.description,
    diceFormula: d.diceFormula,
    effectKind: d.effectKind,
    rangeText: d.rangeText,
  });
  const classList =
    d.classes && d.classes.length > 0
      ? d.classes
      : [...HOMEBREW_ALL_CASTER_CLASSES];

  const { data: created, error } = await admin
    .from("spells")
    .insert({
      ruleset_id: "dnd5e-2024",
      source_id: "homebrew",
      slug,
      name: d.name,
      level: d.level,
      school: d.school,
      casting_time: d.castingTime,
      range_text: d.rangeText,
      components: d.components || "V, S",
      duration: d.duration,
      concentration: d.concentration,
      ritual: d.ritual,
      classes: classList,
      description: fullDesc,
      higher_level: d.higherLevel?.trim() || null,
    })
    .select("*")
    .single();

  if (error || !created) {
    return {
      ok: false,
      error: error?.message ?? "Gagal menyimpan Spell Kustom.",
    };
  }

  revalidatePath("/spells");
  revalidatePath("/compendium");
  revalidatePath("/monsters");
  revalidatePath("/combat");
  revalidatePath("/characters");
  return { ok: true, data: { spell: created } };
}

export async function deleteCustomSpellAction(
  spellId: string,
): Promise<CharacterActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: dmRows } = await admin
    .from("campaign_members")
    .select("campaign_id")
    .eq("user_id", user.id)
    .eq("role", "dm")
    .limit(1);

  if (!dmRows || dmRows.length === 0) {
    return { ok: false, error: "Hanya DM yang dapat menghapus Spell Kustom." };
  }

  const { error } = await admin
    .from("spells")
    .delete()
    .eq("id", spellId)
    .eq("source_id", "homebrew");

  if (error) return { ok: false, error: error.message };

  revalidatePath("/spells");
  revalidatePath("/compendium");
  revalidatePath("/monsters");
  revalidatePath("/combat");
  return { ok: true };
}
