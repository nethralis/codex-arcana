"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, ChevronDown, Plus, Search, SlidersHorizontal, Star } from "lucide-react";
import { toast } from "sonner";
import type { SpellbookPageData } from "@/lib/data/character-data";
import type { SpellRow } from "@/types/database";
import {
  addSpellToCharacterAction,
  toggleGlobalSpellFavoriteAction,
} from "@/app/(app)/characters/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FantasySelect } from "@/components/ui/fantasy-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n/use-i18n";
import {
  translateCastingTime,
  translateDuration,
  translateRangeText,
  translateSpellDesc,
  translateSpellHigherLevel,
} from "@/lib/i18n/srd-id";
import { ActionTooltip, InfoTip } from "@/components/ui/help-tooltip";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { SpellActionBadge } from "@/components/spells/spell-action-badge";
import { formatSpellQuickSummary } from "@/game/combat/spell-mechanics";
import { formatRangeFeetTooltip, getSpellRangeSquares } from "@/game/rules/grid-units";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import { cn } from "@/lib/utils";

const SCHOOLS = [
  "Abjuration",
  "Conjuration",
  "Divination",
  "Enchantment",
  "Evocation",
  "Illusion",
  "Necromancy",
  "Transmutation",
];

const CASTER_CLASSES = [
  "bard",
  "cleric",
  "druid",
  "paladin",
  "ranger",
  "sorcerer",
  "warlock",
  "wizard",
];

