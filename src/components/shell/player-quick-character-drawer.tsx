"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Backpack,
  BookOpen,
  Coins,
  Dices,
  ExternalLink,
  FlaskConical,
  Footprints,
  Heart,
  Loader2,
  PackageOpen,
  PawPrint,
  ScrollText,
  Send,
  Shield,
  Sparkles,
  Swords,
  UserRound,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { codexConfirm } from "@/stores/confirm-dialog-store";
import type {
  PlayerCharacterHudSnapshot,
  PlayerHudSpellItem,
} from "@/lib/data/player-hud-data";
import type { SkillCheckRequestView } from "@/lib/data/skill-checks-data";
import { ABILITIES, getRuleset, type Ability } from "@/game/rulesets";
import {
  abilityModifier,
  formatModifier,
  proficiencyBonus,
} from "@/game/rules/core";
import { isUnpackablePack } from "@/game/items/equipment-packs";
import { isUsableInventoryItem } from "@/game/items/inventory-history";
import { isQuestInventoryItem } from "@/game/items/quest-tag";
import {
  SKILL_SORT_OPTIONS,
  sortSkillItems,
  type SkillSortMode,
} from "@/game/skills/skill-sort";
import {
  castCharacterSpellInCombatAction,
  submitPlayerActionProposalAction,
} from "@/app/(app)/campaigns/live-action-actions";
import {
  toggleEquipInventoryItemAction,
  unpackInventoryPackAction,
} from "@/app/(app)/characters/actions";
import { consumeInventoryItemAction } from "@/app/(app)/combat/actions";
import { useDiceOverlayStore } from "@/stores/dice-overlay-store";
import { scheduleGlobalRouterRefresh } from "@/lib/realtime/refresh-scheduler";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { ItemDetailTooltip } from "@/components/items/item-detail-tooltip";
import { SpellDetailTooltip } from "@/components/spells/spell-detail-tooltip";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { formatSquaresLabel } from "@/game/rules/grid-units";
import { canPlayerCastSpellInCombat } from "@/game/combat/official-rules";
import { useCombatAttackApprovalStore } from "@/stores/combat-attack-approval-store";
import { useI18n } from "@/lib/i18n/use-i18n";
import { translateCastingTime, translateRangeText } from "@/lib/i18n/srd-id";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type DrawerTab = "summary" | "skills" | "spells" | "inventory";

const SKILL_LIST = getRuleset("dnd5e-2024").skills;

const CATEGORY_LABELS: Record<string, string> = {
  weapon: "Senjata",
  armor: "Zirah",
  shield: "Perisai",
  consumable: "Konsumsi & Ramuan",
  gear: "Perlengkapan",
  tool: "Alat & Kit",
  magic: "Item Sihir",
  treasure: "Harta & Artefak",
  custom: "Lainnya",
};

interface PlayerQuickCharacterDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId: string;
  character: PlayerCharacterHudSnapshot;
  hasActiveCombat: boolean;
  isMyActiveCombatTurn?: boolean;
  pendingSkillChecks: SkillCheckRequestView[];
  onTriggerPendingCheck: (req: SkillCheckRequestView) => void;
  onRefreshLive: () => Promise<void>;
}

/**
 * Center-screen Avatar HUD Modal ("Quick Character Sheet") for Players:
 * Tap dark backdrop to close, smooth internal scroll on mobile & desktop,
 * header displays compact Remaining Spell Slots (`✨ Slot: X/Y`),
 * and every D&D term features BG3-style dotted-underline `GlossaryTerm` tooltips.
 */
