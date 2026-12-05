"use client";

import { useState, useTransition } from "react";
import {
  Check,
  Coins,
  Crown,
  Gift,
  Heart,
  Loader2,
  Lock,
  Scale,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Weight,
} from "lucide-react";
import { toast } from "sonner";
import {
  canPlayerClaimVictoryLoot,
  type VictoryLootPoolItem,
} from "@/game/combat/boss-victory";
import { resolveItemIconUrl } from "@/game/items/rare-loot-catalog";
import { useBossVictoryStore } from "@/stores/boss-victory-store";
import {
  claimBossVictoryLootAction,
  type OverweightInventoryItem,
} from "@/app/(app)/combat/actions";
import { removeInventoryItemAction } from "@/app/(app)/characters/actions";
import { ItemDetailTooltip } from "@/components/items/item-detail-tooltip";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface BossVictoryDialogProps {
  isDm: boolean;
  currentUserId: string;
  activeCharacterId: string | null;
  onLootClaimed?: () => void;
}

function formatCopperShort(cp: number): string {
  if (cp <= 0) return "0 GP";
  const gp = Math.floor(cp / 100);
  const sp = Math.floor((cp % 100) / 10);
  const rem = cp % 10;
  const parts: string[] = [];
  if (gp > 0) parts.push(`${gp} GP`);
  if (sp > 0) parts.push(`${sp} SP`);
  if (rem > 0) parts.push(`${rem} CP`);
  return parts.join(" ");
}

const RARITY_BADGE_STYLE: Record<string, string> = {
  common: "border-border bg-abyss text-ink-secondary",
  uncommon: "border-emerald-400/50 bg-emerald-500/15 text-emerald-300",
  rare: "border-sky-400/55 bg-sky-500/15 text-sky-300",
  very_rare: "border-purple-400/55 bg-purple-500/15 text-purple-300",
  legendary: "border-gold bg-gold/20 text-gold-bright",
  artifact: "border-amber-400 bg-amber-500/20 text-amber-200",
};

