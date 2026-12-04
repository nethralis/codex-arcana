"use client";

import { useMemo } from "react";
import { Dices, Flame, Skull, Sparkles } from "lucide-react";
import { DiceRollerPanel } from "@/components/dice/dice-roller-panel";
import { useI18n } from "@/lib/i18n/use-i18n";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import type { DiceRollRow } from "@/types/database";

export function DiceHallClient({
  initialRolls,
  activeCampaignId,
  activeCampaignName,
}: {
  initialRolls: DiceRollRow[];
  activeCampaignId: string | null;
  activeCampaignName: string | null;
}) {
  const { t } = useI18n();

  const stats = useMemo(() => {
    const crits = initialRolls.filter((r) => r.is_critical_hit).length;
    const fumbles = initialRolls.filter((r) => r.is_critical_fail).length;
    const d20s = initialRolls
      .map((r) => r.natural_d20)
      .filter((v): v is number => typeof v === "number");
    const avgD20 =
      d20s.length > 0
        ? (d20s.reduce((s, n) => s + n, 0) / d20s.length).toFixed(1)
        : "—";
    return { total: initialRolls.length, crits, fumbles, avgD20 };
  }, [initialRolls]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-widest text-gold uppercase">
            {t.dice.hallEyebrow}
          </p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
              {t.dice.hallTitle}
            </h1>
            <PageHelpTooltip pageKey="dice" />
          </div>
          <p className="text-sm text-ink-secondary">
            {t.dice.hallSubtitle}
            {activeCampaignName ? ` (${activeCampaignName})` : ""}
          </p>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded border border-border bg-obsidian px-3 py-1.5">
            <p className="text-[10px] uppercase text-ink-muted">Lemparan</p>
            <p className="font-mono text-sm font-bold text-parchment inline-flex items-center gap-1">
              <Dices className="size-3 text-gold" /> {stats.total}
            </p>
          </div>
          <div className="rounded border border-border bg-obsidian px-3 py-1.5">
            <p className="text-[10px] uppercase text-ink-muted">Rata d20</p>
            <p className="font-mono text-sm font-bold text-parchment">
              {stats.avgD20}
            </p>
          </div>
          <div className="rounded border border-border bg-obsidian px-3 py-1.5">
            <p className="text-[10px] uppercase text-ink-muted">Kritis</p>
            <p className="font-mono text-sm font-bold text-gold-bright inline-flex items-center gap-1">
              <Flame className="size-3" /> {stats.crits}
            </p>
          </div>
          <div className="rounded border border-border bg-obsidian px-3 py-1.5">
            <p className="text-[10px] uppercase text-ink-muted">Nat 1</p>
            <p className="font-mono text-sm font-bold text-crimson-soft inline-flex items-center gap-1">
              <Skull className="size-3" /> {stats.fumbles}
            </p>
          </div>
        </div>
      </div>

      <section className="panel-parchment-edge rounded-md p-5 sm:p-6">
        <DiceRollerPanel
          initialRolls={initialRolls}
          activeCampaignId={activeCampaignId}
          arena
        />
      </section>

      <section className="panel-stone rounded-md p-4 text-xs text-ink-secondary flex items-start gap-2.5">
        <Sparkles className="size-4 text-gold shrink-0 mt-0.5" />
        <p>
          Notasi yang didukung: <code className="font-mono text-parchment">1d20+5</code>,{" "}
          <code className="font-mono text-parchment">4d6dl1</code> (buang terendah),{" "}
          <code className="font-mono text-parchment">2d20kh1</code> (ambil tertinggi),{" "}
          <code className="font-mono text-parchment">2d20kl1</code> (ambil terendah),{" "}
          <code className="font-mono text-parchment">1d8+1d6+3</code>, dan{" "}
          <code className="font-mono text-parchment">d%</code>. Setiap hasil dihitung lewat CSPRNG di server dan tersimpan di PostgreSQL.
        </p>
      </section>
    </div>
  );
}
