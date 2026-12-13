"use server";

import { z } from "zod";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import {
  computeCharacterCheckModifier,
  resolveSkillCheckLabel,
  resolveSkillCheckRoll,
  sanitizeSkillCheckForViewer,
  type SkillCheckType,
} from "@/game/skills/check-engine";
import type { SkillProficiencyLevel } from "@/game/character/calculations";
import {
  rollBlessAttackBonus,
  rollGuidanceSkillBonus,
} from "@/game/combat/buff-auto-roll";
import { broadcastCampaignEventServer } from "@/lib/realtime/campaign-broadcast";

export interface SkillCheckActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

const createSkillCheckSchema = z.object({
  campaignId: z.uuid(),
  targetMode: z.enum(["single", "all", "selected"]),
  targetUserId: z.uuid().optional(),
  targetUserIds: z.array(z.uuid()).max(20).optional(),
  characterId: z.uuid().nullable().optional(),
  checkType: z.enum(["skill", "saving_throw", "ability"]),
  skillKey: z
    .string()
    .trim()
    .regex(/^[a-z_]{2,40}$/, "Kunci skill tidak valid"),
  label: z.string().trim().max(80).optional(),
  dc: z.number().int().min(1).max(40).nullable().optional(),
  hideDc: z.boolean().default(true),
  rollMode: z.enum(["normal", "advantage", "disadvantage"]).default("normal"),
});

export type CreateSkillCheckRequestInput = z.input<typeof createSkillCheckSchema>;

export async function createSkillCheckRequestAction(
  input: CreateSkillCheckRequestInput,
): Promise<SkillCheckActionResult<{ count: number }>> {
  const parsed = createSkillCheckSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data izin cek skill tidak valid.",
    };
  }
  const d = parsed.data;

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const [memberRes, campRes] = await Promise.all([
    supabase
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", d.campaignId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("campaigns")
      .select("ruleset_id")
      .eq("id", d.campaignId)
      .maybeSingle(),
  ]);

  if (memberRes.data?.role !== "dm") {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat memberikan izin cek skill.",
    };
  }

  const label =
    d.label && d.label.trim().length >= 2
      ? d.label.trim()
      : resolveSkillCheckLabel(
          d.checkType,
          d.skillKey,
          campRes.data?.ruleset_id ?? "dnd5e-2024",
        );

  const targets: { userId: string; characterId: string | null }[] = [];

  if (d.targetMode === "all" || d.targetMode === "selected") {
    const { data: members } = await supabase
      .from("campaign_members")
      .select("user_id, role, character_id")
      .eq("campaign_id", d.campaignId);

    const selectedSet =
      d.targetMode === "selected" && d.targetUserIds && d.targetUserIds.length > 0
        ? new Set(d.targetUserIds)
        : null;

    const players = (members ?? []).filter(
      (m) => m.role !== "dm" && (!selectedSet || selectedSet.has(m.user_id)),
    );
    if (players.length === 0) {
      return {
        ok: false,
        error:
          d.targetMode === "selected"
            ? "Pilih minimal 1 pemain tujuan terlebih dahulu."
            : "Belum ada pemain di campaign ini. Pilih target spesifik atau undang pemain terlebih dahulu.",
      };
    }

    // Also find fallback characters in this campaign owned by each player if character_id isn't linked on membership
    const { data: campChars } = await supabase
      .from("characters")
      .select("id, owner_id")
      .eq("campaign_id", d.campaignId);
    const charByOwner = new Map(
      (campChars ?? []).map((c) => [c.owner_id, c.id]),
    );

    for (const p of players) {
      targets.push({
        userId: p.user_id,
        characterId: p.character_id ?? charByOwner.get(p.user_id) ?? null,
      });
    }
  } else {
    if (!d.targetUserId) {
      return { ok: false, error: "Pilih pemain tujuan terlebih dahulu." };
    }
    let resolvedCharId = d.characterId ?? null;
    if (!resolvedCharId) {
      const { data: targetMem } = await supabase
        .from("campaign_members")
        .select("character_id")
        .eq("campaign_id", d.campaignId)
        .eq("user_id", d.targetUserId)
        .maybeSingle();
      resolvedCharId = targetMem?.character_id ?? null;
    }
    if (!resolvedCharId) {
      const { data: ownChar } = await supabase
        .from("characters")
        .select("id")
        .eq("campaign_id", d.campaignId)
        .eq("owner_id", d.targetUserId)
        .limit(1)
        .maybeSingle();
      resolvedCharId = ownChar?.id ?? null;
    }
    targets.push({ userId: d.targetUserId, characterId: resolvedCharId });
  }

  const isSecretDc = Boolean(d.hideDc && d.dc !== null && d.dc !== undefined);

  const rowsToInsert = targets.map((tgt) => ({
    campaign_id: d.campaignId,
    character_id: tgt.characterId,
    target_user_id: tgt.userId,
    requested_by: user.id,
    check_type: d.checkType,
    skill_key: d.skillKey,
    label,
    // Physical zero-leak invariant: never write a hidden DC to the member-readable table!
    dc: isSecretDc ? null : (d.dc ?? null),
    hide_dc: d.hideDc,
    roll_mode: d.rollMode,
    status: "pending" as const,
  }));

  const { data: insertedRows, error } = await supabase
    .from("skill_check_requests")
    .insert(rowsToInsert)
    .select("id");

  if (error) {
    return { ok: false, error: error.message };
  }

  if (isSecretDc && insertedRows && insertedRows.length > 0) {
    const secretInserts = insertedRows.map((row) => ({
      request_id: row.id,
      campaign_id: d.campaignId,
      secret_dc: d.dc!,
    }));
    const { error: secErr } = await supabase
      .from("skill_check_request_secrets")
      .insert(secretInserts);
    if (secErr) {
      return { ok: false, error: secErr.message };
    }
  }

  await broadcastCampaignEventServer(d.campaignId, "skill_check", "created");

  return { ok: true, data: { count: rowsToInsert.length } };
}

