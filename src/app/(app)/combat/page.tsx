import type { Metadata } from "next";
import { getCombatWorkspaceData } from "@/lib/data/combat-data";
import { CombatTrackerClient } from "./combat-tracker-client";

export const metadata: Metadata = {
  title: "Combat Tracker",
};

export default async function CombatPage() {
  const data = await getCombatWorkspaceData();
  return <CombatTrackerClient data={data} />;
}
