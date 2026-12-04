import type { Metadata } from "next";
import { requireAppShellData } from "@/lib/data/app-data";
import { CampaignsClient } from "./campaigns-client";

export const metadata: Metadata = {
  title: "Campaigns",
};

export default async function CampaignsPage() {
  const shell = await requireAppShellData();
  return (
    <CampaignsClient
      campaigns={shell.campaigns}
      activeCampaignId={shell.activeCampaign?.id ?? null}
    />
  );
}
