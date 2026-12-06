import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireAppShellData } from "@/lib/data/app-data";

export interface WorldLocation {
  id: string;
  campaign_id: string;
  parent_location_id: string | null;
  name: string;
  location_type: string;
  summary: string;
  lore: string;
  map_x: number | null;
  map_y: number | null;
  image_path: string | null;
  is_dm_only: boolean;
  created_at: string;
}

export interface WorldFaction {
  id: string;
  campaign_id: string;
  headquarters_location_id: string | null;
  name: string;
  alignment: string;
  standing: string;
  reputation_tier: number;
  shop_locked: boolean;
  goals: string;
  description: string;
  is_dm_only: boolean;
  created_at: string;
}

export interface WorldNpc {
  id: string;
  campaign_id: string;
  location_id: string | null;
  faction_id: string | null;
  name: string;
  title_role: string;
  species: string;
  alignment: string;
  disposition: string;
  appearance: string;
  personality: string;
  motivation: string;
  portrait_url: string | null;
  is_dm_only: boolean;
  dm_secrets: {
    secrets: string;
    plot_hooks: string;
    statblock_notes: string;
  } | null;
}

export interface WorldQuestObjective {
  id: string;
  quest_id: string;
  title: string;
  is_completed: boolean;
  sort_order: number;
}

export interface WorldQuest {
  id: string;
  campaign_id: string;
  quest_giver_npc_id: string | null;
  location_id: string | null;
  title: string;
  summary: string;
  status: string;
  priority: string;
  reward_summary: string;
  is_dm_only: boolean;
  updated_at: string;
  objectives: WorldQuestObjective[];
}

export interface WorldWorkspaceData {
  userId: string;
  campaignId: string | null;
  campaignName: string | null;
  campaignSetting: string | null;
  worldMapUrl: string | null;
  isDm: boolean;
  locations: WorldLocation[];
  factions: WorldFaction[];
  npcs: WorldNpc[];
  quests: WorldQuest[];
}

export async function getWorldWorkspaceData(): Promise<WorldWorkspaceData> {
  const shell = await requireAppShellData();
  const active = shell.activeCampaign;

  if (!active) {
    return {
      userId: shell.userId,
      campaignId: null,
      campaignName: null,
      campaignSetting: null,
      worldMapUrl: null,
      isDm: false,
      locations: [],
      factions: [],
      npcs: [],
      quests: [],
    };
  }

  const supabase = await createServerSupabaseClient();
  const isDm = active.myRole === "dm";

  const [
    locationsRes,
    factionsRes,
    npcsRes,
    secretsRes,
    questsRes,
    objectivesRes,
  ] = await Promise.all([
    supabase
      .from("locations")
      .select(
        "id, campaign_id, parent_location_id, name, location_type, summary, lore, map_x, map_y, image_path, is_dm_only, created_at",
      )
      .eq("campaign_id", active.id)
      .order("name", { ascending: true }),
    supabase
      .from("factions")
      .select(
        "id, campaign_id, headquarters_location_id, name, alignment, standing, reputation_tier, shop_locked, goals, description, is_dm_only, created_at",
      )
      .eq("campaign_id", active.id)
      .order("name", { ascending: true }),
    supabase
      .from("npcs")
      .select(
        "id, campaign_id, location_id, faction_id, name, title_role, species, alignment, disposition, appearance, personality, motivation, portrait_url, is_dm_only",
      )
      .eq("campaign_id", active.id)
      .order("name", { ascending: true }),
    isDm
      ? supabase
          .from("npc_dm_secrets")
          .select("npc_id, secrets, plot_hooks, statblock_notes")
          .eq("campaign_id", active.id)
      : Promise.resolve({ data: [] as { npc_id: string; secrets: string; plot_hooks: string; statblock_notes: string }[] }),
    supabase
      .from("quests")
      .select(
        "id, campaign_id, quest_giver_npc_id, location_id, title, summary, status, priority, reward_summary, is_dm_only, updated_at",
      )
      .eq("campaign_id", active.id)
      .order("updated_at", { ascending: false }),
    supabase
      .from("quest_objectives")
      .select("id, quest_id, title, is_completed, sort_order")
      .eq("campaign_id", active.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  const secretByNpc = new Map<
    string,
    { secrets: string; plot_hooks: string; statblock_notes: string }
  >();
  for (const s of secretsRes.data ?? []) {
    secretByNpc.set(s.npc_id, {
      secrets: s.secrets,
      plot_hooks: s.plot_hooks,
      statblock_notes: s.statblock_notes,
    });
  }

  const objectivesByQuest = new Map<string, WorldQuestObjective[]>();
  for (const o of objectivesRes.data ?? []) {
    const list = objectivesByQuest.get(o.quest_id) ?? [];
    list.push(o);
    objectivesByQuest.set(o.quest_id, list);
  }

  const locations: WorldLocation[] = (locationsRes.data ?? []).map((l) => ({
    ...l,
    map_x: l.map_x !== null ? Number(l.map_x) : null,
    map_y: l.map_y !== null ? Number(l.map_y) : null,
  }));

  const npcs: WorldNpc[] = (npcsRes.data ?? []).map((n) => ({
    ...n,
    dm_secrets: isDm ? (secretByNpc.get(n.id) ?? null) : null,
  }));

  const quests: WorldQuest[] = (questsRes.data ?? []).map((q) => ({
    ...q,
    objectives: objectivesByQuest.get(q.id) ?? [],
  }));

  return {
    userId: shell.userId,
    campaignId: active.id,
    campaignName: active.name,
    campaignSetting: active.setting,
    worldMapUrl:
      "world_map_path" in active && typeof active.world_map_path === "string"
        ? active.world_map_path
        : null,
    isDm,
    locations,
    factions: factionsRes.data ?? [],
    npcs,
    quests,
  };
}