export function SpellbookBrowser({
  data,
  showHeader = false,
}: {
  data: SpellbookPageData;
  showHeader?: boolean;
}) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [isPending, startTransition] = useTransition();

  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [levelFilter, setLevelFilter] = useState("all");
  const [schoolFilter, setSchoolFilter] = useState("all");
  const [castingTimeFilter, setCastingTimeFilter] = useState("all");
  const [concentrationFilter, setConcentrationFilter] = useState("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeFilterCount = [
    classFilter !== "all",
    levelFilter !== "all",
    schoolFilter !== "all",
    castingTimeFilter !== "all",
    concentrationFilter !== "all",
  ].filter(Boolean).length;

  const [targetCharacterId, setTargetCharacterId] = useState<string>(
    data.myCharacters[0]?.id ?? "",
  );
  const [detailSpell, setDetailSpell] = useState<SpellRow | null>(null);

  const favoriteSet = useMemo(
    () => new Set(data.favoriteSpellIds),
    [data.favoriteSpellIds],
  );

  const knownPairSet = useMemo(
    () =>
      new Set(
        data.characterSpellPairs.map((p) => `${p.character_id}:${p.spell_id}`),
      ),
    [data.characterSpellPairs],
  );

  const filteredSpells = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.spells.filter((sp) => {
      if (favoritesOnly && !favoriteSet.has(sp.id)) return false;
      if (classFilter !== "all" && !sp.classes.includes(classFilter)) {
        return false;
      }
      if (levelFilter !== "all" && sp.level !== Number(levelFilter)) {
        return false;
      }
      if (schoolFilter !== "all" && sp.school !== schoolFilter) {
        return false;
      }
      if (
        castingTimeFilter !== "all" &&
        sp.casting_time.toLowerCase() !== castingTimeFilter
      ) {
        return false;
      }
      if (concentrationFilter === "yes" && !sp.concentration) return false;
      if (concentrationFilter === "no" && sp.concentration) return false;

      if (
        q &&
        !sp.name.toLowerCase().includes(q) &&
        !sp.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    data.spells,
    query,
    favoritesOnly,
    favoriteSet,
    classFilter,
    levelFilter,
    schoolFilter,
    castingTimeFilter,
    concentrationFilter,
  ]);

  function handleToggleFavorite(spell: SpellRow) {
    const isFav = favoriteSet.has(spell.id);
    startTransition(async () => {
      const res = await toggleGlobalSpellFavoriteAction(spell.id, !isFav);
      if (!res.ok) toast.error(res.error ?? t.spells.toastFavFailed);
      else router.refresh();
    });
  }

  function handleAddToCharacter(spell: SpellRow) {
    if (!targetCharacterId) {
      toast.error(t.spells.toastNeedChar);
      return;
    }
    startTransition(async () => {
      const res = await addSpellToCharacterAction(targetCharacterId, spell.id);
      if (res.ok) {
        toast.success(`${t.spells.toastAddedPrefix} ${spell.name}`);
        router.refresh();
      } else {
        toast.error(res.error ?? t.spells.toastAddFailed);
      }
    });
  }

  return (
    <div className="space-y-5">
      {showHeader && (
        <div>
          <p className="text-xs font-medium tracking-widest text-gold uppercase">
            {t.spells.eyebrow}
          </p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
              {t.spells.title}
            </h1>
            <PageHelpTooltip pageKey="spells" />
          </div>
          <p className="text-sm text-ink-secondary">{t.spells.subtitle}</p>
        </div>
      )}

      {/* Search + Target Character Bar */}
      <div className="panel-stone rounded-md p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-ink-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.spells.searchPlaceholder}
              className="bg-surface border-border pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mobile Filter Collapser */}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="sm:hidden border-border bg-surface text-parchment"
            >
              <SlidersHorizontal className="size-3.5 text-gold" />
              Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform",
                  mobileFiltersOpen && "rotate-180",
                )}
              />
            </Button>

            <ActionTooltip
              title="Spell Favorit"
              content="Tampilkan hanya spell yang sudah kamu tandai bintang agar mudah ditemukan saat bermain."
            >
              <Button
                type="button"
                size="sm"
                variant={favoritesOnly ? "default" : "outline"}
                onClick={() => setFavoritesOnly((v) => !v)}
                className={
                  favoritesOnly
                    ? "bg-gold text-abyss font-semibold hover:bg-gold-bright"
                    : "border-border bg-surface text-parchment"
                }
              >
                <Star className="size-3.5" /> {t.spells.favoritesBtn}
              </Button>
            </ActionTooltip>

            <InfoTip
              title="Istilah Dasar Spell D&D"
              content={
                <ul className="list-disc pl-3.5 space-y-1">
                  <li>
                    <strong className="text-parchment">Cantrip (Lv 0):</strong> Spell dasar yang bisa dipakai berkali-kali tanpa menghabiskan slot spell.
                  </li>
                  <li>
                    <strong className="text-parchment">Konsentrasi:</strong> Hanya boleh menjaga 1 spell konsentrasi sekaligus; bisa buyar jika terkena damage.
                  </li>
                </ul>
              }
            />

            {data.myCharacters.length > 0 && (
              <div className="flex w-full sm:w-auto items-center gap-2 text-xs">
                <span className="text-ink-muted shrink-0">
                  {t.spells.assignToLabel}
                </span>
                <div className="flex-1 sm:w-48">
                  <FantasySelect
                    size="sm"
                    aria-label={t.spells.assignToLabel}
                    value={targetCharacterId}
                    onValueChange={setTargetCharacterId}
                    options={data.myCharacters.map((c) => ({
                      value: c.id,
                      label: `${c.name} (Lv ${c.level})`,
                    }))}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Multi-Faceted Filter Strip (collapsible on mobile, always visible on sm+) */}
        <div
          className={cn(
            "grid-cols-2 gap-2 sm:grid sm:grid-cols-5",
            mobileFiltersOpen ? "grid" : "hidden",
          )}
        >
          <FantasySelect
            size="sm"
            aria-label={t.spells.allClasses}
            value={classFilter}
            onValueChange={setClassFilter}
            options={[
              { value: "all", label: t.spells.allClasses },
              ...CASTER_CLASSES.map((c) => ({
                value: c,
                label: c.charAt(0).toUpperCase() + c.slice(1),
              })),
            ]}
          />

          <FantasySelect
            size="sm"
            aria-label={t.spells.allLevels}
            value={levelFilter}
            onValueChange={setLevelFilter}
            options={[
              { value: "all", label: t.spells.allLevels },
              { value: "0", label: t.spells.cantripOption },
              ...[1, 2, 3, 4, 5].map((lvl) => ({
                value: String(lvl),
                label: `${t.spells.levelPrefix} ${lvl}`,
              })),
            ]}
          />

          <FantasySelect
            size="sm"
            aria-label={t.spells.allSchools}
            value={schoolFilter}
            onValueChange={setSchoolFilter}
            options={[
              { value: "all", label: t.spells.allSchools },
              ...SCHOOLS.map((s) => ({
                value: s,
                label: t.spells.schools[s] ?? s,
              })),
            ]}
          />

          <FantasySelect
            size="sm"
            aria-label={t.spells.anyCastingTime}
            value={castingTimeFilter}
            onValueChange={setCastingTimeFilter}
            options={[
              { value: "all", label: t.spells.anyCastingTime },
              { value: "action", label: t.spells.actionTime },
              { value: "bonus action", label: t.spells.bonusActionTime },
              { value: "reaction", label: t.spells.reactionTime },
            ]}
          />

          <FantasySelect
            size="sm"
            aria-label={t.spells.concentrationAny}
            value={concentrationFilter}
            onValueChange={setConcentrationFilter}
            options={[
              { value: "all", label: t.spells.concentrationAny },
              { value: "yes", label: t.spells.concentrationYes },
              { value: "no", label: t.spells.concentrationNo },
            ]}
          />
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span>
          {t.spells.showingPrefix} {filteredSpells.length}{" "}
          {t.spells.showingSuffix}
        </span>
        <span>{t.spells.sourceLabel}</span>
      </div>

      {/* Spell Grid */}
      {filteredSpells.length === 0 ? (
        <div className="panel-stone rounded-md p-10 text-center space-y-2">
          <BookOpen className="mx-auto size-7 text-gold" />
          <p className="text-sm text-ink-secondary">{t.spells.emptyState}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredSpells.map((sp) => {
            const isFav = favoriteSet.has(sp.id);
            const alreadyKnown = targetCharacterId
              ? knownPairSet.has(`${targetCharacterId}:${sp.id}`)
              : false;
            const schoolLabel = t.spells.schools[sp.school] ?? sp.school;
            return (
              <article
                key={sp.id}
                className="panel-stone rounded-md p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailSpell(sp)}
                      className="text-left font-display text-base font-semibold text-parchment hover:text-gold"
                    >
                      {sp.name}
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge
                        variant="outline"
                        className="border-gold/30 text-[10px] text-gold"
                      >
                        {sp.level === 0 ? (
                          <GlossaryTerm term="cantrip" className="no-underline">
                            {t.spells.cantripBadge}
                          </GlossaryTerm>
                        ) : (
                          `${t.spells.levelPrefix} ${sp.level}`
                        )}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(sp)}
                        aria-label={t.spells.favoritesBtn}
                        className={cn(
                          "rounded p-1",
                          isFav
                            ? "text-gold"
                            : "text-ink-muted hover:text-parchment",
                        )}
                      >
                        <Star
                          className="size-4"
                          fill={isFav ? "currentColor" : "none"}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <SpellActionBadge
                      castingTime={sp.casting_time}
                      spellName={sp.name}
                    />
                    {(() => {
                      const rangeSpec = getSpellRangeSquares(sp.range_text);
                      const rangeSq =
                        rangeSpec.maxSq === 0 ? "Self" : `${rangeSpec.maxSq} sq`;
                      const qSum = formatSpellQuickSummary(
                        {
                          name: sp.name,
                          slug: sp.slug,
                          level: sp.level,
                          castingTime: sp.casting_time,
                          rangeText: sp.range_text,
                          description: sp.description,
                        },
                        { rangeSqLabel: rangeSq },
                      );
                      return (
                        <>
                          <span className="inline-flex items-center rounded-full border border-border/80 bg-abyss px-1.5 py-0.5 font-mono text-[10px] leading-none text-gold-bright">
                            <GlossaryTerm term="sq" className="no-underline">
                              <span title={formatRangeFeetTooltip(sp.range_text, locale)}>
                                📏 {rangeSq}
                              </span>
                            </GlossaryTerm>
                          </span>
                          <span className="text-[11px] font-medium text-gold/90 truncate">
                            {qSum.effectLabel}
                          </span>
                        </>
                      );
                    })()}
                  </div>

                  <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-1 gap-y-0.5">
                    <GlossaryTerm term={sp.school.toLowerCase()}>
                      {schoolLabel}
                    </GlossaryTerm>
                    <span>· {translateRangeText(sp.range_text, locale)} ·</span>
                    {sp.concentration && (
                      <GlossaryTerm term="concentration">
                        {t.spells.concentrationPrefix.replace(/,\s*$/, "")}
                      </GlossaryTerm>
                    )}
                    {sp.concentration && <span>,</span>}
                    <span>{translateDuration(sp.duration, locale)}</span>
                    {sp.ritual && (
                      <>
                        <span>·</span>
                        <GlossaryTerm term="ritual">Ritual</GlossaryTerm>
                      </>
                    )}
                    {sp.components && (
                      <>
                        <span>·</span>
                        <GlossaryTerm term="vsm">{sp.components}</GlossaryTerm>
                      </>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setDetailSpell(sp)}
                    className="line-clamp-2 text-left text-xs text-ink-secondary hover:text-parchment transition-colors"
                  >
                    {translateSpellDesc(sp.slug, sp.description, locale)}
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                  <span className="truncate text-[11px] capitalize text-ink-muted">
                    {sp.classes.join(", ")}
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDetailSpell(sp)}
                      className="text-gold hover:underline"
                    >
                      {t.spells.detailsBtn}
                    </button>
                    {targetCharacterId && (
                      <Button
                        type="button"
                        size="xs"
                        disabled={alreadyKnown || isPending}
                        onClick={() => handleAddToCharacter(sp)}
                        className={
                          alreadyKnown
                            ? "bg-surface text-ink-muted"
                            : "bg-gold text-abyss font-semibold hover:bg-gold-bright"
                        }
                      >
                        {alreadyKnown ? (
                          <>
                            <Check className="size-3" /> {t.spells.knownBtn}
                          </>
                        ) : (
                          <>
                            <Plus className="size-3" /> {t.spells.addBtn}
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Spell Detail Modal */}
      <Dialog
        open={Boolean(detailSpell)}
        onOpenChange={(o) => !o && setDetailSpell(null)}
      >
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-lg">
          {detailSpell && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-xl text-gold-bright">
                  {detailSpell.name}
                </DialogTitle>
                <DialogDescription className="text-ink-secondary flex flex-wrap items-center gap-1">
                  {detailSpell.level === 0 ? (
                    <GlossaryTerm term="cantrip">{t.spells.cantripBadge}</GlossaryTerm>
                  ) : (
                    <span>{`${t.spells.levelPrefix} ${detailSpell.level}`}</span>
                  )}
                  <span>·</span>
                  <GlossaryTerm term={detailSpell.school.toLowerCase()}>
                    {t.spells.schools[detailSpell.school] ?? detailSpell.school}
                  </GlossaryTerm>
                  {detailSpell.ritual && (
                    <>
                      <span>·</span>
                      <GlossaryTerm term="ritual">Ritual</GlossaryTerm>
                    </>
                  )}
                  <span>· {t.monsters.sourcePrefix}: {detailSpell.source_id.toUpperCase()}</span>
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-2 rounded border border-border bg-abyss p-3 text-xs">
                <div>
                  <span className="text-ink-muted">
                    <GlossaryTerm term="casting_time">
                      {t.spells.castingTimeLabel}
                    </GlossaryTerm>
                    :{" "}
                  </span>
                  <span className="text-parchment">
                    {translateCastingTime(detailSpell.casting_time, locale)}
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted">
                    {t.spells.rangeLabel}:{" "}
                  </span>
                  <GlossaryTerm
                    term="sq"
                    description={formatRangeFeetTooltip(detailSpell.range_text, locale)}
                    className="text-parchment"
                  >
                    {translateRangeText(detailSpell.range_text, locale)}
                  </GlossaryTerm>
                </div>
                <div>
                  <span className="text-ink-muted">
                    <GlossaryTerm term="vsm">
                      {t.spells.componentsLabel}
                    </GlossaryTerm>
                    :{" "}
                  </span>
                  <GlossaryTerm term="vsm" className="text-parchment">
                    {detailSpell.components}
                  </GlossaryTerm>
                </div>
                <div>
                  <span className="text-ink-muted">
                    {t.spells.durationLabel}:{" "}
                  </span>
                  <span className="text-parchment">
                    {detailSpell.concentration && (
                      <>
                        <GlossaryTerm term="concentration">Concentration</GlossaryTerm>
                        {", "}
                      </>
                    )}
                    {translateDuration(detailSpell.duration, locale)}
                  </span>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-parchment">
                {translateSpellDesc(
                  detailSpell.slug,
                  detailSpell.description,
                  locale,
                )}
              </p>
              {detailSpell.higher_level && (
                <div className="rounded border border-gold/30 bg-gold/5 p-3 text-xs">
                  <span className="font-semibold text-gold">
                    {t.spells.higherLevelLabel}:{" "}
                  </span>
                  <span className="text-ink-secondary">
                    {translateSpellHigherLevel(
                      detailSpell.slug,
                      detailSpell.higher_level,
                      locale,
                    )}
                  </span>
                </div>
              )}
              <p className="text-xs capitalize text-ink-muted">
                {t.spells.classesLabel}: {detailSpell.classes.join(", ")}
              </p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
