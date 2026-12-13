"use client";

import { useMemo, useState } from "react";
import {
  Backpack,
  BookOpen,
  Coins,
  Crosshair,
  Layers,
  Ruler,
  Scale,
  Search,
  Shield,
  Skull,
  Sparkles,
  Sword,
  Swords,
} from "lucide-react";
import type { SpellbookPageData } from "@/lib/data/character-data";
import type { MonsterCompendiumData } from "@/lib/data/combat-data";
import type { ContentSourceRow, ItemRow } from "@/types/database";
import { ABILITY_NAMES, getRuleset, type RulesetId } from "@/game/rulesets";
import { proficiencyBonus } from "@/game/rules/core";
import {
  SRD_ARMOR_CATALOG,
  SRD_WEAPONS_CATALOG,
} from "@/game/items/srd-equipment-catalog";
import { SpellbookBrowser } from "@/components/spells/spellbook-browser";
import { MonsterCompendium } from "@/components/monsters/monster-compendium";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useI18n } from "@/lib/i18n/use-i18n";
import { translateItemDesc } from "@/lib/i18n/srd-id";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import { cn } from "@/lib/utils";

interface CompendiumClientProps {
  rulesetId: RulesetId;
  spellbookData: SpellbookPageData;
  monsterData: MonsterCompendiumData | null;
  canViewMonsters?: boolean;
  items: ItemRow[];
  sources: ContentSourceRow[];
}

