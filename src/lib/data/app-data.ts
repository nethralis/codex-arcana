import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
  getCachedServerUser,
} from "@/lib/supabase/server";
import type {
  ActivityLogRow,
  CampaignMemberRow,
  CampaignRow,
  CampaignSessionRow,
  CharacterRow,
  DiceRollRow,
  ProfileRow,
} from "@/types/database";
import {
  getCampaignSkillCheckRequests,
  type SkillCheckRequestView,
} from "./skill-checks-data";
import {
  getActiveCampaignHandout,
  type ActiveCampaignHandout,
} from "./handouts-data";
import {
  getCampaignLiveExtras,
  getPlayerCharacterHudSnapshot,
  type CampaignLiveExtras,
  type PlayerCharacterHudSnapshot,
} from "./player-hud-data";
import { isDevAdminAccount } from "@/lib/auth/dev-admin";

export type { CampaignLiveExtras, PlayerCharacterHudSnapshot };

export interface CampaignWithRole extends CampaignRow {
  myRole: CampaignMemberRow["role"];
  myAvailability: CampaignMemberRow["availability"];
}

export interface PartyMemberSummary {
  userId: string;
  role: CampaignMemberRow["role"];
  availability: CampaignMemberRow["availability"];
  joinedAt: string;
  displayName: string;
  username: string | null;
  character: Pick<
    CharacterRow,
    | "id"
    | "name"
    | "level"
    | "class_name"
    | "class_slug"
    | "species_name"
    | "species_slug"
    | "portrait_path"
    | "appearance_config"
    | "hit_points_current"
    | "hit_points_max"
    | "armor_class"
    | "status"
  > | null;
}

export interface ActivityItem extends ActivityLogRow {
  actorName: string;
}

export interface AppShellData {
  userId: string;
  email: string;
  isDevAdmin: boolean;
  profile: ProfileRow;
  campaigns: CampaignWithRole[];
  activeCampaign: CampaignWithRole | null;
  characters: Pick<
    CharacterRow,
    "id" | "name" | "level" | "class_name" | "species_name" | "campaign_id"
  >[];
  notifications: ActivityItem[];
  unreadNotificationCount: number;
  recentRolls: DiceRollRow[];
  skillCheckRequests: SkillCheckRequestView[];
  activeHandout: ActiveCampaignHandout | null;
  activePlayerCharacter: PlayerCharacterHudSnapshot | null;
  campaignLiveExtras: CampaignLiveExtras;
}

/**
 * Request-memoized via `React.cache()` so `(app)/layout.tsx` AND child page loaders
 * calling `requireAppShellData()` in the same SSR request execute DB queries only ONCE.
 */
