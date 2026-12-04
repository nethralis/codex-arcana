"use client";

import { BookOpen } from "lucide-react";
import type { SpellbookPageData } from "@/lib/data/character-data";
import type { MonsterCompendiumData } from "@/lib/data/combat-data";
import type { ContentSourceRow, ItemRow } from "@/types/database";
import { ABILITY_NAMES, getRuleset, type RulesetId } from "@/game/rulesets";
import { proficiencyBonus } from "@/game/rules/core";
import { SpellbookBrowser } from "@/components/spells/spellbook-browser";
import { MonsterCompendium } from "@/components/monsters/monster-compendium";
import { Badge } from "@/components/ui/badge";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useI18n } from "@/lib/i18n/use-i18n";
import { translateItemDesc } from "@/lib/i18n/srd-id";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";

interface CompendiumClientProps {
  rulesetId: RulesetId;
  spellbookData: SpellbookPageData;
  monsterData: MonsterCompendiumData;
  items: ItemRow[];
  sources: ContentSourceRow[];
}

export function CompendiumClient({
  rulesetId,
  spellbookData,
  monsterData,
  items,
  sources,
}: CompendiumClientProps) {
  const { locale, t } = useI18n();
  const activeRuleset = getRuleset(rulesetId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-gold uppercase">
          {t.compendium.eyebrow}
        </p>
        <div className="flex items-center gap-2">
          <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
            {t.compendium.title} ({activeRuleset.shortName})
          </h1>
          <PageHelpTooltip pageKey="compendium" />
        </div>
        <p className="text-sm text-ink-secondary">
          {t.compendium.subtitlePrefix} {activeRuleset.name}.
        </p>
      </div>

      <Tabs defaultValue="spells" className="space-y-5">
        <TabsList className="flex h-auto w-full flex-nowrap justify-start gap-1 overflow-x-auto no-scrollbar bg-obsidian border border-border p-1">
          <TabsTrigger value="spells" className="shrink-0 text-xs">
            {t.compendium.spellsTab} ({spellbookData.spells.length})
          </TabsTrigger>
          <TabsTrigger value="monsters" className="shrink-0 text-xs">
            {t.compendium.monstersTab} ({monsterData.monsters.length})
          </TabsTrigger>
          <TabsTrigger value="equipment" className="shrink-0 text-xs">
            {t.compendium.equipmentTab} ({items.length})
          </TabsTrigger>
          <TabsTrigger value="rules" className="shrink-0 text-xs">
            {t.compendium.rulesTab}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="spells">
          <SpellbookBrowser data={spellbookData} />
        </TabsContent>

        <TabsContent value="monsters">
          <MonsterCompendium data={monsterData} />
        </TabsContent>

        <TabsContent value="equipment">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="panel-stone rounded-md p-4 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-semibold text-parchment">
                    {item.name}
                  </span>
                  <Badge
                    variant="outline"
                    className="border-gold/30 text-[10px] text-gold"
                  >
                    {t.builder.itemCategories[item.category] ?? item.category}
                  </Badge>
                </div>
                <p className="font-mono text-[11px] text-ink-muted">
                  {item.damage_dice
                    ? `${item.damage_dice} ${item.damage_type ?? ""} · `
                    : ""}
                  {item.armor_class_base ? `AC ${item.armor_class_base} · ` : ""}
                  {Number(item.weight)} lb · {Number(item.cost_gp)} GP
                </p>
                <p className="text-ink-secondary">
                  {translateItemDesc(item.slug, item.description, locale)}
                </p>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="rules" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="panel-stone rounded-md p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-parchment">
                  {t.compendium.coreSkillsTitle} ({activeRuleset.skills.length})
                </h2>
                <Badge
                  variant="outline"
                  className="border-gold/30 text-gold text-[10px]"
                >
                  {activeRuleset.sourceKey.toUpperCase()}
                </Badge>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {activeRuleset.skills.map((skill) => (
                  <div
                    key={skill.key}
                    className="flex items-center justify-between rounded border border-border bg-abyss/60 px-3 py-1.5 text-xs"
                  >
                    <span className="text-parchment font-medium">
                      {skill.name}
                    </span>
                    <span className="font-mono uppercase text-gold">
                      {ABILITY_NAMES[skill.ability].slice(0, 3)}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel-stone rounded-md p-5 space-y-3">
              <h2 className="font-display text-lg font-semibold text-parchment">
                {t.compendium.advancementTitle}
              </h2>
              <div className="max-h-96 overflow-y-auto rounded border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-surface text-ink-muted uppercase">
                    <tr>
                      <th className="px-3 py-2">{t.compendium.levelCol}</th>
                      <th className="px-3 py-2">{t.compendium.xpCol}</th>
                      <th className="px-3 py-2">{t.compendium.profCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-abyss/60 font-mono">
                    {activeRuleset.xpThresholds.map((xp, idx) => {
                      const lvl = idx + 1;
                      return (
                        <tr key={lvl}>
                          <td className="px-3 py-1.5 text-parchment">{lvl}</td>
                          <td className="px-3 py-1.5 text-ink-secondary">
                            {xp.toLocaleString()} XP
                          </td>
                          <td className="px-3 py-1.5 text-gold">
                            +{proficiencyBonus(lvl)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className="panel-stone rounded-md p-5 space-y-3">
            <div className="flex items-center gap-2">
              <BookOpen className="size-4 text-gold" />
              <h2 className="font-display text-base font-semibold text-parchment">
                {t.compendium.sourcesTitle}
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {sources.map((src) => (
                <div
                  key={src.id}
                  className="rounded border border-border bg-abyss/60 p-3.5 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-parchment">
                      {src.name}
                    </span>
                    <span className="font-mono text-[10px] text-gold">
                      {src.license}
                    </span>
                  </div>
                  <p className="text-ink-muted">{src.publisher}</p>
                </div>
              ))}
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
