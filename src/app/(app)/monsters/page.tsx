import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Lock, Skull } from "lucide-react";
import { requireAppShellData } from "@/lib/data/app-data";
import { getMonsterCompendiumData } from "@/lib/data/combat-data";
import { MonsterCompendium } from "@/components/monsters/monster-compendium";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Bestiarium Monster",
};

export default async function MonstersPage() {
  const shell = await requireAppShellData();
  const isPlayerInActiveCampaign =
    Boolean(shell.activeCampaign) && shell.activeCampaign?.myRole !== "dm";

  if (isPlayerInActiveCampaign) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <div className="panel-stone rounded-xl border border-gold/40 p-8 text-center space-y-4">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-crimson-soft/50 bg-crimson-rpg/20 text-crimson-soft">
            <Lock className="size-7" />
          </div>
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-gold">
              Akses Terbatas · Khusus DM
            </p>
            <h1 className="font-display text-2xl font-semibold text-parchment">
              Bestiarium Monster hanya dapat diakses oleh Dungeon Master
            </h1>
            <p className="text-sm text-ink-secondary">
              Statistik HP, kelemahan, dan aksi rahasia monster disembunyikan agar
              pengalaman petualangan party tetap seru tanpa spoiler.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Button
              asChild
              size="sm"
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Link href="/dashboard">
                <ArrowLeft className="size-4" /> Kembali ke Dashboard
              </Link>
            </Button>
            {shell.activeCampaign && (
              <Button
                asChild
                size="sm"
                variant="outline"
                className="border-border bg-surface text-parchment"
              >
                <Link href={`/campaigns/${shell.activeCampaign.id}`}>
                  <Skull className="size-4 text-gold" /> Kembali ke Sesi Campaign
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const data = await getMonsterCompendiumData();
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <MonsterCompendium data={data} showHeader />
    </div>
  );
}
