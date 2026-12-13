"use client";

import Link from "next/link";
import { BookOpen, Plus, Printer, ScrollText, Shield, Sparkles } from "lucide-react";
import type { CharacterRow } from "@/types/database";
import type { SpellSlotsMap } from "@/game/character/calculations";
import { formatModifier, proficiencyBonus } from "@/game/rules/core";
import { getNewlyUnlockedSkillsAtLevel } from "@/game/character/class-profiles";
import { getRuleset } from "@/game/rulesets";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { useI18n } from "@/lib/i18n/use-i18n";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";

function summarizeSpellPool(rawSlots: unknown): { remaining: number; max: number } {
  if (!rawSlots || typeof rawSlots !== "object") return { remaining: 0, max: 0 };
  const map = rawSlots as SpellSlotsMap;
  let max = 0;
  let used = 0;
  for (const pool of Object.values(map)) {
    if (pool && typeof pool.max === "number") {
      max += pool.max;
      used += pool.used ?? 0;
    }
  }
  return { remaining: Math.max(0, max - used), max };
}

export function CharactersClient({
  characters,
}: {
  characters: CharacterRow[];
  activeCampaignId?: string | null;
  defaultRulesetId?: string;
}) {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-widest text-gold uppercase">
            {t.characters.eyebrow}
          </p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
              {t.characters.title}
            </h1>
            <PageHelpTooltip pageKey="characters" />
          </div>
          <p className="text-sm text-ink-secondary">
            {t.characters.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            size="sm"
            variant="outline"
            className="border-border bg-surface text-parchment"
          >
            <Link href="/spells">
              <BookOpen className="size-4 text-gold" /> {t.spells.title}
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
          >
            <Link href="/characters/new">
              <Plus className="size-4" /> {t.characters.createBtn}
            </Link>
          </Button>
        </div>
      </div>

      {characters.length === 0 ? (
        <div className="panel-stone rounded-md p-10 text-center space-y-4">
          <ScrollText className="mx-auto size-8 text-gold" />
          <h2 className="font-display text-lg font-semibold text-parchment">
            {t.characters.emptyTitle}
          </h2>
          <p className="mx-auto max-w-md text-sm text-ink-secondary">
            {t.characters.emptySubtitle}
          </p>
          <Button
            asChild
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
          >
            <Link href="/characters/new">
              <Plus className="size-4" /> {t.characters.createBtn}
            </Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {characters.map((char) => {
            const hpPct = Math.max(
              0,
              Math.min(
                100,
                Math.round((char.hit_points_current / char.hit_points_max) * 100),
              ),
            );
            const slots = summarizeSpellPool(char.spell_slots);
            const mpPct =
              slots.max > 0
                ? Math.round((slots.remaining / slots.max) * 100)
                : 100;
            const hdRemaining = Math.max(0, char.level - char.hit_dice_used);
            const newlyUnlockedSkills = getNewlyUnlockedSkillsAtLevel(
              char.class_slug,
              char.level,
            );

            return (
              <article
                key={char.id}
                className="group overflow-hidden rounded-md border-2 border-[#3c4a61]/80 bg-gradient-to-b from-[#181d25] to-[#0c0f14] shadow-lg transition-all hover:-translate-y-0.5 hover:border-gold/80 hover:shadow-[0_12px_32px_-12px_rgba(198,167,107,0.35)] flex flex-col justify-between"
              >
                <Link href={`/characters/${char.id}`} className="block">
                  {/* Tall JRPG Portrait Bust with Centered Nameplate */}
                  <div className="relative overflow-hidden">
                    <CharacterAvatar
                      config={char.appearance_config}
                      portraitUrl={char.portrait_path}
                      speciesSlug={char.species_slug}
                      classSlug={char.class_slug}
                      name={char.name}
                      size="card"
                      className="rounded-none border-0 group-hover:scale-[1.03] transition-transform duration-300"
                    />

                    {newlyUnlockedSkills.length > 0 && (
                      <div className="absolute top-2 left-2 z-10">
                        <Badge
                          title={`Skill baru Lv ${char.level}: ${newlyUnlockedSkills.join(", ")}`}
                          className="inline-flex items-center gap-1 border border-gold-bright/80 bg-gradient-to-r from-[#2c210b]/95 to-[#1c1507]/95 text-[9.5px] font-bold text-gold-bright shadow-[0_0_12px_rgba(245,197,66,0.45)] backdrop-blur-xs"
                        >
                          <Sparkles className="size-3 shrink-0" /> Skill Baru Terbuka!
                        </Badge>
                      </div>
                    )}

                    <div className="absolute top-2 right-2 flex items-center gap-1">
                      <Badge className="bg-black/75 border border-gold/40 font-mono text-[10px] text-gold-bright backdrop-blur-xs">
                        <Shield className="mr-0.5 size-2.5" /> AC {char.armor_class}
                      </Badge>
                    </div>

                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pt-10 pb-2.5 text-center">
                      <h2 className="truncate font-display text-base font-bold text-white drop-shadow group-hover:text-gold-bright">
                        {char.name}
                      </h2>
                      <p className="truncate text-xs font-medium text-[#7cc2ff]">
                        {char.class_name ?? "Petualang"}
                        {char.species_name ? ` · ${char.species_name}` : ""}
                      </p>
                    </div>
                  </div>

                  {/* Classic JRPG Status Bars (Lv, Gold HP, Blue MP/Slots) */}
                  <div className="space-y-2 border-t border-white/10 bg-[#0d1118]/95 px-3 py-3 font-mono text-xs">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#8cb4d8]">
                        Lv <span className="text-white font-bold">{char.level}</span>
                      </span>
                      <span className="text-gold">
                        PB {formatModifier(proficiencyBonus(char.level))} ·{" "}
                        {getRuleset(char.ruleset_id).shortName}
                      </span>
                    </div>

                    {/* Gold/Amber HP Bar */}
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#8cb4d8]">HP</span>
                        <span className="text-white font-semibold tabular-nums">
                          {char.hit_points_current} / {char.hit_points_max}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-xs bg-[#1f2532]">
                        <div
                          className="h-full bg-gradient-to-r from-[#d4821a] to-[#f4c64f] transition-all"
                          style={{ width: `${hpPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Royal-Blue Spell Slots / Hit Dice Bar */}
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#8cb4d8]">
                          {slots.max > 0 ? "SP" : "HD"}
                        </span>
                        <span className="text-white font-semibold tabular-nums">
                          {slots.max > 0
                            ? `${slots.remaining} / ${slots.max}`
                            : `${hdRemaining}/${char.level} d${char.hit_die}`}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-xs bg-[#1f2532]">
                        <div
                          className="h-full bg-gradient-to-r from-[#2755c4] to-[#56a0ff] transition-all"
                          style={{
                            width: `${
                              slots.max > 0
                                ? mpPct
                                : Math.round((hdRemaining / Math.max(1, char.level)) * 100)
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </Link>

                {/* Quick Print / Download Footer Bar */}
                <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#090c10] px-3 py-2 text-[11px]">
                  <Link
                    href={`/characters/${char.id}`}
                    className="font-medium text-ink-secondary hover:text-parchment"
                  >
                    {t.characters.openSheet}
                  </Link>
                  <Link
                    href={`/characters/${char.id}/print`}
                    className="inline-flex items-center gap-1 font-semibold text-gold hover:text-gold-bright"
                  >
                    <Printer className="size-3" /> Unduh / Cetak
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
