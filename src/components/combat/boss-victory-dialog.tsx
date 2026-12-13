"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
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
  Wand2,
  Weight,
  X,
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
  forceCloseBossVictoryAction,
  type OverweightInventoryItem,
} from "@/app/(app)/combat/actions";
import { removeInventoryItemAction } from "@/app/(app)/characters/actions";
import { ItemDetailTooltip } from "@/components/items/item-detail-tooltip";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import { Badge } from "@/components/ui/badge";
import { SafePortraitImage } from "@/components/ui/safe-portrait-image";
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
  const [expandedStatCharIds, setExpandedStatCharIds] = useState<string[]>([]);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const claimingLockRef = useRef<boolean>(false);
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
  const [lockWarningText, setLockWarningText] = useState<string | null>(null);
  const lockWarnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const landscapeContainer = useLandscapePortalStore((s) => s.container);
  const isFullscreenStore = useLandscapePortalStore((s) => s.isFullscreen);
  const showInStageToast = useLandscapePortalStore((s) => s.showInStageToast);
  const [isShortLandscape, setIsShortLandscape] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(orientation: landscape) and (max-height: 540px)");
    const sync = () => setIsShortLandscape(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => {
      mq.removeEventListener?.("change", sync);
      if (lockWarnTimerRef.current) clearTimeout(lockWarnTimerRef.current);
    };
  }, []);

  const isLandscapeFullscreen =
    Boolean(landscapeContainer) || isFullscreenStore || isShortLandscape;

  if (!victory) return null;

  const myCharacterId =
    activeCharacterId ??
    victory.playerStats.find((p) => p.userId === currentUserId)?.characterId ??
    null;
  const scopedVictoryClaimBucket = `${victory.encounterId}:${victory.victoryId}:${myCharacterId ?? "anon"}`;
  const claimedIds = claimedByVictory[scopedVictoryClaimBucket] ?? [];

  const mvpItems = victory.lootPool.filter((it) => it.mvpOnly);
  const sharedItems = victory.lootPool.filter((it) => !it.mvpOnly);

  // Count how many eligible loot items this player STILL hasn't claimed
  const claimableByMe = !isDm
    ? victory.lootPool.filter((item) => {
        if (item.mvpOnly) {
          return Boolean(myCharacterId && myCharacterId === victory.mvpCharacterId);
        }
        return Boolean(myCharacterId);
      })
    : [];
  const remainingClaimableCount = claimableByMe.filter(
    (item) => !claimedIds.includes(item.lootId),
  ).length;
  const isCloseLocked = !isDm && remainingClaimableCount > 0;

  function showCloseLockedWarning() {
    const msg = `🔒 Ambil semua loot (${remainingClaimableCount} tersisa) dulu sebelum menutup!`;
    setLockWarningText(msg);
    if (lockWarnTimerRef.current) clearTimeout(lockWarnTimerRef.current);
    lockWarnTimerRef.current = setTimeout(() => setLockWarningText(null), 3200);
    if (isFullscreenStore) {
      showInStageToast(msg, "error");
    } else {
      toast.warning(msg, { id: "boss-victory-lock" });
    }
    setTab("loot");
  }

  function toggleStatAccordion(charId: string) {
    setExpandedStatCharIds((prev) =>
      prev.includes(charId)
        ? prev.filter((id) => id !== charId)
        : [...prev, charId],
    );
  }

  function handleDmForceCloseAll() {
    if (!victory) return;
    startTransition(async () => {
      await forceCloseBossVictoryAction({
        campaignId: victory.campaignId,
        victoryId: victory.victoryId,
      });
      setOpen(false);
      toast.info("Layar Boss Dikalahkan ditutup paksa untuk semua pemain.");
    });
  }

  function handleClaimLoot(item: VictoryLootPoolItem) {
    if (!victory || claimingLockRef.current) return;
    if (!myCharacterId) {
      toast.error("Tautkan karaktermu ke campaign untuk mengklaim loot.");
      return;
    }
    claimingLockRef.current = true;
    setClaimingId(item.lootId);
    startTransition(async () => {
      try {
        const res = await claimBossVictoryLootAction({
          campaignId: victory.campaignId,
          encounterId: victory.encounterId,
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
          markLootClaimed(scopedVictoryClaimBucket, item.lootId);
          setOverweightState(null);
          toast.success(
            `🎁 ${item.quantity}× ${item.name} berhasil masuk ke Tas karaktermu!`,
          );
          onLootClaimed?.();
        }
      } finally {
        claimingLockRef.current = false;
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
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && isCloseLocked) {
            showCloseLockedWarning();
            return;
          }
          setLockWarningText(null);
          setOpen(nextOpen);
        }}
      >
        <DialogContent
          showCloseButton={false}
          onTouchMove={(e) => e.stopPropagation()}
          onPointerDownOutside={(e) => {
            if (isCloseLocked) {
              e.preventDefault();
              showCloseLockedWarning();
            }
          }}
          onInteractOutside={(e) => {
            if (isCloseLocked) e.preventDefault();
          }}
          onEscapeKeyDown={(e) => {
            if (isCloseLocked) {
              e.preventDefault();
              showCloseLockedWarning();
            }
          }}
          className={cn(
            "!flex !flex-col !overflow-hidden border-2 border-gold/65 bg-[#0d1017]/95 !p-0 !gap-0 text-parchment shadow-[0_24px_80px_rgba(0,0,0,0.94)]",
            isLandscapeFullscreen
              ? "!w-[min(460px,90%)] !max-w-[90%] !h-[86%] !max-h-[86%]"
              : "w-[95vw] max-w-2xl h-[85dvh] max-h-[85dvh] sm:h-[78dvh] sm:max-h-[640px]",
          )}
        >
          {/* Fixed Super-Thin Header + Tabs (never shifts height or width when switching tabs!) */}
          <DialogHeader
            className={cn(
              "relative shrink-0 border-b border-gold/30 bg-gradient-to-r from-[#2c1f0e] via-obsidian to-[#221218] text-left",
              isLandscapeFullscreen ? "px-2.5 py-1.5 space-y-1" : "px-4 py-3 space-y-2.5",
            )}
          >
            {/* Top-Right Controls: Optional DM Force-Close + Close Button (🔒 ✕ when loot locked!) */}
            <div
              className={cn(
                "absolute z-10 flex items-center gap-1",
                isLandscapeFullscreen ? "top-1.5 right-2" : "top-2.5 right-2.5",
              )}
            >
              {isDm && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleDmForceCloseAll}
                  title="Tutup paksa pop-up di layar semua pemain (gunakan jika tas pemain penuh)"
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/15 font-semibold text-amber-200 transition-colors hover:bg-amber-500/30 disabled:opacity-50",
                    isLandscapeFullscreen ? "h-6 px-1.5 text-[9px]" : "h-7 px-2 text-[10px]",
                  )}
                >
                  <AlertTriangle className="size-3" />
                  <span>Paksa Tutup</span>
                </button>
              )}
              <button
                type="button"
                title={
                  isCloseLocked
                    ? `Ambil semua loot (${remainingClaimableCount} tersisa) dulu sebelum menutup`
                    : "Tutup"
                }
                aria-label={isCloseLocked ? "Terkunci sampai semua loot diklaim" : "Tutup"}
                onClick={() => {
                  if (isCloseLocked) {
                    showCloseLockedWarning();
                    return;
                  }
                  setLockWarningText(null);
                  setOpen(false);
                }}
                className={cn(
                  "flex items-center justify-center gap-0.5 rounded-md border transition-colors",
                  isLandscapeFullscreen
                    ? isCloseLocked
                      ? "h-6 px-1.5"
                      : "size-6"
                    : isCloseLocked
                      ? "h-7 px-2"
                      : "size-7",
                  isCloseLocked
                    ? "border-amber-400/55 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                    : "border-border bg-abyss/80 text-parchment hover:border-gold hover:bg-gold hover:text-abyss",
                )}
              >
                {isCloseLocked ? (
                  <>
                    <Lock className="size-3" />
                    <X className="size-3" />
                  </>
                ) : (
                  <X className={isLandscapeFullscreen ? "size-3.5" : "size-4"} />
                )}
              </button>
            </div>
            <div
              className={cn(
                "flex items-center",
                isDm ? "pr-28" : isCloseLocked ? "pr-12" : "pr-8",
                isLandscapeFullscreen ? "gap-1.5" : "gap-3",
              )}
            >
              <div
                className={cn(
                  "relative shrink-0 overflow-hidden rounded-md border border-gold/70 bg-abyss shadow",
                  isLandscapeFullscreen ? "size-7" : "size-12",
                )}
              >
                <SafePortraitImage
                  src={victory.bossPortraitUrl}
                  alt={victory.bossName}
                  className={cn(
                    "size-full",
                    victory.bossPortraitUrl?.startsWith("/sprites/")
                      ? "p-0.5 object-contain [image-rendering:pixelated]"
                      : "object-cover",
                  )}
                  fallback={
                    <div className="flex size-full items-center justify-center text-gold">
                      <Trophy className={isLandscapeFullscreen ? "size-3.5" : "size-6"} />
                    </div>
                  }
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1">
                  <Badge
                    className={cn(
                      "bg-gold text-abyss font-bold uppercase tracking-wider px-1.5 py-0",
                      isLandscapeFullscreen ? "text-[8.5px]" : "text-[9.5px]",
                    )}
                  >
                    <Swords className="mr-0.5 size-2.5" /> Boss Dikalahkan!
                  </Badge>
                  <DialogTitle
                    className={cn(
                      "font-display font-bold text-gold-bright truncate",
                      isLandscapeFullscreen ? "text-xs" : "text-lg",
                    )}
                  >
                    {victory.bossName}
                  </DialogTitle>
                  <Badge
                    variant="outline"
                    className="border-gold/40 bg-abyss font-mono text-[9px] text-gold-bright px-1 py-0"
                  >
                    {victory.bossCrLabel}
                  </Badge>
                  <Badge
                    variant="outline"
                    className="border-border bg-abyss font-mono text-[9px] text-ink-secondary px-1 py-0"
                  >
                    {victory.roundsCount}R
                  </Badge>
                </div>
                {!isLandscapeFullscreen && (
                  <DialogDescription className="text-[11px] text-ink-secondary truncate mt-0.5">
                    {victory.encounterName}
                  </DialogDescription>
                )}
                {isLandscapeFullscreen && (
                  <DialogDescription className="sr-only">
                    {victory.encounterName}
                  </DialogDescription>
                )}
              </div>
            </div>

            {/* Transient Warning Pill — ONLY shown when player tries to close while loot remains */}
            {lockWarningText && isCloseLocked && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 rounded border border-amber-400/60 bg-amber-500/20 px-2 py-1 text-[10px] font-semibold text-amber-100"
              >
                <span className="truncate">{lockWarningText}</span>
              </div>
            )}

            {/* 2 Compact Tabs: Ringkasan & Statistik | Loot & Klaim */}
            <div className="grid grid-cols-2 gap-1 rounded-md bg-abyss/90 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab("summary")}
                className={cn(
                  "flex items-center justify-center gap-1 rounded font-semibold transition-colors",
                  isLandscapeFullscreen ? "py-0.5 text-[10px]" : "py-1.5 text-xs",
                  tab === "summary"
                    ? "bg-gold text-abyss"
                    : "text-ink-secondary hover:text-parchment",
                )}
              >
                <Trophy className="size-3" /> Ringkasan &amp; Statistik
              </button>
              <button
                type="button"
                onClick={() => setTab("loot")}
                className={cn(
                  "flex items-center justify-center gap-1 rounded font-semibold transition-colors",
                  isLandscapeFullscreen ? "py-0.5 text-[10px]" : "py-1.5 text-xs",
                  tab === "loot"
                    ? "bg-gold text-abyss"
                    : "text-ink-secondary hover:text-parchment",
                )}
              >
                <Gift className="size-3" /> Loot &amp; Klaim (
                {victory.lootPool.length})
              </button>
            </div>
          </DialogHeader>

          {/* Fixed-Size Internal Scrollable Body (iOS Safari smooth scroll + stopPropagation so Battle Map never traps vertical swipe!) */}
          <div
            onTouchMove={(e) => e.stopPropagation()}
            style={{
              WebkitOverflowScrolling: "touch",
              transform: "translateZ(0)",
            }}
            className={cn(
              "flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden text-xs",
              isLandscapeFullscreen ? "p-2.5 pb-6 space-y-2" : "p-3.5 pb-8 space-y-3",
            )}
          >
            {tab === "summary" ? (
              <>
                {/* Compact XP, Gold & MVP Row */}
                <div
                  className={cn(
                    "grid gap-1.5",
                    victory.mvpCharacterName && isLandscapeFullscreen
                      ? "grid-cols-3"
                      : "grid-cols-2",
                  )}
                >
                  <div className="rounded-md border border-gold/40 bg-abyss/85 px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                      XP
                    </span>
                    <span className="font-mono text-sm sm:text-base font-bold text-gold-bright">
                      +{victory.xpEach}
                    </span>
                  </div>
                  <div className="rounded-md border border-emerald-rpg/45 bg-abyss/85 px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                      Koin
                    </span>
                    <span className="font-mono text-sm sm:text-base font-bold text-emerald-300 inline-flex items-center gap-1">
                      <Coins className="size-3.5 text-gold" />+
                      {formatCopperShort(victory.copperEach)}
                    </span>
                  </div>
                  {victory.mvpCharacterName && isLandscapeFullscreen && (
                    <div className="rounded-md border border-gold/70 bg-gradient-to-r from-[#34260e] to-abyss/90 px-2.5 py-1.5 flex items-center justify-between gap-1.5 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Crown className="size-3.5 shrink-0 text-gold-bright" />
                        <span className="font-display text-xs font-bold text-gold-bright truncate">
                          {victory.mvpCharacterName}
                        </span>
                      </div>
                      {victory.lootPool.some((i) => i.mvpOnly) && (
                        <button
                          type="button"
                          onClick={() => setTab("loot")}
                          className="shrink-0 rounded bg-gold px-1.5 py-0.5 text-[9.5px] font-bold text-abyss hover:bg-gold-bright"
                        >
                          Loot
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Portrait MVP Highlight Card (compact) */}
                {victory.mvpCharacterName && !isLandscapeFullscreen && (
                  <div className="rounded-md border border-gold/70 bg-gradient-to-r from-[#34260e] via-abyss/90 to-[#18202c] px-3 py-2 flex items-center justify-between gap-2.5 shadow">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-gold bg-gold/20 text-gold-bright">
                        <Crown className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="inline-flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider text-gold">
                          <Crown className="size-3 shrink-0" /> MVP Pertarungan
                        </p>
                        <p className="font-display text-sm font-bold text-parchment truncate">
                          {victory.mvpCharacterName}
                        </p>
                      </div>
                    </div>
                    {victory.lootPool.some((i) => i.mvpOnly) && (
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => setTab("loot")}
                        className="bg-gold text-abyss font-bold hover:bg-gold-bright shrink-0 h-7 text-[10.5px]"
                      >
                        <Sparkles className="size-3" /> Lihat Loot
                      </Button>
                    )}
                  </div>
                )}

                {/* Per-Player Contribution Stats (Clickable Accordion for Weapon/Spell Damage Breakdown!) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">
                      Statistik Kontribusi Pemain
                    </p>
                    <span className="text-[9.5px] text-ink-muted">
                      Klik kartu untuk detail damage
                    </span>
                  </div>
                  {victory.playerStats.length === 0 ? (
                    <p className="rounded border border-dashed border-border py-4 text-center text-[11px] text-ink-muted">
                      Belum ada catatan statistik per karakter pada encounter ini.
                    </p>
                  ) : (
                    <div
                      className={cn(
                        "grid gap-1.5 items-start",
                        isLandscapeFullscreen ? "grid-cols-2" : "grid-cols-1",
                      )}
                    >
                      {victory.playerStats.map((st) => {
                        const isMvp = st.characterId === victory.mvpCharacterId;
                        const isExpanded = expandedStatCharIds.includes(
                          st.characterId,
                        );
                        const breakdown = st.damageBreakdown ?? [];
                        return (
                          <div
                            key={st.characterId}
                            className={cn(
                              "rounded-md border transition-colors",
                              isMvp
                                ? "border-gold/60 bg-gold/10"
                                : "border-border bg-abyss/75 hover:border-gold/40",
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => toggleStatAccordion(st.characterId)}
                              aria-expanded={isExpanded}
                              className="w-full text-left px-2 py-1.5 space-y-1 focus:outline-none"
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="inline-flex items-center gap-1 font-display text-xs font-bold text-parchment truncate">
                                    {isMvp && <Crown className="size-3 shrink-0 text-gold" />}
                                    <span className="truncate">{st.characterName}</span>
                                  </span>
                                  {st.className && (
                                    <span className="text-[9.5px] text-ink-muted truncate">
                                      {st.className}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  {isMvp && (
                                    <Badge className="bg-gold text-abyss font-bold text-[8.5px] px-1 py-0 h-3.5">
                                      MVP
                                    </Badge>
                                  )}
                                  {isExpanded ? (
                                    <ChevronUp className="size-3.5 text-gold" />
                                  ) : (
                                    <ChevronDown className="size-3.5 text-ink-muted" />
                                  )}
                                </div>
                              </div>

                              <div className="grid grid-cols-6 gap-1 font-mono text-[9.5px]">
                                <div className="rounded bg-obsidian px-1 py-0.5 text-center">
                                  <span className="block text-[8px] text-ink-muted">DMG</span>
                                  <span className="font-bold text-crimson-soft">{st.damageDealt}</span>
                                </div>
                                <div className="rounded bg-obsidian px-1 py-0.5 text-center">
                                  <span className="block text-[8px] text-ink-muted">HIT</span>
                                  <span className="font-bold text-parchment">{st.hits}</span>
                                </div>
                                <div className="rounded bg-obsidian px-1 py-0.5 text-center">
                                  <span className="block text-[8px] text-ink-muted">CRIT</span>
                                  <span className="font-bold text-gold-bright">{st.criticalHits}</span>
                                </div>
                                <div className="rounded bg-obsidian px-1 py-0.5 text-center">
                                  <span className="block text-[8px] text-ink-muted">HEAL</span>
                                  <span className="font-bold text-emerald-300">
                                    <Heart className="inline size-2 mr-0.5" />
                                    {st.totalHeal}
                                  </span>
                                </div>
                                <div className="rounded bg-obsidian px-1 py-0.5 text-center">
                                  <span className="block text-[8px] text-ink-muted">TANK</span>
                                  <span className="font-bold text-sky-300">
                                    <Shield className="inline size-2 mr-0.5" />
                                    {st.damageTaken}
                                  </span>
                                </div>
                                <div className="rounded bg-obsidian px-1 py-0.5 text-center">
                                  <span className="block text-[8px] text-ink-muted">UTIL</span>
                                  <span className="font-bold text-purple-300">{st.utilitySuccesses}</span>
                                </div>
                              </div>
                            </button>

                            {/* Accordion Detail: Weapon / Spell Damage Breakdown */}
                            {isExpanded && (
                              <div className="border-t border-border/70 bg-obsidian/80 px-2.5 py-2 space-y-1.5">
                                <p className="text-[9.5px] font-semibold uppercase tracking-wider text-gold-bright">
                                  Rincian Damage (Senjata &amp; Spell)
                                </p>
                                {breakdown.length > 0 ? (
                                  <div className="space-y-1">
                                    {breakdown.map((src) => (
                                      <div
                                        key={src.sourceName}
                                        className="flex items-center justify-between gap-2 rounded border border-border/60 bg-abyss/80 px-2 py-1 text-[10.5px]"
                                      >
                                        <span className="inline-flex items-center gap-1.5 font-medium text-parchment truncate">
                                          {src.sourceKind === "spell" ? (
                                            <Wand2 className="size-3 shrink-0 text-purple-300" />
                                          ) : (
                                            <Swords className="size-3 shrink-0 text-gold" />
                                          )}
                                          <span className="truncate">{src.sourceName}</span>
                                        </span>
                                        <span className="shrink-0 font-mono text-[10px] flex items-center gap-1.5">
                                          <span className="font-bold text-crimson-soft">
                                            {src.damage} DMG
                                          </span>
                                          <span className="text-ink-secondary">
                                            · {src.hits} Hit
                                          </span>
                                          {src.crits > 0 && (
                                            <span className="font-bold text-gold-bright">
                                              · {src.crits} Crit
                                            </span>
                                          )}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                ) : st.damageDealt > 0 ? (
                                  <div className="flex items-center justify-between gap-2 rounded border border-border/60 bg-abyss/80 px-2 py-1 text-[10.5px]">
                                    <span className="inline-flex items-center gap-1.5 text-parchment">
                                      <Swords className="size-3 text-gold" />
                                      Total Serangan &amp; Spell
                                    </span>
                                    <span className="font-mono text-[10px] text-ink-secondary">
                                      <strong className="text-crimson-soft">
                                        {st.damageDealt} DMG
                                      </strong>{" "}
                                      · {st.hits} Hit
                                      {st.criticalHits > 0
                                        ? ` · ${st.criticalHits} Crit`
                                        : ""}
                                    </span>
                                  </div>
                                ) : (
                                  <p className="text-[10px] text-ink-muted italic">
                                    Tidak ada damage langsung tercatat (fokus support, heal, atau tank).
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* TAB 2: LOOT & KLAIM (Compact 2-Column Grid in Landscape!) */
              <div className="space-y-2.5">
                {victory.lootPool.length === 0 ? (
                  <p className="rounded border border-dashed border-border py-6 text-center text-[11px] text-ink-muted">
                    Tidak ada item loot tambahan pada encounter ini — XP &amp; Koin sudah masuk otomatis ke Character Sheet.
                  </p>
                ) : (
                  <>
                    {/* 1. MVP Exclusive Rare Item */}
                    {mvpItems.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gold-bright flex items-center gap-1">
                          <Crown className="size-3 text-gold" /> Item Rare Eksklusif MVP
                        </p>
                        <div
                          className={cn(
                            "grid gap-1.5",
                            isLandscapeFullscreen && mvpItems.length > 1
                              ? "grid-cols-2"
                              : "grid-cols-1",
                          )}
                        >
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
                              className="flex items-center justify-between gap-2 rounded-md border border-gold/70 bg-gradient-to-r from-[#2e2310] via-abyss/90 to-obsidian px-2.5 py-2"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={
                                    item.iconUrl ||
                                    resolveItemIconUrl(item.name, item.category)
                                  }
                                  alt={item.name}
                                  className="size-9 shrink-0 rounded border border-gold/60 bg-obsidian object-contain p-0.5"
                                />
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-1">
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
                                      className="font-display text-xs font-bold text-gold-bright truncate"
                                    >
                                      {item.name}
                                    </ItemDetailTooltip>
                                    <Badge
                                      variant="outline"
                                      className={cn(
                                        "text-[8.5px] px-1 py-0 capitalize",
                                        RARITY_BADGE_STYLE[item.rarity] ??
                                          RARITY_BADGE_STYLE.rare,
                                      )}
                                    >
                                      {item.rarity.replace("_", " ")}
                                    </Badge>
                                    <span className="inline-flex items-center gap-0.5 font-mono text-[9.5px] text-ink-muted">
                                      <Scale className="size-2.5" /> {item.weight} lb
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-ink-secondary line-clamp-1">
                                    {item.description}
                                  </p>
                                </div>
                              </div>

                              <div className="shrink-0">
                                {isDm ? (
                                  <Badge className="inline-flex items-center gap-1 border border-gold/45 bg-gold/15 text-gold-bright text-[9.5px]">
                                    <Crown className="size-3 shrink-0" /> MVP: {victory.mvpCharacterName ?? "MVP"}
                                  </Badge>
                                ) : check.reason === "already_claimed" ? (
                                  <Badge className="bg-emerald-rpg text-parchment font-semibold text-[9.5px]">
                                    <Check className="mr-0.5 size-2.5" /> Diklaim
                                  </Badge>
                                ) : check.allowed ? (
                                  <Button
                                    type="button"
                                    size="xs"
                                    disabled={busy}
                                    onClick={() => handleClaimLoot(item)}
                                    className="h-7 px-2 bg-gold text-abyss font-bold hover:bg-gold-bright text-[10.5px]"
                                  >
                                    {busy ? (
                                      <Loader2 className="size-3 animate-spin" />
                                    ) : (
                                      <Crown className="size-3" />
                                    )}
                                    Klaim
                                  </Button>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded border border-border bg-obsidian px-1.5 py-0.5 text-[9.5px] text-ink-muted">
                                    <Lock className="size-2.5 text-gold/70" />
                                    MVP
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                        </div>
                      </div>
                    )}

                    {/* 2. Shared Loot Pool (Compact 2-Col Grid in Landscape) */}
                    {sharedItems.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                            <Gift className="size-3" /> Loot Bersama (Jatah Tiap Pemain)
                          </p>
                          <span className="text-[9.5px] text-ink-muted">
                            Tiap pemain klaim 1×
                          </span>
                        </div>

                        <div
                          className={cn(
                            "grid gap-1.5",
                            isLandscapeFullscreen ? "grid-cols-2" : "grid-cols-1",
                          )}
                        >
                          {sharedItems.map((item) => {
                            const claimed = claimedIds.includes(item.lootId);
                            const busy = isPending && claimingId === item.lootId;

                            return (
                              <div
                                key={item.lootId}
                                className="flex items-center justify-between gap-2 rounded-md border border-border bg-abyss/80 px-2.5 py-1.5"
                              >
                                <div className="flex items-center gap-2 min-w-0">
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
                                    className="size-8 shrink-0 rounded border border-border bg-obsidian object-contain p-0.5"
                                  />
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1">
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
                                        className="font-semibold text-[11.5px] text-parchment truncate"
                                      >
                                        {item.quantity > 1
                                          ? `${item.quantity}× `
                                          : ""}
                                        {item.name}
                                      </ItemDetailTooltip>
                                      <span className="font-mono text-[9px] text-ink-muted">
                                        {item.weight} lb
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-ink-secondary line-clamp-1">
                                      {item.description}
                                    </p>
                                  </div>
                                </div>

                                <div className="shrink-0">
                                  {isDm ? (
                                    <Badge
                                      variant="outline"
                                      className="border-emerald-rpg/40 text-[9px] text-emerald-300 px-1.5 py-0"
                                    >
                                      Party
                                    </Badge>
                                  ) : claimed ? (
                                    <Badge className="bg-emerald-rpg text-parchment font-semibold text-[9.5px]">
                                      <Check className="mr-0.5 size-2.5" /> Klaim
                                    </Badge>
                                  ) : (
                                    <Button
                                      type="button"
                                      size="xs"
                                      disabled={busy || !myCharacterId}
                                      onClick={() => handleClaimLoot(item)}
                                      className="h-7 px-2 bg-emerald-rpg text-parchment font-semibold hover:bg-emerald-rpg/90 text-[10.5px]"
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
          onTouchMove={(e) => e.stopPropagation()}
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
                      {canClaimNow ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <Check className="size-3.5 shrink-0" /> Kapasitas sudah cukup! Klik tombol di bawah untuk mengklaim loot.
                        </span>
                      ) : (
                        `Masih kelebihan ${overBy} lb — buang minimal ${overBy} lb lagi.`
                      )}
                    </p>
                  </div>

                  <div
                    onTouchMove={(e) => e.stopPropagation()}
                    style={{
                      WebkitOverflowScrolling: "touch",
                      transform: "translateZ(0)",
                    }}
                    className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y space-y-1.5 pr-1 text-xs"
                  >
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
                      className="min-w-0 max-w-full overflow-hidden bg-emerald-rpg text-parchment font-bold hover:bg-emerald-rpg/90 disabled:opacity-45"
                    >
                      <Gift className="size-3.5 shrink-0" />{" "}
                      <span className="truncate">
                        Klaim {overweightState.lootItem.name}
                      </span>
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