export function PlayerQuickCharacterDrawer({
  open,
  onOpenChange,
  campaignId,
  character,
  hasActiveCombat,
  isMyActiveCombatTurn = false,
  pendingSkillChecks,
  onTriggerPendingCheck,
  onRefreshLive,
}: PlayerQuickCharacterDrawerProps) {
  const router = useRouter();
  const { locale } = useI18n();
  const requireDmApproval = useCombatAttackApprovalStore(
    (s) => s.requireDmApprovalByCampaign[campaignId] ?? true,
  );
  const [tab, setTab] = useState<DrawerTab>("summary");
  const [skillSort, setSkillSort] = useState<SkillSortMode>("highest");
  const [invFilter, setInvFilter] = useState<"all" | "quest">("all");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const pb = proficiencyBonus(character.level);
  const hpPct =
    character.hpMax > 0
      ? Math.max(
          0,
          Math.min(100, Math.round((character.hpCurrent / character.hpMax) * 100)),
        )
      : 0;

  const skillMap = useMemo(
    () => new Map((character.skills ?? []).map((s) => [s.skillKey, s])),
    [character.skills],
  );

  const sortedSkills = useMemo(() => {
    const computed = SKILL_LIST.map(({ key, name, ability }) => {
      const state = skillMap.get(key);
      const prof = Boolean(state?.proficient);
      const exp = Boolean(state?.expertise);
      const modifier =
        abilityModifier(character.abilities[ability] ?? 10) +
        (exp ? pb * 2 : prof ? pb : 0);
      return { key, name, ability, prof, exp, modifier };
    });
    return sortSkillItems(computed, skillSort);
  }, [skillMap, character.abilities, pb, skillSort]);

  const pendingBySkillKey = useMemo(() => {
    const map = new Map<string, SkillCheckRequestView>();
    for (const req of pendingSkillChecks) {
      if (req.skill_key) map.set(req.skill_key.toLowerCase(), req);
    }
    return map;
  }, [pendingSkillChecks]);

  const slotEntries = useMemo(
    () =>
      Object.entries(character.spellSlots ?? {}).sort(
        ([a], [b]) => Number(a) - Number(b),
      ),
    [character.spellSlots],
  );

  const totalSlotSummary = useMemo(() => {
    let remaining = 0;
    let max = 0;
    for (const [, pool] of slotEntries) {
      max += pool.max;
      remaining += Math.max(0, pool.max - pool.used);
    }
    return { remaining, max };
  }, [slotEntries]);

  const cantrips = useMemo(
    () => (character.spells ?? []).filter((s) => s.level === 0),
    [character.spells],
  );

  const leveledSpells = useMemo(
    () => (character.spells ?? []).filter((s) => s.level > 0),
    [character.spells],
  );

  const questItemCount = useMemo(
    () =>
      (character.inventory ?? []).filter((item) => isQuestInventoryItem(item))
        .length,
    [character.inventory],
  );

  const groupedInventory = useMemo(() => {
    const groups = new Map<string, PlayerCharacterHudSnapshot["inventory"]>();
    for (const item of character.inventory ?? []) {
      if (invFilter === "quest" && !isQuestInventoryItem(item)) continue;
      const cat = item.category || "gear";
      const list = groups.get(cat) ?? [];
      list.push(item);
      groups.set(cat, list);
    }
    return Array.from(groups.entries());
  }, [character.inventory, invFilter]);

  async function handleProposeSkill(skillKey: string, label: string) {
    setBusyKey(`skill:${skillKey}`);
    try {
      const res = await submitPlayerActionProposalAction({
        campaignId,
        characterId: character.id,
        kind: "skill",
        label,
        skillKey,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengajukan skill ke DM.");
        return;
      }
      toast.success(`Ajuan ${label} terkirim ke DM! Tunggu persetujuan DM.`, {
        id: "player-proposal-sent",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleUseOrProposeSpell(sp: PlayerHudSpellItem) {
    const turnCheck = canPlayerCastSpellInCombat({
      hasActiveCombat,
      isMyActiveCombatTurn,
      castingTime: sp.castingTime,
    });
    if (!turnCheck.allowed) {
      toast.info(
        "⏳ Tunggu giliran aktifmu untuk merapal spell ini (kecuali spell Reaction seperti Shield).",
        { id: "combat-spell-turn-lock", duration: 4000 },
      );
      return;
    }

    setBusyKey(`spell:${sp.id}`);
    try {
      // Official DM Approval mode (ON by default): both Quest & Combat propose to DM for 1-click approve!
      // When DM disables approval toggle for fast fights, combat spells cast directly on player's turn.
      if (hasActiveCombat && !requireDmApproval) {
        const res = await castCharacterSpellInCombatAction({
          campaignId,
          characterId: character.id,
          spellName: sp.name,
          spellLevel: sp.level,
        });
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal memakai spell.");
          return;
        }
        toast.success(res.data.summary, { id: "combat-spell-live", duration: 4500 });
        await onRefreshLive();
      } else {
        const res = await submitPlayerActionProposalAction({
          campaignId,
          characterId: character.id,
          kind: sp.level === 0 ? "cantrip" : "spell",
          label: sp.name,
          spellId: sp.spellId,
          spellLevel: sp.level,
        });
        if (!res.ok) {
          toast.error(res.error ?? "Gagal mengajukan spell ke DM.");
          return;
        }
        toast.success(
          `Ajuan memakai ${sp.name} terkirim ke DM! Tunggu persetujuan DM.`,
          { id: "player-proposal-sent", duration: 4500 },
        );
      }
    } finally {
      setBusyKey(null);
    }
  }

  function handleUnpack(inventoryId: string) {
    setBusyKey(`unpack:${inventoryId}`);
    startTransition(async () => {
      try {
        const res = await unpackInventoryPackAction(character.id, inventoryId);
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal membuka paket perlengkapan.");
          return;
        }
        toast.success(
          `${res.data.packLabel} dibuka! ${res.data.addedCount} jenis item masuk ke tas.`,
        );
        await onRefreshLive();
        scheduleGlobalRouterRefresh(() => router.refresh(), 300);
      } finally {
        setBusyKey(null);
      }
    });
  }

  async function handleConsumeQuickItem(item: PlayerCharacterHudSnapshot["inventory"][number]) {
    if (item.quantity <= 0 || busyKey !== null) return;
    const ok = await codexConfirm({
      title: `Pakai 1× ${item.name}?`,
      message: `Jumlah item di tas ${character.name} akan berkurang 1 dan efeknya langsung diterapkan.`,
      confirmLabel: "Ya, Pakai",
      cancelLabel: "Batal",
      variant: "default",
    });
    if (!ok) return;
    setBusyKey(`consume:${item.id}`);
    startTransition(async () => {
      try {
        const res = await consumeInventoryItemAction({
          characterId: character.id,
          inventoryItemId: item.id,
        });
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal memakai item.");
          return;
        }
        const d = res.data;
        if (d.healedAmount > 0) {
          useDiceOverlayStore.getState().triggerRoll({
            id: `avatar-consume-${item.id}-${Date.now()}`,
            title: d.itemName,
            subtitle: character.name,
            naturalD20: Math.min(20, d.healedAmount),
            modifier: 0,
            total: d.healedAmount,
            breakdown: d.rollBreakdown ?? `+${d.healedAmount} HP`,
            outcomeLabel: `PULIH +${d.healedAmount} HP!`,
            outcomeTone: "success",
          });
        }
        toast.success(d.summary, { id: "avatar-consume-ok" });
        await onRefreshLive();
        scheduleGlobalRouterRefresh(() => router.refresh(), 300);
      } finally {
        setBusyKey(null);
      }
    });
  }

  function handleToggleEquipQuickItem(item: PlayerCharacterHudSnapshot["inventory"][number]) {
    const nextEquipped = !item.equipped;
    setBusyKey(`equip:${item.id}`);
    startTransition(async () => {
      try {
        const res = await toggleEquipInventoryItemAction(
          character.id,
          item.id,
          nextEquipped,
        );
        if (!res.ok) {
          toast.error(res.error ?? "Gagal mengubah status equip item.");
          return;
        }
        toast.success(
          nextEquipped
            ? `${item.name} dipasang (Equip) — AC & senjata otomatis disinkronkan.`
            : `${item.name} dilepas (Unequip) — AC & senjata otomatis diperbarui.`,
          { id: "avatar-equip-ok" },
        );
        await onRefreshLive();
        scheduleGlobalRouterRefresh(() => router.refresh(), 300);
      } finally {
        setBusyKey(null);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onTouchMove={(e) => e.stopPropagation()}
        className="w-[95vw] max-w-lg h-[82dvh] max-h-[85dvh] sm:h-[78dvh] sm:max-h-[640px] !overflow-hidden border-gold/50 bg-obsidian !p-0 !gap-0 text-parchment !flex !flex-col shadow-[0_24px_70px_rgba(0,0,0,0.92)]"
      >
        {/* Top Character Header with Compact Remaining Spell Slot Badge */}
        <DialogHeader className="border-b border-border bg-gradient-to-r from-[#241e13] via-obsidian to-[#141923] px-4 py-3 text-left shrink-0">
          <div className="flex items-center gap-3 pr-7">
            <CharacterAvatar
              config={character.appearanceConfig}
              portraitUrl={character.portraitPath}
              speciesSlug={character.speciesSlug}
              classSlug={character.classSlug}
              name={character.name}
              size="sm"
              className="size-12"
            />
            <div className="min-w-0 flex-1">
              <DialogTitle className="font-display text-lg font-bold text-gold-bright truncate">
                {character.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-ink-secondary truncate">
                Lv.{character.level} {character.speciesName ?? ""}{" "}
                {character.className ?? "Petualang"}
              </DialogDescription>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px]">
                <GlossaryTerm
                  term="hp"
                  className="inline-flex items-center gap-1 text-parchment font-semibold"
                >
                  <Heart className="size-3 text-crimson-soft" />
                  {character.hpCurrent}/{character.hpMax}
                  {character.hpTemp > 0 ? ` (+${character.hpTemp})` : ""}
                </GlossaryTerm>
                <GlossaryTerm
                  term="ac"
                  className="inline-flex items-center gap-0.5 text-gold font-semibold"
                >
                  <Shield className="size-3" /> AC {character.armorClass}
                </GlossaryTerm>
                <GlossaryTerm
                  term="sq"
                  className="inline-flex items-center gap-0.5 text-ink-secondary"
                >
                  <Footprints className="size-3 text-gold/80" />{" "}
                  {formatSquaresLabel(character.speed)}
                </GlossaryTerm>
                {totalSlotSummary.max > 0 && (
                  <GlossaryTerm
                    term="spell_slot"
                    className="no-underline"
                  >
                    <Badge
                      variant="outline"
                      className={cn(
                        "inline-flex items-center gap-1 px-1.5 py-0 font-mono text-[10px]",
                        totalSlotSummary.remaining > 0
                          ? "border-gold/50 bg-gold/15 text-gold-bright"
                          : "border-border bg-abyss text-ink-muted",
                      )}
                    >
                      <Sparkles className="size-2.5 shrink-0" /> Slot: {totalSlotSummary.remaining}/{totalSlotSummary.max}
                    </Badge>
                  </GlossaryTerm>
                )}
              </div>
            </div>
          </div>

          {/* 4 Compact Tabs */}
          <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-md bg-abyss/90 p-1 text-[11px]">
            {(
              [
                ["summary", "Ringkas", UserRound],
                ["skills", "Skills", Dices],
                ["spells", "Spell", Sparkles],
                ["inventory", "Tas", Backpack],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn(
                  "flex items-center justify-center gap-1 rounded px-1.5 py-1.5 font-semibold transition-colors",
                  tab === key
                    ? "bg-gold text-abyss"
                    : "text-ink-secondary hover:text-parchment",
                )}
              >
                <Icon className="size-3 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </DialogHeader>

        {/* Smooth Internal Scrollable Tab Body (Fixed Modal Height — Anti-Jump across tabs) */}
        <div
          onTouchMove={(e) => e.stopPropagation()}
          style={{ WebkitOverflowScrolling: "touch" }}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 space-y-4 text-xs"
        >
          {/* TAB 1: RINGKAS */}
          {tab === "summary" && (
            <>
              {/* HP Bar */}
              <div className="rounded-md border border-border bg-abyss/75 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <GlossaryTerm term="hp" className="font-semibold text-parchment">
                    Hit Points (HP)
                  </GlossaryTerm>
                  <span className="font-mono text-gold-bright">
                    {character.hpCurrent}/{character.hpMax} HP
                    {character.hpTemp > 0 ? ` (+${character.hpTemp} Temp)` : ""}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-obsidian border border-border/70">
                  <div
                    className={cn(
                      "h-full transition-all",
                      hpPct > 50
                        ? "bg-emerald-500"
                        : hpPct > 25
                          ? "bg-amber-500"
                          : "bg-crimson-rpg",
                    )}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-ink-muted pt-0.5">
                  <span>
                    <GlossaryTerm term="proficiency">PB</GlossaryTerm>:{" "}
                    <strong className="font-mono text-gold">+{pb}</strong>
                  </span>
                  <span>
                    <GlossaryTerm term="hit_dice">Hit Dice</GlossaryTerm>:{" "}
                    <strong className="font-mono text-parchment">
                      {Math.max(0, character.level - (character.hitDiceUsed ?? 0))}/
                      {character.level} d{character.hitDie ?? 8}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Active Conditions */}
              {(character.activeConditions ?? []).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-crimson-rpg/45 bg-crimson-rpg/10 p-2.5">
                  <span className="text-[11px] font-semibold text-crimson-soft">
                    Kondisi Aktif:
                  </span>
                  {character.activeConditions.map((cond) => (
                    <GlossaryTerm key={cond} term={cond} className="no-underline">
                      <Badge className="border border-crimson-soft bg-crimson-rpg/25 px-1.5 py-0 text-[10px] font-semibold text-parchment">
                        {cond}
                      </Badge>
                    </GlossaryTerm>
                  ))}
                </div>
              )}

              {/* Live Companion Card (Appears instantly when DM grants via Animal Handling / Story) */}
              {character.companion && (
                <div className="flex items-start gap-2.5 rounded-md border border-emerald-rpg/55 bg-gradient-to-r from-emerald-950/50 to-abyss/90 px-3 py-2.5 text-emerald-200 shadow-sm">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
                    <PawPrint className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[10px] uppercase tracking-wider text-emerald-300/80 font-semibold">
                        Companion Satwa Aktif
                      </p>
                      <Badge className="bg-emerald-rpg/30 border border-emerald-400/50 text-emerald-100 text-[9px] px-1 py-0">
                        Live
                      </Badge>
                    </div>
                    <p className="font-semibold text-parchment text-xs">
                      {character.companion.name}
                    </p>
                    {character.companion.description && (
                      <p className="text-[11px] leading-snug text-emerald-100/80">
                        {character.companion.description}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 6 Ability Scores + Modifiers with GlossaryTerm */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  6 Ability Scores (ketuk untuk penjelasan)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {ABILITIES.map((ab: Ability) => {
                    const score = character.abilities[ab] ?? 10;
                    const mod = abilityModifier(score);
                    return (
                      <div
                        key={ab}
                        className="rounded-md border border-border bg-abyss/80 p-2 text-center"
                      >
                        <p className="text-[10px] font-semibold uppercase text-ink-muted">
                          <GlossaryTerm term={ab}>{ab.toUpperCase()}</GlossaryTerm>
                        </p>
                        <p className="font-mono text-base font-bold text-gold-bright">
                          {formatModifier(mod)}
                        </p>
                        <p className="font-mono text-[10px] text-ink-secondary">
                          Skor {score}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Saving Throws */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  <GlossaryTerm term="saving_throw">Saving Throws</GlossaryTerm>
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {ABILITIES.map((ab: Ability) => {
                    const prof = (character.savingThrowProficiencies ?? []).includes(
                      ab,
                    );
                    const total =
                      abilityModifier(character.abilities[ab] ?? 10) +
                      (prof ? pb : 0);
                    return (
                      <div
                        key={ab}
                        className={cn(
                          "flex items-center justify-between rounded border px-2 py-1.5 font-mono text-[11px]",
                          prof
                            ? "border-gold/40 bg-gold/10 text-gold-bright"
                            : "border-border bg-abyss/60 text-ink-secondary",
                        )}
                      >
                        <span className="uppercase">
                          {prof ? "● " : ""}
                          <GlossaryTerm term={ab}>{ab.toUpperCase()}</GlossaryTerm>
                        </span>
                        <span className="font-bold">{formatModifier(total)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: SKILLS (18 Skills with Quick Sort + GlossaryTerm + Quest Ajukan Pakai / Active DM Check) */}
          {tab === "skills" && (
            <div className="space-y-2.5">
              {/* Quick Skill Sort Bar: Tertinggi (+) | Per Ability | A-Z */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  Urutkan Skills:
                </span>
                <div className="inline-flex items-center rounded-md border border-border bg-abyss p-0.5 text-[10.5px]">
                  {SKILL_SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSkillSort(opt.id)}
                      className={cn(
                        "rounded px-2 py-0.5 font-semibold transition-colors",
                        skillSort === opt.id
                          ? "bg-gold text-abyss"
                          : "text-ink-secondary hover:text-parchment",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="rounded border border-gold/25 bg-gold/5 px-2.5 py-1.5 text-[11px] text-ink-secondary">
                Ketuk nama skill/atribut bergaris titik untuk melihat kegunaannya, atau klik{" "}
                <strong className="text-gold-bright">Ajukan Cek</strong> untuk meminta izin Cek Atribut/Skill ke DM.
              </p>

              {/* Quick 6 Base Ability Checks Strip (STR, DEX, CON, INT, WIS, CHA) — Always 1-tap reachable! */}
              <div className="rounded-md border border-gold/30 bg-abyss/80 p-2 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gold-bright">
                  Cek Atribut Dasar (STR · DEX · CON · INT · WIS · CHA)
                </p>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {(
                    [
                      ["str", "Strength"],
                      ["dex", "Dexterity"],
                      ["con", "Constitution"],
                      ["int", "Intelligence"],
                      ["wis", "Wisdom"],
                      ["cha", "Charisma"],
                    ] as const
                  ).map(([abKey, abName]) => {
                    const abScore = character.abilities?.[abKey] ?? 10;
                    const abMod = Math.floor((abScore - 10) / 2);
                    const abPending = pendingBySkillKey.get(abKey);
                    const abBusy = busyKey === `skill:${abKey}`;
                    return (
                      <div
                        key={abKey}
                        className="flex items-center justify-between gap-1 rounded border border-border/80 bg-obsidian/90 px-2 py-1"
                      >
                        <div className="min-w-0 flex items-center gap-1">
                          <GlossaryTerm
                            term={abKey}
                            className="text-[10.5px] font-bold uppercase text-gold-bright"
                          >
                            {abKey.toUpperCase()}
                          </GlossaryTerm>
                          <span className="font-mono text-[10.5px] font-semibold text-parchment">
                            {formatModifier(abMod)}
                          </span>
                        </div>
                        {abPending ? (
                          <Button
                            type="button"
                            size="xs"
                            onClick={() => {
                              onOpenChange(false);
                              onTriggerPendingCheck(abPending);
                            }}
                            className="h-5 px-1.5 bg-gold text-abyss font-bold hover:bg-gold-bright text-[9.5px]"
                          >
                            <Dices className="size-2.5" /> Roll!
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={abBusy}
                            onClick={() =>
                              void handleProposeSkill(
                                abKey,
                                `Cek ${abKey.toUpperCase()} (${abName})`,
                              )
                            }
                            className="h-5 px-1.5 border-gold/40 bg-abyss text-[9.5px] font-semibold text-gold-bright hover:bg-gold/15"
                          >
                            {abBusy ? (
                              <Loader2 className="size-2.5 animate-spin" />
                            ) : (
                              "Ajukan Cek"
                            )}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="divide-y divide-border/60 rounded-md border border-border bg-abyss/75">
                {sortedSkills.map((item, idx) => {
                  const { key, name: label, ability: ab, prof, exp, modifier: total } = item;
                  const showAbilityGroupHeader =
                    skillSort === "ability" &&
                    (idx === 0 || sortedSkills[idx - 1]?.ability !== ab);
                  const pendingReq = pendingBySkillKey.get(key);
                  const busy = busyKey === `skill:${key}`;
                  const abKey = ab as "str" | "dex" | "con" | "int" | "wis" | "cha";
                  const abMod = Math.floor(((character.abilities?.[abKey] ?? 10) - 10) / 2);
                  const abPendingHeader = pendingBySkillKey.get(abKey);
                  const abBusyHeader = busyKey === `skill:${abKey}`;

                  return (
                    <div key={key}>
                      {showAbilityGroupHeader && (
                        <div className="flex items-center justify-between gap-2 bg-obsidian/90 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gold border-b border-border/50">
                          <div className="flex items-center gap-1.5">
                            <GlossaryTerm term={ab}>{ab.toUpperCase()}</GlossaryTerm>
                            <span className="font-mono text-parchment">
                              ({formatModifier(abMod)})
                            </span>
                          </div>
                          {abPendingHeader ? (
                            <Button
                              type="button"
                              size="xs"
                              onClick={() => {
                                onOpenChange(false);
                                onTriggerPendingCheck(abPendingHeader);
                              }}
                              className="h-5 px-2 bg-gold text-abyss font-bold hover:bg-gold-bright text-[9.5px] normal-case"
                            >
                              <Dices className="size-2.5" /> Lempar!
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={abBusyHeader}
                              onClick={() =>
                                void handleProposeSkill(
                                  abKey,
                                  `Cek ${ab.toUpperCase()}`,
                                )
                              }
                              className="h-5 px-2 border-gold/45 bg-abyss text-[9.5px] font-semibold text-gold-bright hover:bg-gold/15 normal-case"
                            >
                              {abBusyHeader ? (
                                <Loader2 className="size-2.5 animate-spin" />
                              ) : (
                                <Send className="size-2.5" />
                              )}
                              Ajukan Cek
                            </Button>
                          )}
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "font-mono text-xs font-bold w-7",
                                prof || exp ? "text-gold-bright" : "text-parchment",
                              )}
                            >
                              {formatModifier(total)}
                            </span>
                            <GlossaryTerm
                              term={key}
                              className="truncate font-medium text-parchment"
                            >
                              {label}
                            </GlossaryTerm>
                            {exp ? (
                              <GlossaryTerm term="expertise" className="no-underline">
                                <Badge className="bg-gold/20 text-gold-bright border border-gold/40 px-1 py-0 text-[9px]">
                                  ★
                                </Badge>
                              </GlossaryTerm>
                            ) : prof ? (
                              <span className="text-[10px] text-gold">●</span>
                            ) : null}
                          </div>
                          <p className="pl-8 text-[10px] uppercase text-ink-muted">
                            <GlossaryTerm term={ab}>{ab.toUpperCase()}</GlossaryTerm>
                          </p>
                        </div>

                        {pendingReq ? (
                          <Button
                            type="button"
                            size="xs"
                            onClick={() => {
                              onOpenChange(false);
                              onTriggerPendingCheck(pendingReq);
                            }}
                            className="shrink-0 bg-gold text-abyss font-bold hover:bg-gold-bright"
                          >
                            <Dices className="size-3" /> Lempar!
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void handleProposeSkill(key, label)}
                            className="shrink-0 border-border bg-obsidian text-ink-secondary hover:border-gold/50 hover:text-gold-bright"
                          >
                            {busy ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Send className="size-3" />
                            )}
                            Ajukan Pakai
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: SPELL & CANTRIP (Visual Spell Slots + Quest vs Combat Cast) */}
          {tab === "spells" && (
            <div className="space-y-3">
              {/* Mode Banner: Combat Direct Cast vs Quest Proposal */}
              <div
                className={cn(
                  "rounded-md border px-3 py-2 text-[11px]",
                  hasActiveCombat
                    ? "border-crimson-soft/50 bg-crimson-rpg/15 text-red-100"
                    : "border-gold/30 bg-gold/5 text-ink-secondary",
                )}
              >
                {hasActiveCombat ? (
                  <p className="flex items-center gap-1.5">
                    <Swords className="size-3.5 shrink-0 text-crimson-soft" />
                    <span>
                      <strong>
                        {isMyActiveCombatTurn
                          ? "Giliran Aktifmu!"
                          : "Menunggu Giliran:"}
                      </strong>{" "}
                      {isMyActiveCombatTurn
                        ? requireDmApproval
                          ? "Klik Ajukan Pakai agar DM mengizinkan spell & memotong Spell Slot."
                          : "Kamu bisa langsung Pakai Cantrip/Spell — Spell Slot terpotong otomatis!"
                        : "Spell terkunci di luar giliranmu, KECUALI spell Reaction (mis. Shield / Counterspell)."}
                    </span>
                  </p>
                ) : (
                  <p>
                    <strong>Mode Eksplorasi / Quest:</strong> Klik{" "}
                    <strong className="text-gold-bright">Ajukan Pakai</strong>{" "}
                    agar DM menyetujui spell &amp; memotong{" "}
                    <GlossaryTerm term="spell_slot">Spell Slot</GlossaryTerm> secara resmi.
                  </p>
                )}
              </div>

              {/* Visual Spell Slots Tracker */}
              {slotEntries.length > 0 && (
                <div className="rounded-md border border-gold/35 bg-abyss/80 p-3 space-y-2">
                  <p className="text-[11px] font-semibold text-gold-bright">
                    <GlossaryTerm term="spell_slot">Sisa Spell Slots</GlossaryTerm>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {slotEntries.map(([lvl, pool]) => {
                      const rem = Math.max(0, pool.max - pool.used);
                      return (
                        <div
                          key={lvl}
                          className="rounded border border-border bg-obsidian p-2 space-y-1.5"
                        >
                          <div className="flex items-center justify-between font-mono text-[11px]">
                            <span className="font-semibold text-gold">Lv{lvl}</span>
                            <span className="text-parchment">
                              {rem}/{pool.max}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {Array.from({ length: pool.max }).map((_, i) => {
                              const expended = i < pool.used;
                              return (
                                <span
                                  key={i}
                                  title={expended ? "Sudah terpakai" : "Tersedia"}
                                  className={cn(
                                    "size-3.5 rounded-full border",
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

              {/* Cantrips (Free) */}
              {cantrips.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-soft">
                    <GlossaryTerm term="cantrip">Cantrips (Gratis)</GlossaryTerm>
                  </p>
                  <div className="space-y-1.5">
                    {cantrips.map((sp) => {
                      const busy = busyKey === `spell:${sp.id}`;
                      const turnCheck = canPlayerCastSpellInCombat({
                        hasActiveCombat,
                        isMyActiveCombatTurn,
                        castingTime: sp.castingTime,
                      });
                      const lockedOutOfTurn = !turnCheck.allowed;
                      return (
                        <div
                          key={sp.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-border bg-abyss/75 px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate font-semibold text-parchment">
                                <SpellDetailTooltip spell={sp} locale={locale}>
                                  {sp.name}
                                </SpellDetailTooltip>
                              </p>
                              {turnCheck.isReaction && (
                                <Badge
                                  variant="outline"
                                  className="inline-flex items-center gap-0.5 border-amber-400/50 bg-amber-500/15 px-1 py-0 text-[9px] text-amber-200 shrink-0"
                                >
                                  <Zap className="size-2.5 shrink-0" /> Reaction
                                </Badge>
                              )}
                            </div>
                            <p className="truncate text-[10px] text-ink-muted">
                              {translateCastingTime(sp.castingTime, locale)} ·{" "}
                              {translateRangeText(sp.rangeText, locale)}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="xs"
                            disabled={busy || lockedOutOfTurn}
                            onClick={() => void handleUseOrProposeSpell(sp)}
                            className={cn(
                              "shrink-0 font-semibold",
                              lockedOutOfTurn
                                ? "border border-border bg-surface text-ink-muted"
                                : hasActiveCombat && !requireDmApproval
                                  ? "bg-gold text-abyss hover:bg-gold-bright"
                                  : "border border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15",
                            )}
                          >
                            {busy ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Sparkles className="size-3" />
                            )}
                            {lockedOutOfTurn
                              ? "Tunggu Giliran"
                              : hasActiveCombat && !requireDmApproval
                                ? "Pakai"
                                : "Ajukan Pakai"}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Level 1+ Spells */}
              {leveledSpells.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">
                    Spell Level 1+ (Pakai{" "}
                    <GlossaryTerm term="spell_slot">Spell Slot</GlossaryTerm>)
                  </p>
                  <div className="space-y-1.5">
                    {leveledSpells.map((sp) => {
                      const busy = busyKey === `spell:${sp.id}`;
                      const pool = character.spellSlots[String(sp.level)];
                      const noSlotLeft = Boolean(pool) && pool.used >= pool.max;
                      const turnCheck = canPlayerCastSpellInCombat({
                        hasActiveCombat,
                        isMyActiveCombatTurn,
                        castingTime: sp.castingTime,
                      });
                      const lockedOutOfTurn = !turnCheck.allowed;

                      return (
                        <div
                          key={sp.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-border bg-abyss/75 px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate font-semibold text-parchment">
                                <SpellDetailTooltip spell={sp} locale={locale}>
                                  {sp.name}
                                </SpellDetailTooltip>
                              </p>
                              <Badge
                                variant="outline"
                                className="border-gold/35 px-1 py-0 text-[9px] text-gold shrink-0"
                              >
                                Lv {sp.level}
                              </Badge>
                              {turnCheck.isReaction && (
                                <Badge
                                  variant="outline"
                                  className="inline-flex items-center gap-0.5 border-amber-400/50 bg-amber-500/15 px-1 py-0 text-[9px] text-amber-200 shrink-0"
                                >
                                  <Zap className="size-2.5 shrink-0" /> Reaction
                                </Badge>
                              )}
                            </div>
                            <p className="truncate text-[10px] text-ink-muted">
                              {translateCastingTime(sp.castingTime, locale)} ·{" "}
                              {translateRangeText(sp.rangeText, locale)}
                              {sp.concentration ? " · Concentration" : ""}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="xs"
                            disabled={
                              busy ||
                              lockedOutOfTurn ||
                              (hasActiveCombat && noSlotLeft)
                            }
                            onClick={() => void handleUseOrProposeSpell(sp)}
                            className={cn(
                              "shrink-0 font-semibold",
                              lockedOutOfTurn || (hasActiveCombat && noSlotLeft)
                                ? "border border-border bg-surface text-ink-muted"
                                : hasActiveCombat && !requireDmApproval
                                  ? "bg-gold text-abyss hover:bg-gold-bright"
                                  : "border border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15",
                            )}
                          >
                            {busy ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Sparkles className="size-3" />
                            )}
                            {lockedOutOfTurn
                              ? "Tunggu Giliran"
                              : noSlotLeft
                                ? "Slot Habis"
                                : hasActiveCombat && !requireDmApproval
                                  ? "Pakai"
                                  : "Ajukan Pakai"}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {cantrips.length === 0 && leveledSpells.length === 0 && (
                <div className="rounded-md border border-dashed border-border py-8 text-center text-ink-muted space-y-1.5">
                  <BookOpen className="mx-auto size-5 text-gold/60" />
                  <p>Karakter ini belum memiliki daftar spell.</p>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: INVENTORY & KOIN (with `📜 Quest` badge & quick filter) */}
          {tab === "inventory" && (
            <div className="space-y-3">
              {/* Total Coins */}
              <div className="flex items-center justify-between rounded-md border border-gold/35 bg-abyss/80 px-3 py-2 font-mono">
                <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                  <Coins className="size-4 text-gold" /> Kantung Koin
                </span>
                <div className="flex items-center gap-2 text-xs">
                  {character.pp > 0 && (
                    <span className="text-sky-300 font-bold">{character.pp} PP</span>
                  )}
                  <span className="text-gold-bright font-bold">
                    {character.gp} GP
                  </span>
                  <span className="text-ink-secondary">{character.sp} SP</span>
                  <span className="text-amber-500">{character.cp} CP</span>
                </div>
              </div>

              {/* Quick Filter: Semua vs Quest */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setInvFilter("all")}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                    invFilter === "all"
                      ? "border-gold bg-gold/20 text-gold-bright"
                      : "border-border bg-abyss text-ink-secondary hover:text-parchment",
                  )}
                >
                  Semua ({(character.inventory ?? []).length})
                </button>
                <button
                  type="button"
                  onClick={() => setInvFilter("quest")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                    invFilter === "quest"
                      ? "border-amber-400 bg-amber-500/20 text-amber-200"
                      : "border-border bg-abyss text-ink-secondary hover:text-parchment",
                  )}
                >
                  <ScrollText className="size-3 shrink-0" /> Quest ({questItemCount})
                </button>
              </div>

              {groupedInventory.length === 0 ? (
                <div className="rounded-md border border-dashed border-border py-8 text-center text-ink-muted space-y-1.5">
                  <Backpack className="mx-auto size-5 text-gold/60" />
                  <p>
                    {invFilter === "quest"
                      ? "Belum ada item Quest dari cerita di tasmu."
                      : "Tas perlengkapan masih kosong."}
                  </p>
                </div>
              ) : (
                groupedInventory.map(([category, items]) => (
                  <div key={category} className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">
                      {CATEGORY_LABELS[category] ?? category} ({items.length})
                    </p>
                    <div className="space-y-1">
                      {items.map((item) => {
                        const canUnpack = isUnpackablePack(item.name);
                        const isQuest = isQuestInventoryItem(item);
                        const isEquippable =
                          item.category === "weapon" ||
                          item.category === "armor" ||
                          item.category === "shield" ||
                          item.category === "magic";
                        const canConsume =
                          isUsableInventoryItem(item) && item.quantity > 0;
                        const unpacking =
                          busyKey === `unpack:${item.id}` && isPending;
                        const consuming =
                          busyKey === `consume:${item.id}` && isPending;
                        const equipping =
                          busyKey === `equip:${item.id}` && isPending;

                        return (
                          <div
                            key={item.id}
                            className={cn(
                              "flex items-center justify-between gap-2 rounded border px-2.5 py-2",
                              item.equipped
                                ? "border-gold/45 bg-obsidian"
                                : "border-border bg-abyss/75",
                            )}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[11px] text-gold-bright">
                                  {item.quantity}×
                                </span>
                                <ItemDetailTooltip
                                  item={{
                                    name: item.name,
                                    category: item.category,
                                    rarity: item.rarity,
                                    weight: item.weight,
                                    description: item.description,
                                    damageDice: item.damageDice,
                                    damageType: item.damageType,
                                    armorClassBase: item.armorClassBase,
                                  }}
                                >
                                  {item.name}
                                </ItemDetailTooltip>
                                {isQuest && (
                                  <Badge className="inline-flex items-center gap-1 border border-amber-400/60 bg-amber-500/20 px-1.5 py-0 text-[9px] font-semibold text-amber-200">
                                    <ScrollText className="size-2.5 shrink-0" /> Quest
                                  </Badge>
                                )}
                                {item.equipped && (
                                  <Badge className="bg-emerald-rpg/25 text-emerald-soft border border-emerald-rpg/40 px-1 py-0 text-[9px]">
                                    Dipakai
                                  </Badge>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {canConsume && (
                                <Button
                                  type="button"
                                  size="xs"
                                  disabled={isPending}
                                  onClick={() => handleConsumeQuickItem(item)}
                                  className="h-6 border border-orange-400/60 bg-orange-500/20 px-2 text-[10.5px] font-semibold text-orange-100 hover:bg-orange-500/35"
                                >
                                  {consuming ? (
                                    <Loader2 className="size-3 animate-spin" />
                                  ) : (
                                    <FlaskConical className="size-3" />
                                  )}
                                  Pakai
                                </Button>
                              )}

                              {isEquippable && (
                                <Button
                                  type="button"
                                  size="xs"
                                  variant={item.equipped ? "default" : "outline"}
                                  disabled={isPending}
                                  onClick={() => handleToggleEquipQuickItem(item)}
                                  className={cn(
                                    "h-6 px-2 text-[10.5px] font-semibold",
                                    item.equipped
                                      ? "bg-gold text-abyss hover:bg-gold-bright"
                                      : "border-border bg-surface text-ink-secondary hover:text-parchment",
                                  )}
                                >
                                  {equipping && (
                                    <Loader2 className="size-3 animate-spin" />
                                  )}
                                  {item.equipped ? "Unequip" : "Equip"}
                                </Button>
                              )}

                              {canUnpack && (
                                <Button
                                  type="button"
                                  size="xs"
                                  disabled={isPending}
                                  onClick={() => handleUnpack(item.id)}
                                  className="h-6 bg-gold px-2 text-[10.5px] text-abyss font-semibold hover:bg-gold-bright"
                                >
                                  {unpacking ? (
                                    <Loader2 className="size-3 animate-spin" />
                                  ) : (
                                    <PackageOpen className="size-3" />
                                  )}
                                  Buka Paket
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer Link to Full Sheet */}
        <div className="border-t border-border bg-abyss/80 px-4 py-2.5 shrink-0">
          <Button
            asChild
            size="xs"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
          >
            <Link href={`/characters/${character.id}`}>
              <ExternalLink className="size-3.5" /> Buka Character Sheet Lengkap
            </Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
