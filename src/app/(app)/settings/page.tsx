import type { Metadata } from "next";
import { requireAppShellData } from "@/lib/data/app-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { SettingsForm } from "./settings-form";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";

export const metadata: Metadata = {
  title: "Pengaturan",
};

export default async function SettingsPage() {
  const shell = await requireAppShellData();
  const supabase = await createServerSupabaseClient();
  const { data: sources } = await supabase
    .from("content_sources")
    .select("*")
    .order("is_official", { ascending: false });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-gold uppercase">
          Akun &amp; Lisensi
        </p>
        <div className="flex items-center gap-2">
          <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
            Pengaturan
          </h1>
          <PageHelpTooltip pageKey="settings" />
        </div>
        <p className="text-sm text-ink-secondary">
          Kelola profil petualang, aturan default, dan tinjau lisensi konten SRD.
        </p>
      </div>

      <SettingsForm
        profile={shell.profile}
        email={shell.email}
        sources={sources ?? []}
      />
    </div>
  );
}
