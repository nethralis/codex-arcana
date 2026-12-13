"use server";

import { z } from "zod";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { broadcastCampaignEventServer } from "@/lib/realtime/campaign-broadcast";
import { resolveSkillCheckLabel } from "@/game/skills/check-engine";
import { classifyCombatSpell } from "@/game/combat/spell-mechanics";
import {
  chebyshevGridDistance,
  convertFeetTextToSquares,
  evaluateDmRequestRangeBadge,
  getSpellRangeSquares,
  percentToGridCell,
} from "@/game/rules/grid-units";
import { getRuleset } from "@/game/rulesets";
import type { Json } from "@/types/database";

export interface LiveActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

const submitProposalSchema = z.object({
  campaignId: z.string().uuid(),
  characterId: z.string().uuid(),
  kind: z.enum(["skill", "cantrip", "spell"]),
  label: z.string().trim().min(1).max(120),
  skillKey: z.string().trim().max(40).optional(),
  spellId: z.string().uuid().optional(),
  spellLevel: z.number().int().min(0).max(9).optional(),
});

/**
 * Quest / Exploration flow (outside active combat):
 * Player submits an "Ajukan Pakai" proposal for a Skill, Cantrip, or Spell.
 * Broadcasts instantly (<50ms, 0 DB writes) to DM's `👑 Aksi DM` panel.
 */