export const requireAppShellData = cache(async (): Promise<AppShellData> => {
  const [supabase, user] = await Promise.all([
    createServerSupabaseClient(),
    getCachedServerUser(),
  ]);

  if (!user) {
    redirect("/login");
  }

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  let profile = existingProfile;
  if (!profile) {
    // Fallback in case user existed before trigger
    const fallbackName =
      (user.user_metadata?.display_name as string | undefined)?.trim() ||
      user.email?.split("@")[0] ||
      "Adventurer";
    const admin = createAdminSupabaseClient();
    const { data: inserted, error: insertError } = await admin
      .from("profiles")
      .insert({ id: user.id, display_name: fallbackName })
      .select("*")
      .single();
    if (insertError || !inserted) {
      throw new Error(insertError?.message ?? "Unable to load adventurer profile.");
    }
    profile = inserted;
  }

  const [membershipsRes, charactersRes, rollsRes, activityRes] = await Promise.all([
    supabase
      .from("campaign_members")
      .select("campaign_id, role, availability, joined_at")
      .eq("user_id", user.id)
      .order("joined_at", { ascending: false }),
    supabase
      .from("characters")
      .select("id, name, level, class_name, species_name, campaign_id")
      .eq("owner_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(12),
    supabase
      .from("dice_rolls")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("activity_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  const memberships = membershipsRes.data ?? [];
  const campaignIds = memberships.map((m) => m.campaign_id);

  let campaignRows: CampaignRow[] = [];
  if (campaignIds.length > 0) {
    const { data } = await supabase
      .from("campaigns")
      .select("*")
      .in("id", campaignIds)
      .order("updated_at", { ascending: false });
    campaignRows = data ?? [];
  }

  const roleByCampaign = new Map(
    memberships.map((m) => [
      m.campaign_id,
      { role: m.role, availability: m.availability },
    ]),
  );

  const campaigns: CampaignWithRole[] = campaignRows
    .map((c) => {
      const meta = roleByCampaign.get(c.id);
      if (!meta) return null;
      return {
        ...c,
        myRole: meta.role,
        myAvailability: meta.availability,
      };
    })
    .filter((c): c is CampaignWithRole => c !== null);

  const activeCampaign =
    campaigns.find((c) => c.id === profile.active_campaign_id) ??
    campaigns[0] ??
    null;

  const rawActivities = activityRes.data ?? [];
  const actorIds = Array.from(
    new Set(rawActivities.map((a) => a.actor_id).filter((id): id is string => Boolean(id))),
  );
  const actorNames = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: actors } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", actorIds);
    for (const actor of actors ?? []) {
      actorNames.set(actor.id, actor.display_name);
    }
  }

  const notifications: ActivityItem[] = rawActivities.map((item) => ({
    ...item,
    actorName: item.actor_id ? actorNames.get(item.actor_id) ?? "Party Member" : "System",
  }));

  const seenAtMs = new Date(profile.notifications_seen_at).getTime();
  const unreadNotificationCount = notifications.filter(
    (n) => n.actor_id !== user.id && new Date(n.created_at).getTime() > seenAtMs,
  ).length;

  const [
    skillCheckRequests,
    activeHandout,
    activePlayerCharacter,
    campaignLiveExtras,
  ] = activeCampaign
    ? await Promise.all([
        getCampaignSkillCheckRequests(
          activeCampaign.id,
          activeCampaign.myRole === "dm",
        ),
        getActiveCampaignHandout(activeCampaign.id),
        activeCampaign.myRole !== "dm"
          ? getPlayerCharacterHudSnapshot(supabase, user.id, activeCampaign.id)
          : Promise.resolve(null),
        getCampaignLiveExtras(supabase, activeCampaign.id),
      ])
    : [
        [],
        null,
        null,
        {
          campaignShop: null,
          hasActiveCombat: false,
          activeEncounterName: null,
        },
      ];

  const isDevAdmin = isDevAdminAccount({
    email: user.email,
    isDevColumn: Boolean((profile as { is_dev?: boolean }).is_dev),
  });

  return {
    userId: user.id,
    email: user.email ?? "",
    isDevAdmin,
    profile,
    campaigns,
    activeCampaign,
    characters: charactersRes.data ?? [],
    notifications,
    unreadNotificationCount,
    recentRolls: rollsRes.data ?? [],
    skillCheckRequests,
    activeHandout,
    activePlayerCharacter,
    campaignLiveExtras,
  };
});

export interface DashboardData {
  shell: AppShellData;
  myCharactersFull: CharacterRow[];
  partyMembers: PartyMemberSummary[];
  upcomingSession: CampaignSessionRow | null;
  recentJournalSessions: CampaignSessionRow[];
  campaignActivity: ActivityItem[];
}

export async function getDashboardData(): Promise<DashboardData> {
  const shell = await requireAppShellData();
  const supabase = await createServerSupabaseClient();

  const { data: myCharactersFull } = await supabase
    .from("characters")
    .select("*")
    .eq("owner_id", shell.userId)
    .order("updated_at", { ascending: false })
    .limit(6);

  if (!shell.activeCampaign) {
    return {
      shell,
      myCharactersFull: myCharactersFull ?? [],
      partyMembers: [],
      upcomingSession: null,
      recentJournalSessions: [],
      campaignActivity: shell.notifications.slice(0, 8),
    };
  }

  const activeId = shell.activeCampaign.id;

  const [membersRes, upcomingRes, journalRes, campActivityRes] = await Promise.all([
    supabase
      .from("campaign_members")
      .select("user_id, role, availability, character_id, joined_at")
      .eq("campaign_id", activeId)
      .order("joined_at", { ascending: true }),
    supabase
      .from("campaign_sessions")
      .select("*")
      .eq("campaign_id", activeId)
      .eq("status", "scheduled")
      .order("scheduled_at", { ascending: true, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("campaign_sessions")
      .select("*")
      .eq("campaign_id", activeId)
      .order("session_number", { ascending: false })
      .limit(4),
    supabase
      .from("activity_log")
      .select("*")
      .eq("campaign_id", activeId)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const members = membersRes.data ?? [];
  const memberUserIds = members.map((m) => m.user_id);
  const memberCharIds = members
    .map((m) => m.character_id)
    .filter((id): id is string => Boolean(id));

  const [profilesRes, partyCharsRes] = await Promise.all([
    memberUserIds.length > 0
      ? supabase
          .from("profiles")
          .select("id, display_name, username")
          .in("id", memberUserIds)
      : Promise.resolve({ data: [] as Pick<ProfileRow, "id" | "display_name" | "username">[] }),
    memberCharIds.length > 0
      ? supabase
          .from("characters")
          .select(
            "id, name, level, class_name, class_slug, species_name, species_slug, portrait_path, appearance_config, hit_points_current, hit_points_max, armor_class, status",
          )
          .in("id", memberCharIds)
      : Promise.resolve({ data: [] as PartyMemberSummary["character"][] }),
  ]);

  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const charMap = new Map(
    (partyCharsRes.data ?? [])
      .filter((c): c is NonNullable<PartyMemberSummary["character"]> => c !== null)
      .map((c) => [c.id, c]),
  );

  // Also map characters assigned to the campaign via characters.campaign_id if member hasn't explicitly linked character_id yet
  const { data: campaignLinkedChars } = await supabase
    .from("characters")
    .select(
      "id, owner_id, name, level, class_name, class_slug, species_name, species_slug, portrait_path, appearance_config, hit_points_current, hit_points_max, armor_class, status",
    )
    .eq("campaign_id", activeId);

  const fallbackCharByOwner = new Map(
    (campaignLinkedChars ?? []).map((c) => [c.owner_id, c]),
  );

  const partyMembers: PartyMemberSummary[] = members.map((m) => {
    const prof = profileMap.get(m.user_id);
    const linkedChar = m.character_id ? charMap.get(m.character_id) ?? null : null;
    const fallbackChar = fallbackCharByOwner.get(m.user_id) ?? null;
    return {
      userId: m.user_id,
      role: m.role,
      availability: m.availability,
      joinedAt: m.joined_at,
      displayName: prof?.display_name ?? "Adventurer",
      username: prof?.username ?? null,
      character: linkedChar ?? fallbackChar,
    };
  });

  const campaignActivity: ActivityItem[] = (campActivityRes.data ?? []).map((item) => ({
    ...item,
    actorName: item.actor_id
      ? profileMap.get(item.actor_id)?.display_name ?? "Party Member"
      : "System",
  }));

  return {
    shell,
    myCharactersFull: myCharactersFull ?? [],
    partyMembers,
    upcomingSession: upcomingRes.data ?? null,
    recentJournalSessions: journalRes.data ?? [],
    campaignActivity,
  };
}
