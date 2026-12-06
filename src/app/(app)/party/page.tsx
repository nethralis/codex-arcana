import type { Metadata } from "next";
import { getDashboardData } from "@/lib/data/app-data";
import { PartyClient } from "./party-client";

export const metadata: Metadata = {
  title: "Party",
};

export default async function PartyPage() {
  const data = await getDashboardData();
  return (
    <PartyClient
      activeCampaign={data.shell.activeCampaign}
      currentUserId={data.shell.userId}
      members={data.partyMembers}
      skillCheckRequests={data.shell.skillCheckRequests}
      factionReputations={data.shell.campaignLiveExtras.factionReputations ?? []}
    />
  );
}
