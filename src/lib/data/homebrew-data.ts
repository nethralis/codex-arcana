import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireAppShellData } from "@/lib/data/app-data";

export interface HomebrewItem {
  id: string;
  owner_id: string;
  campaign_id: string | null;
  ruleset_id: string;
  source_id: string;
  category: string;
  name: string;
  summary: string;
  body: string;
  visibility: string;
  tags: string[];
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface HomebrewWorkspaceData {
  userId: string;
  activeCampaignId: string | null;
  campaigns: { id: string; name: string }[];
  items: HomebrewItem[];
}

export async function getHomebrewWorkspaceData(): Promise<HomebrewWorkspaceData> {
  const shell = await requireAppShellData();
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from("homebrew_content")
    .select(
      "id, owner_id, campaign_id, ruleset_id, source_id, category, name, summary, body, visibility, tags, payload, created_at, updated_at",
    )
    .order("updated_at", { ascending: false });

  const items: HomebrewItem[] = (data ?? []).map((row) => ({
    ...row,
    payload:
      row.payload && typeof row.payload === "object" && !Array.isArray(row.payload)
        ? (row.payload as Record<string, unknown>)
        : {},
  }));

  return {
    userId: shell.userId,
    activeCampaignId: shell.activeCampaign?.id ?? null,
    campaigns: shell.campaigns.map((c) => ({ id: c.id, name: c.name })),
    items,
  };
}
