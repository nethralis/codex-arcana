import type { Metadata } from "next";
import { getHomebrewWorkspaceData } from "@/lib/data/homebrew-data";
import { HomebrewWorkshopClient } from "./homebrew-workshop-client";

export const metadata: Metadata = {
  title: "Homebrew Workshop",
};

export default async function HomebrewPage() {
  const data = await getHomebrewWorkspaceData();
  return <HomebrewWorkshopClient data={data} />;
}
