"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  Coins,
  ExternalLink,
  FlaskConical,
  Heart,
  Loader2,
  Lock,
  PawPrint,
  Plus,
  Shield,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { codexConfirm } from "@/stores/confirm-dialog-store";
import type { PlayerCharacterHudSnapshot } from "@/lib/data/player-hud-data";
import type { CharacterRow } from "@/types/database";
import { abilityModifier } from "@/game/rules/core";
import { rollDiceServerAction } from "@/app/(app)/actions";
import { linkCharacterToCampaignAction } from "@/app/(app)/campaigns/actions";
import { consumeInventoryItemAction } from "@/app/(app)/combat/actions";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { scheduleGlobalRouterRefresh } from "@/lib/realtime/refresh-scheduler";
import { fetchCampaignLiveDeduped } from "@/lib/realtime/campaign-live-client";
import { useDiceOverlayStore } from "@/stores/dice-overlay-store";
import { useSkillCheckPermissionStore } from "@/stores/skill-check-permission-store";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { cn } from "@/lib/utils";

type AbilityKey = "str" | "dex" | "con" | "int" | "wis" | "cha";

const ABILITY_META: { key: AbilityKey; short: string; label: string }[] = [
  { key: "str", short: "STR", label: "Strength" },
  { key: "dex", short: "DEX", label: "Dexterity" },
  { key: "con", short: "CON", label: "Constitution" },
  { key: "int", short: "INT", label: "Intelligence" },
  { key: "wis", short: "WIS", label: "Wisdom" },
  { key: "cha", short: "CHA", label: "Charisma" },
];

