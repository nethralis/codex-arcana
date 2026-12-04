import type { Metadata } from "next";
import { requireAppShellData } from "@/lib/data/app-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CharactersClient } from "./characters-client";

export const metadata: Metadata = {
  title: "Characters",
};

export default async function CharactersPage() {
  const shell = await requireAppShellData();
  const supabase = await createServerSupabaseClient();
  const { data: characters } = await supabase
    .from("characters")
    .select("*")
    .eq("owner_id", shell.userId)
    .order("updated_at", { ascending: false });

  return (
    <CharactersClient
      characters={characters ?? []}
      activeCampaignId={shell.activeCampaign?.id ?? null}
      defaultRulesetId={
        shell.activeCampaign?.ruleset_id ?? shell.profile.preferred_ruleset_id
      }
    />
  );
}