export function BossVictoryDialog({
  isDm,
  currentUserId,
  activeCharacterId,
  onLootClaimed,
}: BossVictoryDialogProps) {
  const victory = useBossVictoryStore((s) => s.activeVictory);
  const open = useBossVictoryStore((s) => s.victoryModalOpen);
  const setOpen = useBossVictoryStore((s) => s.setVictoryModalOpen);
  const claimedByVictory = useBossVictoryStore((s) => s.claimedByVictory);
  const markLootClaimed = useBossVictoryStore((s) => s.markLootClaimed);

  const [tab, setTab] = useState<"summary" | "loot">("summary");
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Overweight drop-old-items sub-modal state
  const [overweightState, setOverweightState] = useState<{
    lootItem: VictoryLootPoolItem;
    capacityLb: number;
    currentWeightLb: number;
    incomingWeightLb: number;
    inventoryItems: OverweightInventoryItem[];
  } | null>(null);
  const [droppingId, setDroppingId] = useState<string | null>(null);
  const isLandscapeFullscreen = Boolean(
    useLandscapePortalStore((s) => s.container),
  );

  if (!victory) return null;

  const myCharacterId =
    activeCharacterId ??
    victory.playerStats.find((p) => p.userId === currentUserId)?.characterId ??
    null;
  const claimedIds = claimedByVictory[victory.victoryId] ?? [];

  const mvpItems = victory.lootPool.filter((it) => it.mvpOnly);
  const sharedItems = victory.lootPool.filter((it) => !it.mvpOnly);

  function handleClaimLoot(item: VictoryLootPoolItem) {
    if (!victory) return;
    if (!myCharacterId) {
      toast.error("Tautkan karaktermu ke campaign untuk mengklaim loot.");
      return;
    }
    setClaimingId(item.lootId);
    startTransition(async () => {
      try {
        const res = await claimBossVictoryLootAction({
          campaignId: victory.campaignId,
          characterId: myCharacterId,
          victoryId: victory.victoryId,
          lootId: item.lootId,
          mvpOnly: item.mvpOnly,
          mvpCharacterId: victory.mvpCharacterId,
          item: {
            name: item.name,
            category: item.category,
            rarity: item.rarity,
            weight: item.weight,
            quantity: item.quantity,
            description: item.description,
            damageDice: item.damageDice ?? null,
            damageType: item.damageType ?? null,
            armorClassBase: item.armorClassBase ?? null,
            magicBonus: item.magicBonus ?? 0,
          },
        });

        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal mengklaim item loot.");
          return;
        }

        if (res.data.overweight) {
          setOverweightState({
            lootItem: item,
            capacityLb: res.data.capacityLb,
            currentWeightLb: res.data.currentWeightLb,
            incomingWeightLb: res.data.incomingWeightLb,
            inventoryItems: res.data.inventoryItems ?? [],
          });
          toast.warning(
            `Tas terlalu berat (+${res.data.overByLb} lb)! Buang barang lama secukupnya untuk mengambil ${item.name}.`,
          );
          return;
        }

        if (res.data.claimed) {
          markLootClaimed(victory.victoryId, item.lootId);
          setOverweightState(null);
          toast.success(
            `🎁 ${item.quantity}× ${item.name} berhasil masuk ke Tas karaktermu!`,
          );
          onLootClaimed?.();
        }
      } finally {
        setClaimingId(null);
      }
    });
  }

  function handleDropOldItem(invItem: OverweightInventoryItem) {
    if (!myCharacterId || !overweightState) return;
    setDroppingId(invItem.id);
    startTransition(async () => {
      try {
        const res = await removeInventoryItemAction(myCharacterId, invItem.id);
        if (!res.ok) {
          toast.error(res.error ?? "Gagal membuang barang.");
          return;
        }
        const freedWeight =
          (Number(invItem.weight) || 0) * Math.max(1, invItem.quantity);
        setOverweightState((prev) =>
          prev
            ? {
                ...prev,
                currentWeightLb: Number(
                  Math.max(0, prev.currentWeightLb - freedWeight).toFixed(2),
                ),
                inventoryItems: prev.inventoryItems.filter(
                  (x) => x.id !== invItem.id,
                ),
              }
            : null,
        );
        toast.success(`Membuang ${invItem.name} (-${freedWeight} lb).`);
      } finally {
        setDroppingId(null);
      }
    });
  }

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className={cn(
            "flex flex-col !overflow-hidden border-2 border-gold/65 bg-obsidian !p-0 !gap-0 text-parchment shadow-[0_24px_80px_rgba(0,0,0,0.94)]",
            isLandscapeFullscreen
              ? "w-[94%] !max-w-2xl h-[90%] !max-h-[90%]"
              : "w-[95vw] max-w-2xl max-h-[90dvh]",
          )}
        >
          {/* Boss Header */}
          <DialogHeader
            className={cn(
              "shrink-0 border-b border-gold/30 bg-gradient-to-r from-[#2c1f0e] via-obsidian to-[#221218] text-left",
              isLandscapeFullscreen ? "px-3 py-2" : "px-4 py-3.5",
            )}
          >
            <div
              className={cn(
                "flex items-center pr-7",
                isLandscapeFullscreen ? "gap-2.5" : "gap-3.5",
              )}
            >
              <div
                className={cn(
                  "relative shrink-0 overflow-hidden rounded-lg border-2 border-gold/70 bg-abyss shadow-lg",
                  isLandscapeFullscreen ? "size-11" : "size-16",
                )}
              >
                {victory.bossPortraitUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={victory.bossPortraitUrl}
                    alt={victory.bossName}
                    className={cn(
                      "size-full",
                      victory.bossPortraitUrl.startsWith("/sprites/")
                        ? "p-1 object-contain [image-rendering:pixelated]"
                        : "object-cover",
                    )}
                  />
                ) : (
                  <div className="flex size-full items-center justify-center text-gold">
                    <Trophy className={isLandscapeFullscreen ? "size-5" : "size-8"} />
                  </div>
                )}
                <span className="absolute -bottom-0.5 inset-x-0 bg-crimson-rpg/90 text-center text-[8px] font-bold uppercase tracking-wider text-parchment py-0.5">
                  Tumbang
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge className="bg-gold text-abyss font-bold text-[10px] uppercase tracking-wider">
                    <Swords className="mr-1 size-3" /> Boss Dikalahkan!
                  </Badge>
                  <Badge
                    variant="outline"
                    className="border-gold/40 bg-abyss font-mono text-[10px] text-gold-bright"
                  >
                    {victory.bossCrLabel}
                  </Badge>
                  <Badge
                    variant="outline"
                    className="border-border bg-abyss font-mono text-[10px] text-ink-secondary"
                  >
                    {victory.roundsCount} Ronde
                  </Badge>
                </div>
                <DialogTitle
                  className={cn(
                    "font-display font-bold text-gold-bright truncate",
                    isLandscapeFullscreen ? "text-base" : "text-xl",
                  )}
                >
                  {victory.bossName}
                </DialogTitle>
                <DialogDescription className="text-xs text-ink-secondary truncate">
                  {victory.encounterName}
                </DialogDescription>
              </div>
            </div>

            {/* 2 Tabs: Ringkasan & Statistik | Loot & Klaim */}
            <div
              className={cn(
                "grid grid-cols-2 gap-1 rounded-md bg-abyss/90 p-1 text-xs",
                isLandscapeFullscreen ? "mt-2" : "mt-3",
              )}
            >
              <button
                type="button"
                onClick={() => setTab("summary")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded font-semibold transition-colors",
                  isLandscapeFullscreen ? "py-1 text-[11px]" : "py-1.5",
                  tab === "summary"
                    ? "bg-gold text-abyss"
                    : "text-ink-secondary hover:text-parchment",
                )}
              >
                <Trophy className="size-3.5" /> Ringkasan &amp; Statistik
              </button>
              <button
                type="button"
                onClick={() => setTab("loot")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded font-semibold transition-colors",
                  isLandscapeFullscreen ? "py-1 text-[11px]" : "py-1.5",
                  tab === "loot"
                    ? "bg-gold text-abyss"
                    : "text-ink-secondary hover:text-parchment",
                )}
              >
                <Gift className="size-3.5" /> Loot &amp; Klaim (
                {victory.lootPool.length})
              </button>
            </div>
          </DialogHeader>

          {/* Scrollable Body (Touch-friendly in Landscape Fullscreen & Portrait) */}
          <div
            className={cn(
              "flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] text-xs",
              isLandscapeFullscreen ? "p-3 space-y-2.5" : "p-4 space-y-4",
            )}
          >
            {tab === "summary" ? (
              <>
                {/* XP & Gold per Player */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-md border border-gold/40 bg-abyss/85 p-3 text-center space-y-0.5">
                    <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                      XP per Pemain
                    </p>
                    <p className="font-mono text-xl font-bold text-gold-bright">
                      +{victory.xpEach} XP
                    </p>
                  </div>
                  <div className="rounded-md border border-emerald-rpg/45 bg-abyss/85 p-3 text-center space-y-0.5">
                    <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                      Koin per Pemain
                    </p>
                    <p className="font-mono text-xl font-bold text-emerald-300 inline-flex items-center justify-center gap-1">
                      <Coins className="size-4 text-gold" />+
                      {formatCopperShort(victory.copperEach)}
                    </p>
                  </div>
                </div>

                {/* MVP Highlight Card */}
                {victory.mvpCharacterName && (
                  <div className="rounded-lg border-2 border-gold/70 bg-gradient-to-r from-[#34260e] via-abyss/90 to-[#18202c] p-3.5 flex items-center justify-between gap-3 shadow-lg">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-gold bg-gold/20 text-gold-bright">
                        <Crown className="size-6" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-gold">
                          👑 MVP Pertarungan
                        </p>
                        <p className="font-display text-lg font-bold text-parchment truncate">
                          {victory.mvpCharacterName}
                        </p>
                        <p className="text-[11px] text-ink-secondary">
                          Kontribusi tempur tertinggi — berhak mengklaim Item Rare Eksklusif MVP!
                        </p>
                      </div>
                    </div>
                    {victory.lootPool.some((i) => i.mvpOnly) && (
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => setTab("loot")}
                        className="bg-gold text-abyss font-bold hover:bg-gold-bright shrink-0"
                      >
                        <Sparkles className="size-3" /> Lihat Loot
                      </Button>
                    )}
                  </div>
                )}

                {/* Per-Player Contribution Stats Table */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-gold">
                    Statistik Kontribusi Pemain
                  </p>
                  {victory.playerStats.length === 0 ? (
                    <p className="rounded border border-dashed border-border py-6 text-center text-ink-muted">
                      Belum ada catatan statistik per karakter pada encounter ini.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {victory.playerStats.map((st) => {
                        const isMvp = st.characterId === victory.mvpCharacterId;
                        return (
                          <div
                            key={st.characterId}
                            className={cn(
                              "rounded-md border p-3 space-y-2",
                              isMvp
                                ? "border-gold/60 bg-gold/10"
                                : "border-border bg-abyss/75",
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-display text-sm font-bold text-parchment truncate">
                                  {isMvp ? "👑 " : ""}
                                  {st.characterName}
                                </span>
                                {st.className && (
                                  <Badge
                                    variant="outline"
                                    className="border-border text-[9.5px] text-ink-secondary"
                                  >
                                    {st.className}
                                  </Badge>
                                )}
                              </div>
                              {isMvp && (
                                <Badge className="bg-gold text-abyss font-bold text-[9.5px]">
                                  MVP
                                </Badge>
                              )}
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 font-mono text-[10.5px]">
                              <div className="rounded bg-obsidian px-2 py-1 text-center">
                                <p className="text-[9px] text-ink-muted">Damage</p>
                                <p className="font-bold text-crimson-soft">
                                  {st.damageDealt}
                                </p>
                              </div>
                              <div className="rounded bg-obsidian px-2 py-1 text-center">
                                <p className="text-[9px] text-ink-muted">Hit</p>
                                <p className="font-bold text-parchment">
                                  {st.hits}
                                </p>
                              </div>
                              <div className="rounded bg-obsidian px-2 py-1 text-center">
                                <p className="text-[9px] text-ink-muted">Crit</p>
                                <p className="font-bold text-gold-bright">
                                  {st.criticalHits}
                                </p>
                              </div>
                              <div className="rounded bg-obsidian px-2 py-1 text-center">
                                <p className="text-[9px] text-ink-muted">Heal</p>
                                <p className="font-bold text-emerald-300">
                                  <Heart className="inline size-2.5 mr-0.5" />
                                  {st.totalHeal}
                                </p>
                              </div>
                              <div className="rounded bg-obsidian px-2 py-1 text-center">
                                <p className="text-[9px] text-ink-muted">Tank</p>
                                <p className="font-bold text-sky-300">
                                  <Shield className="inline size-2.5 mr-0.5" />
                                  {st.damageTaken}
                                </p>
                              </div>
                              <div className="rounded bg-obsidian px-2 py-1 text-center">
                                <p className="text-[9px] text-ink-muted">Utility</p>
                                <p className="font-bold text-purple-300">
                                  {st.utilitySuccesses}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* TAB 2: LOOT & KLAIM */
              <div className="space-y-4">
                {victory.lootPool.length === 0 ? (
                  <p className="rounded border border-dashed border-border py-10 text-center text-ink-muted">
                    Tidak ada item loot tambahan pada encounter ini — XP &amp; Koin sudah masuk otomatis ke Character Sheet.
                  </p>
                ) : (
                  <>
                    {/* 1. MVP Exclusive Rare Item */}
                    {mvpItems.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-gold-bright flex items-center gap-1.5">
                          <Crown className="size-3.5 text-gold" /> Item Rare Eksklusif MVP
                        </p>
                        {mvpItems.map((item) => {
                          const check = canPlayerClaimVictoryLoot({
                            item,
                            characterId: myCharacterId,
                            mvpCharacterId: victory.mvpCharacterId,
                            claimedLootIds: claimedIds,
                          });
                          const busy = isPending && claimingId === item.lootId;

                          return (
                            <div
                              key={item.lootId}
                              className="flex flex-col gap-2.5 rounded-lg border-2 border-gold/70 bg-gradient-to-r from-[#2e2310] via-abyss/90 to-obsidian p-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={
                                    item.iconUrl ||
                                    resolveItemIconUrl(item.name, item.category)
                                  }
                                  alt={item.name}
                                  className="size-12 shrink-0 rounded-md border border-gold/60 bg-obsidian object-contain p-1"
                                />
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <ItemDetailTooltip
                                      locale="id"
                                      item={{
                                        name: item.name,
                                        category: item.category,
                                        rarity: item.rarity,
                                        weight: item.weight,
                                        description: item.description,
                                        damageDice: item.damageDice,
                                        damageType: item.damageType,
                                        armorClassBase: item.armorClassBase,
                                        magicBonus: item.magicBonus,
                                      }}
                                      className="font-display text-sm font-bold text-gold-bright"
                                    >
                                      {item.name}
                                    </ItemDetailTooltip>
                                    <Badge
                                      variant="outline"
                                      className={cn(
                                        "text-[9.5px] capitalize",
                                        RARITY_BADGE_STYLE[item.rarity] ??
                                          RARITY_BADGE_STYLE.rare,
                                      )}
                                    >
                                      {item.rarity.replace("_", " ")}
                                    </Badge>
                                    <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-ink-muted">
                                      <Scale className="size-2.5" /> {item.weight} lb
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-ink-secondary leading-snug">
                                    {item.description}
                                  </p>
                                </div>
                              </div>

                              <div className="shrink-0">
                                {isDm ? (
                                  <Badge className="border border-gold/45 bg-gold/15 text-gold-bright text-[10px]">
                                    👑 Khusus MVP:{" "}
                                    {victory.mvpCharacterName ?? "MVP"}
                                  </Badge>
                                ) : check.reason === "already_claimed" ? (
                                  <Badge className="bg-emerald-rpg text-parchment font-semibold text-[10px]">
                                    <Check className="mr-1 size-3" /> Sudah Diklaim
                                  </Badge>
                                ) : check.allowed ? (
                                  <Button
                                    type="button"
                                    size="xs"
                                    disabled={busy}
                                    onClick={() => handleClaimLoot(item)}
                                    className="w-full sm:w-auto bg-gold text-abyss font-bold hover:bg-gold-bright"
                                  >
                                    {busy ? (
                                      <Loader2 className="size-3 animate-spin" />
                                    ) : (
                                      <Crown className="size-3" />
                                    )}
                                    Klaim (MVP)
                                  </Button>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded border border-border bg-obsidian px-2 py-1 text-[10.5px] text-ink-muted">
                                    <Lock className="size-3 text-gold/70" />
                                    Khusus MVP:{" "}
                                    {victory.mvpCharacterName ?? "MVP"}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* 2. Shared Loot Pool (Each player claims their own share!) */}
                    {sharedItems.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                            <Gift className="size-3.5" /> Loot Bersama (Jatah Tiap Pemain)
                          </p>
                          <span className="text-[10px] text-ink-muted">
                            Tidak rebutan — tiap pemain bisa klaim 1×
                          </span>
                        </div>

                        <div className="space-y-2">
                          {sharedItems.map((item) => {
                            const claimed = claimedIds.includes(item.lootId);
                            const busy = isPending && claimingId === item.lootId;

                            return (
                              <div
                                key={item.lootId}
                                className="flex flex-col gap-2 rounded-md border border-border bg-abyss/80 p-3 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={
                                      item.iconUrl ||
                                      resolveItemIconUrl(
                                        item.name,
                                        item.category,
                                      )
                                    }
                                    alt={item.name}
                                    className="size-10 shrink-0 rounded border border-border bg-obsidian object-contain p-0.5"
                                  />
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <ItemDetailTooltip
                                        locale="id"
                                        item={{
                                          name: item.name,
                                          category: item.category,
                                          rarity: item.rarity,
                                          weight: item.weight,
                                          description: item.description,
                                          damageDice: item.damageDice,
                                          damageType: item.damageType,
                                          armorClassBase: item.armorClassBase,
                                          magicBonus: item.magicBonus,
                                        }}
                                        className="font-semibold text-parchment"
                                      >
                                        {item.quantity > 1
                                          ? `${item.quantity}× `
                                          : ""}
                                        {item.name}
                                      </ItemDetailTooltip>
                                      <Badge
                                        variant="outline"
                                        className={cn(
                                          "text-[9.5px] capitalize",
                                          RARITY_BADGE_STYLE[item.rarity] ??
                                            RARITY_BADGE_STYLE.common,
                                        )}
                                      >
                                        {item.rarity.replace("_", " ")}
                                      </Badge>
                                      <span className="font-mono text-[10px] text-ink-muted">
                                        {item.weight} lb
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-ink-secondary line-clamp-2">
                                      {item.description}
                                    </p>
                                  </div>
                                </div>

                                <div className="shrink-0">
                                  {isDm ? (
                                    <Badge
                                      variant="outline"
                                      className="border-emerald-rpg/40 text-[10px] text-emerald-300"
                                    >
                                      Bisa diklaim semua pemain
                                    </Badge>
                                  ) : claimed ? (
                                    <Badge className="bg-emerald-rpg text-parchment font-semibold text-[10px]">
                                      <Check className="mr-1 size-3" /> Sudah Diklaim
                                    </Badge>
                                  ) : (
                                    <Button
                                      type="button"
                                      size="xs"
                                      disabled={busy || !myCharacterId}
                                      onClick={() => handleClaimLoot(item)}
                                      className="w-full sm:w-auto bg-emerald-rpg text-parchment font-semibold hover:bg-emerald-rpg/90"
                                    >
                                      {busy ? (
                                        <Loader2 className="size-3 animate-spin" />
                                      ) : (
                                        <Gift className="size-3" />
                                      )}
                                      Klaim
                                    </Button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Overweight Check Modal: "Terlalu Berat — Buang Barang Lama?" */}
      <Dialog
        open={Boolean(overweightState)}
        onOpenChange={(o) => {
          if (!o) setOverweightState(null);
        }}
      >
        <DialogContent
          className={cn(
            "flex flex-col !overflow-hidden border-2 border-amber-400/70 bg-obsidian text-parchment",
            isLandscapeFullscreen
              ? "w-[92%] !max-w-md h-[88%] !max-h-[88%] p-3 gap-2"
              : "w-[95vw] max-w-md max-h-[85dvh]",
          )}
        >
          {overweightState &&
            (() => {
              const projected = Number(
                (
                  overweightState.currentWeightLb +
                  overweightState.incomingWeightLb
                ).toFixed(2),
              );
              const overBy = Number(
                Math.max(0, projected - overweightState.capacityLb).toFixed(2),
              );
              const pct = Math.min(
                100,
                Math.round(
                  (projected / Math.max(1, overweightState.capacityLb)) * 100,
                ),
              );
              const canClaimNow = overBy <= 0;

              return (
                <>
                  <DialogHeader className="text-left pr-6">
                    <DialogTitle className="font-display text-lg text-amber-300 flex items-center gap-2">
                      <Weight className="size-5" /> Terlalu Berat — Buang Barang Lama?
                    </DialogTitle>
                    <DialogDescription className="text-xs text-ink-secondary">
                      Mengklaim{" "}
                      <strong className="text-parchment">
                        {overweightState.lootItem.name} (
                        {overweightState.incomingWeightLb} lb)
                      </strong>{" "}
                      melebihi kapasitas bawaanmu (STR × 15 lb). Buang barang lama secukupnya lalu langsung klaim!
                    </DialogDescription>
                  </DialogHeader>

                  <div className="rounded-md border border-border bg-abyss/80 p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between font-mono">
                      <span className="text-ink-secondary">
                        Total Setelah Klaim
                      </span>
                      <span
                        className={cn(
                          "font-bold",
                          canClaimNow ? "text-emerald-300" : "text-crimson-soft",
                        )}
                      >
                        {projected} / {overweightState.capacityLb} lb
                      </span>
                    </div>
                    <Progress value={pct} className="h-2" />
                    <p className="text-[11px] text-ink-muted">
                      {canClaimNow
                        ? "✅ Kapasitas sudah cukup! Klik tombol di bawah untuk mengklaim loot."
                        : `Masih kelebihan ${overBy} lb — buang minimal ${overBy} lb lagi.`}
                    </p>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1 text-xs">
                    {overweightState.inventoryItems.map((inv) => {
                      const totalW = Number(
                        (
                          (Number(inv.weight) || 0) * Math.max(1, inv.quantity)
                        ).toFixed(2),
                      );
                      const busy = isPending && droppingId === inv.id;
                      return (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between gap-2 rounded border border-border bg-abyss/75 px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-parchment">
                              {inv.quantity > 1 ? `${inv.quantity}× ` : ""}
                              {inv.name}
                              {inv.equipped && (
                                <span className="ml-1 text-[10px] text-gold">
                                  (Equipped)
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-[10px] text-ink-muted">
                              {totalW} lb · {inv.category}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={busy}
                            onClick={() => handleDropOldItem(inv)}
                            className="border-crimson-rpg/50 bg-crimson-rpg/10 text-crimson-soft hover:bg-crimson-rpg/25 shrink-0"
                          >
                            {busy ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Trash2 className="size-3" />
                            )}
                            Buang
                          </Button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setOverweightState(null)}
                      className="border-border bg-surface text-parchment"
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canClaimNow || isPending}
                      onClick={() => handleClaimLoot(overweightState.lootItem)}
                      className="bg-emerald-rpg text-parchment font-bold hover:bg-emerald-rpg/90 disabled:opacity-45"
                    >
                      <Gift className="size-3.5" /> Klaim{" "}
                      {overweightState.lootItem.name}
                    </Button>
                  </div>
                </>
              );
            })()}
        </DialogContent>
      </Dialog>
    </>
  );
}
