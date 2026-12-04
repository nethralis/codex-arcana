import type { Metadata } from "next";
import { getWorldWorkspaceData } from "@/lib/data/world-data";
import { WorldWorkspaceClient } from "./world-workspace-client";

export const metadata: Metadata = {
  title: "World & DM Workspace",
};

export default async function WorldPage() {
  const data = await getWorldWorkspaceData();
  return <WorldWorkspaceClient data={data} />;
}
