import "server-only";
import { notFound, redirect } from "next/navigation";
import {
  createServerSupabaseClient,
  getCachedServerUser,
} from "@/lib/supabase/server";
import { extractLoadedPackIdFromNotes } from "@/game/adventures/story-parser";
import {
  parseStoredCampaignStory,
  type CustomCampaignStory,
} from "@/game/adventures/custom-story";
import type { VillageShopCatalog } from "@/game/adventures/shops";
import {
  getCampaignSkillCheckRequests,
  type SkillCheckRequestView,
} from "@/lib/data/skill-checks-data";
import type {
  ActivityLogRow,
  CampaignNoteRow,
  CampaignRole,
  CampaignRow,
  CampaignSessionRow,
  CampaignTimelineEventRow,
  CharacterRow,
  MemberAvailability,
} from "@/types/database";

export interface CampaignMemberDetail {
  userId: string;
  role: CampaignRole;
  availability: MemberAvailability;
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
    | "hit_dice_used"
    | "armor_class"
    | "status"
    | "pp"
    | "gp"
    | "ep"
    | "sp"
    | "cp"
  > | null;
}

export interface CampaignStoryProgressRecord {
  lastSceneId: string | null;
  completedObjectives: string[];
  readScenes: string[];
}

export interface RichSessionRecord extends CampaignSessionRow {
  dmPrivateNotes: string | null;
}

export interface CampaignMiniMapLocation {
  id: string;
  name: string;
  location_type: string;
  summary: string;
  map_x: number | null;
  map_y: number | null;
  is_dm_only: boolean;
}

export interface CampaignDetailData {
  userId: string;
  campaign: CampaignRow;
  myRole: CampaignRole;
  isOwner: boolean;
  members: CampaignMemberDetail[];
  myCharacters: Pick<
    CharacterRow,
    "id" | "name" | "level" | "class_name" | "campaign_id"
  >[];
  sessions: RichSessionRecord[];
  notes: (CampaignNoteRow & { authorName: string })[];
  timeline: CampaignTimelineEventRow[];
  activity: (ActivityLogRow & { actorName: string })[];
  /** Strictly DM-only: loaded adventure pack id (null for players or if none loaded). */
  loadedAdventurePackId: string | null;
  /** Strictly DM-only: customizable per-campaign story document stored in public.campaign_stories. */
  customStory: CustomCampaignStory | null;
  /** Member-safe Village/Tavern Shop catalog (from custom story if present). */
  campaignShop: VillageShopCatalog | null;
  /** Strictly DM-only: persisted bookmark & chapter objective checklists keyed by packId. */
  storyProgress: Record<string, CampaignStoryProgressRecord>;
  /** Strictly DM-only: live skill check queue for the DM Story Reader. */
  skillCheckRequests: SkillCheckRequestView[];
  /** Pinned world locations for the floating Mini-Map in the DM Story Reader. */
  worldLocations: CampaignMiniMapLocation[];
  analytics: {
    diceRolls: {
      total: number;
      formula: string;
      is_critical: boolean;
      is_fumble: boolean;
      created_at: string;
    }[];
    quests: { status: string }[];
    worldCounts: {
      locations: number;
      npcs: number;
      factions: number;
      sessions: number;
    };
  };
}