export function CompendiumClient({
  rulesetId,
  spellbookData,
  monsterData,
  canViewMonsters = false,
  items,
  sources,
}: CompendiumClientProps) {
  const { locale, t } = useI18n();
  const activeRuleset = getRuleset(rulesetId);
  const [handbookQuery, setHandbookQuery] = useState("");
  const [handbookFilter, setHandbookFilter] = useState<
    "all" | "melee" | "ranged" | "armor"
  >("all");

  const filteredWeapons = useMemo(() => {
    if (handbookFilter === "armor") return [];
    const q = handbookQuery.trim().toLowerCase();
    return SRD_WEAPONS_CATALOG.filter((w) => {
      if (handbookFilter === "melee" && w.isRanged) return false;
      if (handbookFilter === "ranged" && !w.isRanged) return false;
      if (
        q &&
        !w.name.toLowerCase().includes(q) &&
        !w.category.toLowerCase().includes(q) &&
        !w.damageType.toLowerCase().includes(q) &&
        !w.properties.some((p) => p.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [handbookQuery, handbookFilter]);

  const filteredArmors = useMemo(() => {
    if (handbookFilter === "melee" || handbookFilter === "ranged") return [];
    const q = handbookQuery.trim().toLowerCase();
    return SRD_ARMOR_CATALOG.filter((a) => {
      if (
        q &&
        !a.name.toLowerCase().includes(q) &&
        !a.category.toLowerCase().includes(q) &&
        !a.acFormula.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [handbookQuery, handbookFilter]);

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
          <TabsTrigger value="spells" className="shrink-0 inline-flex items-center gap-1.5 text-xs">
            <Sparkles className="size-3.5 shrink-0 text-gold" />
            {t.compendium.spellsTab} ({spellbookData.spells.length})
          </TabsTrigger>
          {canViewMonsters && monsterData && (
            <TabsTrigger value="monsters" className="shrink-0 inline-flex items-center gap-1.5 text-xs">
              <Skull className="size-3.5 shrink-0 text-gold" />
              {t.compendium.monstersTab} ({monsterData.monsters.length})
            </TabsTrigger>
          )}
          <TabsTrigger value="equipment" className="shrink-0 inline-flex items-center gap-1.5 text-xs">
            <Backpack className="size-3.5 shrink-0 text-gold" />
            {t.compendium.equipmentTab} ({items.length})
          </TabsTrigger>
          <TabsTrigger value="handbook" className="shrink-0 inline-flex items-center gap-1.5 text-xs">
            <Swords className="size-3.5 shrink-0 text-gold" />
            Senjata &amp; Zirah ({SRD_WEAPONS_CATALOG.length + SRD_ARMOR_CATALOG.length})
          </TabsTrigger>
          <TabsTrigger value="rules" className="shrink-0 inline-flex items-center gap-1.5 text-xs">
            <BookOpen className="size-3.5 shrink-0 text-gold" />
            {t.compendium.rulesTab}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="spells">
          <SpellbookBrowser data={spellbookData} />
        </TabsContent>

        {canViewMonsters && monsterData && (
          <TabsContent value="monsters">
            <MonsterCompendium data={monsterData} />
          </TabsContent>
        )}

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

        <TabsContent value="handbook" className="space-y-4">
          <div className="panel-stone rounded-md p-4 space-y-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-ink-muted" />
                <Input
                  value={handbookQuery}
                  onChange={(e) => setHandbookQuery(e.target.value)}
                  placeholder="Cari senjata atau zirah SRD (cth. Longbow, Finesse, Plate, Reach)…"
                  className="bg-surface border-border pl-9 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", "Semua", Layers],
                    ["melee", "Melee", Sword],
                    ["ranged", "Ranged", Crosshair],
                    ["armor", "Zirah & Perisai", Shield],
                  ] as const
                ).map(([k, lbl, FilterIcon]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setHandbookFilter(k)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                      handbookFilter === k
                        ? "border-gold bg-gold text-abyss"
                        : "border-border bg-abyss text-ink-secondary hover:text-parchment",
                    )}
                  >
                    <FilterIcon className="size-3.5 shrink-0" />
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredWeapons.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-gold-bright flex items-center gap-2">
                <Swords className="size-4 text-gold" /> Senjata SRD ({filteredWeapons.length})
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredWeapons.map((w) => (
                  <div
                    key={w.id}
                    className="panel-stone rounded-md p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-parchment">
                        {w.isRanged ? (
                          <Crosshair className="size-3.5 shrink-0 text-sky-300" />
                        ) : (
                          <Sword className="size-3.5 shrink-0 text-gold" />
                        )}
                        {w.name}
                      </span>
                      <Badge
                        variant="outline"
                        className="border-gold/35 bg-abyss text-[9.5px] text-gold shrink-0"
                      >
                        {w.category}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                      <span className="rounded bg-crimson-rpg/20 border border-crimson-soft/40 px-1.5 py-0.5 font-bold text-parchment">
                        {w.damageDice} {w.damageType}
                      </span>
                      <GlossaryTerm term="sq" className="no-underline">
                        <span className="inline-flex items-center gap-1 rounded bg-sky-500/15 border border-sky-400/40 px-1.5 py-0.5 text-sky-200 font-bold">
                          <Ruler className="size-3 shrink-0" /> {w.rangeSq} sq
                        </span>
                      </GlossaryTerm>
                    </div>
                    {w.properties.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {w.properties.map((prop) => {
                          const propKey = prop
                            .toLowerCase()
                            .replace(/\s*\([^)]*\)/g, "")
                            .trim();
                          return (
                            <span
                              key={prop}
                              className="rounded border border-border bg-abyss px-1.5 py-0.5 text-[10px] text-ink-secondary"
                            >
                              <GlossaryTerm term={propKey}>{prop}</GlossaryTerm>
                            </span>
                          );
                        })}
                      </div>
                    )}
                    <p className="inline-flex items-center gap-2 font-mono text-[10.5px] text-ink-muted pt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Coins className="size-3 shrink-0 text-gold" /> {w.costGp} GP
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Scale className="size-3 shrink-0" /> {w.weightLb} lb
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {filteredArmors.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-gold-bright flex items-center gap-2">
                <Shield className="size-4 text-gold" /> Zirah &amp; Perisai SRD ({filteredArmors.length})
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredArmors.map((a) => (
                  <div
                    key={a.id}
                    className="panel-stone rounded-md p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-parchment">
                        <Shield className="size-3.5 shrink-0 text-gold" /> {a.name}
                      </span>
                      <Badge
                        variant="outline"
                        className="border-gold/35 bg-abyss text-[9.5px] text-gold shrink-0"
                      >
                        {a.category}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs font-bold text-gold-bright">
                      <GlossaryTerm term="ac">AC</GlossaryTerm>: {a.acFormula}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-ink-secondary">
                      {a.strReq && (
                        <span className="rounded border border-amber-400/40 bg-amber-500/10 px-1.5 py-0.5 text-amber-200">
                          Butuh STR {a.strReq}+
                        </span>
                      )}
                      {a.stealthDisadvantage && (
                        <span className="rounded border border-crimson-soft/45 bg-crimson-rpg/15 px-1.5 py-0.5 text-crimson-soft">
                          Stealth Disadvantage
                        </span>
                      )}
                    </div>
                    <p className="inline-flex items-center gap-2 font-mono text-[10.5px] text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <Coins className="size-3 shrink-0 text-gold" /> {a.costGp} GP
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Scale className="size-3 shrink-0" /> {a.weightLb} lb
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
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
