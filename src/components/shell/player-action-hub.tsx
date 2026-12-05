"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  Compass,
  Dices,
  Eye,
  Heart,
  Loader2,
  Lock,
  Moon,
  Sparkles,
  Store,
  Sun,
  Swords,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { SkillCheckRequestView } from "@/lib/data/skill-checks-data";
import type { ActiveCampaignHandout } from "@/lib/data/handouts-data";
import type {
  CampaignLiveExtras,
  PlayerCharacterHudSnapshot,
} from "@/lib/data/player-hud-data";
import type { VillageShopCatalog } from "@/game/adventures/shops";
import { formatCheckWithModifier } from "@/game/skills/check-engine";
import { resolveSkillCheckRequestAction } from "@/app/(app)/skill-checks/actions";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { useBodyScrollLock } from "@/hooks/use-body-scroll-lock";
import { fetchCampaignLiveDeduped } from "@/lib/realtime/campaign-live-client";
import { useDiceOverlayStore } from "@/stores/dice-overlay-store";
import { usePlayerHubStore } from "@/stores/player-hub-store";
import { useSkillCheckPermissionStore } from "@/stores/skill-check-permission-store";
import { useBossVictoryStore } from "@/stores/boss-victory-store";
import type { BossVictoryPayload } from "@/game/combat/boss-victory";
import { BossVictoryDialog } from "@/components/combat/boss-victory-dialog";
import {
  VillageShopModal,
  type ShopBuyerCharacter,
} from "@/components/campaigns/village-shop-modal";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { PlayerQuickCharacterDrawer } from "@/components/shell/player-quick-character-drawer";
import { SoftRefreshButton } from "@/components/shell/soft-refresh-button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface PlayerActionHubProps {
  campaignId: string;
  currentUserId: string;
  initialShopOpen: boolean;
  initialSkillChecks: SkillCheckRequestView[];
  initialHandout: ActiveCampaignHandout | null;
  initialCharacter: PlayerCharacterHudSnapshot | null;
  initialExtras: CampaignLiveExtras;
}

interface LiveStateSnapshot {
  campaignId: string;
  shopOpen: boolean;
  campaignShop: VillageShopCatalog | null;
  hasActiveCombat: boolean;
  activeEncounterName: string | null;
  activeTurnCharacterId?: string | null;
  skillCheckRequests: SkillCheckRequestView[];
  activeHandout: ActiveCampaignHandout | null;
  activePlayerCharacter: PlayerCharacterHudSnapshot | null;
}

type HubSectionKey = "checks" | "handout" | "shop" | "combat";

/**
 * Player Center-Screen DM Event Pop-ups + Bottom-Right Floating Action Hub ("Pusat Aksi Pemain"):
 * 1. Automatically pops up a center-screen Dialog for incoming DM events:
 *    - Skill Check Request (Roll Dice)
 *    - DM Opened Village/Tavern Shop
 *    - DM Activated Short / Long Rest
 *    (Handouts pop up via LiveHandoutOverlay and reopen seamlessly from this Hub!)
 * 2. Tap backdrop or × to dismiss any pop-up without losing pending actions.
 * 3. Bottom-right Floating Action Button (FAB) with live badge count opens a categorized panel
 *    with expandable sections: Cek Skill Aktif, Handout dari DM, Toko/Kedai, Pertarungan Aktif,
 *    and Karakter & Companion.
 */
