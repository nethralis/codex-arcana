import type { Metadata } from "next";
import { requireAppShellData } from "@/lib/data/app-data";
import { DiceHallClient } from "./dice-hall-client";

export const metadata: Metadata = {
  title: "Dice Hall",
};

export default async function DicePage() {
  const shell = await requireAppShellData();
  return (
    <DiceHallClient
      initialRolls={shell.recentRolls}
      activeCampaignId={shell.activeCampaign?.id ?? null}
      activeCampaignName={shell.activeCampaign?.name ?? null}
    />
  );
}
