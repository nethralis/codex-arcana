import type { Metadata } from "next";
import { requireAppShellData } from "@/lib/data/app-data";
import type { RichSessionRecord } from "@/lib/data/campaign-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { JournalClient } from "./journal-client";

export const metadata: Metadata = {
  title: "Journal",
};

export default async function JournalPage() {
  const shell = await requireAppShellData();
  const supabase = await createServerSupabaseClient();

  let sessions: RichSessionRecord[] = [];
  if (shell.activeCampaign) {
    const isDm = shell.activeCampaign.myRole === "dm";
    const [sessRes, dmNotesRes] = await Promise.all([
      supabase
        .from("campaign_sessions")
        .select("*")
        .eq("campaign_id", shell.activeCampaign.id)
        .order("session_number", { ascending: false }),
      isDm
        ? supabase
            .from("session_dm_notes")
            .select("session_id, private_notes")
            .eq("campaign_id", shell.activeCampaign.id)
        : Promise.resolve({ data: [] }),
    ]);

    const dmMap = new Map(
      (dmNotesRes.data ?? []).map((n) => [n.session_id, n.private_notes]),
    );

    sessions = (sessRes.data ?? []).map((s) => ({
      ...s,
      dmPrivateNotes: isDm ? (dmMap.get(s.id) ?? "") : null,
    }));
  }

  return (
    <JournalClient
      activeCampaign={shell.activeCampaign}
      sessions={sessions}
    />
  );
}
