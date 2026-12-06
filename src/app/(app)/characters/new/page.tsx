import type { Metadata } from "next";
import { requireAppShellData } from "@/lib/data/app-data";
import { getCharacterBuilderCompendium } from "@/lib/data/character-data";
import { getGlobalRacePortraits } from "@/lib/data/dev-studio-data";
import { CharacterWizard } from "./character-wizard";

export const metadata: Metadata = {
  title: "Character Builder",
};

export default async function NewCharacterPage() {
  const shell = await requireAppShellData();
  const rulesetId =
    shell.activeCampaign?.ruleset_id ?? shell.profile.preferred_ruleset_id;
  const [compendium, globalRacePortraits] = await Promise.all([
    getCharacterBuilderCompendium(rulesetId),
    getGlobalRacePortraits(),
  ]);

  return (
    <CharacterWizard
      userId={shell.userId}
      campaigns={shell.campaigns.map((c) => ({ id: c.id, name: c.name }))}
      defaultCampaignId={shell.activeCampaign?.id ?? null}
      compendium={compendium}
      globalRacePortraits={globalRacePortraits}
    />
  );
}
