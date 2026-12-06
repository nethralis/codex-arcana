import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { checkServerDevAdmin } from "@/lib/auth/dev-admin";
import { getDevStudioWorkspaceData } from "@/lib/data/dev-studio-data";
import { DevStudioClient } from "./dev-studio-client";

export const metadata: Metadata = {
  title: "Dev Studio · Codex Arcana",
};

export const dynamic = "force-dynamic";

export default async function DevStudioPage() {
  const devCheck = await checkServerDevAdmin();
  if (!devCheck.isDev) {
    redirect("/dashboard");
  }

  const data = await getDevStudioWorkspaceData();
  return <DevStudioClient initialData={data} devEmail={devCheck.email} />;
}
