import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCampaignSkillCheckRequests } from "@/lib/data/skill-checks-data";
import { getActiveCampaignHandouts } from "@/lib/data/handouts-data";
import {
  getCampaignLiveExtras,
  getPlayerCharacterHudSnapshot,
} from "@/lib/data/player-hud-data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const campaignId = req.nextUrl.searchParams.get("campaignId");
  if (!campaignId) {
    return NextResponse.json(
      { ok: false, error: "campaignId is required" },
      { status: 400 },
    );
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json(
      { ok: false, error: "Forbidden" },
      { status: 403 },
    );
  }

  const isDm = membership.role === "dm";

  const [skillCheckRequests, activeHandouts, campRes, activePlayerCharacter, membersRes, charsRes] =
    await Promise.all([
      getCampaignSkillCheckRequests(campaignId, isDm),
      getActiveCampaignHandouts(campaignId),
      supabase
        .from("campaigns")
        .select("id, shop_open")
        .eq("id", campaignId)
        .maybeSingle(),
      isDm
        ? Promise.resolve(null)
        : getPlayerCharacterHudSnapshot(supabase, user.id, campaignId),
      isDm
        ? supabase
            .from("campaign_members")
            .select("user_id, role, profiles(display_name)")
            .eq("campaign_id", campaignId)
        : Promise.resolve({ data: null }),
      isDm
        ? supabase
            .from("characters")
            .select("id, owner_id, name, portrait_path, class_slug, species_slug")
            .eq("campaign_id", campaignId)
        : Promise.resolve({ data: null }),
    ]);

  const activeHandout = activeHandouts[0] ?? null;

  const partyMembers = isDm
    ? (membersRes.data ?? [])
        .filter((m) => m.role !== "dm")
        .map((m) => {
          const prof = m.profiles as unknown as { display_name?: string | null } | null;
          const charRow = (charsRes.data ?? []).find((c) => c.owner_id === m.user_id) ?? null;
          return {
            userId: m.user_id,
            displayName: prof?.display_name ?? "Pemain",
            characterId: charRow?.id ?? null,
            characterName: charRow?.name ?? null,
            portraitUrl: charRow?.portrait_path ?? null,
          };
        })
    : [];

  const extras = await getCampaignLiveExtras(
    supabase,
    campaignId,
    activePlayerCharacter?.id ?? null,
  );

  return NextResponse.json(
    {
      ok: true,
      campaignId,
      isDm,
      shopOpen: Boolean(campRes.data?.shop_open),
      campaignShop: extras.campaignShop,
      hasActiveCombat: extras.hasActiveCombat,
      combatPhase: extras.combatPhase ?? "none",
      activeEncounterId: extras.activeEncounterId ?? null,
      activeEncounterName: extras.activeEncounterName,
      activeTurnCharacterId: extras.activeTurnCharacterId ?? null,
      activeTurnCombatantId: extras.activeTurnCombatantId ?? null,
      activeTurnCombatantName: extras.activeTurnCombatantName ?? null,
      playerCombatState: extras.playerCombatState ?? null,
      skillCheckRequests,
      activeHandout,
      activeHandouts,
      partyMembers,
      activePlayerCharacter,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
