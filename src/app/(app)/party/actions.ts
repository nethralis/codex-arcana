"use server";

import { revalidatePath } from "next/cache";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { getCachedSrdSpells } from "@/lib/data/srd-cache";
import { broadcastCampaignEventServer } from "@/lib/realtime/campaign-broadcast";
import {
  normalizeConditionList,
  pruneActiveSpellEffectsForConditions,
} from "@/game/combat/spell-duration";
import type { ItemCategory, ItemRarity, Json } from "@/types/database";

export interface PartyActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  notInCampaign?: boolean;
  data?: T;
}

export interface DmInspectPlayerDetail {
  id: string;
  ownerId: string;
  name: string;
  level: number;
  xp: number;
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
  gp: number;
  sp: number;
  cp: number;
  activeConditions: string[];
  spellSlots: Record<string, { max: number; used: number }>;
  savingThrowProficiencies: string[];
  abilities: {
    str: number;
    dex: number;
    con: number;
    int: number;
    wis: number;
    cha: number;
  };
  skills: Array<{
    skillKey: string;
    proficiency: string;
  }>;
  spells: Array<{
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
  }>;
  inventory: Array<{
    id: string;
    name: string;
    category: ItemCategory;
    rarity: ItemRarity;
    quantity: number;
    weight: number;
    equipped: boolean;
    description: string | null;
  }>;
  companions: Array<{
    id: string;
    name: string;
    source: string;
    description: string | null;
  }>;
}

const COMPANION_REGEX =
  /(companion|familiar|animal|beast|pendamping|hewan|steel defender|homunculus|drake|steed|mount)/i;

/**
 * Strictly verifies that the caller is an authenticated Dungeon Master of `campaignId`
 * and that `characterId` belongs to `campaignId`.
 */
async function requireCampaignDmForCharacter(
  campaignId: string,
  characterId: string,
) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false as const, error: "Kamu harus masuk terlebih dahulu." };
  }

  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membership?.role !== "dm") {
    return {
      ok: false as const,
      error: "Hanya Dungeon Master campaign ini yang dapat mengedit karakter pemain.",
    };
  }

  const [charRes, linkRes, combatantRes] = await Promise.all([
    admin
      .from("characters")
      .select("*")
      .eq("id", characterId)
      .maybeSingle(),
    admin
      .from("campaign_members")
      .select("campaign_id")
      .eq("campaign_id", campaignId)
      .eq("character_id", characterId)
      .maybeSingle(),
    admin
      .from("encounter_combatants")
      .select("id")
      .eq("campaign_id", campaignId)
      .eq("character_id", characterId)
      .limit(1)
      .maybeSingle(),
  ]);

  const charRow = charRes.data;
  if (!charRow) {
    return {
      ok: false as const,
      notInCampaign: true as const,
      error: "Belum memiliki karakter di campaign ini.",
    };
  }

  // Validate strictly against the opened `campaignId` (never stale `active_campaign_id`):
  // character belongs if campaign_id matches, explicitly linked on campaign_members,
  // deployed in an encounter of this campaign, OR its owner is a member of this campaign.
  let ownerIsCampaignMember = false;
  if (
    charRow.campaign_id !== campaignId &&
    !linkRes.data &&
    !combatantRes.data
  ) {
    const { data: ownerMem } = await admin
      .from("campaign_members")
      .select("campaign_id")
      .eq("campaign_id", campaignId)
      .eq("user_id", charRow.owner_id)
      .maybeSingle();
    ownerIsCampaignMember = Boolean(ownerMem);
  }

  if (
    charRow.campaign_id !== campaignId &&
    !linkRes.data &&
    !combatantRes.data &&
    !ownerIsCampaignMember
  ) {
    return {
      ok: false as const,
      notInCampaign: true as const,
      error: "Belum memiliki karakter di campaign ini.",
    };
  }

  return { ok: true as const, user, admin, charRow };
}

