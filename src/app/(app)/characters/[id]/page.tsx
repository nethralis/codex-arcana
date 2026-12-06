import type { Metadata } from "next";
import { getFullCharacterSheetData } from "@/lib/data/character-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  clampReputationTier,
  type CampaignFactionReputationSummary,
} from "@/game/world/faction-reputation";
import { CharacterSheetClient } from "./character-sheet-client";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const data = await getFullCharacterSheetData(id);
  return { title: data.character.name };
}

export default async function CharacterSheetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sheetData = await getFullCharacterSheetData(id);

  let factionReputations: CampaignFactionReputationSummary[] = [];
  if (sheetData.character.campaign_id) {
    try {
      const supabase = await createServerSupabaseClient();
      const { data: facRows } = await supabase
        .from("factions")
        .select("id, name, reputation_tier, shop_locked, standing")
        .eq("campaign_id", sheetData.character.campaign_id)
        .eq("is_dm_only", false)
        .order("name", { ascending: true });

      factionReputations = (facRows ?? []).map((f) => ({
        id: f.id,
        name: f.name,
        reputationTier: clampReputationTier(
          (f as { reputation_tier?: number }).reputation_tier,
        ),
        shopLocked: Boolean((f as { shop_locked?: boolean }).shop_locked),
        standing: f.standing,
      }));
    } catch {
      factionReputations = [];
    }
  }

  return (
    <CharacterSheetClient
      sheet={sheetData}
      factionReputations={factionReputations}
    />
  );
}
