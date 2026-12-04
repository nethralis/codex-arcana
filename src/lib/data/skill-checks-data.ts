import "server-only";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { RollMode } from "@/game/dice";
import {
  computeCharacterCheckModifier,
  sanitizeSkillCheckForViewer,
  type SkillCheckStatus,
  type SkillCheckType,
} from "@/game/skills/check-engine";
import type { SkillProficiencyLevel } from "@/game/character/calculations";

export interface SkillCheckRequestView {
  id: string;
  campaign_id: string;
  character_id: string | null;
  target_user_id: string;
  requested_by: string;
  check_type: SkillCheckType;
  skill_key: string;
  label: string;
  dc: number | null;
  hide_dc: boolean;
  roll_mode: RollMode;
  status: SkillCheckStatus;
  roll_total: number | null;
  roll_breakdown: string | null;
  is_success: boolean | null;
  created_at: string;
  resolved_at: string | null;
  targetPlayerName: string;
  characterName: string | null;
  requesterName: string;
  computedModifier: number;
}

/**
 * Loads active (pending) and recent skill check requests for a campaign.
 * Strictly strips `dc` when viewer is not the DM and `hide_dc` is true.
 */
export async function getCampaignSkillCheckRequests(
  campaignId: string,
  isDm: boolean,
): Promise<SkillCheckRequestView[]> {
  const supabase = await createServerSupabaseClient();

  const { data: rows } = await supabase
    .from("skill_check_requests")
    .select("*")
    .eq("campaign_id", campaignId)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(15);

  const requests = rows ?? [];
  if (requests.length === 0) return [];

  const profileIds = Array.from(
    new Set(
      requests.flatMap((r) => [r.target_user_id, r.requested_by]),
    ),
  );
  const charIds = Array.from(
    new Set(
      requests
        .map((r) => r.character_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const [profilesRes, charsRes, abilsRes, skillsRes, secretsRes] = await Promise.all([
    profileIds.length > 0
      ? supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", profileIds)
      : Promise.resolve({ data: [] as { id: string; display_name: string }[] }),
    charIds.length > 0
      ? supabase
          .from("characters")
          .select("id, name, level, ruleset_id, saving_throw_proficiencies")
          .in("id", charIds)
      : Promise.resolve({
          data: [] as {
            id: string;
            name: string;
            level: number;
            ruleset_id: string;
            saving_throw_proficiencies: string[];
          }[],
        }),
    charIds.length > 0
      ? supabase
          .from("character_abilities")
          .select("character_id, str, dex, con, int, wis, cha")
          .in("character_id", charIds)
      : Promise.resolve({
          data: [] as {
            character_id: string;
            str: number;
            dex: number;
            con: number;
            int: number;
            wis: number;
            cha: number;
          }[],
        }),
    charIds.length > 0
      ? supabase
          .from("character_skills")
          .select("character_id, skill_key, proficiency")
          .in("character_id", charIds)
      : Promise.resolve({
          data: [] as {
            character_id: string;
            skill_key: string;
            proficiency: SkillProficiencyLevel;
          }[],
        }),
    isDm
      ? supabase
          .from("skill_check_request_secrets")
          .select("request_id, secret_dc")
          .in(
            "request_id",
            requests.map((r) => r.id),
          )
      : Promise.resolve({ data: [] as { request_id: string; secret_dc: number }[] }),
  ]);

  const secretDcMap = new Map(
    (secretsRes.data ?? []).map((s) => [s.request_id, s.secret_dc]),
  );
  const profileMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.display_name]),
  );
  const charMap = new Map((charsRes.data ?? []).map((c) => [c.id, c]));
  const abilMap = new Map(
    (abilsRes.data ?? []).map((a) => [a.character_id, a]),
  );
  const skillsByChar = new Map<string, Record<string, SkillProficiencyLevel>>();
  for (const sk of skillsRes.data ?? []) {
    const map = skillsByChar.get(sk.character_id) ?? {};
    map[sk.skill_key] = sk.proficiency;
    skillsByChar.set(sk.character_id, map);
  }

  return requests.map((raw) => {
    const rawWithDmSecret =
      isDm && raw.hide_dc && secretDcMap.has(raw.id)
        ? { ...raw, dc: secretDcMap.get(raw.id)! }
        : raw;
    const safe = sanitizeSkillCheckForViewer(rawWithDmSecret, isDm);
    const char = raw.character_id ? charMap.get(raw.character_id) : null;
    const abil = raw.character_id ? abilMap.get(raw.character_id) : null;
    const checkType = raw.check_type as SkillCheckType;

    const computedModifier =
      char && abil
        ? computeCharacterCheckModifier({
            checkType,
            skillKey: raw.skill_key,
            level: char.level,
            abilities: {
              str: abil.str,
              dex: abil.dex,
              con: abil.con,
              int: abil.int,
              wis: abil.wis,
              cha: abil.cha,
            },
            skillProficiencies: skillsByChar.get(char.id),
            savingThrowProficiencies: char.saving_throw_proficiencies,
            rulesetId: char.ruleset_id,
          })
        : 0;

    const rollMode: RollMode =
      raw.roll_mode === "advantage" || raw.roll_mode === "disadvantage"
        ? raw.roll_mode
        : "normal";

    return {
      ...safe,
      roll_mode: rollMode,
      check_type: checkType,
      status: raw.status as SkillCheckStatus,
      targetPlayerName:
        profileMap.get(raw.target_user_id) ?? "Anggota Party",
      characterName: char?.name ?? null,
      requesterName: profileMap.get(raw.requested_by) ?? "Dungeon Master",
      computedModifier,
    };
  });
}
