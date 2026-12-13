"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Dices,
  Lock,
  Plus,
  Ruler,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { CharacterSpellWithDetail } from "@/lib/data/character-data";
import type {
  CharacterAbilitiesRow,
  CharacterRow,
  SpellRow,
} from "@/types/database";
import {
  addSpellToCharacterAction,
  removeSpellFromCharacterAction,
  toggleCharacterSpellStateAction,
  updateCharacterSpellSlotAction,
} from "../actions";
import { ABILITY_NAMES, type Ability } from "@/game/rulesets";
import { abilityModifier, formatModifier } from "@/game/rules/core";
import {
  spellAttackBonus,
  spellSaveDc,
  type SpellSlotsMap,
} from "@/game/character/calculations";
import {
  computeOfficialSpellLimits,
  evaluateSpellLearnEligibility,
} from "@/game/character/spell-limits";
import { useUiStore } from "@/stores/ui-store";
import { useI18n } from "@/lib/i18n/use-i18n";
import {
  translateCastingTime,
  translateDuration,
  translateRangeText,
  translateSpellDesc,
  translateSpellHigherLevel,
} from "@/lib/i18n/srd-id";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { formatRangeFeetTooltip, getSpellRangeSquares } from "@/game/rules/grid-units";
import { formatSpellQuickSummary } from "@/game/combat/spell-mechanics";
import { SpellActionBadge } from "@/components/spells/spell-action-badge";
import { SpellDetailTooltip } from "@/components/spells/spell-detail-tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function SpellbookTab({
  character,
  isOwner,
  isCampaignDm = false,
  hasActiveCombat = false,
  abilities,
  characterSpells,
  compendiumSpells,
}: {
  character: CharacterRow;
  isOwner: boolean;
  isCampaignDm?: boolean;
  hasActiveCombat?: boolean;
  abilities: CharacterAbilitiesRow;
  characterSpells: CharacterSpellWithDetail[];
  compendiumSpells: SpellRow[];
}) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const openDiceDrawer = useUiStore((s) => s.openDiceDrawer);
  const [isPending, startTransition] = useTransition();

  const [learnOpen, setLearnOpen] = useState(false);
  const [learnSearch, setLearnSearch] = useState("");
  const [learnLevel, setLearnLevel] = useState<string>("all");
  const [showAllHomebrewSpells, setShowAllHomebrewSpells] = useState(false);
  const [detailSpell, setDetailSpell] = useState<SpellRow | null>(null);

  const isNonSpellcaster =
    character.spellcaster_progression === "none" && !character.spellcasting_ability;
  const normalizedClassSlug = (character.class_slug ?? "").toLowerCase().trim();
  const hasClassSpellsInCompendium = useMemo(
    () =>
      Boolean(normalizedClassSlug) &&
      compendiumSpells.some((sp) =>
        sp.classes.some((c) => c.toLowerCase() === normalizedClassSlug),
      ),
    [compendiumSpells, normalizedClassSlug],
  );

  const castingAbility = (character.spellcasting_ability ?? "int") as Ability;
  const castingScore = abilities[castingAbility] ?? 10;
  const castingMod = abilityModifier(castingScore);
  const saveDc = spellSaveDc(castingScore, character.level);
  const atkBonus = spellAttackBonus(castingScore, character.level);

  const slots = useMemo(
    () => (character.spell_slots ?? {}) as unknown as SpellSlotsMap,
    [character.spell_slots],
  );
  const slotLevels = Object.keys(slots).sort((a, b) => Number(a) - Number(b));

  const spellLimits = useMemo(
    () =>
      computeOfficialSpellLimits({
        classSlug: character.class_slug,
        level: character.level,
        castingAbilityMod: castingMod,
        spellSlots: slots,
        spellcasterProgression: character.spellcaster_progression,
      }),
    [
      character.class_slug,
      character.level,
      castingMod,
      slots,
      character.spellcaster_progression,
    ],
  );

  const currentCantripCount = useMemo(
    () => characterSpells.filter((cs) => cs.spell.level === 0).length,
    [characterSpells],
  );
  const currentLeveledCount = useMemo(
    () => characterSpells.filter((cs) => cs.spell.level > 0).length,
    [characterSpells],
  );
  const isLockedByCombat = hasActiveCombat && !isCampaignDm;

  const learnedIds = useMemo(
    () => new Set(characterSpells.map((cs) => cs.spell_id)),
    [characterSpells],
  );

  const filteredCompendium = useMemo(() => {
    const q = learnSearch.trim().toLowerCase();
    return compendiumSpells.filter((sp) => {
      if (
        !showAllHomebrewSpells &&
        hasClassSpellsInCompendium &&
        !sp.classes.some((c) => c.toLowerCase() === normalizedClassSlug)
      ) {
        return false;
      }
      if (learnLevel !== "all" && sp.level !== Number(learnLevel)) return false;
      if (
        q &&
        !sp.name.toLowerCase().includes(q) &&
        !sp.school.toLowerCase().includes(q) &&
        !sp.classes.some((c) => c.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [
    compendiumSpells,
    learnSearch,
    learnLevel,
    showAllHomebrewSpells,
    hasClassSpellsInCompendium,
    normalizedClassSlug,
  ]);

  function handleSlotClick(slotLevel: string, nextUsed: number) {
    if (!isOwner) return;
    startTransition(async () => {
      const res = await updateCharacterSpellSlotAction(
        character.id,
        slotLevel,
        nextUsed,
      );
      if (!res.ok) toast.error(res.error ?? "Failed to update slot");
      else router.refresh();
    });
  }

  function handleTogglePrepared(entry: CharacterSpellWithDetail) {
    if (isLockedByCombat) {
      toast.error("Tidak bisa mengganti spell saat Pertarungan Aktif!");
      return;
    }
    startTransition(async () => {
      const res = await toggleCharacterSpellStateAction(character.id, entry.id, {
        is_prepared: !entry.is_prepared,
      });
      if (!res.ok) toast.error(res.error ?? "Failed to update spell");
      else router.refresh();
    });
  }

  function handleToggleFavorite(entry: CharacterSpellWithDetail) {
    startTransition(async () => {
      const res = await toggleCharacterSpellStateAction(character.id, entry.id, {
        is_favorite: !entry.is_favorite,
      });
      if (!res.ok) toast.error(res.error ?? "Failed to update favorite");
      else router.refresh();
    });
  }

  function handleLearnSpell(spell: SpellRow) {
    const elig = evaluateSpellLearnEligibility({
      spellLevel: spell.level,
      currentCantrips: currentCantripCount,
      currentLeveledSpells: currentLeveledCount,
      limits: spellLimits,
      hasActiveCombat,
      isDm: isCampaignDm,
      allowHomebrew: showAllHomebrewSpells,
    });
    if (!elig.allowed) {
      toast.error(elig.reasonLabel ?? "Spell belum bisa dipelajari.");
      return;
    }
    startTransition(async () => {
      const res = await addSpellToCharacterAction(character.id, spell.id);
      if (res.ok) {
        toast.success(`Spell ${spell.name} ditambahkan ke Spellbook`);
        router.refresh();
      } else {
        toast.error(res.error ?? "Gagal menambahkan spell");
      }
    });
  }

  function handleRemoveSpell(entry: CharacterSpellWithDetail) {
    if (isLockedByCombat) {
      toast.error("Tidak bisa menghapus/mengganti spell saat Pertarungan Aktif!");
      return;
    }
    startTransition(async () => {
      const res = await removeSpellFromCharacterAction(character.id, entry.id);
      if (res.ok) {
        toast.success(`Spell ${entry.spell.name} dihapus`);
        router.refresh();
      } else {
        toast.error(res.error ?? "Gagal menghapus spell");
      }
    });
  }

  return (
    <div className="space-y-5">
      {/* Non-Spellcaster Notice */}
      {isNonSpellcaster && (
        <div className="rounded-md border border-border bg-abyss/75 px-3.5 py-2.5 text-xs text-ink-secondary">
          <strong className="text-gold-bright">
            {character.class_name ?? "Class ini"} bukan Class perapal sihir bawaan.
          </strong>{" "}
          Kamu belum memiliki <GlossaryTerm term="spell_slot">Spell Slot</GlossaryTerm> secara default — spell biasanya baru diperoleh lewat Subkelas Lv 3 (mis. Eldritch Knight / Arcane Trickster), fitur Spesies, atau Feat khusus.
        </div>
      )}

      {/* Cantrip vs Level 1+ Beginner Guide */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-md border border-gold/25 bg-gold/5 px-3.5 py-2 text-xs text-ink-secondary">
        <span>
          <GlossaryTerm term="cantrip" className="font-semibold text-gold-bright">
            Cantrip (Lv 0)
          </GlossaryTerm>
          : gratis &amp; bisa dipakai berkali-kali tanpa batas.
        </span>
        <span>
          <GlossaryTerm term="spell_slot" className="font-semibold text-gold-bright">
            Spell Lv 1+
          </GlossaryTerm>
          : menghabiskan 1 Spell Slot saat dirapal (pulih penuh saat Long Rest).
        </span>
      </div>

      {/* Spellcasting Header Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-border bg-abyss/60 p-3.5 text-center">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">
            Spellcasting Ability
          </p>
          <p className="mt-1 font-display text-lg font-semibold text-parchment">
            {character.spellcasting_ability
              ? ABILITY_NAMES[castingAbility]
              : "Non-Caster / Feat"}
          </p>
        </div>

        <div className="rounded-md border border-border bg-abyss/60 p-3.5 text-center">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">
            <GlossaryTerm term="spell_save_dc">Spell Save DC</GlossaryTerm>
          </p>
          <p className="mt-1 font-mono text-xl font-bold text-gold-bright">
            {saveDc}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            openDiceDrawer(
              atkBonus >= 0 ? `1d20+${atkBonus}` : `1d20${atkBonus}`,
            )
          }
          className="rounded-md border border-gold/30 bg-obsidian p-3.5 text-center transition-colors hover:border-gold"
        >
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">
            <GlossaryTerm term="spell_attack">Spell Attack Bonus</GlossaryTerm>
          </p>
          <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-xl font-bold text-gold">
            <Dices className="size-4" /> {formatModifier(atkBonus)}
          </p>
        </button>
      </div>

      {/* Spell Slot Tracker */}
      {slotLevels.length > 0 && (
        <div className="rounded-md border border-border bg-abyss/60 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-parchment">
              <GlossaryTerm term="spell_slot">Spell Slots</GlossaryTerm>
            </h3>
            <span className="text-xs text-ink-muted">
              Ketuk lingkaran untuk memakai / memulihkan slot
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {slotLevels.map((lvl) => {
              const pool = slots[lvl]!;
              return (
                <div
                  key={lvl}
                  className="rounded border border-border bg-obsidian p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-gold">Level {lvl}</span>
                    <span className="font-mono text-ink-muted">
                      {pool.max - pool.used}/{pool.max}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from({ length: pool.max }).map((_, i) => {
                      const expended = i < pool.used;
                      return (
                        <button
                          key={i}
                          type="button"
                          disabled={!isOwner || isPending}
                          onClick={() =>
                            handleSlotClick(lvl, expended ? i : i + 1)
                          }
                          aria-label={`Level ${lvl} slot ${i + 1}`}
                          className={cn(
                            "size-5 rounded-full border transition-colors",
                            expended
                              ? "border-border bg-abyss"
                              : "border-gold bg-gold shadow-xs",
                          )}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Combat Lock Notice */}
      {isLockedByCombat && (
        <div className="flex items-start gap-2.5 rounded-md border border-crimson-soft/50 bg-crimson-rpg/15 px-3.5 py-2.5 text-xs text-red-100">
          <Lock className="mt-0.5 size-4 shrink-0 text-crimson-soft" />
          <div>
            <p className="font-semibold text-parchment">
              Spellbook Terkunci Selama Pertarungan Aktif
            </p>
            <p className="text-[11px] text-ink-secondary">
              Kamu hanya bisa menambah, mengganti, atau mengubah persiapan spell di luar Pertarungan (Combat).
            </p>
          </div>
        </div>
      )}

      {/* Learned Spells Toolbar + Official 5e Quota Counter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <h3 className="font-display text-base font-semibold text-parchment flex items-center gap-2">
            <Sparkles className="size-4 text-gold" /> Spell Karakter (
            {characterSpells.length})
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            <Badge
              variant="outline"
              className={cn(
                "px-2 py-0.5 text-[10.5px]",
                currentCantripCount >= spellLimits.maxCantrips && spellLimits.maxCantrips > 0
                  ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                  : "border-emerald-rpg/40 bg-emerald-rpg/10 text-emerald-soft",
              )}
            >
              Cantrip: {currentCantripCount}/{spellLimits.maxCantrips}
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                "px-2 py-0.5 text-[10.5px]",
                currentLeveledCount >= spellLimits.maxLeveledSpells && spellLimits.maxLeveledSpells > 0
                  ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                  : "border-gold/40 bg-gold/10 text-gold-bright",
              )}
            >
              Spell: {currentLeveledCount}/{spellLimits.maxLeveledSpells}
            </Badge>
            <Badge
              variant="outline"
              className="border-sky-400/40 bg-sky-500/10 px-2 py-0.5 text-[10.5px] text-sky-200"
            >
              Maks Lv {spellLimits.maxSpellSlotLevel}
            </Badge>
          </div>
        </div>
        {isOwner && (
          <Button
            type="button"
            size="sm"
            disabled={isLockedByCombat}
            onClick={() => setLearnOpen(true)}
            title={
              isLockedByCombat
                ? "Terkunci selama Pertarungan Aktif"
                : "Tambah spell dari SRD Spellbook"
            }
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright disabled:opacity-50"
          >
            {isLockedByCombat ? (
              <Lock className="size-3.5" />
            ) : (
              <Plus className="size-4" />
            )}{" "}
            {isLockedByCombat ? "Terkunci (Combat)" : "Tambah Spell"}
          </Button>
        )}
      </div>

      {characterSpells.length === 0 ? (
        <div className="rounded-md border border-dashed border-border py-8 text-center space-y-2">
          <BookOpen className="mx-auto size-6 text-gold" />
          <p className="text-xs text-ink-secondary">
            No spells recorded on this character yet.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {characterSpells.map((entry) => {
            const sp = entry.spell;
            return (
              <li
                key={entry.id}
                className="flex flex-col gap-2 rounded-md border border-border bg-abyss/60 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 text-left space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <SpellDetailTooltip
                      locale={locale}
                      spell={{
                        slug: sp.slug,
                        name: sp.name,
                        level: sp.level,
                        school: sp.school,
                        castingTime: sp.casting_time,
                        rangeText: sp.range_text,
                        duration: sp.duration,
                        concentration: sp.concentration,
                        ritual: sp.ritual,
                        description: sp.description,
                        higherLevel: sp.higher_level,
                      }}
                      className="text-sm font-semibold text-parchment hover:text-gold"
                    >
                      {sp.name}
                    </SpellDetailTooltip>
                    <button
                      type="button"
                      onClick={() => setDetailSpell(sp)}
                      className="text-[10px] text-gold/80 hover:text-gold-bright hover:underline"
                    >
                      (Detail)
                    </button>
                    <Badge
                      variant="outline"
                      className="border-gold/30 text-[10px] text-gold"
                    >
                      {sp.level === 0 ? (
                        <GlossaryTerm term="cantrip" className="no-underline">
                          Cantrip
                        </GlossaryTerm>
                      ) : (
                        `Lv ${sp.level}`
                      )}
                    </Badge>
                    <GlossaryTerm
                      term={sp.school.toLowerCase()}
                      className="text-xs text-ink-muted"
                    >
                      {sp.school}
                    </GlossaryTerm>
                    {sp.components && (
                      <GlossaryTerm
                        term="vsm"
                        className="font-mono text-[10px] text-ink-muted"
                      >
                        {sp.components}
                      </GlossaryTerm>
                    )}
                    {sp.concentration && (
                      <GlossaryTerm term="concentration" className="no-underline">
                        <Badge
                          variant="outline"
                          className="border-border text-[10px] text-ink-secondary"
                        >
                          Conc.
                        </Badge>
                      </GlossaryTerm>
                    )}
                    {sp.ritual && (
                      <GlossaryTerm term="ritual" className="no-underline">
                        <Badge
                          variant="outline"
                          className="border-border text-[10px] text-ink-secondary"
                        >
                          Ritual
                        </Badge>
                      </GlossaryTerm>
                    )}
                  </div>
                  <p className="text-xs text-ink-muted">
                    {translateCastingTime(sp.casting_time, locale)} ·{" "}
                    {translateRangeText(sp.range_text, locale)} ·{" "}
                    {sp.concentration ? t.spells.concentrationPrefix : ""}
                    {translateDuration(sp.duration, locale)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(entry)}
                        aria-label="Favorite spell"
                        className={cn(
                          "rounded p-1.5",
                          entry.is_favorite
                            ? "text-gold"
                            : "text-ink-muted hover:text-parchment",
                        )}
                      >
                        <Star
                          className="size-4"
                          fill={entry.is_favorite ? "currentColor" : "none"}
                        />
                      </button>

                      {sp.level > 0 && (
                        <Button
                          type="button"
                          size="xs"
                          disabled={isLockedByCombat || isPending}
                          variant={entry.is_prepared ? "default" : "outline"}
                          onClick={() => handleTogglePrepared(entry)}
                          className={
                            entry.is_prepared
                              ? "bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90 disabled:opacity-50"
                              : "border-border bg-surface text-ink-secondary disabled:opacity-50"
                          }
                        >
                          {entry.is_prepared ? "Prepared" : "Unprepared"}
                        </Button>
                      )}

                      <button
                        type="button"
                        disabled={isLockedByCombat || isPending}
                        onClick={() => handleRemoveSpell(entry)}
                        aria-label={`Remove ${sp.name}`}
                        className="rounded p-1.5 text-ink-muted hover:text-crimson-soft disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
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
                    {detailSpell.concentration
                      ? t.spells.concentrationPrefix
                      : ""}
                    {translateDuration(detailSpell.duration, locale)}
                  </span>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-parchment">
                {translateSpellDesc(
                  detailSpell.slug || detailSpell.name,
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
                      detailSpell.slug || detailSpell.name,
                      detailSpell.higher_level,
                      locale,
                    )}
                  </span>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Learn Spells from SRD Modal */}
      <Dialog open={learnOpen} onOpenChange={setLearnOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Tambah Spell dari SRD Spellbook
            </DialogTitle>
            <DialogDescription className="text-ink-secondary space-y-1">
              <span className="block">
                {hasClassSpellsInCompendium && !showAllHomebrewSpells
                  ? `Menampilkan spell khusus class ${character.class_name ?? character.class_slug} (Cantrip gratis · Lv 1+ pakai Spell Slot).`
                  : `Menampilkan semua spell SRD (Mode Homebrew) untuk ${character.name}.`}
              </span>
              <span className="block font-mono text-[11px] text-gold-bright">
                Cantrip: {currentCantripCount}/{spellLimits.maxCantrips} · Spell:{" "}
                {currentLeveledCount}/{spellLimits.maxLeveledSpells} · Maks Lv{" "}
                {spellLimits.maxSpellSlotLevel}
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5">
            <div className="flex gap-2">
              <Input
                value={learnSearch}
                onChange={(e) => setLearnSearch(e.target.value)}
                placeholder="Cari Fireball, Healing Word, Evocation…"
                className="bg-surface border-border"
              />
              <div className="w-36 shrink-0">
                <FantasySelect
                  aria-label="Filter level spell"
                  value={learnLevel}
                  onValueChange={setLearnLevel}
                  options={[
                    { value: "all", label: "Semua Level" },
                    ...[0, 1, 2, 3, 4, 5].map((lvl) => ({
                      value: String(lvl),
                      label: lvl === 0 ? "Cantrip (Gratis)" : `Level ${lvl} (Slot)`,
                    })),
                  ]}
                />
              </div>
            </div>

            {hasClassSpellsInCompendium && isCampaignDm && (
              <div className="flex items-center justify-between gap-2 rounded border border-border/80 bg-abyss/70 px-3 py-1.5 text-xs">
                <span className="text-ink-secondary">
                  Filter Class:{" "}
                  <strong className="text-gold-bright">
                    {showAllHomebrewSpells
                      ? "Semua Class (Homebrew)"
                      : `Khusus ${character.class_name ?? character.class_slug}`}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllHomebrewSpells((prev) => !prev)}
                  className={cn(
                    "rounded border px-2 py-0.5 text-[11px] font-medium transition-colors",
                    showAllHomebrewSpells
                      ? "border-gold bg-gold/20 text-gold-bright"
                      : "border-border bg-surface text-ink-secondary hover:text-parchment",
                  )}
                >
                  {showAllHomebrewSpells
                    ? `Kembali ke ${character.class_name ?? "Class"}`
                    : "Tampilkan Semua (Homebrew)"}
                </button>
              </div>
            )}
          </div>

          <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {filteredCompendium.map((sp) => {
              const known = learnedIds.has(sp.id);
              const elig = evaluateSpellLearnEligibility({
                spellLevel: sp.level,
                currentCantrips: currentCantripCount,
                currentLeveledSpells: currentLeveledCount,
                limits: spellLimits,
                hasActiveCombat,
                isDm: isCampaignDm,
                allowHomebrew: showAllHomebrewSpells,
              });
              const rangeSpec = getSpellRangeSquares(sp.range_text);
              const rangeSqLabel =
                rangeSpec.maxSq === 0 ? "Self" : `${rangeSpec.maxSq} sq`;
              const quickSum = formatSpellQuickSummary(
                {
                  name: sp.name,
                  slug: sp.slug,
                  level: sp.level,
                  castingTime: sp.casting_time,
                  rangeText: sp.range_text,
                  description: sp.description,
                },
                { casterLevel: character.level, rangeSqLabel },
              );
              const disabledBtn = known || !elig.allowed || isPending;
              return (
                <div
                  key={sp.id}
                  className={cn(
                    "flex items-start justify-between gap-2 rounded border border-border bg-abyss/70 px-3 py-2 text-xs",
                    !known && !elig.allowed && "opacity-55",
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <SpellDetailTooltip
                        spell={{
                          slug: sp.slug,
                          name: sp.name,
                          level: sp.level,
                          school: sp.school,
                          castingTime: sp.casting_time,
                          rangeText: sp.range_text,
                          duration: sp.duration,
                          concentration: sp.concentration,
                          ritual: sp.ritual,
                          description: sp.description,
                          higherLevel: sp.higher_level,
                        }}
                        locale={locale}
                        className="font-semibold text-parchment hover:text-gold-bright"
                      >
                        {sp.name}
                      </SpellDetailTooltip>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px]",
                          sp.level === 0
                            ? "border-emerald-rpg/40 text-emerald-soft"
                            : "border-gold/35 text-gold",
                        )}
                      >
                        {sp.level === 0 ? "Cantrip · Gratis" : `Lv ${sp.level} · Slot`}
                      </Badge>
                      <SpellActionBadge
                        castingTime={sp.casting_time}
                        spellName={sp.name}
                      />
                      <span className="inline-flex items-center rounded-full border border-border/80 bg-obsidian px-1.5 py-0.5 font-mono text-[9.5px] leading-none text-gold-bright">
                        <GlossaryTerm term="sq" className="no-underline inline-flex items-center gap-1">
                          <Ruler className="size-3 shrink-0 text-gold" />
                          {rangeSqLabel}
                        </GlossaryTerm>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 text-[11px] text-ink-secondary">
                      <button
                        type="button"
                        onClick={() => setDetailSpell(sp)}
                        className="text-left hover:text-parchment line-clamp-1"
                      >
                        {quickSum.effectLabel}
                      </button>
                      <span className="text-ink-muted">·</span>
                      <GlossaryTerm
                        term={sp.school.toLowerCase()}
                        className="text-ink-muted"
                      >
                        {sp.school}
                      </GlossaryTerm>
                      {sp.concentration && (
                        <>
                          <span className="text-ink-muted">·</span>
                          <GlossaryTerm term="concentration" className="text-sky-300 text-[10px]">
                            Concentration
                          </GlossaryTerm>
                        </>
                      )}
                      {sp.ritual && (
                        <>
                          <span className="text-ink-muted">·</span>
                          <GlossaryTerm term="ritual" className="text-emerald-300 text-[10px]">
                            Ritual
                          </GlossaryTerm>
                        </>
                      )}
                      {sp.components && (
                        <>
                          <span className="text-ink-muted">·</span>
                          <GlossaryTerm term="vsm" className="font-mono text-[10px] text-ink-muted">
                            {sp.components}
                          </GlossaryTerm>
                        </>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    disabled={disabledBtn}
                    onClick={() => handleLearnSpell(sp)}
                    className={
                      known
                        ? "bg-surface text-ink-muted shrink-0"
                        : !elig.allowed
                          ? "bg-surface/80 border border-border text-ink-muted shrink-0 cursor-not-allowed"
                          : "bg-gold text-abyss font-semibold hover:bg-gold-bright shrink-0"
                    }
                  >
                    {known
                      ? "Sudah Ada"
                      : !elig.allowed
                        ? elig.reasonLabel ?? "Terkunci"
                        : "Pelajari"}
                  </Button>
                </div>
              );
            })}
            {filteredCompendium.length === 0 && (
              <p className="py-6 text-center text-xs text-ink-muted">
                Tidak ada spell yang cocok. Coba ubah pencarian atau aktifkan &quot;Tampilkan Semua (Homebrew)&quot;.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