function formatMod(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export interface PlayerCharacterHudProps {
  campaignId: string;
  campaignName: string;
  initialCharacter: PlayerCharacterHudSnapshot | null;
  availableCharacters: Pick<
    CharacterRow,
    "id" | "name" | "level" | "class_name" | "species_name" | "campaign_id"
  >[];
  variant: "sidebar" | "sidebar-collapsed" | "mobile-strip";
}

export function PlayerCharacterHud({
  campaignId,
  campaignName,
  initialCharacter,
  availableCharacters,
  variant,
}: PlayerCharacterHudProps) {
  const router = useRouter();
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [rollingAbility, setRollingAbility] = useState<AbilityKey | null>(null);
  const [usingConsumableId, setUsingConsumableId] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState<number>(0);
  const [isLinking, startLinkTransition] = useTransition();

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setTimeout(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [cooldownSec]);

  // DM Skill Check Permission Gate: lock ability rolls inside an active campaign until DM grants permission
  const syncedCampaignId = useSkillCheckPermissionStore(
    (s) => s.syncedCampaignId,
  );
  const pendingSkillChecks = useSkillCheckPermissionStore(
    (s) => s.pendingCountForMe,
  );
  const skillRollLocked = !(
    syncedCampaignId === campaignId && pendingSkillChecks > 0
  );

  // Live HUD state fetched via `/api/campaign-live` on Realtime character/combat/shop updates
  const [liveOverride, setLiveOverride] = useState<{
    campaignId: string;
    character: PlayerCharacterHudSnapshot | null;
    propSig: string;
  } | null>(null);

  const propSig = initialCharacter
    ? `${initialCharacter.id}:${initialCharacter.hpCurrent}:${initialCharacter.hpMax}:${initialCharacter.hpTemp}:${initialCharacter.armorClass}:${initialCharacter.gp}:${initialCharacter.sp}:${initialCharacter.cp}`
    : "none";

  const fetchSeqRef = useRef(0);

  const fetchLiveCharacter = useCallback(async (force = false) => {
    const seq = ++fetchSeqRef.current;
    const json = await fetchCampaignLiveDeduped(campaignId, { force });
    if (seq !== fetchSeqRef.current || !json) return;
    setLiveOverride({
      campaignId,
      character: json.activePlayerCharacter ?? null,
      propSig,
    });
  }, [campaignId, propSig]);

  useCampaignRealtime({
    campaignId,
    tables: ["characters"],
    events: ["character", "rest", "campaign"],
    debounceMs: 250,
    onUpdate: (_ev, source) => {
      void fetchLiveCharacter(source === "soft_refresh");
    },
    refreshRouter: false,
  });

  const character = useMemo(() => {
    if (
      liveOverride &&
      liveOverride.campaignId === campaignId &&
      liveOverride.propSig === propSig
    ) {
      return liveOverride.character;
    }
    return initialCharacter;
  }, [liveOverride, campaignId, propSig, initialCharacter]);

  async function handleQuickAbilityRoll(key: AbilityKey, label: string) {
    if (!character || rollingAbility) return;
    if (skillRollLocked) {
      toast.info("Menunggu izin Cek Skill dari DM.", { id: "hud-roll-lock" });
      return;
    }
    if (cooldownSec > 0) {
      toast.info(`Tunggu ${cooldownSec}d sebelum melempar dadu lagi.`, {
        id: "dice-cooldown",
      });
      return;
    }
    setCooldownSec(3);
    setRollingAbility(key);

    const score = character.abilities[key] ?? 10;
    const mod = abilityModifier(score);
    const expr = mod >= 0 ? `1d20+${mod}` : `1d20${mod}`;

    try {
      const res = await rollDiceServerAction({
        expression: expr,
        mode: "normal",
        label: `Cek ${label} (${character.name})`,
        campaignId,
        characterId: character.id,
        visibility: "public",
      });

      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal melempar dadu ability.");
        return;
      }

      const row = res.data.row;
      const nat = row.natural_d20 ?? row.total - mod;

      useDiceOverlayStore.getState().triggerRoll({
        title: `Cek ${label}`,
        subtitle: `${character.name} · ${key.toUpperCase()} (${score})`,
        naturalD20: nat,
        mode: "normal",
        modifier: mod,
        total: row.total,
        breakdown: row.breakdown,
        outcomeLabel: row.is_critical_hit
          ? "NATURAL 20!"
          : row.is_critical_fail
            ? "NATURAL 1!"
            : `TOTAL ${row.total}`,
        outcomeTone: row.is_critical_hit
          ? "crit"
          : row.is_critical_fail
            ? "fumble"
            : "neutral",
      });
    } finally {
      setRollingAbility(null);
    }
  }

  function handleLinkCharacter(charId: string) {
    startLinkTransition(async () => {
      const res = await linkCharacterToCampaignAction(campaignId, charId);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menautkan karakter ke campaign.");
        return;
      }
      setPickerOpen(false);
      toast.success("Karakter berhasil ditautkan ke campaign ini!");
      await fetchLiveCharacter();
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  async function handleUseHudConsumable(inventoryItemId: string) {
    if (!character || usingConsumableId) return;
    const item = (character.inventory ?? []).find((i) => i.id === inventoryItemId);
    const ok = await codexConfirm({
      title: `Pakai 1× ${item?.name ?? "Item"}?`,
      message: `Jumlah item di tas ${character.name} akan berkurang 1 dan efeknya langsung diterapkan.`,
      confirmLabel: "Ya, Pakai",
      cancelLabel: "Batal",
      variant: "default",
    });
    if (!ok) return;
    setUsingConsumableId(inventoryItemId);
    try {
      const res = await consumeInventoryItemAction({
        characterId: character.id,
        inventoryItemId,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memakai item consumable.");
        return;
      }
      const d = res.data;
      if (d.healedAmount > 0) {
        useDiceOverlayStore.getState().triggerRoll({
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
      toast.success(d.summary, { id: "hud-consumable-ok" });
      await fetchLiveCharacter(true);
      scheduleGlobalRouterRefresh(() => router.refresh(), 600);
    } finally {
      setUsingConsumableId(null);
    }
  }

  // Shared "Pick or Create Character" Dialog for players with no linked character
  const pickerDialog = (
    <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
      <DialogContent className="max-w-[94vw] sm:max-w-md border-gold/45 bg-obsidian text-parchment">
        <DialogHeader>
          <DialogTitle className="font-display text-lg text-gold-bright">
            Pilih Karakter untuk Campaign Ini
          </DialogTitle>
          <DialogDescription className="text-xs text-ink-secondary">
            Tautkan karaktermu ke <span className="text-parchment font-medium">{campaignName}</span> agar bonus Cek Skill, HP, Koin, dan Pertarungan otomatis aktif.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {availableCharacters.length > 0 ? (
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              {availableCharacters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={isLinking}
                  onClick={() => handleLinkCharacter(c.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-border bg-abyss/80 px-3 py-2.5 text-left transition-colors hover:border-gold/60 hover:bg-surface"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-parchment">
                      {c.name}
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      Lv.{c.level} {c.species_name ?? ""} {c.class_name ?? "Petualang"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded border border-gold/40 bg-gold/10 px-2 py-0.5 text-[11px] font-semibold text-gold-bright">
                    {isLinking ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      "Pilih"
                    )}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="rounded-md border border-border bg-abyss/60 px-3 py-4 text-center text-xs text-ink-muted">
              Kamu belum memiliki karakter. Yuk buat karakter baru dalam 1 menit!
            </p>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
            <Button
              asChild
              size="sm"
              className="w-full bg-gold text-abyss font-bold hover:bg-gold-bright"
              onClick={() => setPickerOpen(false)}
            >
              <Link href="/characters/new">
                <Plus className="size-4" /> Buat Karakter Baru
              </Link>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );

  // ── 1. SIDEBAR COLLAPSED VARIANT ──────────────────────────────────────────
  if (variant === "sidebar-collapsed") {
    if (!character) {
      return (
        <>
          <ActionTooltip
            side="right"
            title="Belum Ada Karakter"
            content="Pilih atau buat karakter untuk campaign ini."
          >
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              aria-label="Pilih karakter untuk campaign ini"
              className="mx-auto flex size-10 items-center justify-center rounded-md border border-gold/50 bg-gold/10 text-gold-bright hover:bg-gold/20"
            >
              <UserPlus className="size-4" />
            </button>
          </ActionTooltip>
          {pickerDialog}
        </>
      );
    }

    const hpPct =
      character.hpMax > 0
        ? Math.max(0, Math.min(100, Math.round((character.hpCurrent / character.hpMax) * 100)))
        : 0;

    return (
      <ActionTooltip
        side="right"
        title={`${character.name} · Lv.${character.level}`}
        content={`HP ${character.hpCurrent}/${character.hpMax} · AC ${character.armorClass} · Klik untuk buka Character Sheet`}
      >
        <Link
          href={`/characters/${character.id}`}
          className="relative mx-auto block w-fit rounded-md focus:outline-none focus:ring-2 focus:ring-gold"
        >
          <CharacterAvatar
            config={character.appearanceConfig}
            portraitUrl={character.portraitPath}
            speciesSlug={character.speciesSlug}
            classSlug={character.classSlug}
            name={character.name}
            size="sm"
          />
          <span
            className={cn(
              "absolute -bottom-1 -right-1 rounded-full border border-abyss px-1 font-mono text-[9px] font-bold text-parchment",
              hpPct > 50
                ? "bg-emerald-rpg"
                : hpPct > 25
                  ? "bg-amber-600"
                  : "bg-crimson-rpg",
            )}
          >
            {character.hpCurrent}
          </span>
        </Link>
      </ActionTooltip>
    );
  }

  // ── 2. NO CHARACTER PROMPT (SIDEBAR & MOBILE STRIP) ───────────────────────
  if (!character) {
    if (variant === "mobile-strip") {
      return (
        <>
          <div className="md:hidden border-b border-gold/30 bg-gradient-to-r from-[#241d11] via-obsidian to-[#141720] px-3 py-2 print:hidden">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-gold-bright">
                  Belum ada karakter di campaign ini
                </p>
                <p className="truncate text-[11px] text-ink-muted">
                  Bonus cek skill masih (+0)
                </p>
              </div>
              <Button
                type="button"
                size="xs"
                onClick={() => setPickerOpen(true)}
                className="shrink-0 bg-gold text-abyss font-bold hover:bg-gold-bright"
              >
                <UserPlus className="size-3.5" /> Pilih / Buat
              </Button>
            </div>
          </div>
          {pickerDialog}
        </>
      );
    }

    return (
      <>
        <div className="mx-2 mb-2 rounded-md border border-gold/40 bg-gradient-to-b from-[#231c11] to-abyss/90 p-2.5 space-y-2">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded border border-gold/40 bg-gold/10 text-gold">
              <UserPlus className="size-3.5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-gold-bright leading-tight">
                Karakter Belum Terpasang
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted leading-snug">
                Tautkan karakter agar bonus Cek Skill tidak (+0).
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="xs"
            onClick={() => setPickerOpen(true)}
            className="w-full bg-gold text-abyss font-bold hover:bg-gold-bright"
          >
            <Sparkles className="size-3" /> Buat / Pilih Karakter
          </Button>
        </div>
        {pickerDialog}
      </>
    );
  }

  // ── 3. ACTIVE CHARACTER HUD COMPUTED STATS ────────────────────────────────
  const hpPct =
    character.hpMax > 0
      ? Math.max(0, Math.min(100, Math.round((character.hpCurrent / character.hpMax) * 100)))
      : 0;
  const hpBarColor =
    hpPct > 50
      ? "bg-emerald-500"
      : hpPct > 25
        ? "bg-amber-500"
        : "bg-crimson-rpg";

  const consumables = (character.inventory ?? []).filter(
    (item) => item.category === "consumable" && item.quantity > 0,
  );

  const quickConsumablesSection =
    consumables.length > 0 ? (
      <div className="space-y-1">
        <p className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-widest text-amber-300/85">
          <FlaskConical className="size-3 shrink-0" /> Consumable Cepat (Potion)
        </p>
        <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {consumables.slice(0, 6).map((item) => {
            const busy = usingConsumableId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={usingConsumableId !== null}
                onClick={() => void handleUseHudConsumable(item.id)}
                title={`Pakai ${item.name} (sisa ${item.quantity}) — otomatis pulihkan HP & kurangi jumlah`}
                className="inline-flex max-w-full items-center gap-1 rounded border border-orange-400/50 bg-orange-950/35 px-2 py-0.5 text-[10px] font-medium text-orange-100 transition-colors hover:border-orange-300 hover:bg-orange-900/50 disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="size-2.5 shrink-0 animate-spin text-orange-300" />
                ) : (
                  <FlaskConical className="size-3 shrink-0 text-orange-300" />
                )}
                <span className="truncate max-w-[125px]">{item.name}</span>
                <span className="shrink-0 font-mono text-[9px] text-orange-300">
                  ×{item.quantity}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    ) : null;

  const abilitiesGrid = (
    <div className="space-y-1">
      <div className="grid grid-cols-3 gap-1">
        {ABILITY_META.map(({ key, short, label }) => {
          const score = character.abilities[key] ?? 10;
          const mod = abilityModifier(score);
          const isRollingThis = rollingAbility === key;

          return (
            <button
              key={key}
              type="button"
              disabled={rollingAbility !== null || skillRollLocked || cooldownSec > 0}
              onClick={() => void handleQuickAbilityRoll(key, label)}
              title={
                skillRollLocked
                  ? "Menunggu izin Cek Skill dari DM"
                  : cooldownSec > 0
                    ? `Tunggu ${cooldownSec}d...`
                    : `Roll cepat 1d20 ${formatMod(mod)} (${label})`
              }
              className={cn(
                "group flex flex-col items-center justify-center rounded border px-1 py-1 text-center transition-colors",
                skillRollLocked
                  ? "cursor-not-allowed border-border/50 bg-abyss/45 opacity-60"
                  : "border-border/80 bg-abyss/80 hover:border-gold/60 hover:bg-surface active:scale-95 disabled:opacity-60",
              )}
            >
              <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold uppercase tracking-wider text-ink-muted group-hover:text-gold">
                {skillRollLocked && <Lock className="size-2.5 text-ink-muted" />}
                {short}
              </span>
              <span className="font-mono text-xs font-bold text-parchment group-hover:text-gold-bright">
                {isRollingThis ? (
                  <Loader2 className="mx-auto size-3 animate-spin text-gold" />
                ) : (
                  formatMod(mod)
                )}
              </span>
            </button>
          );
        })}
      </div>
      {skillRollLocked ? (
        <p className="flex items-center gap-1 text-[10px] text-ink-muted">
          <Lock className="size-2.5 shrink-0 text-gold/70" />
          Menunggu izin Cek Skill dari DM
        </p>
      ) : cooldownSec > 0 ? (
        <p className="text-[10px] font-mono text-gold">
          Tunggu {cooldownSec}d...
        </p>
      ) : null}
    </div>
  );

  // ── 4. MOBILE COMPACT COLLAPSIBLE STRIP ───────────────────────────────────
  if (variant === "mobile-strip") {
    return (
      <div className="md:hidden border-b border-gold/25 bg-obsidian/95 print:hidden">
        <button
          type="button"
          onClick={() => setMobileExpanded((prev) => !prev)}
          aria-expanded={mobileExpanded}
          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-surface/40 transition-colors"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <CharacterAvatar
              config={character.appearanceConfig}
              portraitUrl={character.portraitPath}
              speciesSlug={character.speciesSlug}
              classSlug={character.classSlug}
              name={character.name}
              size="sm"
              className="size-9"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="truncate font-display text-xs font-bold text-gold-bright">
                  {character.name}
                </p>
                <span className="shrink-0 text-[10px] text-ink-muted">
                  Lv.{character.level} {character.className ?? ""}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 max-w-[110px] overflow-hidden rounded-full bg-abyss border border-border/60">
                  <div
                    className={cn("h-full transition-all duration-300", hpBarColor)}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] font-semibold text-parchment shrink-0">
                  {character.hpCurrent}/{character.hpMax}
                  {character.hpTemp > 0 ? `+${character.hpTemp}` : ""}
                </span>
                <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-gold shrink-0">
                  <Shield className="size-2.5" /> {character.armorClass}
                </span>
              </div>
            </div>
          </div>

          <span className="flex shrink-0 items-center gap-1 rounded border border-border bg-abyss/80 px-2 py-1 text-[10px] font-medium text-ink-secondary">
            HUD
            {mobileExpanded ? (
              <ChevronUp className="size-3 text-gold" />
            ) : (
              <ChevronDown className="size-3 text-gold" />
            )}
          </span>
        </button>

        {mobileExpanded && (
          <div className="space-y-2.5 border-t border-border/70 bg-abyss/75 px-3 py-2.5">
            {/* Coins + Companion */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="inline-flex items-center gap-2 rounded border border-border/70 bg-obsidian px-2 py-1 font-mono">
                <Coins className="size-3 text-gold" />
                <span className="text-gold-bright font-semibold">
                  {character.gp} GP
                </span>
                <span className="text-ink-secondary">{character.sp} SP</span>
                <span className="text-amber-600">{character.cp} CP</span>
              </div>
              {character.companion && (
                <div className="inline-flex items-center gap-1 rounded border border-emerald-rpg/50 bg-emerald-950/40 px-2 py-1 text-[10px] text-emerald-200">
                  <PawPrint className="size-3 shrink-0" />
                  <span className="truncate max-w-[140px]">
                    {character.companion.name}
                  </span>
                </div>
              )}
            </div>

            {/* Quick Consumables (Potion) */}
            {quickConsumablesSection}

            {/* 6 Clickable Ability Modifiers */}
            <div>
              <p className="mb-1 text-[10px] uppercase tracking-wider text-ink-muted">
                Ketuk Ability untuk Roll Cepat (1d20)
              </p>
              {abilitiesGrid}
            </div>

            <Button
              asChild
              size="xs"
              variant="outline"
              className="w-full border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
            >
              <Link href={`/characters/${character.id}`}>
                <ExternalLink className="size-3" /> Buka Character Sheet Penuh
              </Link>
            </Button>
          </div>
        )}
      </div>
    );
  }

  // ── 5. DESKTOP SIDEBAR CHARACTER HUD CARD ─────────────────────────────────
  return (
    <div className="mx-2 mb-2 rounded-md border border-gold/35 bg-gradient-to-b from-[#1d1a14] via-abyss/95 to-abyss p-2.5 space-y-2.5 shadow-inner">
      {/* Header: Avatar + Name + Class/Level */}
      <div className="flex items-center gap-2 min-w-0">
        <CharacterAvatar
          config={character.appearanceConfig}
          portraitUrl={character.portraitPath}
          speciesSlug={character.speciesSlug}
          classSlug={character.classSlug}
          name={character.name}
          size="sm"
          className="size-10"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-xs font-bold text-gold-bright leading-tight">
            {character.name}
          </p>
          <p className="truncate text-[10px] text-ink-secondary">
            Lv.{character.level} {character.className ?? "Petualang"}
          </p>
        </div>
      </div>

      {/* HP Bar + AC */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="inline-flex items-center gap-1 text-parchment font-semibold">
            <Heart className="size-3 text-crimson-soft" />
            {character.hpCurrent}/{character.hpMax}
            {character.hpTemp > 0 && (
              <span className="text-sky-300 text-[10px]">
                (+{character.hpTemp})
              </span>
            )}
          </span>
          <span className="inline-flex items-center gap-0.5 rounded border border-gold/35 bg-obsidian px-1.5 py-0.5 text-[10px] font-bold text-gold-bright">
            <Shield className="size-2.5" /> AC {character.armorClass}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-obsidian border border-border/70">
          <div
            className={cn("h-full transition-all duration-300", hpBarColor)}
            style={{ width: `${hpPct}%` }}
          />
        </div>
      </div>

      {/* Coins */}
      <div className="flex items-center justify-between rounded border border-border/70 bg-obsidian/80 px-2 py-1 font-mono text-[10px]">
        <span className="inline-flex items-center gap-1 text-ink-muted">
          <Coins className="size-3 text-gold" /> Koin
        </span>
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-gold-bright">{character.gp}g</span>
          <span className="text-ink-secondary">{character.sp}s</span>
          <span className="text-amber-600">{character.cp}c</span>
        </div>
      </div>

      {/* Companion (if active) */}
      {character.companion && (
        <div className="flex items-center gap-1.5 rounded border border-emerald-rpg/45 bg-emerald-950/35 px-2 py-1 text-[10px] text-emerald-200">
          <PawPrint className="size-3 shrink-0" />
          <span className="truncate font-medium">{character.companion.name}</span>
        </div>
      )}

      {/* Quick Consumables (Potion) */}
      {quickConsumablesSection}

      {/* 6 Clickable Ability Modifiers */}
      <div className="space-y-1">
        <p className="text-[9px] font-semibold uppercase tracking-widest text-ink-muted">
          Roll Cepat Ability (1d20)
        </p>
        {abilitiesGrid}
      </div>

      {/* Full Character Sheet Button */}
      <Button
        asChild
        size="xs"
        variant="outline"
        className="w-full border-gold/35 bg-obsidian/90 text-gold-bright hover:bg-gold/15"
      >
        <Link href={`/characters/${character.id}`}>
          <ExternalLink className="size-3" /> Character Sheet
        </Link>
      </Button>
    </div>
  );
}
