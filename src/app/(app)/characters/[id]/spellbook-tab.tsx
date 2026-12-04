"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Dices,
  Plus,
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
import { formatModifier } from "@/game/rules/core";
import {
  spellAttackBonus,
  spellSaveDc,
  type SpellSlotsMap,
} from "@/game/character/calculations";
import { useUiStore } from "@/stores/ui-store";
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
import { cn } from "@/lib/utils";

export function SpellbookTab({
  character,
  isOwner,
  abilities,
  characterSpells,
  compendiumSpells,
}: {
  character: CharacterRow;
  isOwner: boolean;
  abilities: CharacterAbilitiesRow;
  characterSpells: CharacterSpellWithDetail[];
  compendiumSpells: SpellRow[];
}) {
  const router = useRouter();
  const openDiceDrawer = useUiStore((s) => s.openDiceDrawer);
  const [isPending, startTransition] = useTransition();

  const [learnOpen, setLearnOpen] = useState(false);
  const [learnSearch, setLearnSearch] = useState("");
  const [learnLevel, setLearnLevel] = useState<string>("all");
  const [detailSpell, setDetailSpell] = useState<SpellRow | null>(null);

  const castingAbility = (character.spellcasting_ability ?? "int") as Ability;
  const castingScore = abilities[castingAbility] ?? 10;
  const saveDc = spellSaveDc(castingScore, character.level);
  const atkBonus = spellAttackBonus(castingScore, character.level);

  const slots = (character.spell_slots ?? {}) as unknown as SpellSlotsMap;
  const slotLevels = Object.keys(slots).sort((a, b) => Number(a) - Number(b));

  const learnedIds = useMemo(
    () => new Set(characterSpells.map((cs) => cs.spell_id)),
    [characterSpells],
  );

  const filteredCompendium = useMemo(() => {
    const q = learnSearch.trim().toLowerCase();
    return compendiumSpells.filter((sp) => {
      if (learnLevel !== "all" && sp.level !== Number(learnLevel)) return false;
      if (
        q &&
        !sp.name.toLowerCase().includes(q) &&
        !sp.school.toLowerCase().includes(q) &&
        !sp.classes.some((c) => c.includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [compendiumSpells, learnSearch, learnLevel]);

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
    startTransition(async () => {
      const res = await addSpellToCharacterAction(character.id, spell.id);
      if (res.ok) {
        toast.success(`Added ${spell.name} to spellbook`);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not add spell");
      }
    });
  }

  function handleRemoveSpell(entry: CharacterSpellWithDetail) {
    startTransition(async () => {
      const res = await removeSpellFromCharacterAction(character.id, entry.id);
      if (res.ok) {
        toast.success(`Removed ${entry.spell.name}`);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not remove spell");
      }
    });
  }

  return (
    <div className="space-y-5">
      {/* Spellcasting Header Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-border bg-abyss/60 p-3.5 text-center">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">
            Spellcasting Ability
          </p>
          <p className="mt-1 font-display text-lg font-semibold text-parchment">
            {character.spellcasting_ability
              ? ABILITY_NAMES[castingAbility]
              : "None / Feat"}
          </p>
        </div>

        <div className="rounded-md border border-border bg-abyss/60 p-3.5 text-center">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">
            Spell Save DC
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
            Spell Attack Bonus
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
              Spell Slots
            </h3>
            <span className="text-xs text-ink-muted">
              Click a circle to expend or restore a slot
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

      {/* Learned Spells Toolbar */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-base font-semibold text-parchment flex items-center gap-2">
          <Sparkles className="size-4 text-gold" /> Character Spells (
          {characterSpells.length})
        </h3>
        {isOwner && (
          <Button
            type="button"
            size="sm"
            onClick={() => setLearnOpen(true)}
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
          >
            <Plus className="size-4" /> Add Spells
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
                <button
                  type="button"
                  onClick={() => setDetailSpell(sp)}
                  className="min-w-0 text-left space-y-0.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-parchment hover:text-gold">
                      {sp.name}
                    </span>
                    <Badge
                      variant="outline"
                      className="border-gold/30 text-[10px] text-gold"
                    >
                      {sp.level === 0 ? "Cantrip" : `Lv ${sp.level}`}
                    </Badge>
                    <span className="text-xs text-ink-muted">{sp.school}</span>
                    {sp.concentration && (
                      <Badge
                        variant="outline"
                        className="border-border text-[10px] text-ink-secondary"
                      >
                        Conc.
                      </Badge>
                    )}
                    {sp.ritual && (
                      <Badge
                        variant="outline"
                        className="border-border text-[10px] text-ink-secondary"
                      >
                        Ritual
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-ink-muted">
                    {sp.casting_time} · {sp.range_text} · {sp.duration}
                  </p>
                </button>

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
                          variant={entry.is_prepared ? "default" : "outline"}
                          onClick={() => handleTogglePrepared(entry)}
                          className={
                            entry.is_prepared
                              ? "bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90"
                              : "border-border bg-surface text-ink-secondary"
                          }
                        >
                          {entry.is_prepared ? "Prepared" : "Unprepared"}
                        </Button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemoveSpell(entry)}
                        aria-label={`Remove ${sp.name}`}
                        className="rounded p-1.5 text-ink-muted hover:text-crimson-soft"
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
                <DialogDescription className="text-ink-secondary">
                  {detailSpell.level === 0
                    ? `${detailSpell.school} cantrip`
                    : `Level ${detailSpell.level} ${detailSpell.school}`}
                  {detailSpell.ritual ? " (ritual)" : ""}
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-2 rounded border border-border bg-abyss p-3 text-xs">
                <div>
                  <span className="text-ink-muted">Casting Time: </span>
                  <span className="text-parchment">{detailSpell.casting_time}</span>
                </div>
                <div>
                  <span className="text-ink-muted">Range: </span>
                  <span className="text-parchment">{detailSpell.range_text}</span>
                </div>
                <div>
                  <span className="text-ink-muted">Components: </span>
                  <span className="text-parchment">{detailSpell.components}</span>
                </div>
                <div>
                  <span className="text-ink-muted">Duration: </span>
                  <span className="text-parchment">
                    {detailSpell.concentration ? "Concentration, " : ""}
                    {detailSpell.duration}
                  </span>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-parchment">
                {detailSpell.description}
              </p>
              {detailSpell.higher_level && (
                <div className="rounded border border-gold/30 bg-gold/5 p-3 text-xs">
                  <span className="font-semibold text-gold">
                    Using a Higher-Level Spell Slot:{" "}
                  </span>
                  <span className="text-ink-secondary">
                    {detailSpell.higher_level}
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
              Add Spells from SRD Spellbook
            </DialogTitle>
            <DialogDescription className="text-ink-secondary">
              Search by name, school, or class and add spells to {character.name}.
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-2">
            <Input
              value={learnSearch}
              onChange={(e) => setLearnSearch(e.target.value)}
              placeholder="Search Fireball, Evocation, wizard…"
              className="bg-surface border-border"
            />
            <div className="w-36 shrink-0">
              <FantasySelect
                aria-label="Filter spell level"
                value={learnLevel}
                onValueChange={setLearnLevel}
                options={[
                  { value: "all", label: "All Levels" },
                  ...[0, 1, 2, 3, 4, 5].map((lvl) => ({
                    value: String(lvl),
                    label: lvl === 0 ? "Cantrip" : `Level ${lvl}`,
                  })),
                ]}
              />
            </div>
          </div>

          <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
            {filteredCompendium.map((sp) => {
              const known = learnedIds.has(sp.id);
              return (
                <div
                  key={sp.id}
                  className="flex items-center justify-between rounded border border-border bg-abyss/70 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-parchment">{sp.name}</p>
                    <p className="text-[11px] text-ink-muted">
                      {sp.level === 0 ? "Cantrip" : `Level ${sp.level}`} ·{" "}
                      {sp.school} · {sp.classes.join(", ")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    disabled={known || isPending}
                    onClick={() => handleLearnSpell(sp)}
                    className={
                      known
                        ? "bg-surface text-ink-muted"
                        : "bg-gold text-abyss font-semibold hover:bg-gold-bright"
                    }
                  >
                    {known ? "Known" : "Learn"}
                  </Button>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