export function PlayerActionHub({
  campaignId,
  currentUserId,
  initialShopOpen,
  initialSkillChecks,
  initialHandout,
  initialCharacter,
  initialExtras,
}: PlayerActionHubProps) {
  const requestOpenHandout = usePlayerHubStore((s) => s.requestOpenHandout);

  const [hubOpen, setHubOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  useBodyScrollLock(hubOpen);
  const [expandedSections, setExpandedSections] = useState<
    Record<HubSectionKey, boolean>
  >({
    checks: true,
    handout: true,
    shop: true,
    combat: true,
  });

  // Live synced state fetched from `/api/campaign-live` (<500ms)
  const [liveState, setLiveState] = useState<LiveStateSnapshot | null>(null);
  const fetchSeqRef = useRef(0);

  // Center-screen modal states (tap backdrop to close cleanly!)
  const [activeCheckModalId, setActiveCheckModalId] = useState<string | null>(
    null,
  );
  const [dismissedCheckModalIds, setDismissedCheckModalIds] = useState<
    string[]
  >([]);
  const [shopNoticeOpen, setShopNoticeOpen] = useState(false);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [restNotice, setRestNotice] = useState<{
    restType: "short" | "long";
    restedCount: number;
  } | null>(null);

  const [isRolling, startRollTransition] = useTransition();

  // Track previous shopOpen state so flipping false -> true auto-pops the center-screen Shop notice
  const prevShopOpenRef = useRef<boolean>(initialShopOpen);

  const effectiveSkillChecks = useMemo(
    () =>
      liveState?.campaignId === campaignId
        ? liveState.skillCheckRequests
        : initialSkillChecks,
    [liveState, campaignId, initialSkillChecks],
  );
  const effectiveHandout = useMemo(
    () =>
      liveState?.campaignId === campaignId
        ? liveState.activeHandout
        : initialHandout,
    [liveState, campaignId, initialHandout],
  );
  const effectiveShopOpen =
    liveState?.campaignId === campaignId ? liveState.shopOpen : initialShopOpen;
  const effectiveShopCatalog =
    liveState?.campaignId === campaignId
      ? liveState.campaignShop
      : initialExtras.campaignShop;
  const effectiveHasCombat =
    liveState?.campaignId === campaignId
      ? liveState.hasActiveCombat
      : initialExtras.hasActiveCombat;
  const effectiveEncounterName =
    liveState?.campaignId === campaignId
      ? liveState.activeEncounterName
      : initialExtras.activeEncounterName;
  const effectiveActiveTurnCharId =
    liveState?.campaignId === campaignId
      ? liveState.activeTurnCharacterId
      : (initialExtras.activeTurnCharacterId ?? null);
  const effectiveCharacter =
    liveState?.campaignId === campaignId
      ? liveState.activePlayerCharacter
      : initialCharacter;

  const pendingForMe = useMemo(
    () =>
      effectiveSkillChecks.filter(
        (r) => r.status === "pending" && r.target_user_id === currentUserId,
      ),
    [effectiveSkillChecks, currentUserId],
  );

  // Keep DM skill-check permission store in sync across all routes (Character Sheet & HUD)
  const setPendingForCampaign = useSkillCheckPermissionStore(
    (s) => s.setPendingForCampaign,
  );
  useEffect(() => {
    setPendingForCampaign(campaignId, pendingForMe.length);
  }, [campaignId, pendingForMe.length, setPendingForCampaign]);

  // Determine which pending Skill Check should show in the Center-Screen Pop-up:
  // Either an explicitly clicked check from the Hub, OR the newest undismissed pending check!
  const modalSkillCheck = useMemo(() => {
    if (activeCheckModalId) {
      const exact = pendingForMe.find((r) => r.id === activeCheckModalId);
      if (exact) return exact;
    }
    return (
      pendingForMe.find((r) => !dismissedCheckModalIds.includes(r.id)) ?? null
    );
  }, [activeCheckModalId, pendingForMe, dismissedCheckModalIds]);

  const fetchLive = useCallback(
    async (opts?: { checkShopPopup?: boolean; force?: boolean }) => {
      const seq = ++fetchSeqRef.current;
      const json = await fetchCampaignLiveDeduped(campaignId, {
        force: opts?.force,
      });
      if (seq !== fetchSeqRef.current || !json) return;

      const nextShopOpen = Boolean(json.shopOpen);
      if (
        opts?.checkShopPopup &&
        nextShopOpen &&
        !prevShopOpenRef.current
      ) {
        setShopNoticeOpen(true);
      }
      if (!nextShopOpen) {
        setShopNoticeOpen(false);
        setShopModalOpen(false);
      }
      prevShopOpenRef.current = nextShopOpen;

      setLiveState({
        campaignId,
        shopOpen: nextShopOpen,
        campaignShop: json.campaignShop ?? null,
        hasActiveCombat: Boolean(json.hasActiveCombat),
        activeEncounterName: json.activeEncounterName ?? null,
        activeTurnCharacterId: json.activeTurnCharacterId ?? null,
        skillCheckRequests: Array.isArray(json.skillCheckRequests)
          ? json.skillCheckRequests
          : [],
        activeHandout: json.activeHandout ?? null,
        activePlayerCharacter: json.activePlayerCharacter ?? null,
      });
    },
    [campaignId],
  );

  useCampaignRealtime({
    campaignId,
    tables: [
      "skill_check_requests",
      "campaign_handouts",
      "campaigns",
      "characters",
      "encounters",
    ],
    events: [
      "skill_check",
      "handout",
      "shop",
      "rest",
      "combat",
      "character",
      "campaign",
      "proposal",
    ],
    debounceMs: 150,
    onUpdate: (eventType, source, meta) => {
      // Live feedback when DM approves/rejects a player's Quest proposal
      if (eventType === "proposal" && meta) {
        const targetUid =
          typeof meta.targetUserId === "string" ? meta.targetUserId : null;
        if (targetUid === currentUserId) {
          const summary =
            typeof meta.summary === "string"
              ? meta.summary
              : source === "approved"
                ? "DM menyetujui ajuan aksimu!"
                : "DM menolak ajuan aksimu.";
          if (source === "approved") {
            toast.success(summary, { id: "player-proposal-decision" });
            void fetchLive({ force: true });
          } else if (source === "rejected") {
            toast.error(summary, { id: "player-proposal-decision" });
          }
        }
        return;
      }

      // Live Combat Phase Announcements (Phase 1 Prep / Phase 2 Initiative / Phase 3 Combat Active)
      if (eventType === "combat" && source === "phase_changed" && meta) {
        const phase = typeof meta.phase === "string" ? meta.phase : "";
        const encName =
          typeof meta.encounterName === "string" ? meta.encounterName : "Pertarungan";
        if (phase === "prep") {
          toast.info(
            `🛡️ Fase Persiapan — Atur Formasi! (${encName}) Geser tokenmu di Battle Map sebelum ronde 1 dimulai.`,
            { id: "combat-phase-live", duration: 5000 },
          );
        } else if (phase === "initiative") {
          toast.info(
            `🎲 Roll Initiative Party! Lempar 1d20 + DEX untuk menentukan urutan giliran di ${encName}.`,
            { id: "combat-phase-live", duration: 5000 },
          );
        } else if (phase === "active") {
          toast.success(
            `⚔️ PERTARUNGAN DIMULAI! (${encName}) Token hanya bisa digeser saat giliran aktifmu.`,
            { id: "combat-phase-live", duration: 5000 },
          );
        }
        void fetchLive({ force: true });
        return;
      }

      // Live Boss Victory Pop-Up broadcast from DM ("⚔️ Boss Dikalahkan")
      if (eventType === "combat" && source === "boss_victory" && meta) {
        if (meta.victory && typeof meta.victory === "object") {
          useBossVictoryStore
            .getState()
            .showBossVictory(meta.victory as BossVictoryPayload);
        }
        void fetchLive({ force: true });
        return;
      }

      // Live party spell cast notice ("Ash menggunakan Fire Bolt!")
      if (eventType === "combat" && source === "spell_cast" && meta) {
        if (typeof meta.summary === "string") {
          toast.info(meta.summary, { id: "combat-spell-live", duration: 4500 });
        }
        void fetchLive({ force: false });
        return;
      }

      // Live Quest/NPC item granted by DM -> auto-dismissing toast + instant Tas refresh!
      if (eventType === "character" && source === "item_granted" && meta) {
        const recipients = Array.isArray(meta.recipients)
          ? (meta.recipients as Array<{ userId?: string }>)
          : [];
        const isRecipient = recipients.some((r) => r?.userId === currentUserId);
        if (isRecipient) {
          const itemName =
            typeof meta.itemName === "string" ? meta.itemName : "Item Baru";
          const qty = typeof meta.quantity === "number" ? meta.quantity : 1;
          const giver =
            typeof meta.giverName === "string" ? meta.giverName : "DM";
          toast.success(
            `🎁 Kamu menerima ${qty}× ${itemName} dari ${giver}! (Masuk Tas · 📜 Quest)`,
            { id: "item-granted-live", duration: 4500 },
          );
          void fetchLive({ force: true });
        }
        return;
      }

      // Live Animal Companion granted by DM -> 0ms instant Avatar HUD update + auto-dismissing toast!
      if (eventType === "character" && source === "companion_granted" && meta) {
        const targetUid =
          typeof meta.targetUserId === "string" ? meta.targetUserId : null;
        if (targetUid === currentUserId) {
          const companionName =
            typeof meta.companionName === "string"
              ? meta.companionName
              : "Companion Satwa";
          const companionDesc =
            typeof meta.description === "string" ? meta.description : null;
          toast.success(
            `🐾 ${companionName} kini menjadi Companion setiamu! Lihat di Avatar HUD.`,
            { id: "companion-granted-live", duration: 4500 },
          );
          setLiveState((prev) => {
            const baseChar = prev?.activePlayerCharacter ?? initialCharacter;
            return {
              campaignId,
              shopOpen: prev?.shopOpen ?? initialShopOpen,
              campaignShop: prev?.campaignShop ?? initialExtras.campaignShop,
              hasActiveCombat:
                prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
              activeEncounterName:
                prev?.activeEncounterName ?? initialExtras.activeEncounterName,
              activeTurnCharacterId:
                prev?.activeTurnCharacterId ??
                initialExtras.activeTurnCharacterId ??
                null,
              skillCheckRequests:
                prev?.skillCheckRequests ?? initialSkillChecks,
              activeHandout: prev?.activeHandout ?? initialHandout,
              activePlayerCharacter: baseChar
                ? {
                    ...baseChar,
                    companion: {
                      name: companionName,
                      source: "Companion",
                      description: companionDesc,
                    },
                  }
                : null,
            };
          });
        }
        return;
      }

      // 0ms direct Broadcast state updates (avoids redundant HTTP/SSR calls!)
      if (eventType === "shop" && meta && typeof meta.shopOpen === "boolean") {
        const nextOpen = meta.shopOpen;
        if (nextOpen && !prevShopOpenRef.current) {
          setShopNoticeOpen(true);
        }
        if (!nextOpen) {
          setShopNoticeOpen(false);
          setShopModalOpen(false);
        }
        prevShopOpenRef.current = nextOpen;
        setLiveState((prev) => ({
          campaignId,
          shopOpen: nextOpen,
          campaignShop: prev?.campaignShop ?? initialExtras.campaignShop,
          hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
          activeEncounterName:
            prev?.activeEncounterName ?? initialExtras.activeEncounterName,
          skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
          activeHandout: prev?.activeHandout ?? initialHandout,
          activePlayerCharacter: prev?.activePlayerCharacter ?? initialCharacter,
        }));
        if (nextOpen && !(liveState?.campaignShop ?? initialExtras.campaignShop)) {
          void fetchLive({ checkShopPopup: false });
        }
        return;
      }

      if (eventType === "handout" && meta) {
        if (meta.dismissed === true) {
          setLiveState((prev) =>
            prev
              ? { ...prev, activeHandout: null }
              : {
                  campaignId,
                  shopOpen: initialShopOpen,
                  campaignShop: initialExtras.campaignShop,
                  hasActiveCombat: initialExtras.hasActiveCombat,
                  activeEncounterName: initialExtras.activeEncounterName,
                  skillCheckRequests: initialSkillChecks,
                  activeHandout: null,
                  activePlayerCharacter: initialCharacter,
                },
          );
          return;
        }
        if (meta.handout && typeof meta.handout === "object") {
          const h = meta.handout as ActiveCampaignHandout;
          setLiveState((prev) => ({
            campaignId,
            shopOpen: prev?.shopOpen ?? initialShopOpen,
            campaignShop: prev?.campaignShop ?? initialExtras.campaignShop,
            hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
            activeEncounterName:
              prev?.activeEncounterName ?? initialExtras.activeEncounterName,
            skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
            activeHandout: { ...h, pins: Array.isArray(h.pins) ? h.pins : [] },
            activePlayerCharacter: prev?.activePlayerCharacter ?? initialCharacter,
          }));
          return;
        }
      }

      if (eventType === "rest") {
        const restType =
          meta?.restType === "short" || source === "short" ? "short" : "long";
        const restedCount =
          typeof meta?.restedCount === "number" ? meta.restedCount : 1;
        setRestNotice({ restType, restedCount });
      }
      void fetchLive({
        checkShopPopup: eventType === "shop" || eventType === "campaign",
        force: source === "soft_refresh",
      });
    },
    refreshRouter: false,
  });

  // Auto-dismiss Short / Long Rest notice after 4.5s so players never have to close it manually
  useEffect(() => {
    if (!restNotice) return;
    const timer = setTimeout(() => {
      setRestNotice(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [restNotice]);

  function toggleSection(key: HubSectionKey) {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleRollSkillCheck(req: SkillCheckRequestView) {
    startRollTransition(async () => {
      const res = await resolveSkillCheckRequestAction({ requestId: req.id });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal melempar dadu cek skill.");
        return;
      }
      const d = res.data;
      setActiveCheckModalId(null);
      setDismissedCheckModalIds((prev) =>
        prev.includes(req.id) ? prev : [...prev, req.id],
      );

      useDiceOverlayStore.getState().triggerRoll({
        title: d.label,
        subtitle: d.characterName
          ? `${d.characterName}${
              req.roll_mode !== "normal"
                ? ` · ${req.roll_mode === "advantage" ? "Advantage" : "Disadvantage"}`
                : ""
            }`
          : undefined,
        naturalD20: d.naturalD20,
        mode:
          req.roll_mode === "advantage" || req.roll_mode === "disadvantage"
            ? req.roll_mode
            : "normal",
        modifier: d.modifier,
        total: d.rollTotal,
        breakdown: d.rollBreakdown,
        outcomeLabel:
          d.isSuccess === true
            ? "BERHASIL!"
            : d.isSuccess === false
              ? "GAGAL"
              : "LEMPARAN SELESAI",
        outcomeTone: d.isNat20
          ? "crit"
          : d.isNat1
            ? "fumble"
            : d.isSuccess === true
              ? "success"
              : d.isSuccess === false
                ? "fail"
                : "neutral",
        extraLine:
          !d.hideDc && d.dc !== null
            ? `Target DC ${d.dc}`
            : d.hideDc
              ? "DC Rahasia (DM)"
              : undefined,
      });

      await fetchLive();
    });
  }

  const hasActiveHandout = Boolean(effectiveHandout && effectiveHandout.is_active);
  const canUseShop = Boolean(
    effectiveShopOpen && effectiveShopCatalog && effectiveCharacter,
  );
  const hasOpenShop = Boolean(effectiveShopOpen && effectiveShopCatalog);

  // Build clear human-readable notification summary for the Aksi button & tooltip
  const activeNotifLabels = useMemo(() => {
    const items: string[] = [];
    if (pendingForMe.length > 0) {
      items.push(`${pendingForMe.length} Cek Skill`);
    }
    if (hasActiveHandout) {
      items.push("1 Handout");
    }
    if (hasOpenShop) {
      items.push("Toko Buka");
    }
    if (effectiveHasCombat) {
      items.push("Combat Aktif");
    }
    return items;
  }, [pendingForMe.length, hasActiveHandout, hasOpenShop, effectiveHasCombat]);

  const badgeCount =
    pendingForMe.length +
    (hasActiveHandout ? 1 : 0) +
    (hasOpenShop ? 1 : 0) +
    (effectiveHasCombat ? 1 : 0);

  function handleToggleHub() {
    setHubOpen((prev) => {
      const nextOpen = !prev;
      if (nextOpen) {
        const anyNotif =
          pendingForMe.length > 0 ||
          hasActiveHandout ||
          hasOpenShop ||
          effectiveHasCombat;
        // Auto-expand every category that currently has an active notification!
        setExpandedSections({
          checks: anyNotif ? pendingForMe.length > 0 : true,
          handout: hasActiveHandout,
          shop: hasOpenShop,
          combat: effectiveHasCombat,
        });
      }
      return nextOpen;
    });
  }

  const shopBuyerCharacters: ShopBuyerCharacter[] = effectiveCharacter
    ? [
        {
          id: effectiveCharacter.id,
          name: effectiveCharacter.name,
          ownerName: "Saya",
          level: effectiveCharacter.level,
          className: effectiveCharacter.className ?? "Petualang",
          pp: effectiveCharacter.pp,
          gp: effectiveCharacter.gp,
          ep: 0,
          sp: effectiveCharacter.sp,
          cp: effectiveCharacter.cp,
        },
      ]
    : [];

  return (
    <>
      {/* 1. CENTER-SCREEN POP-UP: Permintaan Cek Skill dari DM */}
      <Dialog
        open={Boolean(modalSkillCheck)}
        onOpenChange={(open) => {
          if (!open && modalSkillCheck) {
            setActiveCheckModalId(null);
            setDismissedCheckModalIds((prev) =>
              prev.includes(modalSkillCheck.id)
                ? prev
                : [...prev, modalSkillCheck.id],
            );
          }
        }}
      >
        {modalSkillCheck && (
          <DialogContent className="max-w-[92vw] sm:max-w-md border-2 border-gold bg-gradient-to-b from-[#261f12] via-obsidian to-[#11151d] p-5 text-parchment shadow-2xl">
            <DialogHeader className="text-left space-y-2 pr-6">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge className="bg-gold text-abyss font-bold text-[10px] uppercase tracking-wider">
                  <Sparkles className="mr-1 size-3" /> Izin Cek Skill dari DM
                </Badge>
                {modalSkillCheck.roll_mode === "advantage" && (
                  <Badge className="bg-emerald-rpg/35 border border-emerald-400/60 text-emerald-200 text-[10px] uppercase">
                    Advantage (DM)
                  </Badge>
                )}
                {modalSkillCheck.roll_mode === "disadvantage" && (
                  <Badge className="bg-crimson-rpg/35 border border-crimson-soft/60 text-red-200 text-[10px] uppercase">
                    Disadvantage (DM)
                  </Badge>
                )}
                {modalSkillCheck.dc !== null ? (
                  <Badge
                    variant="outline"
                    className="border-gold/50 bg-gold/10 font-mono text-[10px] text-gold-bright"
                  >
                    DC {modalSkillCheck.dc}
                  </Badge>
                ) : modalSkillCheck.hide_dc ? (
                  <Badge
                    variant="outline"
                    className="border-border bg-abyss text-[10px] text-ink-muted"
                  >
                    <Lock className="mr-1 size-2.5" /> DC Rahasia
                  </Badge>
                ) : null}
              </div>

              <DialogTitle className="font-display text-xl sm:text-2xl text-gold-bright leading-tight">
                {formatCheckWithModifier(
                  modalSkillCheck.label,
                  modalSkillCheck.computedModifier,
                )}
              </DialogTitle>
              <DialogDescription className="text-xs text-ink-secondary">
                Diminta oleh{" "}
                <span className="font-semibold text-parchment">
                  {modalSkillCheck.requesterName}
                </span>
                {modalSkillCheck.characterName
                  ? ` untuk ${modalSkillCheck.characterName}`
                  : ""}
                . Lemparan 1d20 + bonus dihitung otomatis di server (1× lemparan).
              </DialogDescription>
            </DialogHeader>

            <div className="mt-2 space-y-2.5">
              <Button
                type="button"
                size="lg"
                disabled={isRolling}
                onClick={() => handleRollSkillCheck(modalSkillCheck)}
                className="w-full bg-gold text-abyss font-bold text-sm hover:bg-gold-bright shadow-lg"
              >
                {isRolling ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Mengocok Dadu...
                  </>
                ) : (
                  <>
                    <Dices className="size-4" /> Lempar Dadu Sekarang
                  </>
                )}
              </Button>
              <p className="text-center text-[11px] text-ink-muted">
                Ketuk di luar pop-up untuk menutup sementara (tetap tersimpan di Pusat Aksi Pemain).
              </p>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* 2. CENTER-SCREEN POP-UP: DM Membuka Toko / Kedai */}
      <Dialog open={shopNoticeOpen} onOpenChange={setShopNoticeOpen}>
        <DialogContent className="max-w-[92vw] sm:max-w-md border-2 border-emerald-rpg/70 bg-gradient-to-b from-[#10241b] via-obsidian to-[#10141c] p-5 text-parchment shadow-2xl">
          <DialogHeader className="text-left space-y-2 pr-6">
            <Badge className="w-fit bg-emerald-rpg text-parchment font-bold text-[10px] uppercase tracking-wider">
              <Store className="mr-1 size-3" /> Toko Dibuka DM
            </Badge>
            <DialogTitle className="font-display text-xl text-gold-bright">
              {effectiveShopCatalog?.name.id ?? "Toko Desa & Kedai Dibuka!"}
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Dungeon Master baru saja membuka akses belanja untuk seluruh party. Kamu bisa membeli perbekalan, ramuan, atau senjata dengan koin karaktermu.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2 flex flex-col gap-2">
            {canUseShop ? (
              <Button
                type="button"
                onClick={() => {
                  setShopNoticeOpen(false);
                  setShopModalOpen(true);
                }}
                className="w-full bg-emerald-rpg text-parchment font-bold hover:bg-emerald-rpg/90"
              >
                <Store className="size-4" /> Buka Toko &amp; Belanja Sekarang
              </Button>
            ) : (
              <p className="rounded border border-amber-500/40 bg-amber-950/30 p-2.5 text-xs text-amber-200">
                Pasang karakter terlebih dahulu di HUD untuk mulai berbelanja.
              </p>
            )}
            <p className="text-center text-[11px] text-ink-muted">
              Ketuk di luar pop-up untuk menutup; toko tetap tersedia di Pusat Aksi Pemain selama dibuka DM.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* 3. CENTER-SCREEN POP-UP: DM Mengaktifkan Short / Long Rest */}
      <Dialog
        open={Boolean(restNotice)}
        onOpenChange={(open) => {
          if (!open) setRestNotice(null);
        }}
      >
        {restNotice && (
          <DialogContent className="max-w-[92vw] sm:max-w-md border-2 border-sky-400/65 bg-gradient-to-b from-[#101d2e] via-obsidian to-[#10141c] p-5 text-parchment shadow-2xl">
            <DialogHeader className="text-left space-y-2 pr-6">
              <Badge className="w-fit bg-sky-500/25 border border-sky-400/60 text-sky-200 font-bold text-[10px] uppercase tracking-wider">
                {restNotice.restType === "long" ? (
                  <>
                    <Moon className="mr-1 size-3" /> Long Rest Party
                  </>
                ) : (
                  <>
                    <Sun className="mr-1 size-3" /> Short Rest Party
                  </>
                )}
              </Badge>
              <DialogTitle className="font-display text-xl text-gold-bright">
                {restNotice.restType === "long"
                  ? "Party Beristirahat Panjang (Long Rest)"
                  : "Party Beristirahat Singkat (Short Rest)"}
              </DialogTitle>
              <DialogDescription className="text-xs text-ink-secondary">
                {restNotice.restType === "long"
                  ? "HP penuh, Slot Sihir pulih, dan Hit Dice telah dipulihkan otomatis oleh Dungeon Master."
                  : "Dungeon Master mengaktifkan istirahat singkat — HP dan sebagian sumber daya party telah dipulihkan."}
              </DialogDescription>
            </DialogHeader>

            {effectiveCharacter && (
              <div className="rounded-md border border-border bg-abyss/80 p-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-parchment">
                  {effectiveCharacter.name}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-300">
                  <Heart className="size-3.5 text-crimson-soft" />
                  HP {effectiveCharacter.hpCurrent}/{effectiveCharacter.hpMax}
                </span>
              </div>
            )}

            <Button
              type="button"
              onClick={() => setRestNotice(null)}
              className="w-full bg-gold text-abyss font-bold hover:bg-gold-bright"
            >
              Lanjutkan Petualangan
            </Button>
          </DialogContent>
        )}
      </Dialog>

      {/* Full Village/Tavern Shop Modal Accessible from Anywhere when DM Opened Shop */}
      {effectiveShopCatalog && effectiveCharacter && (
        <VillageShopModal
          open={shopModalOpen}
          onOpenChange={setShopModalOpen}
          campaignId={campaignId}
          shop={effectiveShopCatalog}
          locale="id"
          characters={shopBuyerCharacters}
          isDm={false}
          shopOpenToPlayers={effectiveShopOpen}
        />
      )}

      {/* 4. UNIFIED ANTI-COLLISION VERTICAL STACK FOR PLAYER (Top -> Bottom: Soft Refresh -> Avatar -> Aksi) */}
      <div className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-2 print:hidden">
        {hubOpen && (
          <div className="w-[min(92vw,340px)] max-h-[72dvh] flex flex-col overflow-hidden rounded-xl border border-gold/50 bg-obsidian/98 shadow-[0_16px_50px_-10px_rgba(0,0,0,0.9)] backdrop-blur-md">
            {/* Panel Header */}
            <div className="flex items-center justify-between border-b border-border bg-gradient-to-r from-[#231d12] via-obsidian to-[#141822] px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="size-4 text-gold shrink-0" />
                <span className="font-display text-xs font-bold uppercase tracking-wider text-gold-bright truncate">
                  Pusat Aksi Pemain
                </span>
              </div>
              <button
                type="button"
                onClick={() => setHubOpen(false)}
                aria-label="Tutup Pusat Aksi Pemain"
                className="rounded p-1 text-ink-muted hover:bg-surface hover:text-parchment"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Categorized Expandable Sections */}
            <div className="flex-1 overflow-y-auto divide-y divide-border/70 text-xs">
              {/* Category 1: Cek Skill Aktif */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleSection("checks")}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-surface/40"
                >
                  <span className="inline-flex items-center gap-2 font-semibold text-parchment">
                    <Dices className="size-3.5 text-gold" />
                    Cek Skill Aktif
                    {pendingForMe.length > 0 && (
                      <Badge className="h-4 bg-gold px-1.5 text-[10px] font-bold text-abyss">
                        {pendingForMe.length}
                      </Badge>
                    )}
                  </span>
                  {expandedSections.checks ? (
                    <ChevronDown className="size-3.5 text-ink-muted" />
                  ) : (
                    <ChevronRight className="size-3.5 text-ink-muted" />
                  )}
                </button>
                {expandedSections.checks && (
                  <div className="px-3.5 pb-3 space-y-1.5">
                    {pendingForMe.length === 0 ? (
                      <p className="text-[11px] text-ink-muted">
                        Belum ada permintaan lempar dadu dari DM.
                      </p>
                    ) : (
                      pendingForMe.map((req) => (
                        <button
                          key={req.id}
                          type="button"
                          onClick={() => {
                            setHubOpen(false);
                            setActiveCheckModalId(req.id);
                            setDismissedCheckModalIds((prev) =>
                              prev.filter((id) => id !== req.id),
                            );
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-md border border-gold/50 bg-gold/10 px-2.5 py-2 text-left transition-colors hover:bg-gold/20"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="size-2 shrink-0 rounded-full bg-crimson-soft animate-pulse" />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-gold-bright">
                                {formatCheckWithModifier(
                                  req.label,
                                  req.computedModifier,
                                )}
                              </p>
                              <p className="truncate text-[10px] text-ink-secondary">
                                {req.dc !== null
                                  ? `DC ${req.dc}`
                                  : req.hide_dc
                                    ? "DC Rahasia"
                                    : "Cek Skill"}
                                {req.roll_mode !== "normal"
                                  ? ` · ${req.roll_mode}`
                                  : ""}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded bg-gold px-2 py-0.5 text-[10px] font-bold text-abyss">
                            Lempar
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Category 2: Handout dari DM */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleSection("handout")}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-surface/40"
                >
                  <span className="inline-flex items-center gap-2 font-semibold text-parchment">
                    <Eye className="size-3.5 text-sky-300" />
                    Handout dari DM
                    {hasActiveHandout && (
                      <Badge className="h-4 bg-sky-500/30 border border-sky-400/60 px-1.5 text-[10px] text-sky-200">
                        Live
                      </Badge>
                    )}
                  </span>
                  {expandedSections.handout ? (
                    <ChevronDown className="size-3.5 text-ink-muted" />
                  ) : (
                    <ChevronRight className="size-3.5 text-ink-muted" />
                  )}
                </button>
                {expandedSections.handout && (
                  <div className="px-3.5 pb-3">
                    {hasActiveHandout && effectiveHandout ? (
                      <button
                        type="button"
                        onClick={() => {
                          setHubOpen(false);
                          requestOpenHandout();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-md border border-sky-400/45 bg-abyss/85 p-2 text-left transition-colors hover:border-gold/60 hover:bg-surface"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={effectiveHandout.image_url}
                          alt={effectiveHandout.title}
                          className="size-10 shrink-0 rounded border border-border object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="size-2 shrink-0 rounded-full bg-crimson-soft animate-pulse" />
                            <p className="truncate font-semibold text-gold-bright">
                              {effectiveHandout.title}
                            </p>
                          </div>
                          <p className="truncate text-[10px] text-ink-muted">
                            Ketuk untuk buka ulang gambar
                            {effectiveHandout.pins.length > 0
                              ? ` (${effectiveHandout.pins.length} pin)`
                              : ""}
                          </p>
                        </div>
                      </button>
                    ) : (
                      <p className="text-[11px] text-ink-muted">
                        Belum ada gambar/peta yang ditampilkan DM saat ini.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Category 3: Toko / Kedai (when open) */}
              {effectiveShopOpen && effectiveShopCatalog && (
                <div>
                  <button
                    type="button"
                    onClick={() => toggleSection("shop")}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-surface/40"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-parchment">
                      <Store className="size-3.5 text-emerald-400" />
                      Toko / Kedai
                      <Badge className="h-4 bg-emerald-rpg px-1.5 text-[10px] font-bold text-parchment">
                        Buka
                      </Badge>
                    </span>
                    {expandedSections.shop ? (
                      <ChevronDown className="size-3.5 text-ink-muted" />
                    ) : (
                      <ChevronRight className="size-3.5 text-ink-muted" />
                    )}
                  </button>
                  {expandedSections.shop && (
                    <div className="px-3.5 pb-3">
                      <Button
                        type="button"
                        size="xs"
                        disabled={!canUseShop}
                        onClick={() => {
                          setHubOpen(false);
                          setShopModalOpen(true);
                        }}
                        className="w-full bg-emerald-rpg text-parchment font-semibold hover:bg-emerald-rpg/90"
                      >
                        <Store className="size-3.5" />
                        Belanja di {effectiveShopCatalog.name.id}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Category 4: Pertarungan Aktif (when encounter is active) */}
              {effectiveHasCombat && (
                <div>
                  <button
                    type="button"
                    onClick={() => toggleSection("combat")}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-surface/40"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-parchment">
                      <Swords className="size-3.5 text-crimson-soft" />
                      Pertarungan Aktif
                      <span className="size-2 rounded-full bg-crimson-soft animate-pulse" />
                    </span>
                    {expandedSections.combat ? (
                      <ChevronDown className="size-3.5 text-ink-muted" />
                    ) : (
                      <ChevronRight className="size-3.5 text-ink-muted" />
                    )}
                  </button>
                  {expandedSections.combat && (
                    <div className="px-3.5 pb-3 space-y-1.5">
                      {effectiveEncounterName && (
                        <p className="text-[11px] text-ink-secondary truncate">
                          {effectiveEncounterName}
                        </p>
                      )}
                      <Button
                        asChild
                        size="xs"
                        onClick={() => setHubOpen(false)}
                        className="w-full bg-crimson-rpg text-parchment font-semibold hover:bg-crimson-rpg/90"
                      >
                        <Link href="/combat">
                          <Swords className="size-3.5" /> Buka Layar Pertarungan
                        </Link>
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Top of Player Stack: Soft Refresh */}
        {!hubOpen && (
          <SoftRefreshButton
            campaignId={campaignId}
            onAfterRefresh={() => fetchLive({ force: true })}
          />
        )}

        {/* Middle of Player Stack: Circular Avatar HUD Button -> Center-Screen Quick Character Modal */}
        {!hubOpen &&
          (effectiveCharacter ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={`Buka Avatar HUD ${effectiveCharacter.name}`}
              title={`Avatar HUD: ${effectiveCharacter.name} (HP ${effectiveCharacter.hpCurrent}/${effectiveCharacter.hpMax})`}
              className="group relative flex size-12 items-center justify-center rounded-full border-2 border-gold/80 bg-obsidian shadow-[0_8px_24px_rgba(0,0,0,0.8)] transition-transform hover:scale-105 hover:border-gold-bright active:scale-95"
            >
              <div className="size-10 overflow-hidden rounded-full">
                <CharacterAvatar
                  config={effectiveCharacter.appearanceConfig}
                  portraitUrl={effectiveCharacter.portraitPath}
                  speciesSlug={effectiveCharacter.speciesSlug}
                  classSlug={effectiveCharacter.classSlug}
                  name={effectiveCharacter.name}
                  size="sm"
                  className="size-10 rounded-full"
                />
              </div>
              <span className="absolute -bottom-1 -right-1 rounded-full border border-abyss bg-emerald-rpg px-1.5 font-mono text-[9px] font-bold text-parchment shadow">
                {effectiveCharacter.hpCurrent}
              </span>
            </button>
          ) : (
            <Link
              href="/characters/new"
              aria-label="Buat Karakter untuk Campaign"
              title="Buat karakter untuk campaign ini"
              className="flex size-12 items-center justify-center rounded-full border-2 border-gold/75 bg-obsidian text-gold-bright shadow-[0_8px_24px_rgba(0,0,0,0.8)] transition-transform hover:scale-105 hover:bg-gold hover:text-abyss"
            >
              <UserPlus className="size-5" />
            </Link>
          ))}

        {/* Bottom of Player Stack: Floating Action Button (Aksi) */}
        <button
          type="button"
          onClick={handleToggleHub}
          aria-label={
            activeNotifLabels.length > 0
              ? `Pusat Aksi Pemain: ${activeNotifLabels.join(", ")}`
              : "Pusat Aksi Pemain"
          }
          title={
            activeNotifLabels.length > 0
              ? `Notifikasi aktif: ${activeNotifLabels.join(" · ")}`
              : "Buka Pusat Aksi Pemain"
          }
          aria-expanded={hubOpen}
          className={cn(
            "relative flex h-12 max-w-[82vw] items-center gap-2 rounded-full border-2 px-4 shadow-[0_8px_28px_rgba(0,0,0,0.75)] transition-all active:scale-95",
            hubOpen
              ? "border-gold-bright bg-gold text-abyss font-bold"
              : badgeCount > 0
                ? "border-gold-bright bg-gradient-to-r from-[#2c2211] via-obsidian to-[#181d28] text-gold-bright hover:bg-gold hover:text-abyss font-semibold"
                : "border-gold/55 bg-obsidian/95 text-gold-bright hover:border-gold-bright font-medium",
          )}
        >
          <Compass className={cn("size-4 shrink-0", badgeCount > 0 && !hubOpen && "animate-pulse")} />
          <span className="truncate text-xs">
            {hubOpen
              ? "Tutup"
              : activeNotifLabels.length === 1
                ? activeNotifLabels[0]
                : activeNotifLabels.length > 1
                  ? `${activeNotifLabels[0]} +${activeNotifLabels.length - 1}`
                  : "Aksi"}
          </span>
          {badgeCount > 0 && (
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-crimson-rpg font-mono text-[10px] font-bold text-parchment shadow ring-2 ring-obsidian">
              {badgeCount}
            </span>
          )}
        </button>
      </div>

      {/* Quick Character Sheet Drawer (4 Tabs without leaving Campaign / Combat) */}
      {effectiveCharacter && (
        <PlayerQuickCharacterDrawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          campaignId={campaignId}
          character={effectiveCharacter}
          hasActiveCombat={effectiveHasCombat}
          isMyActiveCombatTurn={Boolean(
            effectiveHasCombat &&
              effectiveActiveTurnCharId &&
              effectiveActiveTurnCharId === effectiveCharacter.id,
          )}
          pendingSkillChecks={pendingForMe}
          onTriggerPendingCheck={(req) => setActiveCheckModalId(req.id)}
          onRefreshLive={() => fetchLive({ force: true })}
        />
      )}
      {/* Global Boss Victory & Fair Loot Claim Pop-Up for Players */}
      <BossVictoryDialog
        isDm={false}
        currentUserId={currentUserId}
        activeCharacterId={effectiveCharacter?.id ?? null}
        onLootClaimed={() => void fetchLive({ force: true })}
      />
    </>
  );
}
