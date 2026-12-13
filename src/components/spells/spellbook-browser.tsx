"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  ChevronDown,
  Loader2,
  Plus,
  Ruler,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { SpellbookPageData } from "@/lib/data/character-data";
import type { SpellRow, SpellSchool } from "@/types/database";
import {
  addSpellToCharacterAction,
  createCustomSpellAction,
  deleteCustomSpellAction,
  toggleGlobalSpellFavoriteAction,
} from "@/app/(app)/characters/actions";
import type { HomebrewSpellEffectKind } from "@/game/spells/homebrew-spell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { FantasySelect } from "@/components/ui/fantasy-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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

  // Create Custom Homebrew Spell modal (DM-only)
  const [createOpen, setCreateOpen] = useState(false);
  const [hbName, setHbName] = useState("");
  const [hbLevel, setHbLevel] = useState<number>(1);
  const [hbSchool, setHbSchool] = useState<SpellSchool>("Evocation");
  const [hbCastingTime, setHbCastingTime] = useState("Action");
  const [hbRange, setHbRange] = useState("60 feet");
  const [hbDuration, setHbDuration] = useState("Instantaneous");
  const [hbComponents, setHbComponents] = useState("V, S");
  const [hbConcentration, setHbConcentration] = useState(false);
  const [hbRitual, setHbRitual] = useState(false);
  const [hbEffectKind, setHbEffectKind] =
    useState<HomebrewSpellEffectKind>("damage");
  const [hbDiceFormula, setHbDiceFormula] = useState("2d6 fire");
  const [hbDescription, setHbDescription] = useState("");
  const [hbHigherLevel, setHbHigherLevel] = useState("");

  function resetHomebrewForm() {
    setHbName("");
    setHbLevel(1);
    setHbSchool("Evocation");
    setHbCastingTime("Action");
    setHbRange("60 feet");
    setHbDuration("Instantaneous");
    setHbComponents("V, S");
    setHbConcentration(false);
    setHbRitual(false);
    setHbEffectKind("damage");
    setHbDiceFormula("2d6 fire");
    setHbDescription("");
    setHbHigherLevel("");
  }

  function handleCreateCustomSpell(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createCustomSpellAction({
        name: hbName,
        level: hbLevel,
        school: hbSchool,
        castingTime: hbCastingTime,
        rangeText: hbRange,
        components: hbComponents,
        duration: hbDuration,
        concentration: hbConcentration,
        ritual: hbRitual,
        effectKind: hbEffectKind,
        diceFormula: hbDiceFormula,
        description: hbDescription,
        higherLevel: hbHigherLevel,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal membuat Spell Kustom.");
        return;
      }
      toast.success(
        `✨ Spell Kustom "${hbName}" tersimpan! Sekarang bisa dipakai Monster/Boss & diberikan ke pemain.`,
      );
      resetHomebrewForm();
      setCreateOpen(false);
      router.refresh();
    });
  }

  function handleDeleteHomebrewSpell(spell: SpellRow) {
    startTransition(async () => {
      const res = await deleteCustomSpellAction(spell.id);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menghapus Spell Kustom.");
        return;
      }
      toast.success(`Spell Kustom "${spell.name}" dihapus.`);
      setDetailSpell(null);
      router.refresh();
    });
  }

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

      {/* Sticky Search + Target Character Bar */}
      <div
        style={{ top: "calc(3.5rem + env(safe-area-inset-top, 0px))" }}
        className="sticky z-20 panel-stone rounded-md border border-border/80 bg-[#0d1017]/95 p-3.5 sm:p-4 space-y-3 shadow-md"
      >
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
                      label: c.isPartyCharacter
                        ? `${c.name} (Lv ${c.level} · Party)`
                        : `${c.name} (Lv ${c.level})`,
                    }))}
                  />
                </div>
              </div>
            )}

            {data.isDm && (
              <ActionTooltip
                title="Buat Spell Homebrew"
                content="Buat Spell kustom milikmu sendiri untuk Spellbook, Monster/Boss, atau hadiah ke pemain."
              >
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    resetHomebrewForm();
                    setCreateOpen(true);
                  }}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  <Plus className="size-4" /> Spell Kustom
                </Button>
              </ActionTooltip>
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
              ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => ({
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
                      {sp.source_id === "homebrew" && (
                        <Badge
                          variant="outline"
                          className="border-fuchsia-400/50 bg-fuchsia-500/15 text-[10px] font-semibold text-fuchsia-200"
                        >
                          <Sparkles className="mr-0.5 size-2.5" /> Homebrew
                        </Badge>
                      )}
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
                              <span
                                title={formatRangeFeetTooltip(sp.range_text, locale)}
                                className="inline-flex items-center gap-1"
                              >
                                <Ruler className="size-3 shrink-0 text-gold" /> {rangeSq}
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
              {data.isDm && detailSpell.source_id === "homebrew" && (
                <DialogFooter className="border-t border-border pt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleDeleteHomebrewSpell(detailSpell)}
                    className="border-crimson-rpg/50 bg-crimson-rpg/10 text-crimson-soft hover:bg-crimson-rpg/25"
                  >
                    <Trash2 className="size-3.5" /> Hapus Spell Kustom
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create Custom Homebrew Spell Modal (DM-only) */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-gold-bright flex items-center gap-2">
              <Sparkles className="size-4 text-gold" /> Buat Spell Kustom (Homebrew)
            </DialogTitle>
            <DialogDescription className="text-ink-secondary">
              Spell buatan DM otomatis muncul di Spellbook, dapat dipasang pada Monster/Boss, dan dapat diberikan ke karakter pemain.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCustomSpell} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2 space-y-1">
                <Label className="text-xs text-parchment">Nama Spell</Label>
                <Input
                  required
                  value={hbName}
                  onChange={(e) => setHbName(e.target.value)}
                  placeholder="cth. Tombak Petir Kuno"
                  className="bg-surface border-border"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-parchment">Level Spell</Label>
                <FantasySelect
                  size="sm"
                  value={String(hbLevel)}
                  onValueChange={(v) => setHbLevel(Number(v))}
                  options={[
                    { value: "0", label: "Cantrip (Lv 0)" },
                    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => ({
                      value: String(lvl),
                      label: `Level ${lvl}`,
                    })),
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs text-parchment">
                  Aliran Sihir (School of Magic)
                </Label>
                <FantasySelect
                  size="sm"
                  value={hbSchool}
                  onValueChange={(v) => setHbSchool(v as SpellSchool)}
                  options={SCHOOLS.map((s) => ({
                    value: s,
                    label: t.spells.schools[s] ?? s,
                  }))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-parchment">
                  Waktu Rapal (Casting Time)
                </Label>
                <FantasySelect
                  size="sm"
                  value={hbCastingTime}
                  onValueChange={setHbCastingTime}
                  options={[
                    { value: "Action", label: "1 Action" },
                    { value: "Bonus Action", label: "1 Bonus Action" },
                    { value: "Reaction", label: "1 Reaction" },
                    { value: "1 Minute", label: "1 Minute" },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs text-parchment">Jarak (Range)</Label>
                <Input
                  required
                  value={hbRange}
                  onChange={(e) => setHbRange(e.target.value)}
                  placeholder="Self / Touch / 60 feet"
                  className="bg-surface border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-parchment">Durasi</Label>
                <Input
                  required
                  value={hbDuration}
                  onChange={(e) => setHbDuration(e.target.value)}
                  placeholder="Instantaneous / 1 minute"
                  className="bg-surface border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-parchment">Komponen</Label>
                <Input
                  required
                  value={hbComponents}
                  onChange={(e) => setHbComponents(e.target.value)}
                  placeholder="V, S, M"
                  className="bg-surface border-border text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-md border border-border bg-abyss/60 px-3 py-2 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hbConcentration}
                  onChange={(e) => setHbConcentration(e.target.checked)}
                  className="size-3.5 accent-amber-400"
                />
                <span className="text-parchment font-medium">Concentration</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hbRitual}
                  onChange={(e) => setHbRitual(e.target.checked)}
                  className="size-3.5 accent-amber-400"
                />
                <span className="text-parchment font-medium">Ritual</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs text-parchment">Tipe Efek</Label>
                <FantasySelect
                  size="sm"
                  value={hbEffectKind}
                  onValueChange={(v) =>
                    setHbEffectKind(v as HomebrewSpellEffectKind)
                  }
                  options={[
                    { value: "damage", label: "Damage (Serangan)" },
                    { value: "heal", label: "Heal (Pemulihan HP)" },
                    { value: "utility", label: "Buff / Utilitas" },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-parchment">
                  Dadu Damage / Heal (opsional)
                </Label>
                <Input
                  value={hbDiceFormula}
                  onChange={(e) => setHbDiceFormula(e.target.value)}
                  placeholder={
                    hbEffectKind === "heal"
                      ? "cth. 2d8 + 3"
                      : "cth. 2d6 lightning / 3d8 fire"
                  }
                  className="bg-surface border-border font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-parchment">Deskripsi Efek</Label>
              <Textarea
                required
                rows={3}
                value={hbDescription}
                onChange={(e) => setHbDescription(e.target.value)}
                placeholder="Jelaskan cara kerja Spell, efek tambahan, atau syarat lemparan..."
                className="bg-surface border-border text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-parchment">
                Pada Level Lebih Tinggi (opsional)
              </Label>
              <Input
                value={hbHigherLevel}
                onChange={(e) => setHbHigherLevel(e.target.value)}
                placeholder="cth. +1d6 damage untuk setiap slot di atas Level 1."
                className="bg-surface border-border text-xs"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="border-border bg-surface text-parchment"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Menyimpan...
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" /> Simpan Spell Kustom
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