export async function cancelSkillCheckRequestAction(
  requestId: string,
): Promise<SkillCheckActionResult> {
  const supabase = await createServerSupabaseClient();
  const { data: cancelledRow, error } = await supabase
    .from("skill_check_requests")
    .update({ status: "cancelled" })
    .eq("id", requestId)
    .eq("status", "pending")
    .select("campaign_id")
    .maybeSingle();

  if (error) return { ok: false, error: error.message };
  await broadcastCampaignEventServer(
    cancelledRow?.campaign_id,
    "skill_check",
    "cancelled",
  );
  return { ok: true };
}

const resolveSkillCheckSchema = z.object({
  requestId: z.uuid(),
});

export interface ResolvedSkillCheckData {
  id: string;
  label: string;
  characterName: string | null;
  naturalD20: number;
  modifier: number;
  rollTotal: number;
  rollBreakdown: string;
  dc: number | null;
  hideDc: boolean;
  isSuccess: boolean | null;
  isNat20: boolean;
  isNat1: boolean;
}

export async function resolveSkillCheckRequestAction(input: {
  requestId: string;
}): Promise<SkillCheckActionResult<ResolvedSkillCheckData>> {
  const parsed = resolveSkillCheckSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Permintaan lempar dadu tidak valid." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const { data: reqRow } = await supabase
    .from("skill_check_requests")
    .select("*")
    .eq("id", parsed.data.requestId)
    .maybeSingle();

  if (!reqRow) {
    return { ok: false, error: "Permintaan cek skill tidak ditemukan." };
  }
  if (reqRow.status !== "pending") {
    return {
      ok: false,
      error: "Permintaan cek skill ini sudah selesai atau dibatalkan.",
    };
  }

  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", reqRow.campaign_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return { ok: false, error: "Kamu bukan anggota campaign ini." };
  }

  const isDm = membership.role === "dm";
  if (!isDm && reqRow.target_user_id !== user.id) {
    return {
      ok: false,
      error: "Izin cek skill ini ditujukan untuk pemain lain.",
    };
  }

  // Resolve exact character modifier server-side (never trusting client values)
  let modifier = 0;
  let characterName: string | null = null;
  let effectiveCharId = reqRow.character_id;

  if (!effectiveCharId) {
    const { data: fallbackChar } = await supabase
      .from("characters")
      .select("id")
      .eq("campaign_id", reqRow.campaign_id)
      .eq("owner_id", reqRow.target_user_id)
      .limit(1)
      .maybeSingle();
    effectiveCharId = fallbackChar?.id ?? null;
  }

  if (effectiveCharId) {
    const [charRes, abilRes, skillsRes] = await Promise.all([
      supabase
        .from("characters")
        .select("id, name, level, ruleset_id, saving_throw_proficiencies")
        .eq("id", effectiveCharId)
        .maybeSingle(),
      supabase
        .from("character_abilities")
        .select("str, dex, con, int, wis, cha")
        .eq("character_id", effectiveCharId)
        .maybeSingle(),
      supabase
        .from("character_skills")
        .select("skill_key, proficiency")
        .eq("character_id", effectiveCharId),
    ]);

    if (charRes.data && abilRes.data) {
      characterName = charRes.data.name;
      const skillMap: Record<string, SkillProficiencyLevel> = {};
      for (const sk of skillsRes.data ?? []) {
        skillMap[sk.skill_key] = sk.proficiency;
      }
      modifier = computeCharacterCheckModifier({
        checkType: reqRow.check_type as SkillCheckType,
        skillKey: reqRow.skill_key,
        level: charRes.data.level,
        abilities: abilRes.data,
        skillProficiencies: skillMap,
        savingThrowProficiencies: charRes.data.saving_throw_proficiencies,
        rulesetId: charRes.data.ruleset_id,
      });
    }
  }

  // Authoritatively read DM-assigned roll_mode & secret DC on server (players cannot choose Advantage or sniff secret DC!)
  const admin = createAdminSupabaseClient();
  let authoritativeDc: number | null = reqRow.dc;
  if (reqRow.hide_dc) {
    const { data: secretRow } = await admin
      .from("skill_check_request_secrets")
      .select("secret_dc")
      .eq("request_id", reqRow.id)
      .maybeSingle();
    authoritativeDc = secretRow?.secret_dc ?? null;
  }

  let authoritativeMode: "normal" | "advantage" | "disadvantage" =
    reqRow.roll_mode === "advantage" || reqRow.roll_mode === "disadvantage"
      ? reqRow.roll_mode
      : "normal";

  // Official D&D 5e Help & Guidance rules:
  // - If character has "Dibantu (Advantage)" in active combat → Advantage + consume tag.
  // - If character has "Guidance" (in combat or character conditions) → auto-roll +1d4 on Skill/Ability check!
  let hasGuidanceActive = false;
  let hasBlessActive = false;
  let guidanceCombatant: { id: string; encounterId: string; conditions: string[] } | null = null;
  let guidanceCharConditions: string[] | null = null;

  if (effectiveCharId) {
    const [{ data: activeEnc }, { data: charCondRow }] = await Promise.all([
      admin
        .from("encounters")
        .select("id")
        .eq("campaign_id", reqRow.campaign_id)
        .eq("status", "active")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      admin
        .from("characters")
        .select("active_conditions")
        .eq("id", effectiveCharId)
        .maybeSingle(),
    ]);

    if (Array.isArray(charCondRow?.active_conditions)) {
      guidanceCharConditions = charCondRow.active_conditions;
      if (
        charCondRow.active_conditions.some((c) =>
          c.trim().toLowerCase().startsWith("guidance"),
        )
      ) {
        hasGuidanceActive = true;
      }
      if (
        charCondRow.active_conditions.some((c) => {
          const l = c.trim().toLowerCase();
          return l === "bless" || l === "blessed" || l.startsWith("bless ");
        })
      ) {
        hasBlessActive = true;
      }
    }

    if (activeEnc?.id) {
      const { data: pcComb } = await admin
        .from("encounter_combatants")
        .select("id, conditions")
        .eq("encounter_id", activeEnc.id)
        .eq("character_id", effectiveCharId)
        .maybeSingle();

      const combConds = pcComb?.conditions ?? [];
      if (
        pcComb &&
        combConds.some((c) => c.trim().toLowerCase().startsWith("guidance"))
      ) {
        hasGuidanceActive = true;
        guidanceCombatant = {
          id: pcComb.id,
          encounterId: activeEnc.id,
          conditions: combConds,
        };
      }
      if (
        pcComb &&
        combConds.some((c) => {
          const l = c.trim().toLowerCase();
          return l === "bless" || l === "blessed" || l.startsWith("bless ");
        })
      ) {
        hasBlessActive = true;
      }

      const hasHelped = combConds.some(
        (c) => c === "Dibantu (Advantage)" || c.trim().toLowerCase() === "helped",
      );
      if (pcComb && hasHelped) {
        authoritativeMode =
          authoritativeMode === "disadvantage" ? "normal" : "advantage";
        const cleaned = combConds.filter(
          (c) => c !== "Dibantu (Advantage)" && c.trim().toLowerCase() !== "helped",
        );
        if (guidanceCombatant) {
          guidanceCombatant = { ...guidanceCombatant, conditions: cleaned };
        }
        await admin
          .from("encounter_combatants")
          .update({ conditions: cleaned })
          .eq("id", pcComb.id);
        await broadcastCampaignEventServer(
          reqRow.campaign_id,
          "combat",
          "fields_updated",
          {
            combatantId: pcComb.id,
            encounterId: activeEnc.id,
            patch: { conditions: cleaned },
          },
        );
      }
    }
  }

  // Deterministic CSPRNG roll on server
  const baseRolled = resolveSkillCheckRoll({
    modifier,
    dc: authoritativeDc,
    mode: authoritativeMode,
  });

  // Auto-roll Guidance (+1d4) for Ability/Skill Checks OR Bless (+1d4) for Saving Throws (official D&D 5e)
  const guidanceRoll =
    hasGuidanceActive && reqRow.check_type !== "saving_throw"
      ? rollGuidanceSkillBonus(["Guidance"])
      : { applied: false, bonus: 0, label: "Guidance", formula: "1d4", fragment: "" };

  const blessSaveRoll =
    hasBlessActive && reqRow.check_type === "saving_throw"
      ? rollBlessAttackBonus(["Bless"])
      : { applied: false, bonus: 0, label: "Bless", formula: "1d4", fragment: "" };

  const activeBonusRoll = guidanceRoll.applied
    ? guidanceRoll
    : blessSaveRoll.applied
      ? blessSaveRoll
      : null;

  const rolled = activeBonusRoll
    ? (() => {
        const nextTotal = baseRolled.total + activeBonusRoll.bonus;
        const baseWithoutEq = baseRolled.breakdown.replace(/\s*=\s*-?\d+\s*$/, "");
        return {
          ...baseRolled,
          total: nextTotal,
          breakdown: `${baseWithoutEq} + ${activeBonusRoll.fragment} = ${nextTotal}`,
          isSuccess:
            authoritativeDc !== null ? nextTotal >= authoritativeDc : null,
        };
      })()
    : baseRolled;

  // Consume Guidance buff once rolled (official 5e: applies to 1 ability check)
  if (guidanceRoll.applied) {
    if (guidanceCombatant) {
      const stripped = guidanceCombatant.conditions.filter(
        (c) => !c.trim().toLowerCase().startsWith("guidance"),
      );
      await admin
        .from("encounter_combatants")
        .update({ conditions: stripped })
        .eq("id", guidanceCombatant.id);
      await broadcastCampaignEventServer(
        reqRow.campaign_id,
        "combat",
        "fields_updated",
        {
          combatantId: guidanceCombatant.id,
          encounterId: guidanceCombatant.encounterId,
          patch: { conditions: stripped },
        },
      );
    }
    if (effectiveCharId && guidanceCharConditions) {
      const strippedChar = guidanceCharConditions.filter(
        (c) => !c.trim().toLowerCase().startsWith("guidance"),
      );
      if (strippedChar.length !== guidanceCharConditions.length) {
        await admin
          .from("characters")
          .update({ active_conditions: strippedChar })
          .eq("id", effectiveCharId);
      }
    }
  }

  // Atomic conditional update strictly on status = 'pending' -> prevents double/spam rolls!
  const { data: updated, error: updateErr } = await admin
    .from("skill_check_requests")
    .update({
      status: "completed",
      roll_total: rolled.total,
      roll_breakdown: rolled.breakdown,
      is_success: rolled.isSuccess,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", reqRow.id)
    .eq("status", "pending")
    .select("*")
    .maybeSingle();

  if (updateErr || !updated) {
    return {
      ok: false,
      error: "Permintaan cek skill sudah diselesaikan sebelumnya.",
    };
  }

  const safeRow = sanitizeSkillCheckForViewer(
    isDm && updated.hide_dc ? { ...updated, dc: authoritativeDc } : updated,
    isDm,
  );

  // Record party-visible activity log without exposing hidden DC
  const outcomeSuffix =
    rolled.isSuccess === true
      ? " — BERHASIL"
      : rolled.isSuccess === false
        ? " — GAGAL"
        : "";
  const dcSuffix =
    !reqRow.hide_dc && authoritativeDc !== null ? ` (DC ${authoritativeDc})` : "";
  const who = characterName ?? "Pemain";
  const summary = `${who} melempar ${reqRow.label}${dcSuffix}: ${rolled.breakdown}${outcomeSuffix}`;

  await admin.from("activity_log").insert({
    campaign_id: reqRow.campaign_id,
    actor_id: user.id,
    verb: "skill_check.resolved",
    entity_type: "skill_check_request",
    entity_id: reqRow.id,
    summary: summary.slice(0, 300),
    visibility: "party",
  });

  // Phase 2 Initiative Sync: if this check was a party Initiative roll, automatically
  // update the character's initiative in all active/prep encounters & broadcast live!
  if (
    reqRow.skill_key.toLowerCase() === "initiative" &&
    effectiveCharId
  ) {
    const { data: encRows } = await admin
      .from("encounters")
      .select("id")
      .eq("campaign_id", reqRow.campaign_id)
      .in("status", ["prep", "active"])
      .order("updated_at", { ascending: false })
      .limit(5);

    const encIds = (encRows ?? []).map((e) => e.id);
    if (encIds.length > 0) {
      const { data: updatedCombs } = await admin
        .from("encounter_combatants")
        .update({ initiative: rolled.total })
        .in("encounter_id", encIds)
        .eq("character_id", effectiveCharId)
        .select("id, encounter_id");

      for (const updatedComb of updatedCombs ?? []) {
        await broadcastCampaignEventServer(
          reqRow.campaign_id,
          "combat",
          "fields_updated",
          {
            combatantId: updatedComb.id,
            encounterId: updatedComb.encounter_id,
            patch: { initiative: rolled.total },
          },
        );
      }
    }
  }

  await broadcastCampaignEventServer(
    reqRow.campaign_id,
    "skill_check",
    "resolved",
  );

  return {
    ok: true,
    data: {
      id: updated.id,
      label: updated.label,
      characterName,
      naturalD20: rolled.naturalD20,
      modifier: rolled.modifier,
      rollTotal: rolled.total,
      rollBreakdown: rolled.breakdown,
      dc: safeRow.dc,
      hideDc: updated.hide_dc,
      isSuccess: rolled.isSuccess,
      isNat20: rolled.isNat20,
      isNat1: rolled.isNat1,
    },
  };
}