export async function dmLoadPartyCharacterDetailAction(input: {
  campaignId: string;
  characterId: string;
}): Promise<PartyActionResult<DmInspectPlayerDetail>> {
  const auth = await requireCampaignDmForCharacter(
    input.campaignId,
    input.characterId,
  );
  if (!auth.ok) {
    return {
      ok: false,
      error: auth.error,
      notInCampaign: "notInCampaign" in auth ? auth.notInCampaign : undefined,
    };
  }

  const { admin, charRow } = auth;
  const [abilRes, skillsRes, charSpellsRes, invRes, featRes, srdSpells] =
    await Promise.all([
      admin
        .from("character_abilities")
        .select("str, dex, con, int, wis, cha")
        .eq("character_id", charRow.id)
        .maybeSingle(),
      admin
        .from("character_skills")
        .select("skill_key, proficiency")
        .eq("character_id", charRow.id),
      admin
        .from("character_spells")
        .select("id, spell_id")
        .eq("character_id", charRow.id)
        .limit(120),
      admin
        .from("character_inventory")
        .select("id, name, category, rarity, quantity, weight, equipped, description")
        .eq("character_id", charRow.id)
        .order("created_at", { ascending: false }),
      admin
        .from("character_features")
        .select("id, name, source, description")
        .eq("character_id", charRow.id)
        .order("created_at", { ascending: false }),
      getCachedSrdSpells(),
    ]);

  const spellById = new Map(srdSpells.map((s) => [s.id, s]));
  const spells = (charSpellsRes.data ?? [])
    .map((cs) => {
      const sp = spellById.get(cs.spell_id);
      if (!sp) return null;
      return {
        id: cs.id,
        spellId: sp.id,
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
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));

  const companions = (featRes.data ?? [])
    .filter(
      (f) =>
        COMPANION_REGEX.test(f.source ?? "") || COMPANION_REGEX.test(f.name),
    )
    .map((f) => ({
      id: f.id,
      name: f.name,
      source: f.source ?? "Companion",
      description: f.description,
    }));

  return {
    ok: true,
    data: {
      id: charRow.id,
      ownerId: charRow.owner_id,
      name: charRow.name,
      level: charRow.level,
      xp: charRow.experience_points,
      className: charRow.class_name,
      classSlug: charRow.class_slug,
      speciesName: charRow.species_name,
      speciesSlug: charRow.species_slug,
      portraitPath: charRow.portrait_path,
      appearanceConfig: charRow.appearance_config,
      hpCurrent: charRow.hit_points_current,
      hpMax: charRow.hit_points_max,
      hpTemp: charRow.hit_points_temp,
      armorClass: charRow.armor_class,
      speed: charRow.speed,
      gp: charRow.gp,
      sp: charRow.sp,
      cp: charRow.cp,
      activeConditions: Array.isArray(charRow.active_conditions)
        ? charRow.active_conditions
        : [],
      spellSlots:
        (charRow.spell_slots as unknown as Record<
          string,
          { max: number; used: number }
        >) ?? {},
      savingThrowProficiencies: charRow.saving_throw_proficiencies ?? [],
      abilities: abilRes.data ?? {
        str: 10,
        dex: 10,
        con: 10,
        int: 10,
        wis: 10,
        cha: 10,
      },
      skills: (skillsRes.data ?? []).map((s) => ({
        skillKey: s.skill_key,
        proficiency: s.proficiency,
      })),
      spells,
      inventory: (invRes.data ?? []).map((i) => ({
        id: i.id,
        name: i.name,
        category: i.category,
        rarity: i.rarity,
        quantity: i.quantity,
        weight: Number(i.weight) || 0,
        equipped: i.equipped,
        description: i.description,
      })),
      companions,
    },
  };
}

export async function dmUpdatePartyCharacterVitalsAction(input: {
  campaignId: string;
  characterId: string;
  hpCurrent?: number;
  hpTemp?: number;
  gp?: number;
  sp?: number;
  cp?: number;
  xp?: number;
  activeConditions?: string[];
}): Promise<
  PartyActionResult<{
    hpCurrent: number;
    hpTemp: number;
    gp: number;
    sp: number;
    cp: number;
    xp: number;
    activeConditions: string[];
  }>
> {
  const auth = await requireCampaignDmForCharacter(
    input.campaignId,
    input.characterId,
  );
  if (!auth.ok) return { ok: false, error: auth.error };

  const { admin, user, charRow } = auth;
  const nextHp =
    typeof input.hpCurrent === "number"
      ? Math.max(0, Math.min(charRow.hit_points_max, Math.round(input.hpCurrent)))
      : charRow.hit_points_current;
  const nextTemp =
    typeof input.hpTemp === "number"
      ? Math.max(0, Math.min(999, Math.round(input.hpTemp)))
      : charRow.hit_points_temp;
  const nextGp =
    typeof input.gp === "number"
      ? Math.max(0, Math.round(input.gp))
      : charRow.gp;
  const nextSp =
    typeof input.sp === "number"
      ? Math.max(0, Math.round(input.sp))
      : charRow.sp;
  const nextCp =
    typeof input.cp === "number"
      ? Math.max(0, Math.round(input.cp))
      : charRow.cp;
  const nextXp =
    typeof input.xp === "number"
      ? Math.max(0, Math.round(input.xp))
      : charRow.experience_points;
  const prevConditions = Array.isArray(charRow.active_conditions)
    ? charRow.active_conditions
    : [];
  const nextConditions =
    input.activeConditions !== undefined
      ? normalizeConditionList(input.activeConditions).slice(0, 30)
      : prevConditions;
  const conditionsChanged = input.activeConditions !== undefined;

  const { error } = await admin
    .from("characters")
    .update({
      hit_points_current: nextHp,
      hit_points_temp: nextTemp,
      gp: nextGp,
      sp: nextSp,
      cp: nextCp,
      experience_points: nextXp,
      ...(conditionsChanged ? { active_conditions: nextConditions } : {}),
    })
    .eq("id", charRow.id);

  if (error) return { ok: false, error: error.message };

  const hpChanged =
    nextHp !== charRow.hit_points_current || nextTemp !== charRow.hit_points_temp;

  // Keep active/prep encounter combatants synced when HP or Conditions changed (including pruning `[FX:...]` metadata!)
  if (hpChanged || conditionsChanged) {
    const { data: linkedCombatants } = await admin
      .from("encounter_combatants")
      .select("id, encounter_id, notes")
      .eq("character_id", charRow.id)
      .eq("campaign_id", input.campaignId);

    for (const row of linkedCombatants ?? []) {
      const combPatch: {
        hp_current?: number;
        hp_temp?: number;
        conditions?: string[];
        notes?: string | null;
      } = {};
      if (hpChanged) {
        combPatch.hp_current = nextHp;
        combPatch.hp_temp = nextTemp;
      }
      if (conditionsChanged) {
        combPatch.conditions = nextConditions;
        const pruned = pruneActiveSpellEffectsForConditions(
          row.notes,
          nextConditions,
        );
        if (pruned.removedCount > 0) {
          combPatch.notes = pruned.notes;
        }
      }
      await admin
        .from("encounter_combatants")
        .update(combPatch)
        .eq("id", row.id);
      await broadcastCampaignEventServer(
        input.campaignId,
        "combat",
        "fields_updated",
        {
          combatantId: row.id,
          encounterId: row.encounter_id,
          patch: combPatch,
        },
      );
    }

    if (hpChanged) {
      await broadcastCampaignEventServer(
        input.campaignId,
        "combat",
        "pc_hp_synced",
        {
          characterId: charRow.id,
          hpCurrent: nextHp,
          hpTemp: nextTemp,
        },
      );
    }
  }

  await admin.from("activity_log").insert({
    campaign_id: input.campaignId,
    actor_id: user.id,
    verb: "character.dm_edited",
    entity_type: "character",
    entity_id: charRow.id,
    summary: `DM memperbarui status ${charRow.name} (HP ${nextHp}/${charRow.hit_points_max}, ${nextGp} GP, ${nextXp} XP${conditionsChanged ? `, Status: ${nextConditions.length > 0 ? nextConditions.join(", ") : "Bersih"}` : ""}).`.slice(
      0,
      300,
    ),
    visibility: "party",
  });

  const changedParts: string[] = [];
  if (hpChanged) {
    changedParts.push(
      `HP ${nextHp}/${charRow.hit_points_max}${nextTemp > 0 ? ` (+${nextTemp})` : ""}`,
    );
  }
  if (conditionsChanged) {
    changedParts.push(
      nextConditions.length > 0
        ? `Status ${nextConditions.slice(0, 3).join(", ")}`
        : "Status dibersihkan",
    );
  }
  if (nextGp !== charRow.gp || nextSp !== charRow.sp || nextCp !== charRow.cp) {
    changedParts.push(`${nextGp} GP${nextSp > 0 ? ` ${nextSp} SP` : ""}${nextCp > 0 ? ` ${nextCp} CP` : ""}`);
  }
  if (nextXp !== charRow.experience_points) {
    changedParts.push(`${nextXp} XP`);
  }
  const quickMsg = `👑 DM memperbarui ${charRow.name}${
    changedParts.length > 0 ? `: ${changedParts.join(" · ")}` : ""
  }`;

  await Promise.all([
    broadcastCampaignEventServer(input.campaignId, "character", "dm_edited", {
      characterId: charRow.id,
      ...(conditionsChanged ? { activeConditions: nextConditions } : {}),
    }),
    ...(hpChanged || conditionsChanged
      ? [
          broadcastCampaignEventServer(
            input.campaignId,
            "character",
            "hp_updated",
            {
              characterId: charRow.id,
              hpCurrent: nextHp,
              hpTemp: nextTemp,
              ...(conditionsChanged ? { activeConditions: nextConditions } : {}),
            },
          ),
        ]
      : []),
    broadcastCampaignEventServer(input.campaignId, "character", "dm_quick_notice", {
      targetUserId: charRow.owner_id,
      characterId: charRow.id,
      message: quickMsg,
    }),
  ]);

  revalidatePath("/party");
  revalidatePath("/combat");
  return {
    ok: true,
    data: {
      hpCurrent: nextHp,
      hpTemp: nextTemp,
      gp: nextGp,
      sp: nextSp,
      cp: nextCp,
      xp: nextXp,
      activeConditions: nextConditions,
    },
  };
}

export async function dmUpdatePartyCharacterSpellSlotAction(input: {
  campaignId: string;
  characterId: string;
  spellLevel: string;
  delta: 1 | -1;
}): Promise<
  PartyActionResult<{ spellSlots: Record<string, { max: number; used: number }> }>
> {
  const auth = await requireCampaignDmForCharacter(
    input.campaignId,
    input.characterId,
  );
  if (!auth.ok) return { ok: false, error: auth.error };

  const { admin, charRow } = auth;
  const slots = {
    ...((charRow.spell_slots ?? {}) as Record<
      string,
      { max: number; used: number }
    >),
  };
  const pool = slots[input.spellLevel] ?? { max: 0, used: 0 };
  let nextMax = Math.max(0, Number(pool.max) || 0);
  let nextUsed = Math.max(0, Number(pool.used) || 0);

  if (input.delta === 1) {
    if (nextUsed > 0) nextUsed -= 1;
    else if (nextMax < 9) nextMax += 1;
  } else {
    if (nextUsed < nextMax) nextUsed += 1;
  }

  slots[input.spellLevel] = { max: nextMax, used: nextUsed };
  const { error } = await admin
    .from("characters")
    .update({ spell_slots: slots as unknown as NonNullable<Json> })
    .eq("id", charRow.id);

  if (error) return { ok: false, error: error.message };

  const slotRemaining = Math.max(0, nextMax - nextUsed);
  await Promise.all([
    broadcastCampaignEventServer(input.campaignId, "character", "slots_updated", {
      characterId: charRow.id,
      spellSlots: slots,
    }),
    broadcastCampaignEventServer(input.campaignId, "combat", "slots_updated", {
      characterId: charRow.id,
      spellSlots: slots,
    }),
    broadcastCampaignEventServer(input.campaignId, "character", "dm_quick_notice", {
      targetUserId: charRow.owner_id,
      characterId: charRow.id,
      message: `👑 DM memperbarui ${charRow.name}: Slot Lv ${input.spellLevel} (${slotRemaining}/${nextMax})`,
    }),
  ]);

  return { ok: true, data: { spellSlots: slots } };
}

export async function dmManagePartyInventoryAction(input: {
  campaignId: string;
  characterId: string;
  op: "add" | "remove";
  itemId?: string;
  name?: string;
  category?: ItemCategory;
  quantity?: number;
  description?: string;
}): Promise<PartyActionResult<{ id?: string }>> {
  const auth = await requireCampaignDmForCharacter(
    input.campaignId,
    input.characterId,
  );
  if (!auth.ok) return { ok: false, error: auth.error };

  const { admin, user, charRow } = auth;

  if (input.op === "remove") {
    if (!input.itemId) return { ok: false, error: "ID item tidak valid." };
    const { data: removedItem } = await admin
      .from("character_inventory")
      .select("name")
      .eq("id", input.itemId)
      .eq("character_id", charRow.id)
      .maybeSingle();
    const { error } = await admin
      .from("character_inventory")
      .delete()
      .eq("id", input.itemId)
      .eq("character_id", charRow.id);
    if (error) return { ok: false, error: error.message };

    await Promise.all([
      broadcastCampaignEventServer(input.campaignId, "character", "dm_edited", {
        characterId: charRow.id,
      }),
      broadcastCampaignEventServer(input.campaignId, "character", "dm_quick_notice", {
        targetUserId: charRow.owner_id,
        characterId: charRow.id,
        message: `👑 DM memperbarui ${charRow.name}: Menghapus ${removedItem?.name ?? "item"} dari Tas`,
      }),
    ]);
    return { ok: true };
  }

  const cleanName = (input.name ?? "").trim();
  if (!cleanName) return { ok: false, error: "Nama item wajib diisi." };
  const qty = Math.max(1, Math.min(999, Math.round(input.quantity ?? 1)));

  const { data: created, error } = await admin
    .from("character_inventory")
    .insert({
      character_id: charRow.id,
      item_id: null,
      name: cleanName.slice(0, 120),
      category: input.category ?? "gear",
      rarity: "common",
      quantity: qty,
      weight: 1,
      equipped: false,
      description: (input.description ?? "").trim(),
      properties: ["DM Granted"],
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, error: error?.message ?? "Gagal menambah item." };
  }

  await admin.from("activity_log").insert({
    campaign_id: input.campaignId,
    actor_id: user.id,
    verb: "character.item_granted",
    entity_type: "character",
    entity_id: charRow.id,
    summary: `DM menambahkan ${qty}× ${cleanName} ke tas ${charRow.name}.`.slice(
      0,
      300,
    ),
    visibility: "party",
  });

  await Promise.all([
    broadcastCampaignEventServer(
      input.campaignId,
      "character",
      "item_granted",
      {
        itemName: cleanName,
        quantity: qty,
        giverName: "DM",
        silentToast: true,
        recipients: [{ userId: charRow.owner_id, characterId: charRow.id }],
      },
    ),
    broadcastCampaignEventServer(
      input.campaignId,
      "character",
      "dm_quick_notice",
      {
        targetUserId: charRow.owner_id,
        characterId: charRow.id,
        message: `👑 DM memperbarui ${charRow.name}: +${qty}× ${cleanName} (Masuk Tas)`,
      },
    ),
  ]);

  return { ok: true, data: { id: created.id } };
}

export async function dmManagePartyCompanionAction(input: {
  campaignId: string;
  characterId: string;
  op: "add" | "remove";
  featureId?: string;
  name?: string;
  description?: string;
}): Promise<PartyActionResult<{ id?: string }>> {
  const auth = await requireCampaignDmForCharacter(
    input.campaignId,
    input.characterId,
  );
  if (!auth.ok) return { ok: false, error: auth.error };

  const { admin, user, charRow } = auth;

  if (input.op === "remove") {
    if (!input.featureId) return { ok: false, error: "ID companion tidak valid." };
    const { error } = await admin
      .from("character_features")
      .delete()
      .eq("id", input.featureId)
      .eq("character_id", charRow.id);
    if (error) return { ok: false, error: error.message };

    await broadcastCampaignEventServer(input.campaignId, "character", "dm_edited", {
      characterId: charRow.id,
    });
    return { ok: true };
  }

  const cleanName = (input.name ?? "").trim();
  if (!cleanName) return { ok: false, error: "Nama companion wajib diisi." };

  const { data: created, error } = await admin
    .from("character_features")
    .insert({
      character_id: charRow.id,
      name: cleanName.slice(0, 120),
      source: "Companion",
      description: (input.description ?? "").trim(),
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, error: error?.message ?? "Gagal menambah companion." };
  }

  await admin.from("activity_log").insert({
    campaign_id: input.campaignId,
    actor_id: user.id,
    verb: "character.companion_granted",
    entity_type: "character",
    entity_id: charRow.id,
    summary: `DM menambahkan Companion "${cleanName}" ke ${charRow.name}.`.slice(
      0,
      300,
    ),
    visibility: "party",
  });

  await Promise.all([
    broadcastCampaignEventServer(
      input.campaignId,
      "character",
      "companion_granted",
      {
        targetUserId: charRow.owner_id,
        characterName: charRow.name,
        companionName: cleanName,
        description: (input.description ?? "").trim() || null,
        silentToast: true,
      },
    ),
    broadcastCampaignEventServer(
      input.campaignId,
      "character",
      "dm_quick_notice",
      {
        targetUserId: charRow.owner_id,
        characterId: charRow.id,
        message: `👑 DM memperbarui ${charRow.name}: +Companion ${cleanName}`,
      },
    ),
  ]);

  return { ok: true, data: { id: created.id } };
}