export async function submitPlayerActionProposalAction(
  input: z.infer<typeof submitProposalSchema>,
): Promise<LiveActionResult<{ proposalId: string }>> {
  const parsed = submitProposalSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Ajuan aksi tidak valid.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const d = parsed.data;

  const [memberRes, charRes] = await Promise.all([
    supabase
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", d.campaignId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("characters")
      .select("id, name, owner_id")
      .eq("id", d.characterId)
      .eq("owner_id", user.id)
      .maybeSingle(),
  ]);

  if (!memberRes.data) {
    return { ok: false, error: "Kamu bukan anggota campaign ini." };
  }
  if (!charRes.data) {
    return { ok: false, error: "Karakter tidak ditemukan atau bukan milikmu." };
  }

  const proposalId = `prop-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = new Date().toISOString();

  // Enrich Spell/Cantrip proposals with Damage, Range (sq & ft), Properties, and live 16×9 combat grid distance!
  let damageDice: string | null = null;
  let damageType: string | null = null;
  let rangeSummary: string | null = null;
  let propertiesText: string | null = null;
  let distanceSq: number | null = null;
  let rangeStatus: "in_range" | "long_range" | "out_of_range" | "unknown" = "unknown";
  let rangeBadgeLabel: string | null = null;

  if ((d.kind === "spell" || d.kind === "cantrip") && d.spellId) {
    const admin = createAdminSupabaseClient();
    const [spellRes, charLvRes, activeEncRes] = await Promise.all([
      admin
        .from("spells")
        .select("name, slug, level, school, casting_time, range_text, duration, concentration, ritual, description")
        .eq("id", d.spellId)
        .maybeSingle(),
      admin
        .from("characters")
        .select("level")
        .eq("id", d.characterId)
        .maybeSingle(),
      admin
        .from("encounters")
        .select("id")
        .eq("campaign_id", d.campaignId)
        .eq("status", "active")
        .limit(1)
        .maybeSingle(),
    ]);

    const sp = spellRes.data;
    if (sp) {
      const prof = classifyCombatSpell({
        name: sp.name,
        slug: sp.slug,
        level: sp.level,
        rangeText: sp.range_text,
        description: sp.description,
        casterLevel: charLvRes.data?.level ?? 1,
      });
      const rangeSpec = getSpellRangeSquares(sp.range_text);
      const sqText = convertFeetTextToSquares(sp.range_text, "id");
      damageDice = prof.diceFormula ?? (prof.category === "utility" ? "Utilitas / Buff" : null);
      damageType =
        prof.category === "heal"
          ? "healing"
          : prof.category === "save"
            ? `${(prof.saveAbility ?? "dex").toUpperCase()} Save`
            : sp.school;
      rangeSummary = `${sqText}${sp.range_text ? ` (${sp.range_text})` : ""}`;
      const propBits: string[] = [sp.casting_time];
      if (sp.concentration) propBits.push("Konsentrasi");
      if (sp.ritual) propBits.push("Ritual");
      if (sp.duration) propBits.push(sp.duration);
      propertiesText = propBits.join(" · ");

      if (activeEncRes.data && rangeSpec.normalSq > 0) {
        const { data: combs } = await admin
          .from("encounter_combatants")
          .select("character_id, kind, hp_current, is_hidden, token_x, token_y")
          .eq("encounter_id", activeEncRes.data.id);
        const rows = combs ?? [];
        const casterRow = rows.find((r) => r.character_id === d.characterId);
        if (casterRow && casterRow.token_x !== null && casterRow.token_y !== null) {
          const casterCell = percentToGridCell(
            Number(casterRow.token_x),
            Number(casterRow.token_y),
          );
          const enemies = rows.filter(
            (r) =>
              r.kind === "monster" &&
              r.hp_current > 0 &&
              !r.is_hidden &&
              r.token_x !== null &&
              r.token_y !== null,
          );
          let nearest: number | null = null;
          for (const mon of enemies) {
            const dist = chebyshevGridDistance(
              casterCell,
              percentToGridCell(Number(mon.token_x), Number(mon.token_y)),
            );
            if (nearest === null || dist < nearest) nearest = dist;
          }
          distanceSq = nearest;
          const ev = evaluateDmRequestRangeBadge(distanceSq, {
            normalSq: rangeSpec.normalSq,
            maxSq: rangeSpec.maxSq,
            isThrown: false,
          });
          rangeStatus = ev.status;
          rangeBadgeLabel = ev.label;
        }
      }
    }
  }

  const proposalPayload = {
    id: proposalId,
    campaignId: d.campaignId,
    userId: user.id,
    characterId: charRes.data.id,
    characterName: charRes.data.name,
    kind: d.kind,
    label: d.label,
    skillKey: d.skillKey ?? null,
    spellId: d.spellId ?? null,
    spellLevel: d.spellLevel ?? 0,
    damageDice,
    damageType,
    rangeSummary,
    propertiesText,
    distanceSq,
    rangeStatus,
    rangeBadgeLabel,
    createdAt,
  };

  // Persist proposal in DB first so DM never loses it on tab switch / reconnect
  try {
    const adminLog = createAdminSupabaseClient();
    await adminLog.from("activity_log").insert({
      campaign_id: d.campaignId,
      actor_id: user.id,
      verb: "proposal.pending",
      entity_type: "proposal",
      entity_id: null,
      summary: JSON.stringify(proposalPayload),
      visibility: "dm",
    });
  } catch {
    // Non-blocking fallback
  }

  await broadcastCampaignEventServer(
    d.campaignId,
    "proposal",
    "created",
    proposalPayload,
  );

  return { ok: true, data: { proposalId } };
}

const resolveProposalSchema = z.object({
  campaignId: z.string().uuid(),
  proposalId: z.string().trim().min(1).max(80),
  decision: z.enum(["approve", "reject"]),
  targetUserId: z.string().uuid(),
  characterId: z.string().uuid(),
  characterName: z.string().trim().min(1).max(100),
  kind: z.enum(["skill", "cantrip", "spell"]),
  label: z.string().trim().min(1).max(120),
  skillKey: z.string().trim().max(40).nullable().optional(),
  spellLevel: z.number().int().min(0).max(9).optional().default(0),
});

/**
 * DM 1-click Approve / Reject for a Player Action Proposal inside `👑 Aksi DM`:
 * - Skill approved -> creates official `skill_check_requests` row targeting that player + broadcasts `skill_check:created`
 * - Spell Lv 1+ approved -> deducts 1 Spell Slot on `characters.spell_slots` + logs & broadcasts live
 * - Cantrip approved -> logs & broadcasts approval
 * - Rejected -> broadcasts clean rejection notice to player
 */
export async function resolvePlayerActionProposalAction(
  input: z.infer<typeof resolveProposalSchema>,
): Promise<LiveActionResult<{ summary: string }>> {
  const parsed = resolveProposalSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data persetujuan tidak valid.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const d = parsed.data;

  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", d.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "dm") {
    return { ok: false, error: "Hanya Dungeon Master yang dapat menyetujui ajuan." };
  }

  const admin = createAdminSupabaseClient();

  // Clear persisted pending proposal row in DB so it never reappears after tab switch
  try {
    await admin
      .from("activity_log")
      .delete()
      .eq("campaign_id", d.campaignId)
      .eq("verb", "proposal.pending")
      .ilike("summary", `%"id":"${d.proposalId}"%`);
  } catch {
    // Non-blocking cleanup
  }

  if (d.decision === "reject") {
    const summary = `DM menolak ajuan ${d.characterName} untuk memakai ${d.label}.`;
    await broadcastCampaignEventServer(d.campaignId, "proposal", "rejected", {
      id: d.proposalId,
      targetUserId: d.targetUserId,
      characterId: d.characterId,
      characterName: d.characterName,
      kind: d.kind,
      label: d.label,
      summary,
    });
    return { ok: true, data: { summary } };
  }

  if (d.kind === "skill") {
    const rawKey = (d.skillKey ?? "").toLowerCase().trim();
    const knownSkillKeys = new Set(
      getRuleset("dnd5e-2024").skills.map((s) => s.key),
    );
    const isKnownSkill = Boolean(rawKey && knownSkillKeys.has(rawKey));
    const validAbilityKeys = new Set(["str", "dex", "con", "int", "wis", "cha"]);
    const checkType = isKnownSkill ? ("skill" as const) : ("ability" as const);
    const skillKey = isKnownSkill
      ? rawKey
      : validAbilityKeys.has(rawKey)
        ? rawKey
        : "wis";
    const checkLabel =
      d.label || resolveSkillCheckLabel(checkType, skillKey, "dnd5e-2024");

    const { data: inserted, error: insertErr } = await admin
      .from("skill_check_requests")
      .insert({
        campaign_id: d.campaignId,
        character_id: d.characterId,
        target_user_id: d.targetUserId,
        requested_by: user.id,
        check_type: checkType,
        skill_key: skillKey,
        label: checkLabel,
        dc: null,
        hide_dc: false,
        roll_mode: "normal",
        status: "pending",
      })
      .select("id")
      .single();

    if (insertErr || !inserted) {
      return {
        ok: false,
        error: insertErr?.message ?? "Gagal mengirim izin Cek Skill.",
      };
    }

    const summary = `DM menyetujui Cek ${checkLabel} untuk ${d.characterName}!`;
    await Promise.all([
      broadcastCampaignEventServer(d.campaignId, "skill_check", "created", {
        count: 1,
        label: checkLabel,
        targetUserId: d.targetUserId,
      }),
      broadcastCampaignEventServer(d.campaignId, "proposal", "approved", {
        id: d.proposalId,
        targetUserId: d.targetUserId,
        characterId: d.characterId,
        characterName: d.characterName,
        kind: d.kind,
        label: checkLabel,
        summary,
      }),
    ]);

    return { ok: true, data: { summary } };
  }

  // Cantrip or Spell Lv 1+
  let remainingSlotNote = "";
  if (d.kind === "spell" && d.spellLevel >= 1) {
    const { data: charRow } = await admin
      .from("characters")
      .select("id, spell_slots")
      .eq("id", d.characterId)
      .maybeSingle();

    if (!charRow) {
      return { ok: false, error: "Karakter tidak ditemukan." };
    }

    const rawSlots =
      charRow.spell_slots &&
      typeof charRow.spell_slots === "object" &&
      !Array.isArray(charRow.spell_slots)
        ? ({ ...(charRow.spell_slots as Record<string, { max: number; used: number }>) })
        : {};
    const lvlKey = String(d.spellLevel);
    const pool = rawSlots[lvlKey];
    if (!pool || pool.max <= 0 || pool.used >= pool.max) {
      return {
        ok: false,
        error: `${d.characterName} tidak memiliki sisa Spell Slot Level ${d.spellLevel}!`,
      };
    }

    const nextUsed = pool.used + 1;
    rawSlots[lvlKey] = { max: pool.max, used: nextUsed };

    const { error: slotErr } = await admin
      .from("characters")
      .update({ spell_slots: rawSlots as unknown as NonNullable<Json> })
      .eq("id", d.characterId);

    if (slotErr) {
      return { ok: false, error: slotErr.message };
    }
    remainingSlotNote = ` (Sisa Slot Lv${d.spellLevel}: ${pool.max - nextUsed}/${pool.max})`;
  }

  const summary = `${d.characterName} menggunakan ${d.label}${remainingSlotNote}!`;
  await admin.from("activity_log").insert({
    campaign_id: d.campaignId,
    actor_id: user.id,
    verb: "spell.cast",
    entity_type: "character",
    entity_id: d.characterId,
    summary: summary.slice(0, 300),
    visibility: "party",
  });

  await Promise.all([
    broadcastCampaignEventServer(d.campaignId, "proposal", "approved", {
      id: d.proposalId,
      targetUserId: d.targetUserId,
      characterId: d.characterId,
      characterName: d.characterName,
      kind: d.kind,
      label: d.label,
      spellLevel: d.spellLevel,
      summary,
    }),
    broadcastCampaignEventServer(d.campaignId, "combat", "spell_cast", {
      characterId: d.characterId,
      characterName: d.characterName,
      spellName: d.label,
      spellLevel: d.spellLevel,
      summary,
    }),
    broadcastCampaignEventServer(d.campaignId, "character", "spell_slot_updated", {
      characterId: d.characterId,
    }),
  ]);

  return { ok: true, data: { summary } };
}

const castCombatSpellSchema = z.object({
  campaignId: z.string().uuid(),
  characterId: z.string().uuid(),
  spellName: z.string().trim().min(1).max(120),
  spellLevel: z.number().int().min(0).max(9),
});

/**
 * Active Combat flow:
 * During an active combat encounter, a player can cast a Cantrip (free) or Level 1+ Spell
 * directly without DM approval. Automatically deducts 1 Spell Slot (for Lv 1+) and pushes
 * a live Broadcast notification to DM & party ("Ash menggunakan Fire Bolt!").
 */
export async function castCharacterSpellInCombatAction(
  input: z.infer<typeof castCombatSpellSchema>,
): Promise<
  LiveActionResult<{
    summary: string;
    spellSlots: Record<string, { max: number; used: number }>;
  }>
> {
  const parsed = castCombatSpellSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data spell tidak valid.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const d = parsed.data;

  const [encRes, charRes] = await Promise.all([
    supabase
      .from("encounters")
      .select("id, status")
      .eq("campaign_id", d.campaignId)
      .eq("status", "active")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("characters")
      .select("id, name, owner_id, spell_slots")
      .eq("id", d.characterId)
      .eq("owner_id", user.id)
      .maybeSingle(),
  ]);

  if (!encRes.data) {
    return {
      ok: false,
      error:
        "Tidak ada pertarungan aktif. Gunakan tombol Ajukan Pakai agar DM menyetujuinya.",
    };
  }
  if (!charRes.data) {
    return { ok: false, error: "Karakter tidak ditemukan atau bukan milikmu." };
  }

  const rawSlots =
    charRes.data.spell_slots &&
    typeof charRes.data.spell_slots === "object" &&
    !Array.isArray(charRes.data.spell_slots)
      ? ({ ...(charRes.data.spell_slots as Record<string, { max: number; used: number }>) })
      : {};

  let slotSuffix = " (Cantrip · Gratis)";
  if (d.spellLevel >= 1) {
    const lvlKey = String(d.spellLevel);
    const pool = rawSlots[lvlKey];
    if (!pool || pool.max <= 0 || pool.used >= pool.max) {
      return {
        ok: false,
        error: `Spell Slot Level ${d.spellLevel} sudah habis! Istirahat (Long Rest) untuk memulihkan.`,
      };
    }

    const nextUsed = pool.used + 1;
    rawSlots[lvlKey] = { max: pool.max, used: nextUsed };

    const { error: updErr } = await supabase
      .from("characters")
      .update({ spell_slots: rawSlots as unknown as NonNullable<Json> })
      .eq("id", charRes.data.id)
      .eq("owner_id", user.id);

    if (updErr) {
      return { ok: false, error: updErr.message };
    }
    slotSuffix = ` (Sisa Lv${d.spellLevel}: ${pool.max - nextUsed}/${pool.max})`;
  }

  const summary = `${charRes.data.name} menggunakan ${d.spellName}${slotSuffix}!`;
  const admin = createAdminSupabaseClient();
  await admin.from("activity_log").insert({
    campaign_id: d.campaignId,
    actor_id: user.id,
    verb: "combat.spell_cast",
    entity_type: "encounter",
    entity_id: encRes.data.id,
    summary: summary.slice(0, 300),
    visibility: "party",
  });

  await Promise.all([
    broadcastCampaignEventServer(d.campaignId, "combat", "spell_cast", {
      encounterId: encRes.data.id,
      characterId: charRes.data.id,
      characterName: charRes.data.name,
      spellName: d.spellName,
      spellLevel: d.spellLevel,
      summary,
    }),
    broadcastCampaignEventServer(d.campaignId, "character", "spell_slot_updated", {
      characterId: charRes.data.id,
    }),
  ]);

  return { ok: true, data: { summary, spellSlots: rawSlots } };
}
