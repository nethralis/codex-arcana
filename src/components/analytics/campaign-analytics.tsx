"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Dices, Flame, Heart, ScrollText, Skull } from "lucide-react";
import {
  computeDiceAnalytics,
  computePartyHealthSeries,
  computeQuestAnalytics,
  type AnalyticsCharacterInput,
  type AnalyticsDiceRollInput,
  type AnalyticsQuestInput,
} from "@/game/analytics/metrics";
import { useI18n } from "@/lib/i18n/use-i18n";

export interface CampaignAnalyticsProps {
  diceRolls: AnalyticsDiceRollInput[];
  partyCharacters: AnalyticsCharacterInput[];
  quests: AnalyticsQuestInput[];
  worldCounts: {
    locations: number;
    npcs: number;
    factions: number;
    sessions: number;
  };
}

export function CampaignAnalytics({
  diceRolls,
  partyCharacters,
  quests,
  worldCounts,
}: CampaignAnalyticsProps) {
  const { t } = useI18n();
  const dice = computeDiceAnalytics(diceRolls);
  const questStats = computeQuestAnalytics(quests);
  const partyHealth = computePartyHealthSeries(partyCharacters);

  const nonZeroQuests = questStats.breakdown.filter((q) => q.value > 0);

  return (
    <div className="space-y-5">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="panel-stone rounded-md p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ink-muted">
            <Dices className="size-3.5 text-gold" /> {t.analytics.totalRolls}
          </p>
          <p className="mt-1 font-display text-2xl font-semibold text-parchment">
            {dice.totalRolls}
          </p>
          <p className="text-[11px] text-ink-muted">
            {t.analytics.avgPrefix}: {dice.averageTotal}
          </p>
        </div>

        <div className="panel-stone rounded-md p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ink-muted">
            <Flame className="size-3.5 text-amber-400" /> {t.analytics.natural20s}
          </p>
          <p className="mt-1 font-display text-2xl font-semibold text-gold-bright">
            {dice.critCount}
          </p>
          <p className="text-[11px] text-ink-muted">
            {dice.critRatePct}% {t.analytics.critRate}
          </p>
        </div>

        <div className="panel-stone rounded-md p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ink-muted">
            <Skull className="size-3.5 text-crimson-soft" /> {t.analytics.natural1s}
          </p>
          <p className="mt-1 font-display text-2xl font-semibold text-red-300">
            {dice.fumbleCount}
          </p>
          <p className="text-[11px] text-ink-muted">{t.analytics.fumbleTracker}</p>
        </div>

        <div className="panel-stone rounded-md p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ink-muted">
            <ScrollText className="size-3.5 text-emerald-400" /> {t.analytics.questProgress}
          </p>
          <p className="mt-1 font-display text-2xl font-semibold text-emerald-300">
            {questStats.completionRatePct}%
          </p>
          <p className="text-[11px] text-ink-muted">
            {questStats.completed}/{questStats.total} {t.analytics.completedLabel}
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Dice Roll Total Distribution */}
        <div className="panel-stone rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-gold-bright flex items-center gap-2">
              <BarChart3 className="size-4" /> {t.analytics.diceDistributionTitle}
            </h3>
            <span className="text-[11px] text-ink-muted">
              {t.analytics.campaignRollsLabel}
            </span>
          </div>
          {dice.totalRolls === 0 ? (
            <div className="flex h-52 items-center justify-center text-center text-xs text-ink-muted">
              {t.analytics.emptyDiceHint}
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dice.buckets} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#292D34" strokeDasharray="3 3" />
                  <XAxis dataKey="range" stroke="#AAA69D" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#AAA69D" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#14171B",
                      border: "1px solid #C6A76B55",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "#E8E4DC",
                    }}
                  />
                  <Bar dataKey="count" name={t.analytics.totalRolls} fill="#C6A76B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Party Health & Readiness */}
        <div className="panel-stone rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-gold-bright flex items-center gap-2">
              <Heart className="size-4 text-emerald-400" /> {t.analytics.partyHpTitle}
            </h3>
            <span className="text-[11px] text-ink-muted">
              {t.analytics.currentVsMaxHp}
            </span>
          </div>
          {partyHealth.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-center text-xs text-ink-muted">
              {t.analytics.emptyPartyHint}
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={partyHealth} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#292D34" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="#AAA69D" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#AAA69D" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#14171B",
                      border: "1px solid #C6A76B55",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "#E8E4DC",
                    }}
                  />
                  <Bar dataKey="maxHp" name="Max HP" fill="#292D34" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="currentHp" name="HP" fill="#3F7D5C" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Quest Breakdown & World Footprint */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="panel-stone rounded-md p-4 lg:col-span-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-gold-bright">
            {t.analytics.questBreakdownTitle}
          </h3>
          {nonZeroQuests.length === 0 ? (
            <div className="flex h-44 items-center justify-center text-center text-xs text-ink-muted">
              {t.analytics.emptyQuestsHint}
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={nonZeroQuests}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={70}
                    paddingAngle={3}
                  >
                    {nonZeroQuests.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#14171B",
                      border: "1px solid #C6A76B55",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "#E8E4DC",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="panel-stone rounded-md p-4 lg:col-span-7 flex flex-col justify-between space-y-3">
          <h3 className="font-display text-sm font-semibold text-gold-bright">
            {t.analytics.worldFootprintTitle}
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded border border-border bg-abyss/70 p-3 text-center">
              <p className="font-display text-2xl font-bold text-parchment">
                {worldCounts.sessions}
              </p>
              <p className="text-[11px] text-ink-muted uppercase">
                {t.analytics.sessionsLabel}
              </p>
            </div>
            <div className="rounded border border-border bg-abyss/70 p-3 text-center">
              <p className="font-display text-2xl font-bold text-gold-bright">
                {worldCounts.locations}
              </p>
              <p className="text-[11px] text-ink-muted uppercase">
                {t.analytics.locationsLabel}
              </p>
            </div>
            <div className="rounded border border-border bg-abyss/70 p-3 text-center">
              <p className="font-display text-2xl font-bold text-parchment">
                {worldCounts.npcs}
              </p>
              <p className="text-[11px] text-ink-muted uppercase">
                {t.analytics.npcsLabel}
              </p>
            </div>
            <div className="rounded border border-border bg-abyss/70 p-3 text-center">
              <p className="font-display text-2xl font-bold text-parchment">
                {worldCounts.factions}
              </p>
              <p className="text-[11px] text-ink-muted uppercase">
                {t.analytics.factionsLabel}
              </p>
            </div>
          </div>
          <p className="text-xs text-ink-secondary">{t.analytics.rlsFootnote}</p>
        </div>
      </div>
    </div>
  );
}
