"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Backpack,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Dices,
  Eye,
  Flame,
  Heart,
  Loader2,
  Lock,
  Map as MapIcon,
  Megaphone,
  Moon,
  Shield,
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
  PlayerCombatLiveState,
} from "@/lib/data/player-hud-data";
import type { VillageShopCatalog } from "@/game/adventures/shops";
import { formatCheckWithModifier } from "@/game/skills/check-engine";
import { resolveSkillCheckRequestAction } from "@/app/(app)/skill-checks/actions";
import {
  acknowledgeAttackRollDismissedAction,
  castCombatSpellAction,
  castShieldReactionAction,
  resolveApprovedDamageRollAction,
  resolveAttackAction,
} from "@/app/(app)/combat/actions";
import type { PendingDamageRoll } from "@/game/combat/duel-rules";
import { abilityModifier } from "@/game/rules/core";
import { roll, type RollMode } from "@/game/dice";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { useBodyScrollLock } from "@/hooks/use-body-scroll-lock";
import { fetchCampaignLiveDeduped } from "@/lib/realtime/campaign-live-client";
import { sendCampaignClientBroadcast } from "@/lib/realtime/campaign-realtime-bus";
import { classifyFloatingCombatFeedback } from "@/game/combat/floating-feedback";
import { useCombatVfxStore } from "@/stores/combat-vfx-store";
import { useDiceOverlayStore } from "@/stores/dice-overlay-store";
import { usePlayerHubStore } from "@/stores/player-hub-store";
import { useUiStore } from "@/stores/ui-store";
import { useSkillCheckPermissionStore } from "@/stores/skill-check-permission-store";
import {
  useCombatAttackApprovalStore,
  type ApprovedRollPrompt,
} from "@/stores/combat-attack-approval-store";
import { useBossVictoryStore } from "@/stores/boss-victory-store";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import {
  getDismissedIds,
  markIdsDismissed,
  unmarkIdDismissed,
} from "@/lib/ui/dismissed-ids";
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
  combatPhase?: "none" | "prep" | "active";
  activeEncounterId?: string | null;
  activeEncounterName: string | null;
  activeTurnCharacterId?: string | null;
  activeTurnCombatantId?: string | null;
  activeTurnCombatantName?: string | null;
  playerCombatState?: PlayerCombatLiveState | null;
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
  const pathname = usePathname();
  const router = useRouter();
  const requestOpenHandout = usePlayerHubStore((s) => s.requestOpenHandout);
  const approvedPrompts = useCombatAttackApprovalStore(
    (s) => s.approvedPrompts,
  );
  const activeApprovedPromptId = useCombatAttackApprovalStore(
    (s) => s.activePromptId,
  );
  const hydrateApprovedPrompts = useCombatAttackApprovalStore(
    (s) => s.hydrateApprovedPrompts,
  );
  const addApprovedPrompt = useCombatAttackApprovalStore(
    (s) => s.addApprovedPrompt,
  );
  const openApprovedPrompt = useCombatAttackApprovalStore(
    (s) => s.openApprovedPrompt,
  );
  const removeApprovedPrompt = useCombatAttackApprovalStore(
    (s) => s.removeApprovedPrompt,
  );
  const readyDamageRolls = useCombatAttackApprovalStore(
    (s) => s.readyDamageRolls,
  );
  const addReadyDamageRoll = useCombatAttackApprovalStore(
    (s) => s.addReadyDamageRoll,
  );
  const removeReadyDamageRoll = useCombatAttackApprovalStore(
    (s) => s.removeReadyDamageRoll,
  );
  const [executingApprovedRoll, setExecutingApprovedRoll] = useState(false);
  const [executingDamageRoll, setExecutingDamageRoll] = useState(false);

  // Hydrate persisted DM-approved attack/spell prompts across page refresh (anti-macet!)
  useEffect(() => {
    hydrateApprovedPrompts();
  }, [hydrateApprovedPrompts]);

  const myApprovedPrompts = useMemo(
    () => approvedPrompts.filter((p) => p.campaignId === campaignId),
    [approvedPrompts, campaignId],
  );
  const myReadyDamageRolls = useMemo(
    () =>
      readyDamageRolls.filter(
        (d) => d.campaignId === campaignId && d.requesterUserId === currentUserId,
      ),
    [readyDamageRolls, campaignId, currentUserId],
  );
  const [dismissedDamageModalIds, setDismissedDamageModalIds] = useState<
    string[]
  >(() => getDismissedIds("player_damage_roll_modal"));
  const activeReadyDamage =
    myReadyDamageRolls.find(
      (d) => !dismissedDamageModalIds.includes(d.pendingId),
    ) ?? null;
  const activeApprovedPrompt = useMemo(
    () =>
      myApprovedPrompts.find((p) => p.requestId === activeApprovedPromptId) ??
      myApprovedPrompts[0] ??
      null,
    [myApprovedPrompts, activeApprovedPromptId],
  );

  const [hubOpen, setHubOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Non-blocking floating Player Hub: keep background page scrollable & clickable
  useBodyScrollLock(false);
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

  // Center-screen modal states (tap backdrop to close cleanly; persisted in session so realtime/polling never re-opens!)
  const [activeCheckModalId, setActiveCheckModalId] = useState<string | null>(
    null,
  );
  const [dismissedCheckModalIds, setDismissedCheckModalIds] = useState<
    string[]
  >(() => getDismissedIds("player_skill_check_modal"));

  const dismissCheckModalId = useCallback((id: string) => {
    setActiveCheckModalId((curr) => (curr === id ? null : curr));
    const merged = markIdsDismissed("player_skill_check_modal", [id]);
    setDismissedCheckModalIds((prev) => Array.from(new Set([...prev, ...merged])));
  }, []);

  const reopenCheckModalId = useCallback((id: string) => {
    const next = unmarkIdDismissed("player_skill_check_modal", id);
    setDismissedCheckModalIds(next);
    setActiveCheckModalId(id);
  }, []);
  const [shopNoticeOpen, setShopNoticeOpen] = useState(false);
  const [shopModalOpen, setShopModalOpen] = useState(false);

  useEffect(() => {
    if (!hubOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (
        drawerOpen ||
        shopModalOpen ||
        Boolean(activeCheckModalId) ||
        Boolean(document.querySelector('[data-slot="dialog-content"]'))
      ) {
        return;
      }
      setHubOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hubOpen, drawerOpen, shopModalOpen, activeCheckModalId]);
  const [restNotice, setRestNotice] = useState<{
    restType: "short" | "long";
    restedCount: number;
  } | null>(null);
  const [battleMapSummon, setBattleMapSummon] = useState<{
    encounterId: string;
    encounterName: string;
    status: string;
  } | null>(null);

  const [isRolling, startRollTransition] = useTransition();
  const openDiceDrawer = useUiStore((s) => s.openDiceDrawer);
  const landscapeContainer = useLandscapePortalStore((s) => s.container);

  // Unified Center Banner for High-Priority Combat Events (Anti-Double: no duplicate Sonner toast!)
  const [centerBanner, setCenterBanner] = useState<{
    title: string;
    subtitle: string;
    tone: "turn" | "combat_start" | "formation";
  } | null>(null);
  const centerBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Anti-clutter single top-center pill for live DM character edits (ZERO regular Sonner toast!)
  const [dmQuickPill, setDmQuickPill] = useState<string | null>(null);
  const dmQuickPillTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showDmQuickPill = useCallback((message: string) => {
    setDmQuickPill(message);
    if (dmQuickPillTimerRef.current) {
      clearTimeout(dmQuickPillTimerRef.current);
    }
    dmQuickPillTimerRef.current = setTimeout(() => {
      setDmQuickPill(null);
      dmQuickPillTimerRef.current = null;
    }, 2200);
  }, []);

  const showCenterBanner = useCallback(
    (
      banner: {
        title: string;
        subtitle: string;
        tone: "turn" | "combat_start" | "formation";
      },
      vibrate = false,
    ) => {
      if (vibrate) {
        try {
          if (
            typeof navigator !== "undefined" &&
            typeof navigator.vibrate === "function"
          ) {
            navigator.vibrate([120, 60, 120]);
          }
        } catch {
          // Ignore on unsupported browsers (iOS Safari)
        }
      }
      setCenterBanner(banner);
      if (centerBannerTimerRef.current) {
        clearTimeout(centerBannerTimerRef.current);
      }
      centerBannerTimerRef.current = setTimeout(() => {
        setCenterBanner(null);
        centerBannerTimerRef.current = null;
      }, 4500);
    },
    [],
  );

  const triggerMyTurnAlert = useCallback(
    (charName: string, encName: string | null) => {
      showCenterBanner(
        {
          title: "⚔️ GILIRAN KAMU!",
          subtitle: encName ? `${charName} · ${encName}` : charName,
          tone: "turn",
        },
        true,
      );
    },
    [showCenterBanner],
  );

  useEffect(() => {
    return () => {
      if (centerBannerTimerRef.current) {
        clearTimeout(centerBannerTimerRef.current);
      }
      if (dmQuickPillTimerRef.current) {
        clearTimeout(dmQuickPillTimerRef.current);
      }
    };
  }, []);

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
  const effectiveCombatPhase: "none" | "prep" | "active" =
    liveState?.campaignId === campaignId
      ? (liveState.combatPhase ?? (liveState.hasActiveCombat ? "active" : "none"))
      : (initialExtras.combatPhase ??
        (initialExtras.hasActiveCombat ? "active" : "none"));
  const effectiveEncounterName =
    liveState?.campaignId === campaignId
      ? liveState.activeEncounterName
      : initialExtras.activeEncounterName;
  const effectiveActiveTurnCharId =
    liveState?.campaignId === campaignId
      ? liveState.activeTurnCharacterId
      : (initialExtras.activeTurnCharacterId ?? null);
  // Keep liveState.activePlayerCharacter synced when fresh RSC initialCharacter props arrive (e.g. after Character Sheet edit / router.refresh())
  const charPropSig = initialCharacter
    ? `${initialCharacter.id}:${initialCharacter.hpCurrent}:${initialCharacter.hpMax}:${initialCharacter.hpTemp}:${JSON.stringify(initialCharacter.spellSlots ?? {})}:${initialCharacter.inventory.length}:${initialCharacter.spells.length}:${initialCharacter.gp}:${initialCharacter.sp}:${initialCharacter.cp}`
    : "none";
  const [prevCharPropSig, setPrevCharPropSig] = useState(charPropSig);
  if (prevCharPropSig !== charPropSig) {
    setPrevCharPropSig(charPropSig);
    if (liveState && liveState.campaignId === campaignId) {
      setLiveState({
        ...liveState,
        activePlayerCharacter: initialCharacter,
      });
    }
  }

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
        combatPhase: json.combatPhase ?? (json.hasActiveCombat ? "active" : "none"),
        activeEncounterId: json.activeEncounterId ?? null,
        activeEncounterName: json.activeEncounterName ?? null,
        activeTurnCharacterId: json.activeTurnCharacterId ?? null,
        activeTurnCombatantId: json.activeTurnCombatantId ?? null,
        activeTurnCombatantName: json.activeTurnCombatantName ?? null,
        playerCombatState: json.playerCombatState ?? null,
        skillCheckRequests: Array.isArray(json.skillCheckRequests)
          ? json.skillCheckRequests
          : [],
        activeHandout: json.activeHandout ?? null,
        activePlayerCharacter: json.activePlayerCharacter ?? null,
      });
    },
    [campaignId, setLiveState, setShopModalOpen, setShopNoticeOpen],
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
      // Live feedback when DM approves/rejects a player's Quest/Spell proposal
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
            const pKind = typeof meta.kind === "string" ? meta.kind : "";
            const pLabel = typeof meta.label === "string" ? meta.label : "Spell";
            const pId =
              typeof meta.id === "string" ? meta.id : `spell-ok-${Date.now()}`;
            if (pKind === "spell" || pKind === "cantrip") {
              addApprovedPrompt({
                requestId: pId,
                campaignId,
                kind: "spell",
                encounterId: null,
                attackerId: null,
                targetId: null,
                targetName: "Target Spell",
                actionLabel: pLabel,
                inventoryItemId: null,
                rollMode: "normal",
                createdAt: new Date().toISOString(),
              });
            } else {
              toast.success(summary, { id: "player-proposal-decision" });
            }
            void fetchLive({ force: true });
          } else if (source === "rejected") {
            toast.error(summary, { id: "player-proposal-decision" });
          }
        }
        return;
      }

      // Live Combat Attack Approval from DM -> Open Golden "Siap Lempar Dadu!" Pop-Up (player clicks roll themselves!)
      if (eventType === "combat" && source === "attack_approved" && meta) {
        const targetUid =
          typeof meta.targetUserId === "string" ? meta.targetUserId : null;
        if (targetUid === currentUserId) {
          const reqId =
            typeof meta.requestId === "string"
              ? meta.requestId
              : `atk-ok-${Date.now()}`;
          const encId =
            typeof meta.encounterId === "string" ? meta.encounterId : null;
          const attackerId =
            typeof meta.attackerId === "string" ? meta.attackerId : null;
          const targetId =
            typeof meta.targetId === "string" ? meta.targetId : null;
          const rollMode: RollMode =
            meta.rollMode === "advantage" || meta.rollMode === "disadvantage"
              ? meta.rollMode
              : "normal";
          const spellId =
            typeof meta.spellId === "string" && meta.spellId
              ? meta.spellId
              : null;
          if (encId && attackerId && targetId) {
            addApprovedPrompt({
              requestId: reqId,
              campaignId,
              kind: spellId ? "spell" : "attack",
              encounterId: encId,
              attackerId,
              targetId,
              targetName:
                typeof meta.targetName === "string" ? meta.targetName : "Target",
              actionLabel:
                typeof meta.weaponName === "string"
                  ? meta.weaponName
                  : "Serangan",
              inventoryItemId:
                typeof meta.inventoryItemId === "string"
                  ? meta.inventoryItemId
                  : null,
              spellId,
              isReaction: meta.isReaction === true,
              rollMode,
              createdAt: new Date().toISOString(),
            });
          }
        }
        return;
      }

      // 2-Stage Combat: DM approved Roll Damage (or auto-approved when Wajib Izin DM is OFF)
      if (
        eventType === "combat" &&
        source === "damage_roll_approved" &&
        meta &&
        meta.pendingDamage &&
        typeof meta.pendingDamage === "object"
      ) {
        const targetUid =
          typeof meta.targetUserId === "string" ? meta.targetUserId : null;
        const pd = meta.pendingDamage as PendingDamageRoll;
        if (
          targetUid === currentUserId ||
          pd.requesterUserId === currentUserId
        ) {
          // Modal "Tahap 2: Lempar Damage" opens immediately — NO duplicate Sonner toast!
          addReadyDamageRoll(pd);
        }
        return;
      }

      if (
        eventType === "combat" &&
        source === "damage_roll_rejected" &&
        meta &&
        typeof meta.pendingId === "string"
      ) {
        const targetUid =
          typeof meta.targetUserId === "string" ? meta.targetUserId : null;
        if (targetUid === currentUserId) {
          removeReadyDamageRoll(meta.pendingId);
          toast.info("DM membatalkan Roll Damage ini.");
        }
        return;
      }

      // Live Combat Phase Announcements (Phase 1 Prep / Phase 2 Initiative / Phase 3 Combat Active)
      if (eventType === "combat" && source === "phase_changed" && meta) {
        const phase = typeof meta.phase === "string" ? meta.phase : "";
        const encId = typeof meta.encounterId === "string" ? meta.encounterId : null;
        const encName =
          typeof meta.encounterName === "string" ? meta.encounterName : "Pertarungan";
        const nextTurnCharId =
          typeof meta.activeTurnCharacterId === "string"
            ? meta.activeTurnCharacterId
            : null;
        const nextTurnName =
          typeof meta.activeTurnName === "string" ? meta.activeTurnName : null;

        if (phase === "prep") {
          // Center banner ONLY — no duplicate Sonner toast!
          showCenterBanner({
            title: "🛡️ FASE FORMASI!",
            subtitle: `${encName} — Geser tokenmu untuk atur posisi awal`,
            tone: "formation",
          });
          setLiveState((prev) => ({
            campaignId,
            shopOpen: prev?.shopOpen ?? initialShopOpen,
            campaignShop: prev?.campaignShop ?? initialExtras.campaignShop,
            hasActiveCombat: false,
            combatPhase: "prep",
            activeEncounterId: encId ?? prev?.activeEncounterId ?? initialExtras.activeEncounterId ?? null,
            activeEncounterName: encName,
            activeTurnCharacterId: null,
            activeTurnCombatantId: null,
            activeTurnCombatantName: null,
            playerCombatState: prev?.playerCombatState ?? initialExtras.playerCombatState ?? null,
            skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
            activeHandout: prev?.activeHandout ?? initialHandout,
            activePlayerCharacter: prev?.activePlayerCharacter ?? initialCharacter,
          }));
        } else if (phase === "initiative") {
          toast.info(
            `🎲 Roll Initiative Party! Lempar 1d20 + DEX untuk menentukan urutan giliran di ${encName}.`,
            { id: "combat-phase-live", duration: 4500 },
          );
        } else if (phase === "active") {
          setLiveState((prev) => ({
            campaignId,
            shopOpen: prev?.shopOpen ?? initialShopOpen,
            campaignShop: prev?.campaignShop ?? initialExtras.campaignShop,
            hasActiveCombat: true,
            combatPhase: "active",
            activeEncounterId: encId ?? prev?.activeEncounterId ?? initialExtras.activeEncounterId ?? null,
            activeEncounterName: encName,
            activeTurnCharacterId: nextTurnCharId,
            activeTurnCombatantId:
              typeof meta.activeTurnCombatantId === "string"
                ? meta.activeTurnCombatantId
                : null,
            activeTurnCombatantName: nextTurnName,
            playerCombatState: prev?.playerCombatState ?? initialExtras.playerCombatState ?? null,
            skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
            activeHandout: prev?.activeHandout ?? initialHandout,
            activePlayerCharacter: prev?.activePlayerCharacter ?? initialCharacter,
          }));
          const myChar = effectiveCharacter;
          // Center banner ONLY (no duplicate Sonner toast!)
          if (myChar && nextTurnCharId && nextTurnCharId === myChar.id) {
            triggerMyTurnAlert(myChar.name, `Pertarungan Dimulai · ${encName}`);
          } else {
            showCenterBanner({
              title: "⚔️ PERTARUNGAN DIMULAI!",
              subtitle: nextTurnName
                ? `${encName} · Giliran pertama: ${nextTurnName}`
                : encName,
              tone: "combat_start",
            });
          }
        }
        void fetchLive({ force: true });
        return;
      }

      // Live Turn Switch -> Immediately trigger "⚔️ GILIRAN KAMU!" banner + phone vibration!
      if (eventType === "combat" && source.startsWith("turn_") && meta) {
        const nextTurnCharId =
          typeof meta.activeTurnCharacterId === "string"
            ? meta.activeTurnCharacterId
            : null;
        const nextTurnCombId =
          typeof meta.activeTurnCombatantId === "string"
            ? meta.activeTurnCombatantId
            : null;
        const nextTurnName =
          typeof meta.activeTurnName === "string" ? meta.activeTurnName : null;

        setLiveState((prev) => ({
          campaignId,
          shopOpen: prev?.shopOpen ?? initialShopOpen,
          campaignShop: prev?.campaignShop ?? initialExtras.campaignShop,
          hasActiveCombat: true,
          combatPhase: "active",
          activeEncounterId:
            typeof meta.encounterId === "string"
              ? meta.encounterId
              : (prev?.activeEncounterId ?? initialExtras.activeEncounterId ?? null),
          activeEncounterName:
            prev?.activeEncounterName ?? initialExtras.activeEncounterName,
          activeTurnCharacterId: nextTurnCharId,
          activeTurnCombatantId: nextTurnCombId,
          activeTurnCombatantName: nextTurnName,
          playerCombatState: prev?.playerCombatState ?? initialExtras.playerCombatState ?? null,
          skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
          activeHandout: prev?.activeHandout ?? initialHandout,
          activePlayerCharacter: prev?.activePlayerCharacter ?? initialCharacter,
        }));

        const myChar = effectiveCharacter;
        if (myChar && nextTurnCharId && nextTurnCharId === myChar.id) {
          triggerMyTurnAlert(myChar.name, effectiveEncounterName);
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

      if (eventType === "combat" && source === "boss_victory_force_close") {
        useBossVictoryStore.getState().forceCloseBossVictory();
        return;
      }

      // Live DM "📢 Tarik Semua Pemain ke Battle Map" summon
      if (eventType === "combat" && source === "summon_battle_map" && meta) {
        const encId =
          typeof meta.encounterId === "string" ? meta.encounterId : "";
        const encName =
          typeof meta.encounterName === "string"
            ? meta.encounterName
            : "Pertarungan Aktif";
        const encStatus =
          typeof meta.status === "string" ? meta.status : "active";
        if (pathname === "/combat") {
          showCenterBanner(
            {
              title: "📢 Pindah ke Battle Map Aktif",
              subtitle: encName,
              tone: encStatus === "prep" ? "formation" : "combat_start",
            },
            true,
          );
        } else {
          setBattleMapSummon({
            encounterId: encId,
            encounterName: encName,
            status: encStatus,
          });
        }
        void fetchLive({ force: true });
        return;
      }

      // Live party spell cast notice ("Ash menggunakan Fire Bolt!")
      if (eventType === "combat" && source === "spell_cast" && meta) {
        if (typeof meta.summary === "string") {
          if (useLandscapePortalStore.getState().isFullscreen) {
            useLandscapePortalStore.getState().showInStageToast(meta.summary, "info");
          } else {
            showDmQuickPill(meta.summary);
          }
        }
        void fetchLive({ force: false });
        return;
      }

      // Live DM Quick-Edit anti-clutter top-center pill (NO regular Sonner toast!)
      if (eventType === "character" && source === "dm_quick_notice" && meta) {
        const targetUid =
          typeof meta.targetUserId === "string" ? meta.targetUserId : null;
        const charId =
          typeof meta.characterId === "string" ? meta.characterId : null;
        const msg = typeof meta.message === "string" ? meta.message : null;
        const isForMe =
          (targetUid && targetUid === currentUserId) ||
          (charId && charId === effectiveCharacter?.id);
        if (isForMe && msg) {
          showDmQuickPill(msg);
          void fetchLive({ force: true });
        }
        return;
      }

      // Live Quest/NPC item granted by DM -> auto-dismissing toast (skipped if DM quick pill handles it) + instant Tas refresh!
      if (eventType === "character" && source === "item_granted" && meta) {
        const recipients = Array.isArray(meta.recipients)
          ? (meta.recipients as Array<{ userId?: string }>)
          : [];
        const isRecipient = recipients.some((r) => r?.userId === currentUserId);
        if (isRecipient) {
          if (meta.silentToast !== true) {
            const itemName =
              typeof meta.itemName === "string" ? meta.itemName : "Item Baru";
            const qty = typeof meta.quantity === "number" ? meta.quantity : 1;
            const giver =
              typeof meta.giverName === "string" ? meta.giverName : "DM";
            toast.success(
              `🎁 Kamu menerima ${qty}× ${itemName} dari ${giver}! (Masuk Tas · 📜 Quest)`,
              { id: "item-granted-live", duration: 4500 },
            );
          }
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
          if (meta.silentToast !== true) {
            toast.success(
              `🐾 ${companionName} kini menjadi Companion setiamu! Lihat di Avatar HUD.`,
              { id: "companion-granted-live", duration: 4500 },
            );
          }
          setLiveState((prev) => {
            const baseChar = prev?.activePlayerCharacter ?? initialCharacter;
            return {
              ...(prev ?? {}),
              campaignId,
              shopOpen: prev?.shopOpen ?? initialShopOpen,
              campaignShop: prev?.campaignShop ?? initialExtras.campaignShop,
              hasActiveCombat:
                prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
              combatPhase: prev?.combatPhase ?? initialExtras.combatPhase,
              activeEncounterId:
                prev?.activeEncounterId ?? initialExtras.activeEncounterId,
              activeEncounterName:
                prev?.activeEncounterName ?? initialExtras.activeEncounterName,
              activeTurnCharacterId:
                prev?.activeTurnCharacterId ??
                initialExtras.activeTurnCharacterId ??
                null,
              activeTurnCombatantId:
                prev?.activeTurnCombatantId ??
                initialExtras.activeTurnCombatantId ??
                null,
              activeTurnCombatantName:
                prev?.activeTurnCombatantName ??
                initialExtras.activeTurnCombatantName ??
                null,
              playerCombatState:
                prev?.playerCombatState ?? initialExtras.playerCombatState ?? null,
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

      // 0ms direct Broadcast state updates (preserves combatPhase & activeTurn* so spell casting is never wrongly locked!)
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
          ...(prev ?? {}),
          campaignId,
          shopOpen: nextOpen,
          campaignShop: prev?.campaignShop ?? initialExtras.campaignShop,
          hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
          combatPhase: prev?.combatPhase ?? initialExtras.combatPhase,
          activeEncounterId:
            prev?.activeEncounterId ?? initialExtras.activeEncounterId,
          activeEncounterName:
            prev?.activeEncounterName ?? initialExtras.activeEncounterName,
          activeTurnCharacterId:
            prev?.activeTurnCharacterId ??
            initialExtras.activeTurnCharacterId ??
            null,
          activeTurnCombatantId:
            prev?.activeTurnCombatantId ??
            initialExtras.activeTurnCombatantId ??
            null,
          activeTurnCombatantName:
            prev?.activeTurnCombatantName ??
            initialExtras.activeTurnCombatantName ??
            null,
          playerCombatState:
            prev?.playerCombatState ?? initialExtras.playerCombatState ?? null,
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
                  combatPhase: initialExtras.combatPhase,
                  activeEncounterId: initialExtras.activeEncounterId,
                  activeEncounterName: initialExtras.activeEncounterName,
                  activeTurnCharacterId:
                    initialExtras.activeTurnCharacterId ?? null,
                  activeTurnCombatantId:
                    initialExtras.activeTurnCombatantId ?? null,
                  activeTurnCombatantName:
                    initialExtras.activeTurnCombatantName ?? null,
                  playerCombatState: initialExtras.playerCombatState ?? null,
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
            ...(prev ?? {}),
            campaignId,
            shopOpen: prev?.shopOpen ?? initialShopOpen,
            campaignShop: prev?.campaignShop ?? initialExtras.campaignShop,
            hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
            combatPhase: prev?.combatPhase ?? initialExtras.combatPhase,
            activeEncounterId:
              prev?.activeEncounterId ?? initialExtras.activeEncounterId,
            activeEncounterName:
              prev?.activeEncounterName ?? initialExtras.activeEncounterName,
            activeTurnCharacterId:
              prev?.activeTurnCharacterId ??
              initialExtras.activeTurnCharacterId ??
              null,
            activeTurnCombatantId:
              prev?.activeTurnCombatantId ??
              initialExtras.activeTurnCombatantId ??
              null,
            activeTurnCombatantName:
              prev?.activeTurnCombatantName ??
              initialExtras.activeTurnCombatantName ??
              null,
            playerCombatState:
              prev?.playerCombatState ?? initialExtras.playerCombatState ?? null,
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
      dismissCheckModalId(req.id);

      useDiceOverlayStore.getState().triggerRoll({
        id: `skill-check-${req.id}`,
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

  async function handleExecuteApprovedRoll(prompt: ApprovedRollPrompt) {
    if (executingApprovedRoll) return;
    setExecutingApprovedRoll(true);
    try {
      if (
        prompt.kind === "attack" &&
        prompt.encounterId &&
        prompt.attackerId &&
        prompt.targetId
      ) {
        const res = await resolveAttackAction({
          encounterId: prompt.encounterId,
          attackerCombatantId: prompt.attackerId,
          targetCombatantId: prompt.targetId,
          mode: prompt.rollMode,
          inventoryItemId: prompt.inventoryItemId,
          isReaction: Boolean(prompt.isReaction),
        });
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Serangan gagal diproses.");
          return;
        }
        removeApprovedPrompt(prompt.requestId);
        const r = res.data.resolution;
        const targetId = prompt.targetId;
        const pd = res.data.pendingDamage ?? null;
        if (pd) {
          // Stage 1 HIT/CRIT: show Hit d20 Roll ONLY (HP belum berkurang!)
          useDiceOverlayStore.getState().triggerRoll({
            id: `atk-stage1-${prompt.requestId}`,
            title: `Tahap 1 Hit · ${res.data.weaponName ?? prompt.actionLabel}`,
            subtitle: `${res.data.attackerName} → ${res.data.targetName} (AC ${r.targetAc})`,
            naturalD20: r.naturalD20,
            d20Rolls: r.d20Rolls,
            mode: r.mode,
            modifier: r.attackBonus,
            total: r.attackTotal,
            outcomeLabel: r.isCrit ? "CRITICAL HIT!" : "KENA!",
            outcomeTone: r.isCrit ? "crit" : "success",
            extraLine: pd.approved
              ? `Siap Lempar Damage (${pd.approvedDamageDice})!`
              : "Menunggu DM mengizinkan Roll Damage…",
            onDismiss: () => {
              if (pd.approved) {
                addReadyDamageRoll(pd);
              } else {
                sendCampaignClientBroadcast(
                  campaignId,
                  "combat",
                  "attack_roll_dismissed",
                  { encounterId: pd.encounterId, pendingId: pd.pendingId },
                );
                void acknowledgeAttackRollDismissedAction({
                  campaignId,
                  encounterId: pd.encounterId,
                  pendingId: pd.pendingId,
                });
                if (useLandscapePortalStore.getState().isFullscreen) {
                  useLandscapePortalStore
                    .getState()
                    .showInStageToast(
                      `✅ KENA! Menunggu DM izinkan Roll Damage (${pd.recommendedDamageDice})…`,
                      "info",
                    );
                } else {
                  showDmQuickPill(
                    `✅ KENA! Menunggu DM izinkan Roll Damage (${pd.recommendedDamageDice})…`,
                  );
                }
              }
            },
          });
          await fetchLive({ force: true });
          return;
        }
        const atkVfx = classifyFloatingCombatFeedback({
          kind: "attack",
          isHit: r.outcome === "hit" || r.outcome === "critical_hit",
          isCrit: r.outcome === "critical_hit",
          damageTotal: r.damageTotal,
          targetHpAfter: res.data.targetHpAfter,
          appliedCondition: res.data.appliedCondition,
        });
        useDiceOverlayStore.getState().triggerRoll({
          id: `atk-${prompt.requestId}`,
          title: `Serangan · ${res.data.weaponName ?? prompt.actionLabel}`,
          subtitle: `${res.data.attackerName} → ${res.data.targetName} (AC ${r.targetAc})`,
          naturalD20: r.naturalD20,
          d20Rolls: r.d20Rolls,
          mode: r.mode,
          modifier: r.attackBonus,
          total: r.attackTotal,
          outcomeLabel:
            r.outcome === "critical_hit"
              ? "CRITICAL HIT!"
              : r.outcome === "hit"
                ? "HIT!"
                : r.outcome === "critical_miss"
                  ? "CRITICAL MISS!"
                  : "MISS / DIHINDARI",
          outcomeTone:
            r.outcome === "critical_hit"
              ? "crit"
              : r.outcome === "hit"
                ? "success"
                : r.outcome === "critical_miss"
                  ? "fumble"
                  : "fail",
          breakdown:
            r.isHit && r.damageBreakdown
              ? `Damage: ${r.damageTotal} (${r.damageBreakdown})`
              : undefined,
          onDismiss: () => {
            if (atkVfx.length > 0 && targetId) {
              useCombatVfxStore.getState().emitVfx(targetId, atkVfx);
              sendCampaignClientBroadcast(campaignId, "combat", "floating_fx", {
                targetId,
                specs: atkVfx,
              });
            }
          },
        });
        await fetchLive({ force: true });
      } else if (
        prompt.spellId === "__shield_reaction__" &&
        prompt.encounterId &&
        prompt.attackerId
      ) {
        const res = await castShieldReactionAction({
          encounterId: prompt.encounterId,
          combatantId: prompt.attackerId,
        });
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal merapal Shield.");
          return;
        }
        removeApprovedPrompt(prompt.requestId);
        toast.success(res.data.summary);
        await fetchLive({ force: true });
      } else if (
        prompt.spellId &&
        prompt.encounterId &&
        prompt.attackerId
      ) {
        const res = await castCombatSpellAction({
          campaignId,
          encounterId: prompt.encounterId,
          casterCombatantId: prompt.attackerId,
          spellId: prompt.spellId,
          targetCombatantId: prompt.targetId,
          rollMode: prompt.rollMode,
        });
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal merapal spell.");
          return;
        }
        removeApprovedPrompt(prompt.requestId);
        const d = res.data;
        if (d.multiRolls && d.multiRolls.length > 0) {
          useDiceOverlayStore.getState().triggerRoll({
            title: `${d.spellName} → ${d.targetName ?? "Target"}`,
            subtitle: `${d.casterName} · Auto-Hit Force`,
            naturalD20: 20,
            modifier: 0,
            total: d.multiRollTotal ?? 0,
            multiRolls: d.multiRolls,
            outcomeLabel: `TOTAL -${d.multiRollTotal ?? 0} FORCE HP!`,
            outcomeTone: "success",
          });
        } else if (d.category === "attack" && d.attackResolution) {
          const r = d.attackResolution;
          const pd = d.pendingDamage ?? null;
          if (pd) {
            useDiceOverlayStore.getState().triggerRoll({
              title: `Tahap 1 Hit · ${d.spellName}`,
              subtitle: `${d.casterName} → ${d.targetName ?? "Target"} (AC ${r.targetAc})`,
              naturalD20: r.naturalD20,
              d20Rolls: r.d20Rolls,
              mode: r.mode,
              modifier: r.attackBonus,
              total: r.attackTotal,
              outcomeLabel: r.isCrit ? "CRITICAL HIT!" : "KENA!",
              outcomeTone: r.isCrit ? "crit" : "success",
              extraLine: pd.approved
                ? `Siap Lempar Damage (${pd.approvedDamageDice})!`
                : "Menunggu DM mengizinkan Roll Damage…",
              onDismiss: () => {
                if (pd.approved) {
                  addReadyDamageRoll(pd);
                } else {
                  sendCampaignClientBroadcast(
                    campaignId,
                    "combat",
                    "attack_roll_dismissed",
                    { encounterId: pd.encounterId, pendingId: pd.pendingId },
                  );
                  void acknowledgeAttackRollDismissedAction({
                    campaignId,
                    encounterId: pd.encounterId,
                    pendingId: pd.pendingId,
                  });
                  if (useLandscapePortalStore.getState().isFullscreen) {
                    useLandscapePortalStore
                      .getState()
                      .showInStageToast(
                        `✅ KENA! Menunggu DM izinkan Roll Damage (${pd.recommendedDamageDice})…`,
                        "info",
                      );
                  } else {
                    showDmQuickPill(
                      `✅ KENA! Menunggu DM izinkan Roll Damage (${pd.recommendedDamageDice})…`,
                    );
                  }
                }
              },
            });
          } else {
            useDiceOverlayStore.getState().triggerRoll({
              title: `${d.spellName} → ${d.targetName ?? "Target"}`,
              subtitle: `${d.casterName} · Diizinkan DM`,
              naturalD20: r.naturalD20,
              d20Rolls: r.d20Rolls,
              mode: r.mode,
              modifier: r.attackBonus,
              total: r.attackTotal,
              breakdown: r.isHit
                ? `Damage: ${r.damageTotal} (${r.damageBreakdown ?? r.damageFormula})`
                : `vs AC ${r.targetAc}`,
              outcomeLabel: r.isCrit
                ? `CRITICAL HIT! -${r.damageTotal} HP`
                : r.isHit
                  ? `KENA! -${r.damageTotal} HP`
                  : "MELESET!",
              outcomeTone: r.isCrit
                ? "crit"
                : r.isHit
                  ? "success"
                  : r.isFumble
                    ? "fumble"
                    : "fail",
            });
          }
        } else {
          toast.success(d.summary);
        }
        await fetchLive({ force: true });
      } else {
        // Approved Spell / Cantrip proposal -> player triggers their own d20 spell roll!
        const r1 = roll("1d20").total;
        const r2 = prompt.rollMode !== "normal" ? roll("1d20").total : r1;
        const picked =
          prompt.rollMode === "advantage"
            ? Math.max(r1, r2)
            : prompt.rollMode === "disadvantage"
              ? Math.min(r1, r2)
              : r1;
        removeApprovedPrompt(prompt.requestId);
        useDiceOverlayStore.getState().triggerRoll({
          title: `✨ ${prompt.actionLabel}`,
          subtitle: `${effectiveCharacter?.name ?? "Pemain"} · Diizinkan DM`,
          naturalD20: picked,
          d20Rolls: prompt.rollMode !== "normal" ? [r1, r2] : [r1],
          mode: prompt.rollMode,
          modifier: 0,
          total: picked,
          outcomeLabel: picked === 20 ? "NAT 20!" : picked === 1 ? "NAT 1!" : "SPELL DIRAPAL!",
          outcomeTone: picked === 20 ? "crit" : picked === 1 ? "fumble" : "success",
        });
        await fetchLive({ force: true });
      }
    } finally {
      setExecutingApprovedRoll(false);
    }
  }

  // Build clear human-readable notification summary for the Aksi button & tooltip
  const activeNotifLabels = useMemo(() => {
    const items: string[] = [];
    if (myApprovedPrompts.length > 0) {
      items.push(`${myApprovedPrompts.length} Siap Lempar`);
    }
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
  }, [
    myApprovedPrompts.length,
    pendingForMe.length,
    hasActiveHandout,
    hasOpenShop,
    effectiveHasCombat,
  ]);

  const badgeCount =
    myApprovedPrompts.length +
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

  async function handleExecuteReadyDamageRoll(dmg: PendingDamageRoll) {
    if (executingDamageRoll) return;
    setExecutingDamageRoll(true);
    try {
      const res = await resolveApprovedDamageRollAction({
        campaignId,
        encounterId: dmg.encounterId,
        pendingId: dmg.pendingId,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal melempar dadu damage.");
        if (res.error?.includes("kadaluarsa") || res.error?.includes("diselesaikan")) {
          removeReadyDamageRoll(dmg.pendingId);
        }
        return;
      }
      removeReadyDamageRoll(dmg.pendingId);
      const d = res.data;
      const dmgVfx = classifyFloatingCombatFeedback({
        kind: "attack",
        isHit: true,
        isCrit: d.isCrit,
        damageTotal: d.damageTotal,
        prevHp: d.targetHpBefore,
        targetHpAfter: d.targetHpAfter,
      });
      useDiceOverlayStore.getState().triggerRoll({
        id: `damage-roll-${dmg.pendingId}`,
        title: `Damage · ${d.sourceName}`,
        subtitle: `${d.attackerName} → ${d.targetName}${d.damageType ? ` (${d.damageType})` : ""}`,
        naturalD20: Math.min(20, Math.max(1, d.damageTotal)),
        modifier: 0,
        total: d.damageTotal,
        breakdown: d.damageBreakdown,
        outcomeLabel: d.isCrit
          ? `CRIT DAMAGE! -${d.damageTotal} HP`
          : `DAMAGE -${d.damageTotal} HP!`,
        outcomeTone: d.isCrit ? "crit" : "success",
        onDismiss: () => {
          if (dmgVfx.length > 0 && dmg.targetId) {
            useCombatVfxStore.getState().emitVfx(dmg.targetId, dmgVfx);
            sendCampaignClientBroadcast(campaignId, "combat", "floating_fx", {
              targetId: dmg.targetId,
              specs: dmgVfx,
            });
          }
        },
      });
      await fetchLive({ force: true });
    } finally {
      setExecutingDamageRoll(false);
    }
  }

  return (
    <>
      {/* 1. CENTER-SCREEN POP-UP: Permintaan Cek Skill dari DM */}
      <Dialog
        open={Boolean(modalSkillCheck)}
        onOpenChange={(open) => {
          if (!open && modalSkillCheck) {
            dismissCheckModalId(modalSkillCheck.id);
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
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isRolling}
                onClick={() => dismissCheckModalId(modalSkillCheck.id)}
                className="w-full border-border bg-surface text-ink-secondary hover:text-parchment"
              >
                Tutup Sementara
              </Button>
              <p className="text-center text-[11px] text-ink-muted">
                Ketuk di luar pop-up atau klik Tutup untuk menyembunyikan sementara (tetap tersimpan di Pusat Aksi Pemain).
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
                className="w-full min-w-0 max-w-full bg-emerald-rpg text-parchment font-bold hover:bg-emerald-rpg/90"
              >
                <Store className="size-4 shrink-0" />
                <span className="truncate min-w-0">Buka Toko / Belanja</span>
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
          factions={initialExtras.factionReputations ?? []}
        />
      )}

      {/* 4. UNIFIED ANTI-COLLISION VERTICAL STACK FOR PLAYER (Top -> Bottom: Soft Refresh -> Avatar -> Aksi) */}
      {/* Unified High-Priority Center Banner (⚔️ GILIRAN KAMU! / ⚔️ PERTARUNGAN DIMULAI! / 🛡️ FASE FORMASI! — No Duplicate Toast) */}
      {centerBanner &&
        (() => {
          const bannerEl = (
            <div
              role="alert"
              aria-live="assertive"
              data-isolated-notification="true"
              onPointerDown={(e) => e.stopPropagation()}
              className={cn(
                "pointer-events-auto flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-2.5 text-parchment backdrop-blur-md animate-in fade-in slide-in-from-top-3 duration-300",
                centerBanner.tone === "formation"
                  ? "border-amber-400/90 bg-gradient-to-r from-[#2e200b] via-obsidian to-[#181e2c] shadow-[0_14px_45px_rgba(245,158,11,0.35)]"
                  : centerBanner.tone === "combat_start"
                    ? "border-crimson-soft bg-gradient-to-r from-[#3a1218] via-obsidian to-[#2b1a0c] shadow-[0_14px_45px_rgba(220,38,38,0.45)]"
                    : "border-gold-bright bg-gradient-to-r from-[#3a2809] via-[#1c2a1a] to-[#2c1a0e] shadow-[0_14px_45px_rgba(217,178,95,0.55)]",
                landscapeContainer
                  ? "absolute top-12 left-1/2 -translate-x-1/2 z-[82] max-w-[82%] px-3 py-1.5"
                  : "fixed top-[calc(4rem+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-[60] w-[min(92vw,26rem)]",
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full border shadow",
                    centerBanner.tone === "formation"
                      ? "border-amber-300 bg-amber-400 text-abyss"
                      : centerBanner.tone === "combat_start"
                        ? "border-crimson-soft bg-crimson-rpg text-parchment"
                        : "border-gold-bright bg-gold text-abyss",
                  )}
                >
                  {centerBanner.tone === "formation" ? (
                    <Shield className="size-4" />
                  ) : (
                    <Swords className="size-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-black tracking-wider text-gold-bright">
                    {centerBanner.title}
                  </p>
                  <p className="truncate text-[11px] text-parchment/90">
                    {centerBanner.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setCenterBanner(null);
                }}
                aria-label="Tutup banner"
                className="relative z-20 flex size-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-full pointer-events-auto cursor-pointer touch-manipulation text-gold-bright/80 hover:bg-gold/15 hover:text-gold-bright shrink-0"
              >
                <X className="size-4" />
              </button>
            </div>
          );
          return landscapeContainer
            ? createPortal(bannerEl, landscapeContainer)
            : bannerEl;
        })()}

      <div className="pointer-events-none fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-2 print:hidden">
        {hubOpen && (
          <div className="pointer-events-auto w-[min(92vw,340px)] max-h-[calc(100dvh-8.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] flex flex-col overflow-hidden rounded-xl border border-gold/50 bg-[#0d1017]/95 shadow-[0_16px_50px_-10px_rgba(0,0,0,0.9)]">
            {/* Panel Header */}
            <div className="shrink-0 flex items-center justify-between border-b border-border bg-gradient-to-r from-[#231d12] via-obsidian to-[#141822] px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="size-4 text-gold shrink-0" />
                <span className="font-display text-xs font-bold uppercase tracking-wider text-gold-bright truncate">
                  Pusat Aksi Pemain
                </span>
                {effectiveCombatPhase === "prep" && (
                  <Badge className="inline-flex items-center gap-1 h-4 border border-amber-400/60 bg-amber-500/20 px-1.5 text-[9.5px] font-bold text-amber-200">
                    <Shield className="size-2.5 shrink-0" /> Formasi
                  </Badge>
                )}
                {effectiveCombatPhase === "active" && (
                  <Badge className="inline-flex items-center gap-1 h-4 border border-crimson-soft/70 bg-crimson-rpg/30 px-1.5 text-[9.5px] font-bold text-red-100">
                    <Swords className="size-2.5 shrink-0" /> Combat
                  </Badge>
                )}
              </div>
              <button
                type="button"
                onClick={() => setHubOpen(false)}
                aria-label="Tutup Pusat Aksi Pemain"
                className="relative z-20 flex size-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-full pointer-events-auto cursor-pointer touch-manipulation text-ink-muted hover:bg-surface hover:text-parchment shrink-0"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Categorized Expandable Sections */}
            <div
              style={{ WebkitOverflowScrolling: "touch" }}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y divide-y divide-border/70 text-xs"
            >
              {/* Auto-Switching 2-Mode Combat Panel (Mode 🛡️ Formasi <-> Mode ⚔️ Pertarungan) */}
              {effectiveCombatPhase === "prep" && (
                <div className="bg-gradient-to-br from-[#271e0f] via-obsidian to-[#141923] px-3.5 py-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      <Shield className="size-3.5 text-amber-400" /> Mode Formasi
                    </span>
                    {effectiveEncounterName && (
                      <span className="truncate text-[10px] text-ink-muted">
                        {effectiveEncounterName}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] leading-snug text-ink-secondary">
                    Geser token karaktermu bebas di Battle Map sebelum Ronde 1 dimulai.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => {
                        const pendingInit = pendingForMe.find((r) =>
                          /inisiatif|initiative/i.test(r.label),
                        );
                        setHubOpen(false);
                        if (pendingInit) {
                          reopenCheckModalId(pendingInit.id);
                        } else {
                          const dexMod = effectiveCharacter
                            ? abilityModifier(effectiveCharacter.abilities.dex)
                            : 0;
                          openDiceDrawer(
                            dexMod >= 0 ? `1d20+${dexMod}` : `1d20${dexMod}`,
                          );
                        }
                      }}
                      className="min-w-0 overflow-hidden bg-gold text-abyss font-bold hover:bg-gold-bright text-[11px]"
                    >
                      <Dices className="size-3.5 shrink-0" /> <span className="truncate">Lempar Initiative</span>
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setHubOpen(false);
                        if (pendingForMe[0]) {
                          reopenCheckModalId(pendingForMe[0].id);
                        } else {
                          setDrawerOpen(true);
                          void fetchLive({ force: false });
                        }
                      }}
                      className="min-w-0 overflow-hidden border-gold/45 bg-abyss text-gold-bright hover:bg-gold/15 text-[11px]"
                    >
                      <Compass className="size-3.5 shrink-0" /> <span className="truncate">Cek Skill</span>
                    </Button>
                    <Button
                      asChild
                      size="xs"
                      variant="outline"
                      onClick={() => setHubOpen(false)}
                      className="min-w-0 overflow-hidden border-sky-400/45 bg-abyss text-sky-200 hover:bg-sky-500/15 text-[11px]"
                    >
                      <Link
                        href={
                          effectiveCharacter
                            ? `/characters/${effectiveCharacter.id}`
                            : "/spells"
                        }
                      >
                        <Sparkles className="size-3.5 shrink-0" /> <span className="truncate">Siapkan Spell</span>
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setHubOpen(false);
                        setDrawerOpen(true);
                        void fetchLive({ force: false });
                      }}
                      className="min-w-0 overflow-hidden border-border bg-abyss text-parchment hover:border-gold/45 text-[11px]"
                    >
                      <Backpack className="size-3.5 shrink-0 text-gold" /> <span className="truncate">Cek Inventori</span>
                    </Button>
                  </div>
                  <Button
                    asChild
                    size="xs"
                    onClick={() => setHubOpen(false)}
                    className="w-full border border-amber-400/50 bg-amber-500/20 text-amber-100 font-semibold hover:bg-amber-500/30"
                  >
                    <Link href="/combat" className="inline-flex items-center gap-1.5">
                      <MapIcon className="size-3.5 shrink-0" /> Atur Posisi di Battle Map
                    </Link>
                  </Button>
                </div>
              )}

              {/* Category 0: DM-Approved Attack / Spell Ready to Roll (Persisted across refresh!) */}
              {myApprovedPrompts.length > 0 && (
                <div className="bg-gold/10 px-3.5 py-2.5 space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-gold-bright">
                    <Swords className="size-3.5 animate-pulse" />
                    Diizinkan DM · Siap Lempar Dadu ({myApprovedPrompts.length})
                  </p>
                  {myApprovedPrompts.map((prompt) => (
                    <button
                      key={prompt.requestId}
                      type="button"
                      onClick={() => {
                        setHubOpen(false);
                        openApprovedPrompt(prompt.requestId);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-md border border-gold/60 bg-obsidian/90 px-2.5 py-2 text-left hover:bg-gold/15"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-gold-bright">
                          {prompt.actionLabel} → {prompt.targetName}
                        </p>
                        <p className="text-[10px] text-ink-secondary capitalize">
                          Mode: {prompt.rollMode}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 shrink-0 rounded bg-gold px-2 py-0.5 text-[10px] font-bold text-abyss">
                        <Dices className="size-3 shrink-0" /> Lempar
                      </span>
                    </button>
                  ))}
                </div>
              )}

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
                            reopenCheckModalId(req.id);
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
                        className="w-full min-w-0 max-w-full bg-emerald-rpg text-parchment font-semibold hover:bg-emerald-rpg/90"
                      >
                        <Store className="size-3.5 shrink-0" />
                        <span className="truncate min-w-0">Buka Toko / Belanja</span>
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
          <div className="pointer-events-auto">
            <SoftRefreshButton
              campaignId={campaignId}
              onAfterRefresh={() => fetchLive({ force: true })}
            />
          </div>
        )}

        {/* Middle of Player Stack: Circular Avatar HUD Button -> Center-Screen Quick Character Modal */}
        {!hubOpen &&
          (effectiveCharacter ? (
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(true);
                void fetchLive({ force: false });
              }}
              aria-label={`Buka Avatar HUD ${effectiveCharacter.name}`}
              title={`Avatar HUD: ${effectiveCharacter.name} (HP ${effectiveCharacter.hpCurrent}/${effectiveCharacter.hpMax})`}
              className="pointer-events-auto group relative flex size-12 items-center justify-center rounded-full border-2 border-gold/80 bg-obsidian shadow-[0_8px_24px_rgba(0,0,0,0.8)] transition-transform hover:scale-105 hover:border-gold-bright active:scale-95"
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
              className="pointer-events-auto flex size-12 items-center justify-center rounded-full border-2 border-gold/75 bg-obsidian text-gold-bright shadow-[0_8px_24px_rgba(0,0,0,0.8)] transition-transform hover:scale-105 hover:bg-gold hover:text-abyss"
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
            "pointer-events-auto relative flex h-12 max-w-[82vw] items-center gap-2 rounded-full border-2 px-4 shadow-[0_8px_28px_rgba(0,0,0,0.75)] transition-all active:scale-95",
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
          onTriggerPendingCheck={(req) => reopenCheckModalId(req.id)}
          onRefreshLive={() => fetchLive({ force: true })}
        />
      )}
      {/* 4. GOLDEN CENTER POP-UP: DM Approved Attack/Spell -> Player Clicks "🎲 Lempar Dadu!" (Anti-Macet: No Backdrop Dismiss!) */}
      <Dialog
        open={Boolean(activeApprovedPrompt)}
        onOpenChange={() => {
          // Intentionally ignore backdrop/Escape close — player MUST click "🎲 Lempar Dadu!" or "Batal"!
        }}
      >
        {activeApprovedPrompt && (
          <DialogContent
            showCloseButton={false}
            onInteractOutside={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => e.preventDefault()}
            className="w-[min(290px,92vw)] sm:w-full sm:max-w-[320px] border-2 border-gold bg-gradient-to-b from-[#33240d] via-obsidian to-[#11151d] p-3 text-parchment shadow-[0_20px_60px_rgba(217,175,78,0.35)] gap-2"
          >
            <DialogHeader className="text-left space-y-1">
              <div className="flex items-center gap-1.5">
                <Badge className="w-fit bg-gold text-abyss font-bold text-[9px] px-1.5 py-0 uppercase tracking-wider">
                  <Swords className="mr-0.5 size-2.5" /> Izin DM
                </Badge>
                <Badge
                  variant="outline"
                  className={cn(
                    "font-mono text-[9px] font-bold uppercase px-1.5 py-0",
                    activeApprovedPrompt.rollMode === "advantage"
                      ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200"
                      : activeApprovedPrompt.rollMode === "disadvantage"
                        ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                        : "border-gold/50 bg-gold/10 text-gold-bright",
                  )}
                >
                  {activeApprovedPrompt.rollMode === "advantage"
                    ? "Adv"
                    : activeApprovedPrompt.rollMode === "disadvantage"
                      ? "Disadv"
                      : "Normal"}
                </Badge>
              </div>
              <DialogTitle className="inline-flex items-center gap-1.5 font-display text-sm sm:text-base text-gold-bright leading-tight">
                <Swords className="size-4 shrink-0 text-gold" /> DM Mengizinkan!
              </DialogTitle>
              <DialogDescription className="sr-only">
                Konfirmasi lempar dadu serangan atau spell yang telah diizinkan DM.
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-md border border-gold/40 bg-abyss/85 px-2.5 py-1.5 space-y-1 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted shrink-0">
                  {activeApprovedPrompt.kind === "spell" ? "Spell" : "Senjata"}
                </span>
                <span className="font-bold text-gold-bright truncate">
                  {activeApprovedPrompt.actionLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted shrink-0">Target</span>
                <span className="font-semibold text-crimson-soft truncate">
                  {activeApprovedPrompt.targetName}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 pt-0.5">
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={executingApprovedRoll}
                onClick={() => removeApprovedPrompt(activeApprovedPrompt.requestId)}
                className="h-7 border-border bg-surface px-2.5 text-[11px] text-ink-secondary hover:text-parchment"
              >
                Batal
              </Button>
              <Button
                type="button"
                size="xs"
                disabled={executingApprovedRoll}
                onClick={() => void handleExecuteApprovedRoll(activeApprovedPrompt)}
                className="h-7 flex-1 bg-gold text-[11px] text-abyss font-bold hover:bg-gold-bright shadow-md"
              >
                {executingApprovedRoll ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Dices className="size-3.5" />
                )}
                Lempar Dadu!
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Stage-2 Ready Damage Roll Pop-Up ("🎲 Lempar Damage (...)") */}
      <Dialog
        open={Boolean(activeReadyDamage) && !activeApprovedPrompt}
        onOpenChange={(open) => {
          if (!open && activeReadyDamage) {
            const merged = markIdsDismissed("player_damage_roll_modal", [
              activeReadyDamage.pendingId,
            ]);
            setDismissedDamageModalIds((prev) =>
              Array.from(new Set([...prev, ...merged])),
            );
          }
        }}
      >
        {activeReadyDamage && (
          <DialogContent className="max-w-[92vw] sm:max-w-xs border-2 border-emerald-400/80 bg-gradient-to-b from-[#132920] via-obsidian to-[#11151d] p-3.5 text-parchment shadow-[0_18px_60px_rgba(16,185,129,0.35)]">
            <DialogHeader className="text-left space-y-1">
              <div className="flex items-center justify-between gap-1.5">
                <Badge className="inline-flex items-center gap-1 w-fit bg-emerald-rpg text-parchment font-bold text-[9.5px] px-1.5 py-0 uppercase tracking-wider">
                  {activeReadyDamage.isCrit ? (
                    <>
                      <Flame className="size-3 shrink-0" /> CRITICAL HIT!
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="size-3 shrink-0" /> SERANGAN KENA!
                    </>
                  )}
                </Badge>
                {activeReadyDamage.damageMultiplier !== 1 && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-mono text-[9px] font-bold px-1.5 py-0",
                      activeReadyDamage.damageMultiplier === 0.5
                        ? "border-sky-400/60 bg-sky-500/15 text-sky-200"
                        : "border-crimson-soft/60 bg-crimson-rpg/20 text-red-200",
                    )}
                  >
                    {activeReadyDamage.damageMultiplier === 0.5
                      ? "½ Resistensi"
                      : "2× Rentan"}
                  </Badge>
                )}
              </div>
              <DialogTitle className="inline-flex items-center gap-1.5 font-display text-sm sm:text-base text-emerald-300 leading-tight">
                <Dices className="size-4 shrink-0" /> Tahap 2: Lempar Damage!
              </DialogTitle>
              <DialogDescription className="text-[11px] text-ink-secondary">
                {activeReadyDamage.sourceName} →{" "}
                <strong className="text-parchment">
                  {activeReadyDamage.targetName}
                </strong>{" "}
                (Hit {activeReadyDamage.hitTotal} vs AC {activeReadyDamage.targetAc})
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-md border border-emerald-400/35 bg-abyss/85 px-2.5 py-2 space-y-1 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">Dadu Damage</span>
                <span className="font-mono font-bold text-gold-bright">
                  {activeReadyDamage.approvedDamageDice}{" "}
                  <span className="capitalize text-ink-secondary font-normal">
                    {activeReadyDamage.damageType}
                  </span>
                </span>
              </div>
              {activeReadyDamage.bonusTags.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {activeReadyDamage.bonusTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0 font-mono text-[9.5px] text-amber-200"
                    >
                      + {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={executingDamageRoll}
                onClick={() => {
                  const merged = markIdsDismissed("player_damage_roll_modal", [
                    activeReadyDamage.pendingId,
                  ]);
                  setDismissedDamageModalIds((prev) =>
                    Array.from(new Set([...prev, ...merged])),
                  );
                }}
                className="border-border bg-surface text-ink-secondary hover:text-parchment"
              >
                Tutup
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={executingDamageRoll}
                onClick={() => void handleExecuteReadyDamageRoll(activeReadyDamage)}
                className="flex-1 bg-emerald-rpg text-parchment font-bold hover:bg-emerald-rpg/90 shadow-lg"
              >
                {executingDamageRoll ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Dices className="size-4" />
                )}
                Lempar Damage ({activeReadyDamage.approvedDamageDice})
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* DM "📢 Tarik Semua Pemain ke Battle Map" Quick Summon Pop-Up */}
      <Dialog
        open={Boolean(battleMapSummon)}
        onOpenChange={(open) => {
          if (!open) setBattleMapSummon(null);
        }}
      >
        {battleMapSummon && (
          <DialogContent className="max-w-[92vw] sm:max-w-md border-2 border-gold bg-gradient-to-b from-[#2f220e] via-obsidian to-[#11151d] p-4 sm:p-5 text-parchment shadow-[0_24px_80px_rgba(217,175,78,0.35)]">
            <DialogHeader className="text-left space-y-1.5">
              <Badge className="w-fit bg-gold text-abyss font-bold text-[10px] uppercase tracking-wider">
                <Swords className="mr-1 size-3" /> Panggilan Battle Map
              </Badge>
              <DialogTitle className="inline-flex items-center gap-1.5 font-display text-lg sm:text-xl text-gold-bright">
                <Megaphone className="size-4 shrink-0 text-gold" /> DM Memanggil ke Battle Map!
              </DialogTitle>
              <DialogDescription className="text-xs text-ink-secondary">
                Encounter <strong className="text-parchment">{battleMapSummon.encounterName}</strong>{" "}
                {battleMapSummon.status === "prep"
                  ? "sedang dalam Fase Formasi — ayo atur posisi tokenmu di peta!"
                  : "sedang berlangsung — segera masuk ke Battle Map sekarang!"}
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setBattleMapSummon(null)}
                className="border-border bg-surface text-ink-secondary hover:text-parchment"
              >
                Nanti
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const targetUrl = battleMapSummon.encounterId
                    ? `/combat?enc=${encodeURIComponent(battleMapSummon.encounterId)}`
                    : "/combat";
                  setBattleMapSummon(null);
                  setHubOpen(false);
                  router.push(targetUrl);
                }}
                className="flex-1 bg-gold text-abyss font-bold hover:bg-gold-bright shadow-lg"
              >
                <Swords className="size-4" /> Masuk Battle Map Sekarang
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Anti-Clutter Top-Center Pill for Live DM Character Edits (No Sonner toast!) */}
      {dmQuickPill &&
        (landscapeContainer
          ? createPortal(
              <div
                role="status"
                className="pointer-events-none absolute top-11 left-1/2 -translate-x-1/2 z-[65] max-w-[82%] truncate whitespace-nowrap rounded-full border border-gold/75 bg-obsidian/92 px-3.5 py-1 text-[11px] font-semibold text-gold-bright shadow-xl backdrop-blur-md"
              >
                {dmQuickPill}
              </div>,
              landscapeContainer,
            )
          : (
              <div
                role="status"
                className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-[65] max-w-[90vw] truncate whitespace-nowrap rounded-full border border-gold/75 bg-obsidian/95 px-3.5 py-1.5 text-xs font-semibold text-gold-bright shadow-2xl backdrop-blur-md"
              >
                {dmQuickPill}
              </div>
            ))}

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