export async function getCampaignDetailData(
  campaignId: string,
): Promise<CampaignDetailData> {
  const [supabase, user] = await Promise.all([
    createServerSupabaseClient(),
    getCachedServerUser(),
  ]);
  if (!user) redirect("/login");

  const { data: campaign } = await supabase
    .from("campaigns")
    .select("*")
    .eq("id", campaignId)
    .maybeSingle();

  if (!campaign) notFound();

  const [membersRes, myCharsRes, sessionsRes, notesRes, timelineRes, activityRes] =
    await Promise.all([
      supabase
        .from("campaign_members")
        .select("user_id, role, availability, character_id, joined_at")
        .eq("campaign_id", campaignId)
        .order("joined_at", { ascending: true }),
      supabase
        .from("characters")
        .select("id, name, level, class_name, campaign_id")
        .eq("owner_id", user.id)
        .order("name"),
      supabase
        .from("campaign_sessions")
        .select("*")
        .eq("campaign_id", campaignId)
        .order("session_number", { ascending: false }),
      supabase
        .from("campaign_notes")
        .select("*")
        .eq("campaign_id", campaignId)
        .order("updated_at", { ascending: false }),
      supabase
        .from("campaign_timeline_events")
        .select("*")
        .eq("campaign_id", campaignId)
        .order("event_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("activity_log")
        .select("*")
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  const rawMembers = membersRes.data ?? [];
  const myMembership = rawMembers.find((m) => m.user_id === user.id);
  if (!myMembership) notFound();

  const isDm = myMembership.role === "dm";

  // Strictly load DM-only session notes only when caller is a DM (also enforced by RLS)
  const dmNotesRes = isDm
    ? await supabase
        .from("session_dm_notes")
        .select("session_id, private_notes")
        .eq("campaign_id", campaignId)
    : { data: [] };

  const dmNoteMap = new Map(
    (dmNotesRes.data ?? []).map((n) => [n.session_id, n.private_notes]),
  );

  const allUserIds = Array.from(
    new Set([
      ...rawMembers.map((m) => m.user_id),
      ...(notesRes.data ?? []).map((n) => n.author_id),
      ...(activityRes.data ?? [])
        .map((a) => a.actor_id)
        .filter((id): id is string => Boolean(id)),
    ]),
  );

  const linkedCharIds = rawMembers
    .map((m) => m.character_id)
    .filter((id): id is string => Boolean(id));

  const [
    profilesRes,
    linkedCharsRes,
    campaignCharsRes,
    diceRollsRes,
    questsRes,
    locationsRes,
    npcsCountRes,
    factionsCountRes,
  ] = await Promise.all([
    allUserIds.length > 0
      ? supabase
          .from("profiles")
          .select("id, display_name, username")
          .in("id", allUserIds)
      : Promise.resolve({ data: [] }),
    linkedCharIds.length > 0
      ? supabase
          .from("characters")
          .select(
            "id, name, level, class_name, class_slug, species_name, species_slug, portrait_path, appearance_config, hit_points_current, hit_points_max, hit_dice_used, armor_class, status, pp, gp, ep, sp, cp",
          )
          .in("id", linkedCharIds)
      : Promise.resolve({ data: [] }),
    supabase
      .from("characters")
      .select(
        "id, owner_id, name, level, class_name, class_slug, species_name, species_slug, portrait_path, appearance_config, hit_points_current, hit_points_max, hit_dice_used, armor_class, status, pp, gp, ep, sp, cp",
      )
      .eq("campaign_id", campaignId),
    supabase
      .from("dice_rolls")
      .select("total, expression, is_critical_hit, is_critical_fail, created_at")
      .eq("campaign_id", campaignId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("quests")
      .select("status")
      .eq("campaign_id", campaignId),
    supabase
      .from("locations")
      .select("id, name, location_type, summary, map_x, map_y, is_dm_only")
      .eq("campaign_id", campaignId)
      .order("name"),
    supabase
      .from("npcs")
      .select("id", { count: "exact", head: true })
      .eq("campaign_id", campaignId),
    supabase
      .from("factions")
      .select("id", { count: "exact", head: true })
      .eq("campaign_id", campaignId),
  ]);

  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const charById = new Map((linkedCharsRes.data ?? []).map((c) => [c.id, c]));
  const fallbackByOwner = new Map(
    (campaignCharsRes.data ?? []).map((c) => [c.owner_id, c]),
  );

  const members: CampaignMemberDetail[] = rawMembers.map((m) => {
    const prof = profileMap.get(m.user_id);
    const char =
      (m.character_id ? charById.get(m.character_id) : null) ??
      fallbackByOwner.get(m.user_id) ??
      null;
    return {
      userId: m.user_id,
      role: m.role,
      availability: m.availability,
      joinedAt: m.joined_at,
      displayName: prof?.display_name ?? "Adventurer",
      username: prof?.username ?? null,
      character: char,
    };
  });

  const sessions: RichSessionRecord[] = (sessionsRes.data ?? []).map((s) => ({
    ...s,
    dmPrivateNotes: isDm ? (dmNoteMap.get(s.id) ?? "") : null,
  }));

  const notes = (notesRes.data ?? []).map((n) => ({
    ...n,
    authorName: profileMap.get(n.author_id)?.display_name ?? "Party Member",
  }));

  const activity = (activityRes.data ?? []).map((a) => ({
    ...a,
    actorName: a.actor_id
      ? profileMap.get(a.actor_id)?.display_name ?? "Party Member"
      : "System",
  }));

  const loadedAdventurePackId = isDm
    ? extractLoadedPackIdFromNotes(notes)
    : null;

  const [skillCheckRequests, storyProgressRes, customStoryRes, shopRpcRes] =
    await Promise.all([
      isDm ? getCampaignSkillCheckRequests(campaignId, true) : Promise.resolve([]),
      isDm
        ? supabase
            .from("campaign_story_progress")
            .select("pack_id, last_scene_id, completed_objectives, read_scenes")
            .eq("campaign_id", campaignId)
        : Promise.resolve({ data: [] }),
      isDm
        ? supabase
            .from("campaign_stories")
            .select("story_data")
            .eq("campaign_id", campaignId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase.rpc("get_campaign_shop", { p_campaign_id: campaignId }),
    ]);

  const customStory = isDm
    ? parseStoredCampaignStory(customStoryRes.data?.story_data)
    : null;
  const campaignShop =
    shopRpcRes.data && typeof shopRpcRes.data === "object"
      ? (shopRpcRes.data as unknown as VillageShopCatalog)
      : null;

  const storyProgress: Record<string, CampaignStoryProgressRecord> = {};
  for (const row of storyProgressRes.data ?? []) {
    storyProgress[row.pack_id] = {
      lastSceneId: row.last_scene_id,
      completedObjectives: Array.isArray(row.completed_objectives)
        ? row.completed_objectives.filter((v): v is string => typeof v === "string")
        : [],
      readScenes: Array.isArray(row.read_scenes)
        ? row.read_scenes.filter((v): v is string => typeof v === "string")
        : [],
    };
  }

  return {
    userId: user.id,
    campaign,
    myRole: myMembership.role,
    isOwner: campaign.owner_id === user.id,
    members,
    myCharacters: myCharsRes.data ?? [],
    sessions,
    notes,
    timeline: timelineRes.data ?? [],
    activity,
    loadedAdventurePackId,
    customStory,
    campaignShop,
    storyProgress,
    skillCheckRequests,
    worldLocations: locationsRes.data ?? [],
    analytics: {
      diceRolls: (diceRollsRes.data ?? []).map((r) => ({
        total: r.total,
        formula: r.expression,
        is_critical: r.is_critical_hit,
        is_fumble: r.is_critical_fail,
        created_at: r.created_at,
      })),
      quests: questsRes.data ?? [],
      worldCounts: {
        locations: (locationsRes.data ?? []).length,
        npcs: npcsCountRes.count ?? 0,
        factions: factionsCountRes.count ?? 0,
        sessions: sessions.length,
      },
    },
  };
}
