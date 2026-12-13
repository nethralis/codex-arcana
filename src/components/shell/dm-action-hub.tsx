"use client";

import { codexConfirm } from "@/stores/confirm-dialog-store";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Dices,
  Eye,
  EyeOff,
  Flame,
  History,
  Hourglass,
  Image as ImageIcon,
  Loader2,
  Moon,
  PawPrint,
  Send,
  Sparkles,
  Star,
  Store,
  Sun,
  Swords,
  Unlock,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { ActivityItem } from "@/lib/data/app-data";
import type {
  ActiveCampaignHandout,
  HandoutPartyToken,
  HandoutTokenScale,
} from "@/lib/data/handouts-data";
import type { SkillCheckRequestView } from "@/lib/data/skill-checks-data";
import type { CampaignLiveExtras } from "@/lib/data/player-hud-data";
import {
  dismissHandoutAction,
  updateHandoutPartyTokensAction,
} from "@/app/(app)/handouts/actions";
import { cancelSkillCheckRequestAction } from "@/app/(app)/skill-checks/actions";
import {
  applyPartyRestAction,
  toggleCampaignShopAction,
} from "@/app/(app)/campaigns/story-actions";
import { resolvePlayerActionProposalAction } from "@/app/(app)/campaigns/live-action-actions";
import {
  approveDamageRollAction,
  respondPlayerAttackApprovalAction,
} from "@/app/(app)/combat/actions";
import {
  evaluateDmDamageApprovalLock,
  type PendingDamageRoll,
} from "@/game/combat/duel-rules";
import type { AttackEffectHint } from "@/game/combat/attack-effect-hints";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { useBodyScrollLock } from "@/hooks/use-body-scroll-lock";
import {
  fetchCampaignLiveDeduped,
  type CampaignLivePartyMember,
} from "@/lib/realtime/campaign-live-client";
import { HandoutInteractiveViewer } from "@/components/handouts/live-handout-overlay";
import {
  useDmLiveFeedStore,
  type LiveFeedEntry,
  type PlayerActionProposal,
  type PlayerProposalKind,
} from "@/stores/dm-live-feed-store";
import {
  useDmGalleryStore,
  type StoryGalleryTab,
} from "@/stores/dm-gallery-store";
import {
  useCombatAttackApprovalStore,
  type PendingAttackApproval,
} from "@/stores/combat-attack-approval-store";
import { useBossVictoryStore } from "@/stores/boss-victory-store";
import type { BossVictoryPayload } from "@/game/combat/boss-victory";
import type { RollMode } from "@/game/dice";
import { BossVictoryDialog } from "@/components/combat/boss-victory-dialog";
import { DmSkillCheckDialog } from "@/components/skill-checks/dm-skill-check-dialog";
import { SoftRefreshButton } from "@/components/shell/soft-refresh-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  inspectWeaponForDmRequest,
  type DmRequestRangeStatus,
} from "@/game/rules/grid-units";
import { cn } from "@/lib/utils";

interface DmActionHubProps {
  campaignId: string;
  rulesetId?: string;
  initialShopOpen: boolean;
  initialSkillChecks: SkillCheckRequestView[];
  initialHandout: ActiveCampaignHandout | null;
  initialExtras: CampaignLiveExtras;
  initialActivities: ActivityItem[];
}

interface DmLiveSnapshot {
  campaignId: string;
  shopOpen: boolean;
  hasActiveCombat: boolean;
  activeEncounterName: string | null;
  skillCheckRequests: SkillCheckRequestView[];
  activeHandout: ActiveCampaignHandout | null;
  activeHandouts: ActiveCampaignHandout[];
  partyMembers: CampaignLivePartyMember[];
}

type DmHubTab = "controls" | "history";

function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function DmActionHub({
  campaignId,
  rulesetId = "dnd5e-2024",
  initialShopOpen,
  initialSkillChecks,
  initialHandout,
  initialExtras,
  initialActivities,
}: DmActionHubProps) {
  const pathname = usePathname();
  const router = useRouter();
  const requestOpenGallery = useDmGalleryStore((s) => s.requestOpenGallery);
  const [hubOpen, setHubOpen] = useState(false);
  const [hubOffset, setHubOffset] = useState({ x: 0, y: 0 });
  // Non-blocking floating/draggable DM Hub: do NOT lock background page scroll!
  useBodyScrollLock(false);
  const hubDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<DmHubTab>("controls");
  const [skillDialogOpen, setSkillDialogOpen] = useState(false);
  const [handoutPreviewId, setHandoutPreviewId] = useState<string | null>(null);
  const [previewPinId, setPreviewPinId] = useState<string | null>(null);
  useEffect(() => {
    if (!hubOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (
        skillDialogOpen ||
        Boolean(handoutPreviewId) ||
        Boolean(document.querySelector('[data-slot="dialog-content"]'))
      ) {
        return;
      }
      setHubOffset({ x: 0, y: 0 });
      setHubOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hubOpen, skillDialogOpen, handoutPreviewId]);
  const [isPending, startTransition] = useTransition();
  const [resolvingProposalId, setResolvingProposalId] = useState<string | null>(
    null,
  );

  const [liveState, setLiveState] = useState<DmLiveSnapshot | null>(null);
  const fetchSeqRef = useRef(0);

  const proposals = useDmLiveFeedStore((s) => s.proposals);
  const liveLogs = useDmLiveFeedStore((s) => s.liveLogs);
  const addProposal = useDmLiveFeedStore((s) => s.addProposal);
  const setProposalStatus = useDmLiveFeedStore((s) => s.setProposalStatus);
  const removeProposal = useDmLiveFeedStore((s) => s.removeProposal);
  const reconcilePendingProposals = useDmLiveFeedStore(
    (s) => s.reconcilePendingProposals,
  );
  const pushLog = useDmLiveFeedStore((s) => s.pushLog);
  const seedLogs = useDmLiveFeedStore((s) => s.seedLogs);
  const attackRequests = useCombatAttackApprovalStore((s) => s.pendingRequests);
  const addAttackRequest = useCombatAttackApprovalStore(
    (s) => s.addPendingRequest,
  );
  const removeAttackRequest = useCombatAttackApprovalStore(
    (s) => s.removePendingRequest,
  );
  const damageApprovals = useCombatAttackApprovalStore(
    (s) => s.pendingDamageApprovals,
  );
  const addDamageApproval = useCombatAttackApprovalStore(
    (s) => s.addPendingDamageApproval,
  );
  const markPendingDamageAttackDismissed = useCombatAttackApprovalStore(
    (s) => s.markPendingDamageAttackDismissed,
  );
  const removeDamageApproval = useCombatAttackApprovalStore(
    (s) => s.removePendingDamageApproval,
  );
  const reconcilePendingFromServer = useCombatAttackApprovalStore(
    (s) => s.reconcilePendingFromServer,
  );
  const [overriddenDamageIds, setOverriddenDamageIds] = useState<string[]>([]);
  const [damageLockNowMs, setDamageLockNowMs] = useState<number>(() => Date.now());
  const [damageMultById, setDamageMultById] = useState<
    Record<string, 1 | 0.5 | 2>
  >({});
  const [damageDiceById, setDamageDiceById] = useState<Record<string, string>>(
    {},
  );
  const [resolvingDamageId, setResolvingDamageId] = useState<string | null>(
    null,
  );
  const showBossVictory = useBossVictoryStore((s) => s.showBossVictory);
  const [resolvingAttackId, setResolvingAttackId] = useState<string | null>(
    null,
  );

  // Seed initial Riwayat Live from server-side activity_log (zero extra fetch!)
  useEffect(() => {
    const seeded: LiveFeedEntry[] = initialActivities
      .filter((a) => !a.campaign_id || a.campaign_id === campaignId)
      .slice(0, 20)
      .map((a) => ({
        id: `act-${a.id}`,
        campaignId,
        category: a.verb.startsWith("combat")
          ? "combat"
          : a.verb.startsWith("spell")
            ? "spell"
            : a.verb.startsWith("skill")
              ? "skill"
              : a.verb.startsWith("dice")
                ? "dice"
                : "system",
        actor: a.actorName,
        summary: a.summary,
        createdAt: a.created_at,
      }));
    if (seeded.length > 0) {
      seedLogs(seeded);
    }
  }, [campaignId, initialActivities, seedLogs]);

  const effectiveSkillChecks = useMemo(
    () =>
      liveState?.campaignId === campaignId
        ? liveState.skillCheckRequests
        : initialSkillChecks,
    [liveState, campaignId, initialSkillChecks],
  );

  const effectiveHandouts = useMemo<ActiveCampaignHandout[]>(() => {
    if (liveState?.campaignId === campaignId) {
      return liveState.activeHandouts.filter((h) => h.is_active);
    }
    return initialHandout && initialHandout.is_active ? [initialHandout] : [];
  }, [liveState, campaignId, initialHandout]);

  const effectiveHandout = effectiveHandouts[0] ?? null;

  const effectivePartyMembers = useMemo<CampaignLivePartyMember[]>(
    () => (liveState?.campaignId === campaignId ? liveState.partyMembers : []),
    [liveState, campaignId],
  );

  const previewHandout = useMemo(
    () =>
      handoutPreviewId
        ? effectiveHandouts.find((h) => h.id === handoutPreviewId) ?? null
        : null,
    [handoutPreviewId, effectiveHandouts],
  );

  const effectiveShopOpen =
    liveState?.campaignId === campaignId ? liveState.shopOpen : initialShopOpen;

  const effectiveHasCombat =
    liveState?.campaignId === campaignId
      ? liveState.hasActiveCombat
      : initialExtras.hasActiveCombat;

  const effectiveEncounterName =
    liveState?.campaignId === campaignId
      ? liveState.activeEncounterName
      : initialExtras.activeEncounterName;

  const campaignProposals = useMemo(
    () =>
      proposals.filter(
        (p) => p.campaignId === campaignId && p.status === "pending",
      ),
    [proposals, campaignId],
  );

  const campaignAttackRequests = useMemo(
    () => attackRequests.filter((r) => r.campaignId === campaignId),
    [attackRequests, campaignId],
  );
  const campaignDamageApprovals = useMemo(
    () => damageApprovals.filter((d) => d.campaignId === campaignId),
    [damageApprovals, campaignId],
  );
  const hasLockedDamageApproval = campaignDamageApprovals.some(
    (d) =>
      d.attackResultDismissed !== true &&
      !overriddenDamageIds.includes(d.pendingId),
  );
  useEffect(() => {
    if (!hasLockedDamageApproval) return;
    const timer = window.setInterval(() => {
      setDamageLockNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasLockedDamageApproval]);

  const campaignLogs = useMemo(
    () => liveLogs.filter((l) => l.campaignId === campaignId),
    [liveLogs, campaignId],
  );

  const pendingSkillChecks = useMemo(
    () => effectiveSkillChecks.filter((r) => r.status === "pending"),
    [effectiveSkillChecks],
  );

  const fetchLive = useCallback(
    async (force = false) => {
      const seq = ++fetchSeqRef.current;
      const json = await fetchCampaignLiveDeduped(campaignId, { force });
      if (seq !== fetchSeqRef.current || !json) return;

      const nextHandouts = Array.isArray(json.activeHandouts)
        ? json.activeHandouts.filter((h) => h.is_active)
        : json.activeHandout && json.activeHandout.is_active
          ? [json.activeHandout]
          : [];

      setLiveState({
        campaignId,
        shopOpen: Boolean(json.shopOpen),
        hasActiveCombat: Boolean(json.hasActiveCombat),
        activeEncounterName: json.activeEncounterName ?? null,
        skillCheckRequests: Array.isArray(json.skillCheckRequests)
          ? json.skillCheckRequests
          : [],
        activeHandout: nextHandouts[0] ?? null,
        activeHandouts: nextHandouts,
        partyMembers: Array.isArray(json.partyMembers) ? json.partyMembers : [],
      });

      // Reconcile persisted DM pending requests/approvals from DB so tab switches never lose proposals!
      if (
        Array.isArray(json.pendingAttackRequests) ||
        Array.isArray(json.pendingDamageApprovals)
      ) {
        reconcilePendingFromServer(
          campaignId,
          (json.pendingAttackRequests ?? []) as PendingAttackApproval[],
          json.pendingDamageApprovals ?? [],
        );
      }
      if (Array.isArray(json.pendingProposals)) {
        reconcilePendingProposals(campaignId, json.pendingProposals);
      }
    },
    [campaignId, reconcilePendingFromServer, reconcilePendingProposals],
  );

  // Hydrate persisted DM pending approvals on mount
  useEffect(() => {
    void fetchLive(true);
  }, [fetchLive]);

  // Anti-delay & anti-loss: immediately re-fetch pending DM requests when returning to tab or refocusing window
  useEffect(() => {
    const handleTabReturn = () => {
      if (document.visibilityState === "visible") {
        void fetchLive(true);
      }
    };
    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        void fetchLive(true);
      }
    };
    document.addEventListener("visibilitychange", handleTabReturn);
    window.addEventListener("focus", handleFocus);
    return () => {
      document.removeEventListener("visibilitychange", handleTabReturn);
      window.removeEventListener("focus", handleFocus);
    };
  }, [fetchLive]);

  // Lightweight safety polling (4.5s) ONLY while tab is visible AND combat is active
  useEffect(() => {
    if (!effectiveHasCombat) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchLive(true);
      }
    }, 4500);
    return () => window.clearInterval(timer);
  }, [effectiveHasCombat, fetchLive]);

  // Ensure DM sees full multi-handout list & party members whenever opening the Hub or Skill Dialog
  useEffect(() => {
    if (!hubOpen && !skillDialogOpen) return;
    void fetchLive(false);
  }, [hubOpen, skillDialogOpen, fetchLive]);

  const prevRealtimeStatusRef = useRef<string>("idle");
  const realtimeStatus = useCampaignRealtime({
    campaignId,
    tables: ["skill_check_requests", "campaign_handouts", "campaigns", "encounters"],
    events: [
      "proposal",
      "dice",
      "combat",
      "skill_check",
      "handout",
      "shop",
      "rest",
      "campaign",
      "character",
    ],
    debounceMs: 120,
    refreshRouter: false,
    onUpdate: (eventType, source, meta) => {
      // 0. Live Companion or Item Granted -> record into Riwayat Live
      if (eventType === "character" && source === "item_granted" && meta) {
        const itemName =
          typeof meta.itemName === "string" ? meta.itemName : "Item";
        const qty = typeof meta.quantity === "number" ? meta.quantity : 1;
        const giver =
          typeof meta.giverName === "string" ? meta.giverName : "DM";
        pushLog({
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          campaignId,
          category: "system",
          actor: giver,
          summary: `${giver} memberikan ${qty}× ${itemName} (📜 Quest) ke party.`,
          badge: "Item",
          tone: "success",
          createdAt: new Date().toISOString(),
        });
        return;
      }

      if (eventType === "character" && source === "companion_granted" && meta) {
        const compName =
          typeof meta.companionName === "string"
            ? meta.companionName
            : "Companion";
        const charName =
          typeof meta.characterName === "string"
            ? meta.characterName
            : "Pemain";
        pushLog({
          id: `comp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          campaignId,
          category: "system",
          actor: charName,
          summary: `${charName} memperoleh Companion baru: ${compName}.`,
          badge: "Companion",
          tone: "success",
          createdAt: new Date().toISOString(),
        });
        return;
      }

      // 1. Incoming Player Action Proposal ("Ajukan Pakai")
      if (eventType === "proposal" && source === "created" && meta) {
        const id = typeof meta.id === "string" ? meta.id : `prop-${Date.now()}`;
        const kind =
          meta.kind === "skill" || meta.kind === "cantrip" || meta.kind === "spell"
            ? (meta.kind as PlayerProposalKind)
            : "skill";
        const characterName =
          typeof meta.characterName === "string" ? meta.characterName : "Pemain";
        const label = typeof meta.label === "string" ? meta.label : "Aksi";
        const userId = typeof meta.userId === "string" ? meta.userId : "";
        const characterId =
          typeof meta.characterId === "string" ? meta.characterId : "";

        if (userId && characterId) {
          const proposal: PlayerActionProposal = {
            id,
            campaignId,
            userId,
            characterId,
            characterName,
            kind,
            label,
            skillKey: typeof meta.skillKey === "string" ? meta.skillKey : undefined,
            spellId: typeof meta.spellId === "string" ? meta.spellId : undefined,
            spellLevel:
              typeof meta.spellLevel === "number" ? meta.spellLevel : 0,
            damageDice:
              typeof meta.damageDice === "string" ? meta.damageDice : null,
            damageType:
              typeof meta.damageType === "string" ? meta.damageType : null,
            rangeSummary:
              typeof meta.rangeSummary === "string" ? meta.rangeSummary : null,
            propertiesText:
              typeof meta.propertiesText === "string" ? meta.propertiesText : null,
            distanceSq:
              typeof meta.distanceSq === "number" ? meta.distanceSq : null,
            rangeStatus:
              meta.rangeStatus === "in_range" ||
              meta.rangeStatus === "long_range" ||
              meta.rangeStatus === "out_of_range" ||
              meta.rangeStatus === "unknown"
                ? (meta.rangeStatus as DmRequestRangeStatus)
                : "unknown",
            rangeBadgeLabel:
              typeof meta.rangeBadgeLabel === "string" ? meta.rangeBadgeLabel : null,
            createdAt:
              typeof meta.createdAt === "string"
                ? meta.createdAt
                : new Date().toISOString(),
            status: "pending",
          };
          addProposal(proposal);
          toast.info(`Ajuan Pemain: ${characterName} ingin memakai ${label}`, {
            id: `proposal-${id}`,
            duration: 4500,
          });
        }
        return;
      }

      if (
        eventType === "proposal" &&
        (source === "approved" || source === "rejected") &&
        meta
      ) {
        const id = typeof meta.id === "string" ? meta.id : null;
        if (id) {
          setProposalStatus(id, source === "approved" ? "approved" : "rejected");
        }
        return;
      }

      // 2. Live Dice Roll Feed (non-overlapping toast + Riwayat Live)
      if (eventType === "dice" && source === "rolled" && meta) {
        const summary =
          typeof meta.summary === "string" ? meta.summary : "Lemparan dadu";
        const actor =
          typeof meta.actorName === "string" ? meta.actorName : "Pemain";
        const isNat20 = meta.isCrit === true;
        const isNat1 = meta.isFumble === true;
        const badge = isNat20
          ? "NAT 20!"
          : isNat1
            ? "NAT 1"
            : typeof meta.total === "number"
              ? `Total ${meta.total}`
              : undefined;

        pushLog({
          id: `dice-${typeof meta.rollId === "number" || typeof meta.rollId === "string" ? meta.rollId : Date.now()}`,
          campaignId,
          category: "dice",
          actor,
          summary,
          badge,
          tone: isNat20 ? "crit" : isNat1 ? "fumble" : "info",
          createdAt: new Date().toISOString(),
        });

        if (isNat20) {
          toast.success(`${actor}: ${summary}`, { id: "dm-dice-live" });
        } else if (isNat1) {
          toast.error(`${actor}: ${summary}`, { id: "dm-dice-live" });
        }
        return;
      }

      // 3. Live Combat Spell Cast ("Ash menggunakan Fire Bolt!")
      if (eventType === "combat" && source === "spell_cast" && meta) {
        const summary =
          typeof meta.summary === "string"
            ? meta.summary
            : "Spell digunakan dalam pertarungan!";
        const actor =
          typeof meta.characterName === "string" ? meta.characterName : "Pemain";
        pushLog({
          id: `spell-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          campaignId,
          category: "spell",
          actor,
          summary,
          badge:
            typeof meta.spellLevel === "number" && meta.spellLevel > 0
              ? `Lv ${meta.spellLevel}`
              : "Cantrip",
          tone: "info",
          createdAt: new Date().toISOString(),
        });
        toast.info(summary, { id: "combat-spell-live", duration: 4500 });
        return;
      }

      // 3b. Boss Victory Pop-Up broadcast
      if (eventType === "combat" && source === "boss_victory" && meta) {
        if (meta.victory && typeof meta.victory === "object") {
          showBossVictory(meta.victory as BossVictoryPayload);
        }
        return;
      }

      if (eventType === "combat" && source === "boss_victory_force_close") {
        useBossVictoryStore.getState().forceCloseBossVictory();
        return;
      }

      // 3c. Player Attack Approval Request ("Pemain ingin serang Target pakai Senjata")
      if (eventType === "combat" && source === "attack_requested" && meta) {
        const reqId = typeof meta.requestId === "string" ? meta.requestId : null;
        const encId = typeof meta.encounterId === "string" ? meta.encounterId : null;
        const attackerId = typeof meta.attackerId === "string" ? meta.attackerId : null;
        const targetId = typeof meta.targetId === "string" ? meta.targetId : null;
        const requesterUserId =
          typeof meta.requesterUserId === "string" ? meta.requesterUserId : null;
        if (reqId && encId && attackerId && targetId && requesterUserId) {
          const attackerName =
            typeof meta.attackerName === "string" ? meta.attackerName : "Pemain";
          const targetName =
            typeof meta.targetName === "string" ? meta.targetName : "Target";
          const weaponName =
            typeof meta.weaponName === "string" ? meta.weaponName : "Serangan";
          addAttackRequest({
            requestId: reqId,
            campaignId,
            encounterId: encId,
            requesterUserId,
            attackerId,
            attackerName,
            targetId,
            targetName,
            weaponName,
            inventoryItemId:
              typeof meta.inventoryItemId === "string"
                ? meta.inventoryItemId
                : null,
            spellId:
              typeof meta.spellId === "string" ? meta.spellId : null,
            isReaction: meta.isReaction === true,
            damageDice:
              typeof meta.damageDice === "string" ? meta.damageDice : null,
            damageType:
              typeof meta.damageType === "string" ? meta.damageType : null,
            rangeSummary:
              typeof meta.rangeSummary === "string" ? meta.rangeSummary : null,
            propertiesText:
              typeof meta.propertiesText === "string" ? meta.propertiesText : null,
            distanceSq:
              typeof meta.distanceSq === "number" ? meta.distanceSq : null,
            rangeStatus:
              meta.rangeStatus === "in_range" ||
              meta.rangeStatus === "long_range" ||
              meta.rangeStatus === "out_of_range" ||
              meta.rangeStatus === "unknown"
                ? (meta.rangeStatus as DmRequestRangeStatus)
                : "unknown",
            rangeBadgeLabel:
              typeof meta.rangeBadgeLabel === "string" ? meta.rangeBadgeLabel : null,
            combatEffects: Array.isArray(meta.combatEffects)
              ? (meta.combatEffects as AttackEffectHint[])
              : [],
            recommendedRollMode:
              meta.recommendedRollMode === "advantage" ||
              meta.recommendedRollMode === "disadvantage"
                ? meta.recommendedRollMode
                : "normal",
            createdAt:
              typeof meta.createdAt === "string"
                ? meta.createdAt
                : new Date().toISOString(),
          });
          toast.info(
            `⚔️ ${attackerName} ingin serang ${targetName} pakai ${weaponName}!`,
            { id: `atkreq-${reqId}`, duration: 4500 },
          );
        }
        return;
      }

      if (
        eventType === "combat" &&
        (source === "attack_approved" || source === "attack_rejected") &&
        meta &&
        typeof meta.requestId === "string"
      ) {
        removeAttackRequest(meta.requestId);
        return;
      }

      // 3d. 2-Stage Attack Roll: Hit landed -> DM "✅ KENA! Izinkan Roll Damage" card with Official Dice Guide!
      if (eventType === "combat" && source === "attack_hit_rolled" && meta) {
        if (typeof meta.summary === "string" && meta.summary) {
          pushLog({
            id: `hit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            campaignId,
            category: "combat",
            actor:
              typeof meta.attackerName === "string"
                ? meta.attackerName
                : "Combat",
            summary: meta.summary,
            tone: meta.isCrit === true ? "crit" : "success",
            createdAt: new Date().toISOString(),
          });
        }
        return;
      }

      if (
        eventType === "combat" &&
        source === "damage_approval_requested" &&
        meta &&
        meta.pendingDamage &&
        typeof meta.pendingDamage === "object"
      ) {
        const pd = meta.pendingDamage as PendingDamageRoll;
        addDamageApproval({
          ...pd,
          createdAt: pd.createdAt ?? Date.now(),
        });
        setDamageLockNowMs(Date.now());
        setDamageDiceById((prev) => ({
          ...prev,
          [pd.pendingId]: prev[pd.pendingId] ?? pd.recommendedDamageDice,
        }));
        toast.info(
          `✅ ${pd.isCrit ? "CRIT! " : "KENA! "}${pd.attackerName} (${pd.sourceName}) → ${pd.targetName} — Menunggu pemain menutup hasil Attack Roll (${pd.recommendedDamageDice})…`,
          { id: `dmgreq-${pd.pendingId}`, duration: 5000 },
        );
        return;
      }

      if (
        eventType === "combat" &&
        source === "attack_roll_dismissed" &&
        meta &&
        typeof meta.pendingId === "string"
      ) {
        markPendingDamageAttackDismissed(meta.pendingId);
        return;
      }

      if (
        eventType === "combat" &&
        (source === "damage_roll_approved" || source === "damage_roll_rejected") &&
        meta
      ) {
        const pid =
          typeof meta.pendingId === "string"
            ? meta.pendingId
            : meta.pendingDamage &&
                typeof (meta.pendingDamage as PendingDamageRoll).pendingId ===
                  "string"
              ? (meta.pendingDamage as PendingDamageRoll).pendingId
              : null;
        if (pid) removeDamageApproval(pid);
        return;
      }

      // 4. Combat Attack Resolved -> record into Riwayat Live
      if (eventType === "combat" && source === "attack_resolved" && meta) {
        if (typeof meta.pendingId === "string") {
          removeDamageApproval(meta.pendingId);
        }
        if (typeof meta.summary === "string" && meta.summary) {
          const isCrit = meta.outcome === "critical_hit";
          const isHit = meta.outcome === "hit" || isCrit;
          const isFumble = meta.outcome === "critical_miss";
          pushLog({
            id: `atk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            campaignId,
            category: "combat",
            actor:
              typeof meta.attackerName === "string"
                ? meta.attackerName
                : "Combat",
            summary: meta.summary,
            badge: isCrit
              ? "CRIT!"
              : isHit
                ? "HIT"
                : isFumble
                  ? "NAT 1"
                  : "MISS",
            tone: isCrit
              ? "crit"
              : isHit
                ? "success"
                : isFumble
                  ? "fumble"
                  : "fail",
            createdAt: new Date().toISOString(),
          });
        }
        return;
      }

      // 5. Skill Check Resolved -> record into Riwayat Live + refresh queue
      if (eventType === "skill_check" && source === "resolved" && meta) {
        const actor =
          typeof meta.characterName === "string" ? meta.characterName : "Pemain";
        const label =
          typeof meta.label === "string" ? meta.label : "Cek Skill";
        const total = typeof meta.rollTotal === "number" ? meta.rollTotal : null;
        const isSuccess =
          typeof meta.isSuccess === "boolean" ? meta.isSuccess : null;
        const summary =
          total !== null
            ? `${actor} · ${label} = ${total}${isSuccess === true ? " (Berhasil)" : isSuccess === false ? " (Gagal)" : ""}`
            : `${actor} menyelesaikan ${label}`;

        pushLog({
          id: `sc-${typeof meta.requestId === "string" ? meta.requestId : Date.now()}`,
          campaignId,
          category: "skill",
          actor,
          summary,
          badge:
            isSuccess === true
              ? "Berhasil"
              : isSuccess === false
                ? "Gagal"
                : total !== null
                  ? String(total)
                  : undefined,
          tone:
            isSuccess === true
              ? "success"
              : isSuccess === false
                ? "fail"
                : "info",
          createdAt: new Date().toISOString(),
        });
        toast.info(summary, { id: "skill-check-live" });
        void fetchLive(false);
        return;
      }

      // 6. Instant Shop / Handout state updates without HTTP round-trip
      if (eventType === "shop" && meta && typeof meta.shopOpen === "boolean") {
        const nextOpen = meta.shopOpen;
        setLiveState((prev) => {
          const baseHandouts =
            prev?.activeHandouts ??
            (initialHandout && initialHandout.is_active ? [initialHandout] : []);
          return {
            campaignId,
            shopOpen: nextOpen,
            hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
            activeEncounterName:
              prev?.activeEncounterName ?? initialExtras.activeEncounterName,
            skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
            activeHandout: baseHandouts[0] ?? null,
            activeHandouts: baseHandouts,
            partyMembers: prev?.partyMembers ?? [],
          };
        });
        return;
      }

      if (eventType === "handout" && meta) {
        if (typeof meta.handoutId === "string" && Array.isArray(meta.partyTokens)) {
          const tid = meta.handoutId;
          const nextTokens = meta.partyTokens as HandoutPartyToken[];
          const nextScale = (meta.tokenScale as HandoutTokenScale) ?? "medium";
          setLiveState((prev) => {
            const baseHandouts =
              prev?.activeHandouts ??
              (initialHandout && initialHandout.is_active ? [initialHandout] : []);
            const updated = baseHandouts.map((h) =>
              h.id === tid
                ? { ...h, partyTokens: nextTokens, tokenScale: nextScale }
                : h,
            );
            return {
              campaignId,
              shopOpen: prev?.shopOpen ?? initialShopOpen,
              hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
              activeEncounterName:
                prev?.activeEncounterName ?? initialExtras.activeEncounterName,
              skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
              activeHandout: updated[0] ?? null,
              activeHandouts: updated,
              partyMembers: prev?.partyMembers ?? [],
            };
          });
          return;
        }
        if (meta.dismissed === true) {
          const dismissedId =
            typeof meta.handoutId === "string" ? meta.handoutId : null;
          setLiveState((prev) => {
            const baseHandouts =
              prev?.activeHandouts ??
              (initialHandout && initialHandout.is_active ? [initialHandout] : []);
            const remaining = dismissedId
              ? baseHandouts.filter((h) => h.id !== dismissedId)
              : [];
            return {
              campaignId,
              shopOpen: prev?.shopOpen ?? initialShopOpen,
              hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
              activeEncounterName:
                prev?.activeEncounterName ?? initialExtras.activeEncounterName,
              skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
              activeHandout: remaining[0] ?? null,
              activeHandouts: remaining,
              partyMembers: prev?.partyMembers ?? [],
            };
          });
          return;
        }
        if (meta.handout && typeof meta.handout === "object") {
          const h = meta.handout as ActiveCampaignHandout;
          const normalized: ActiveCampaignHandout = {
            ...h,
            pins: Array.isArray(h.pins) ? h.pins : [],
            partyTokens: Array.isArray(h.partyTokens) ? h.partyTokens : [],
            tokenScale: h.tokenScale ?? "medium",
          };
          setLiveState((prev) => {
            const baseHandouts =
              prev?.activeHandouts ??
              (initialHandout && initialHandout.is_active ? [initialHandout] : []);
            const nextList = [
              normalized,
              ...baseHandouts.filter((x) => x.id !== normalized.id),
            ].slice(0, 8);
            return {
              campaignId,
              shopOpen: prev?.shopOpen ?? initialShopOpen,
              hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
              activeEncounterName:
                prev?.activeEncounterName ?? initialExtras.activeEncounterName,
              skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
              activeHandout: nextList[0] ?? null,
              activeHandouts: nextList,
              partyMembers: prev?.partyMembers ?? [],
            };
          });
          return;
        }
        // Private handout or fallback -> bypass cache and fetch immediately
        void fetchLive(true);
        return;
      }

      void fetchLive(source === "soft_refresh");
    },
  });

  // Immediately re-fetch persisted pending DM approvals whenever Supabase Realtime reconnects
  useEffect(() => {
    const prev = prevRealtimeStatusRef.current;
    prevRealtimeStatusRef.current = realtimeStatus;
    if (realtimeStatus === "live" && prev !== "live" && prev !== "idle") {
      void fetchLive(true);
    }
  }, [realtimeStatus, fetchLive]);

  // 0ms local window bridge so DM's Active Handout panel updates instantaneously when projecting from Story Guide
  useEffect(() => {
    function onLocalHandout(e: Event) {
      const detail = (
        e as CustomEvent<{
          campaignId?: string;
          handout?: ActiveCampaignHandout | null;
        }>
      ).detail;
      if (!detail || detail.campaignId !== campaignId) return;
      setLiveState((prev) => {
        const baseHandouts =
          prev?.activeHandouts ??
          (initialHandout && initialHandout.is_active ? [initialHandout] : []);
        const nextList = detail.handout
          ? [
              detail.handout,
              ...baseHandouts.filter((x) => x.id !== detail.handout!.id),
            ].slice(0, 8)
          : [];
        return {
          campaignId,
          shopOpen: prev?.shopOpen ?? initialShopOpen,
          hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
          activeEncounterName:
            prev?.activeEncounterName ?? initialExtras.activeEncounterName,
          skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
          activeHandout: nextList[0] ?? null,
          activeHandouts: nextList,
          partyMembers: prev?.partyMembers ?? [],
        };
      });
    }
    window.addEventListener("codex:handout-live", onLocalHandout);
    return () => {
      window.removeEventListener("codex:handout-live", onLocalHandout);
    };
  }, [
    campaignId,
    initialShopOpen,
    initialExtras.hasActiveCombat,
    initialExtras.activeEncounterName,
    initialSkillChecks,
    initialHandout,
  ]);

  function handleDismissHandout(handoutId?: string) {
    startTransition(async () => {
      const res = await dismissHandoutAction(campaignId, handoutId);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menutup handout.");
        return;
      }
      if (!handoutId || handoutPreviewId === handoutId) {
        setHandoutPreviewId(null);
      }
      setLiveState((prev) => {
        const baseHandouts =
          prev?.activeHandouts ??
          (initialHandout && initialHandout.is_active ? [initialHandout] : []);
        const remaining = handoutId
          ? baseHandouts.filter((h) => h.id !== handoutId)
          : [];
        return {
          campaignId,
          shopOpen: prev?.shopOpen ?? initialShopOpen,
          hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
          activeEncounterName:
            prev?.activeEncounterName ?? initialExtras.activeEncounterName,
          skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
          activeHandout: remaining[0] ?? null,
          activeHandouts: remaining,
          partyMembers: prev?.partyMembers ?? [],
        };
      });
      toast.success(
        handoutId
          ? "Handout dimatikan dari layar pemain."
          : "Semua handout ditarik kembali dari layar pemain.",
        { id: "dm-handout-status" },
      );
    });
  }

  function handleSaveHandoutTokens(
    handoutId: string,
    partyTokens: HandoutPartyToken[],
    tokenScale: HandoutTokenScale,
  ) {
    // Optimistically update DM state immediately
    setLiveState((prev) => {
      const baseHandouts =
        prev?.activeHandouts ??
        (initialHandout && initialHandout.is_active ? [initialHandout] : []);
      const updated = baseHandouts.map((h) =>
        h.id === handoutId ? { ...h, partyTokens, tokenScale } : h,
      );
      return {
        campaignId,
        shopOpen: prev?.shopOpen ?? initialShopOpen,
        hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
        activeEncounterName:
          prev?.activeEncounterName ?? initialExtras.activeEncounterName,
        skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
        activeHandout: updated[0] ?? null,
        activeHandouts: updated,
        partyMembers: prev?.partyMembers ?? [],
      };
    });

    startTransition(async () => {
      const res = await updateHandoutPartyTokensAction({
        campaignId,
        handoutId,
        partyTokens,
        tokenScale,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyinkronkan token party.");
      }
    });
  }

  function handleToggleShop() {
    const nextOpen = !effectiveShopOpen;
    startTransition(async () => {
      const res = await toggleCampaignShopAction({
        campaignId,
        isOpen: nextOpen,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengubah status toko.");
        return;
      }
      setLiveState((prev) => {
        const baseHandouts =
          prev?.activeHandouts ??
          (initialHandout && initialHandout.is_active ? [initialHandout] : []);
        return {
          campaignId,
          shopOpen: nextOpen,
          hasActiveCombat: prev?.hasActiveCombat ?? initialExtras.hasActiveCombat,
          activeEncounterName:
            prev?.activeEncounterName ?? initialExtras.activeEncounterName,
          skillCheckRequests: prev?.skillCheckRequests ?? initialSkillChecks,
          activeHandout: baseHandouts[0] ?? null,
          activeHandouts: baseHandouts,
          partyMembers: prev?.partyMembers ?? [],
        };
      });
      toast.success(
        nextOpen
          ? "Toko Desa dibuka untuk seluruh pemain!"
          : "Toko Desa ditutup.",
        { id: "dm-shop-status" },
      );
    });
  }

  async function handlePartyRest(restType: "short" | "long") {
    const label = restType === "long" ? "Long Rest" : "Short Rest";
    if (effectiveHasCombat) {
      const ok = await codexConfirm({
        title: `Pertarungan Masih Aktif (${effectiveEncounterName ?? "Combat"})`,
        message: `Menurut aturan resmi D&D 5e, ${label} tidak dapat dilakukan di tengah pertarungan aktif.`,
        bullets: [
          `Tetap lanjutkan memulihkan seluruh party dengan ${label}?`,
          "Gunakan hanya jika DM memang mengizinkan pengecualian.",
        ],
        confirmLabel: `Tetap ${label}`,
        variant: "warning",
      });
      if (!ok) return;
    }
    startTransition(async () => {
      const res = await applyPartyRestAction({ campaignId, restType });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memproses istirahat party.");
        return;
      }
      const summary = `${label} selesai untuk ${res.data.restedCount} karakter party.`;
      pushLog({
        id: `rest-${Date.now()}`,
        campaignId,
        category: "system",
        actor: "Dungeon Master",
        summary,
        badge: label,
        tone: "success",
        createdAt: new Date().toISOString(),
      });
      toast.success(summary, { id: "dm-rest-status" });
    });
  }

  function handleCancelSkillCheck(reqId: string) {
    startTransition(async () => {
      const res = await cancelSkillCheckRequestAction(reqId);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal membatalkan cek skill.");
        return;
      }
      void fetchLive(true);
    });
  }

  async function handleProposalDecision(
    proposal: PlayerActionProposal,
    decision: "approve" | "reject",
  ) {
    setResolvingProposalId(proposal.id);
    try {
      const res = await resolvePlayerActionProposalAction({
        campaignId,
        proposalId: proposal.id,
        decision,
        targetUserId: proposal.userId,
        characterId: proposal.characterId,
        characterName: proposal.characterName,
        kind: proposal.kind,
        label: proposal.label,
        skillKey: proposal.skillKey ?? null,
        spellLevel: proposal.spellLevel ?? 0,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memproses ajuan pemain.");
        return;
      }
      removeProposal(proposal.id);
      pushLog({
        id: `prop-res-${proposal.id}`,
        campaignId,
        category: proposal.kind === "skill" ? "skill" : "spell",
        actor: proposal.characterName,
        summary: res.data.summary,
        badge: decision === "approve" ? "Disetujui" : "Ditolak",
        tone: decision === "approve" ? "success" : "fail",
        createdAt: new Date().toISOString(),
      });
      toast.success(res.data.summary, { id: "dm-proposal-result" });
      if (decision === "approve" && proposal.kind === "skill") {
        void fetchLive(true);
      }
    } finally {
      setResolvingProposalId(null);
    }
  }

  function handleOpenStoryGallery(tab: StoryGalleryTab = "npc") {
    setHubOpen(false);
    const campaignPath = `/campaigns/${campaignId}`;
    if (pathname === campaignPath) {
      requestOpenGallery(tab);
      return;
    }
    requestOpenGallery(tab);
    router.push(`${campaignPath}?tab=story&gallery=${tab}`);
  }

  async function handleAttackDecision(
    req: PendingAttackApproval,
    decision: "approve" | "reject",
    rollMode: RollMode = "normal",
  ) {
    setResolvingAttackId(req.requestId);
    try {
      const res = await respondPlayerAttackApprovalAction({
        campaignId,
        encounterId: req.encounterId,
        requestId: req.requestId,
        decision,
        rollMode,
        requesterUserId: req.requesterUserId,
        attackerId: req.attackerId,
        attackerName: req.attackerName,
        targetId: req.targetId,
        targetName: req.targetName,
        weaponName: req.weaponName,
        inventoryItemId: req.inventoryItemId,
        spellId: req.spellId ?? null,
        isReaction: Boolean(req.isReaction),
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memproses izin serang.");
        return;
      }
      removeAttackRequest(req.requestId);
      toast.success(
        decision === "approve"
          ? `✅ Izin serang ${req.attackerName} (${rollMode}) dikirim!`
          : `❌ Ajuan serang ${req.attackerName} ditolak.`,
      );
    } finally {
      setResolvingAttackId(null);
    }
  }

  async function handleDamageDecision(
    req: PendingDamageRoll,
    decision: "approve" | "reject",
  ) {
    setResolvingDamageId(req.pendingId);
    try {
      const mult = damageMultById[req.pendingId] ?? 1;
      const customDice =
        (damageDiceById[req.pendingId] ?? req.recommendedDamageDice).trim() ||
        req.recommendedDamageDice;
      const res = await approveDamageRollAction({
        campaignId,
        encounterId: req.encounterId,
        pendingId: req.pendingId,
        decision,
        damageMultiplier: mult,
        customDamageDice: customDice,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memproses izin Roll Damage.");
        return;
      }
      removeDamageApproval(req.pendingId);
      const multTag =
        mult === 0.5 ? " (½ Resistensi)" : mult === 2 ? " (2× Rentan)" : "";
      toast.success(
        decision === "approve"
          ? `✅ Roll Damage ${req.attackerName} (${customDice}${multTag}) diizinkan!`
          : `❌ Roll Damage ${req.attackerName} dibatalkan.`,
      );
    } finally {
      setResolvingDamageId(null);
    }
  }

  const hasActiveHandout = Boolean(effectiveHandout && effectiveHandout.is_active);
  const totalIncomingRequests =
    campaignProposals.length +
    campaignAttackRequests.length +
    campaignDamageApprovals.length;
  const badgeCount =
    totalIncomingRequests +
    pendingSkillChecks.length +
    (hasActiveHandout ? 1 : 0);

  return (
    <>
      {/* Unified Anti-Collision Vertical Stack for DM (Top -> Bottom: Soft Refresh -> Aksi DM) */}
      <div className="pointer-events-none fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-2 print:hidden">
        {/* Expanded DM Control Center Panel (Draggable on Desktop, non-blocking outside!) */}
        {hubOpen && (
          <div
            style={
              hubOffset.x !== 0 || hubOffset.y !== 0
                ? { transform: `translate3d(${hubOffset.x}px, ${hubOffset.y}px, 0)` }
                : undefined
            }
            className="pointer-events-auto mb-1 flex max-h-[calc(100dvh-8.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] w-[calc(100vw-2rem)] max-w-[352px] flex-col overflow-hidden rounded-xl border border-gold/55 bg-[#0d1017]/95 shadow-[0_20px_60px_rgba(0,0,0,0.88)]"
          >
            {/* Header + Tabs (Desktop-only drag handle with thin gold bar) */}
            <div
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest("button")) return;
                if (e.pointerType === "touch") return;
                if (typeof window !== "undefined" && window.innerWidth < 768) return;
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                hubDragRef.current = {
                  pointerId: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: hubOffset.x,
                  origY: hubOffset.y,
                };
              }}
              onPointerMove={(e) => {
                const drag = hubDragRef.current;
                if (!drag || drag.pointerId !== e.pointerId) return;
                const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
                const vh = typeof window !== "undefined" ? window.innerHeight : 800;
                const minX = -Math.max(0, vw - 384);
                const minY = -Math.max(0, vh - 260);
                setHubOffset({
                  x: Math.max(minX, Math.min(0, drag.origX + (e.clientX - drag.startX))),
                  y: Math.max(minY, Math.min(48, drag.origY + (e.clientY - drag.startY))),
                });
              }}
              onPointerUp={(e) => {
                if (hubDragRef.current?.pointerId === e.pointerId) {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  hubDragRef.current = null;
                }
              }}
              onPointerCancel={(e) => {
                if (hubDragRef.current?.pointerId === e.pointerId) {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  hubDragRef.current = null;
                }
              }}
              className="shrink-0 border-b border-border bg-gradient-to-r from-[#282012] via-obsidian to-[#151a24] px-3.5 pt-2 pb-2 space-y-2 md:cursor-grab md:active:cursor-grabbing select-none"
            >
              <div
                aria-hidden="true"
                className="hidden md:flex items-center justify-center pb-0.5"
              >
                <span className="h-1 w-10 rounded-full bg-gold/35" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Crown className="size-4 text-gold-bright shrink-0" />
                  <span className="font-display text-sm font-bold text-gold-bright truncate">
                    Pusat Kontrol DM
                  </span>
                  {badgeCount > 0 && (
                    <Badge className="bg-crimson-rpg text-parchment font-mono text-[10px] px-1.5 py-0">
                      {badgeCount}
                    </Badge>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHubOffset({ x: 0, y: 0 });
                    setHubOpen(false);
                  }}
                  aria-label="Tutup panel Aksi DM"
                  className="relative z-20 flex size-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-full pointer-events-auto cursor-pointer touch-manipulation text-ink-muted hover:bg-surface hover:text-parchment shrink-0"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-md bg-abyss/90 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setActiveTab("controls")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded px-2 py-1 font-semibold transition-colors",
                    activeTab === "controls"
                      ? "bg-gold text-abyss"
                      : "text-ink-secondary hover:text-parchment",
                  )}
                >
                  <Crown className="size-3" /> Kontrol Live
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("history")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded px-2 py-1 font-semibold transition-colors",
                    activeTab === "history"
                      ? "bg-gold text-abyss"
                      : "text-ink-secondary hover:text-parchment",
                  )}
                >
                  <History className="size-3" /> Riwayat Live ({campaignLogs.length})
                </button>
              </div>
            </div>

            {activeTab === "controls" ? (
              <div
                style={{ WebkitOverflowScrolling: "touch" }}
                onTouchMove={(e) => e.stopPropagation()}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y divide-y divide-border/70 text-xs"
              >
                {/* 0A. 2-Stage Combat: "✅ KENA! Izinkan Roll Damage" with Automatic DM Dice Guide */}
                {campaignDamageApprovals.length > 0 && (
                  <div className="p-3 space-y-2 bg-emerald-950/35">
                    <p className="flex items-center justify-between text-[11px] font-bold text-emerald-300">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="size-3.5 text-emerald-400" /> KENA! Izinkan Roll Damage ({campaignDamageApprovals.length})
                      </span>
                      <span className="text-[10px] font-normal text-gold-bright">
                        Tahap 2 · Damage
                      </span>
                    </p>
                    <div className="space-y-2">
                      {campaignDamageApprovals.map((req) => {
                        const busy = resolvingDamageId === req.pendingId;
                        const mult = damageMultById[req.pendingId] ?? 1;
                        const diceVal =
                          damageDiceById[req.pendingId] ??
                          req.recommendedDamageDice;
                        const hitSign = req.hitBonus >= 0 ? "+" : "";
                        const dmgTypeCap = req.damageType
                          ? req.damageType.charAt(0).toUpperCase() +
                            req.damageType.slice(1)
                          : "";
                        return (
                          <div
                            key={req.pendingId}
                            className="rounded-md border border-emerald-400/55 bg-abyss/95 p-2.5 space-y-2 shadow"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[11px] text-parchment leading-snug">
                                <strong className="text-gold-bright">
                                  {req.attackerName}
                                </strong>{" "}
                                →{" "}
                                <strong className="text-crimson-soft">
                                  {req.targetName}
                                </strong>{" "}
                                ({req.sourceName})
                              </p>
                              <Badge
                                className={cn(
                                  "inline-flex items-center gap-1 shrink-0 font-mono text-[9.5px] font-bold",
                                  req.isCrit
                                    ? "bg-amber-400 text-abyss"
                                    : "bg-emerald-rpg text-parchment",
                                )}
                              >
                                {req.isCrit ? (
                                  <>
                                    <Flame className="size-3 shrink-0" /> CRIT!
                                  </>
                                ) : (
                                  <>
                                    <Check className="size-3 shrink-0" /> KENA!
                                  </>
                                )}
                              </Badge>
                            </div>

                            <p className="font-mono text-[10px] text-emerald-200/90">
                              Hit: d20({req.hitNaturalD20}){hitSign}
                              {req.hitBonus}={req.hitTotal} vs AC {req.targetAc}
                            </p>

                            {/* Panduan Dadu Resmi Otomatis untuk DM */}
                            <div className="rounded border border-gold/40 bg-gold/10 px-2 py-1.5 space-y-1">
                              <p className="text-[10.5px] text-parchment">
                                <span className="text-ink-secondary">
                                  Panduan Dadu Resmi:{" "}
                                </span>
                                <strong className="font-mono text-gold-bright">
                                  {req.sourceName} → {req.recommendedDamageDice}{" "}
                                  {dmgTypeCap}
                                </strong>
                                {req.isCrit && (
                                  <span className="ml-1 text-[9.5px] font-bold text-amber-300">
                                    (2× dadu Crit!)
                                  </span>
                                )}
                              </p>
                              {req.bonusTags.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {req.bonusTags.map((bt) => (
                                    <span
                                      key={bt}
                                      className="rounded border border-amber-400/45 bg-amber-500/15 px-1.5 py-0 font-mono text-[9.5px] text-amber-200"
                                    >
                                      + {bt}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Kontrol Cepat DM: Normal | ½ Resistensi | 2× Rentan */}
                            <div className="grid grid-cols-3 gap-1">
                              {(
                                [
                                  { val: 1 as const, label: "Normal" },
                                  { val: 0.5 as const, label: "½ Resistensi" },
                                  { val: 2 as const, label: "2× Rentan" },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.val}
                                  type="button"
                                  onClick={() =>
                                    setDamageMultById((prev) => ({
                                      ...prev,
                                      [req.pendingId]: opt.val,
                                    }))
                                  }
                                  className={cn(
                                    "rounded border px-1.5 py-1 text-[10px] font-semibold transition-colors",
                                    mult === opt.val
                                      ? opt.val === 0.5
                                        ? "border-sky-400 bg-sky-500/25 text-sky-200"
                                        : opt.val === 2
                                          ? "border-crimson-soft bg-crimson-rpg/35 text-red-100"
                                          : "border-gold bg-gold text-abyss"
                                      : "border-border bg-surface/80 text-ink-secondary hover:text-parchment",
                                  )}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>

                            {/* Edit Rumus Dadu Opsional */}
                            <div className="flex items-center gap-1.5">
                              <span className="shrink-0 text-[10px] text-ink-muted">
                                Dadu:
                              </span>
                              <Input
                                value={diceVal}
                                onChange={(e) =>
                                  setDamageDiceById((prev) => ({
                                    ...prev,
                                    [req.pendingId]: e.target.value,
                                  }))
                                }
                                placeholder={req.recommendedDamageDice}
                                className="h-7 flex-1 border-border bg-surface px-2 font-mono text-[11px] text-gold-bright"
                              />
                            </div>

                            {(() => {
                              const isOverridden = overriddenDamageIds.includes(
                                req.pendingId,
                              );
                              const lock = evaluateDmDamageApprovalLock(
                                req,
                                damageLockNowMs,
                              );
                              const waitingPlayerDismiss =
                                lock.isLocked && !isOverridden;
                              return (
                                <div className="space-y-1.5">
                                  <div className="flex items-center gap-1.5">
                                    <Button
                                      type="button"
                                      size="xs"
                                      disabled={busy || waitingPlayerDismiss}
                                      onClick={() =>
                                        void handleDamageDecision(req, "approve")
                                      }
                                      className={cn(
                                        "flex-1 font-bold text-[10.5px]",
                                        waitingPlayerDismiss
                                          ? "border border-amber-400/45 bg-abyss text-amber-200/90 opacity-90 cursor-not-allowed"
                                          : "bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90",
                                      )}
                                    >
                                      {busy ? (
                                        <Loader2 className="size-3 animate-spin" />
                                      ) : waitingPlayerDismiss ? (
                                        <Hourglass className="size-3 shrink-0" />
                                      ) : (
                                        <Check className="size-3 shrink-0" />
                                      )}
                                      <span className="truncate">
                                        {waitingPlayerDismiss
                                          ? "Menunggu pemain menutup hasil Attack Roll..."
                                          : "Izinkan Roll Damage"}
                                      </span>
                                    </Button>
                                    <Button
                                      type="button"
                                      size="xs"
                                      variant="outline"
                                      disabled={busy}
                                      onClick={() =>
                                        void handleDamageDecision(req, "reject")
                                      }
                                      className="border-crimson-rpg/50 bg-crimson-rpg/10 text-crimson-soft hover:bg-crimson-rpg/20 text-[10px]"
                                    >
                                      <XCircle className="size-3" />
                                    </Button>
                                  </div>
                                  {waitingPlayerDismiss && (
                                    <div className="flex items-center justify-between gap-2 text-[10px] text-ink-muted">
                                      <span>
                                        {lock.canOverride
                                          ? "Pemain belum menutup pop-up hasil dadu."
                                          : `Pengaman override tersedia dalam ${lock.secondsUntilOverride} dtk`}
                                      </span>
                                      {lock.canOverride && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOverriddenDamageIds((prev) =>
                                              prev.includes(req.pendingId)
                                                ? prev
                                                : [...prev, req.pendingId],
                                            );
                                            markPendingDamageAttackDismissed(
                                              req.pendingId,
                                            );
                                          }}
                                          className="inline-flex items-center gap-1 shrink-0 rounded border border-amber-400/55 bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                                        >
                                          <Unlock className="size-3 shrink-0" /> Buka Kunci (Override)
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 0B. Incoming Player Combat Attack Approval Requests */}
                {campaignAttackRequests.length > 0 && (
                  <div className="p-3 space-y-2 bg-crimson-rpg/10">
                    <p className="flex items-center justify-between text-[11px] font-semibold text-gold-bright">
                      <span className="inline-flex items-center gap-1.5">
                        <Swords className="size-3.5 text-crimson-soft" /> Izin Serang Combat ({campaignAttackRequests.length})
                      </span>
                      <span className="text-[10px] font-normal text-ink-muted">
                        1-klik Izinkan
                      </span>
                    </p>
                    <div className="space-y-1.5">
                      {campaignAttackRequests.map((req) => {
                        const busy = resolvingAttackId === req.requestId;
                        const fallbackInspect = inspectWeaponForDmRequest({
                          weaponName: req.weaponName,
                          damageDice: req.damageDice,
                          damageType: req.damageType,
                        });
                        const dmgDice = req.damageDice || fallbackInspect.damageDice;
                        const dmgType = req.damageType || fallbackInspect.damageType;
                        const rangeInfo = req.rangeSummary || fallbackInspect.rangeSummary;
                        const propsInfo = req.propertiesText || fallbackInspect.properties;
                        const status = req.rangeStatus ?? "unknown";
                        const badgeText = req.rangeBadgeLabel;

                        return (
                          <div
                            key={req.requestId}
                            className="rounded-md border border-crimson-soft/50 bg-abyss/90 p-2 space-y-1.5"
                          >
                            <p className="text-[11px] text-parchment leading-snug">
                              <strong className="text-gold-bright">
                                {req.attackerName}
                              </strong>{" "}
                              ingin serang{" "}
                              <strong className="text-crimson-soft">
                                {req.targetName}
                              </strong>{" "}
                              pakai{" "}
                              <Popover>
                                <PopoverTrigger asChild>
                                  <button
                                    type="button"
                                    className="inline font-semibold text-gold-bright underline decoration-dotted decoration-gold/80 underline-offset-4 hover:text-gold"
                                  >
                                    {req.weaponName}
                                  </button>
                                </PopoverTrigger>
                                <PopoverContent
                                  side="top"
                                  align="start"
                                  className="w-64 border-gold/50 bg-obsidian p-2.5 text-xs text-parchment space-y-1"
                                >
                                  <p className="inline-flex items-center gap-1.5 font-display font-bold text-gold-bright">
                                    <Swords className="size-3.5 shrink-0 text-gold" /> {req.weaponName}
                                  </p>
                                  <p className="font-mono text-[11px] text-parchment">
                                    Damage:{" "}
                                    <span className="font-bold text-gold-bright">
                                      {dmgDice}
                                    </span>{" "}
                                    <span className="capitalize text-ink-secondary">
                                      ({dmgType})
                                    </span>
                                  </p>
                                  <p className="text-[11px] text-sky-200">
                                    Jangkauan: <strong>{rangeInfo}</strong>
                                  </p>
                                  {propsInfo && (
                                    <p className="text-[10.5px] text-ink-secondary">
                                      Sifat: {propsInfo}
                                    </p>
                                  )}
                                </PopoverContent>
                              </Popover>
                            </p>
                            {badgeText && status !== "unknown" && (
                              <div className="flex flex-wrap items-center gap-1">
                                <span
                                  className={cn(
                                    "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold",
                                    status === "in_range"
                                      ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                                      : status === "long_range"
                                        ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                                        : "border-crimson-soft/60 bg-crimson-rpg/25 text-red-200",
                                  )}
                                >
                                  {badgeText}
                                </span>
                              </div>
                            )}
                            {req.combatEffects && req.combatEffects.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1">
                                {req.combatEffects.map((eff) => (
                                  <span
                                    key={eff.id}
                                    className={cn(
                                      "inline-flex items-center rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold leading-tight",
                                      eff.tone === "advantage"
                                        ? "border-emerald-400/55 bg-emerald-500/15 text-emerald-200"
                                        : eff.tone === "disadvantage"
                                          ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                                          : eff.tone === "bonus"
                                            ? "border-sky-400/55 bg-sky-500/15 text-sky-200"
                                            : eff.tone === "warning"
                                              ? "border-crimson-soft/60 bg-crimson-rpg/20 text-red-200"
                                              : "border-gold/45 bg-gold/10 text-gold-bright",
                                    )}
                                  >
                                    {eff.label}
                                  </span>
                                ))}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-1">
                              <Button
                                type="button"
                                size="xs"
                                disabled={busy}
                                onClick={() =>
                                  void handleAttackDecision(req, "approve", "normal")
                                }
                                className={cn(
                                  "flex-1 bg-emerald-rpg text-parchment font-semibold hover:bg-emerald-rpg/90 text-[10px]",
                                  req.recommendedRollMode === "normal" &&
                                    (req.combatEffects?.length ?? 0) > 0 &&
                                    "ring-1 ring-emerald-300",
                                )}
                              >
                                <Check className="size-3 shrink-0" /> Normal
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                disabled={busy}
                                onClick={() =>
                                  void handleAttackDecision(req, "approve", "advantage")
                                }
                                className={cn(
                                  "bg-gold text-abyss font-semibold hover:bg-gold-bright text-[10px]",
                                  req.recommendedRollMode === "advantage" &&
                                    "ring-2 ring-emerald-300",
                                )}
                              >
                                Adv
                                {req.recommendedRollMode === "advantage" && (
                                  <Star className="size-2.5 fill-current shrink-0" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                disabled={busy}
                                onClick={() =>
                                  void handleAttackDecision(req, "approve", "disadvantage")
                                }
                                className={cn(
                                  "bg-amber-600 text-parchment font-semibold hover:bg-amber-500 text-[10px]",
                                  req.recommendedRollMode === "disadvantage" &&
                                    "ring-2 ring-amber-200",
                                )}
                              >
                                Dis
                                {req.recommendedRollMode === "disadvantage" && (
                                  <Star className="size-2.5 fill-current shrink-0" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                  void handleAttackDecision(req, "reject")
                                }
                                className="border-crimson-rpg/50 bg-crimson-rpg/10 text-crimson-soft text-[10px]"
                              >
                                <XCircle className="size-3 shrink-0" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 1. Incoming Player Proposals (Ajuan Skill / Cantrip / Spell) */}
                {campaignProposals.length > 0 && (
                  <div className="p-3 space-y-2 bg-gold/5">
                    <p className="flex items-center justify-between text-[11px] font-semibold text-gold-bright">
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="size-3.5" /> Ajuan Pemain ({campaignProposals.length})
                      </span>
                      <span className="text-[10px] font-normal text-ink-muted">
                        1-klik Setujui / Tolak
                      </span>
                    </p>
                    <div className="space-y-1.5">
                      {campaignProposals.map((prop) => {
                        const busy = resolvingProposalId === prop.id;
                        const isSpellLike =
                          prop.kind === "spell" || prop.kind === "cantrip";
                        const propStatus = prop.rangeStatus ?? "unknown";
                        return (
                          <div
                            key={prop.id}
                            className="rounded-md border border-gold/40 bg-abyss/90 p-2 space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <p className="font-semibold text-parchment truncate">
                                  {prop.characterName}
                                </p>
                                <p className="text-[11px] text-gold-bright">
                                  Ajukan{" "}
                                  {prop.kind === "skill"
                                    ? "Skill"
                                    : prop.kind === "cantrip"
                                      ? "Cantrip"
                                      : `Spell Lv ${prop.spellLevel ?? 1}`}
                                  :{" "}
                                  {isSpellLike ? (
                                    <Popover>
                                      <PopoverTrigger asChild>
                                        <button
                                          type="button"
                                          className="inline font-semibold text-sky-300 underline decoration-dotted decoration-sky-300/80 underline-offset-4 hover:text-sky-200"
                                        >
                                          {prop.label}
                                        </button>
                                      </PopoverTrigger>
                                      <PopoverContent
                                        side="top"
                                        align="start"
                                        className="w-64 border-sky-400/50 bg-obsidian p-2.5 text-xs text-parchment space-y-1"
                                      >
                                        <p className="inline-flex items-center gap-1 font-display font-bold text-sky-300">
                                          <Sparkles className="size-3.5 shrink-0" /> {prop.label}
                                        </p>
                                        {prop.damageDice && (
                                          <p className="font-mono text-[11px] text-parchment">
                                            Efek / Damage:{" "}
                                            <span className="font-bold text-gold-bright">
                                              {prop.damageDice}
                                            </span>
                                            {prop.damageType
                                              ? ` (${prop.damageType})`
                                              : ""}
                                          </p>
                                        )}
                                        {prop.rangeSummary && (
                                          <p className="text-[11px] text-sky-200">
                                            Jangkauan: <strong>{prop.rangeSummary}</strong>
                                          </p>
                                        )}
                                        {prop.propertiesText && (
                                          <p className="text-[10.5px] text-ink-secondary">
                                            Sifat: {prop.propertiesText}
                                          </p>
                                        )}
                                      </PopoverContent>
                                    </Popover>
                                  ) : (
                                    <strong>{prop.label}</strong>
                                  )}
                                </p>
                                {prop.rangeBadgeLabel && propStatus !== "unknown" && (
                                  <span
                                    className={cn(
                                      "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold",
                                      propStatus === "in_range"
                                        ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                                        : propStatus === "long_range"
                                          ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                                          : "border-crimson-soft/60 bg-crimson-rpg/25 text-red-200",
                                    )}
                                  >
                                    {prop.rangeBadgeLabel}
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-[10px] text-ink-muted shrink-0">
                                {formatShortTime(prop.createdAt)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="xs"
                                disabled={busy}
                                onClick={() =>
                                  void handleProposalDecision(prop, "approve")
                                }
                                className="flex-1 bg-emerald-rpg text-parchment font-semibold hover:bg-emerald-rpg/90"
                              >
                                {busy ? (
                                  <Loader2 className="size-3 animate-spin" />
                                ) : (
                                  <Check className="size-3" />
                                )}
                                Setujui
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                  void handleProposalDecision(prop, "reject")
                                }
                                className="border-crimson-rpg/50 bg-crimson-rpg/10 text-crimson-soft hover:bg-crimson-rpg/20"
                              >
                                <XCircle className="size-3" /> Tolak
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2. Active Handout Preview + Stop */}
                <div className="p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-parchment">
                      <Eye className="size-3.5 text-gold" /> Handout Aktif
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px]",
                        hasActiveHandout
                          ? "border-gold/50 bg-gold/15 text-gold-bright"
                          : "border-border text-ink-muted",
                      )}
                    >
                      {hasActiveHandout ? "Live di Layar Pemain" : "Tidak Ada"}
                    </Badge>
                  </div>

                  {effectiveHandouts.length > 0 ? (
                    <div className="space-y-2">
                      {effectiveHandouts.length > 1 && (
                        <div className="flex items-center justify-between gap-2 text-[10.5px]">
                          <span className="text-gold-bright font-semibold">
                            {effectiveHandouts.length} Handout Aktif (Multi-Tab)
                          </span>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDismissHandout()}
                            className="text-crimson-soft hover:underline font-semibold"
                          >
                            Matikan Semua
                          </button>
                        </div>
                      )}
                      {effectiveHandouts.map((h) => (
                        <div
                          key={h.id}
                          className="rounded-md border border-gold/35 bg-abyss/80 p-2 space-y-2"
                        >
                          <div className="flex items-center gap-2.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={h.image_url}
                              alt={h.title}
                              className="size-10 shrink-0 rounded border border-gold/40 object-cover bg-obsidian"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-gold-bright">
                                {h.title}
                              </p>
                              <p className="truncate text-[10px] text-ink-muted">
                                {h.target_user_ids && h.target_user_ids.length > 0
                                  ? `Privat (${h.target_user_ids.length} Pemain)`
                                  : "Semua Pemain"}
                                {(h.partyTokens?.length ?? 0) > 0
                                  ? ` · ${h.partyTokens!.length} Token`
                                  : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => {
                                setPreviewPinId(null);
                                setHandoutPreviewId(h.id);
                              }}
                              className="flex-1 border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
                            >
                              <Eye className="size-3" />{" "}
                              {h.kind === "map" || h.kind === "scene"
                                ? "Atur Token / Lihat"
                                : "Pratinjau"}
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              disabled={isPending}
                              onClick={() => handleDismissHandout(h.id)}
                              className="bg-crimson-rpg text-parchment hover:bg-crimson-rpg/90 px-2.5"
                            >
                              ✕ Matikan
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-ink-muted">
                      Kirim ilustrasi, peta, atau item dari Panduan Cerita DM agar tampil live di HP pemain.
                    </p>
                  )}
                </div>

                {/* 3. Status Toko + Toggle */}
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1.5 font-semibold text-parchment">
                      <Store className="size-3.5 text-emerald-soft" /> Toko / Kedai
                    </p>
                    <p className="text-[10px] text-ink-muted">
                      {effectiveShopOpen
                        ? "Pemain bisa belanja langsung dari HP"
                        : "Terkunci — pemain belum bisa belanja"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    disabled={isPending}
                    onClick={handleToggleShop}
                    className={cn(
                      "shrink-0 font-semibold",
                      effectiveShopOpen
                        ? "bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90"
                        : "border border-border bg-surface text-parchment hover:border-gold/40",
                    )}
                  >
                    {effectiveShopOpen ? "Tutup Toko" : "Buka Toko"}
                  </Button>
                </div>

                {/* 4. Pending Skill Checks */}
                <div className="p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-parchment">
                      <Dices className="size-3.5 text-gold" /> Cek Skill Pending (
                      {pendingSkillChecks.length})
                    </span>
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => setSkillDialogOpen(true)}
                      className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                    >
                      <Send className="size-3" /> Kirim
                    </Button>
                  </div>

                  {pendingSkillChecks.length > 0 ? (
                    <div className="space-y-1">
                      {pendingSkillChecks.slice(0, 4).map((req) => (
                        <div
                          key={req.id}
                          className="flex items-center justify-between gap-2 rounded border border-border bg-abyss/80 px-2 py-1.5 text-[11px]"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-parchment">
                              {req.label}
                            </p>
                            <p className="truncate text-[10px] text-ink-muted">
                              <Clock className="inline size-2.5 mr-0.5 text-gold" />
                              {req.characterName || req.targetPlayerName}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleCancelSkillCheck(req.id)}
                            aria-label="Batalkan cek skill"
                            className="relative z-10 flex size-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-full pointer-events-auto cursor-pointer touch-manipulation text-ink-muted hover:bg-crimson-rpg/15 hover:text-crimson-soft shrink-0"
                          >
                            <XCircle className="size-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-ink-muted">
                      Belum ada permintaan Cek Skill yang menunggu lemparan.
                    </p>
                  )}
                </div>

                {/* 5. DM Quick Actions Grid */}
                <div className="p-3 space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    Aksi Cepat DM
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => handlePartyRest("short")}
                      className="border-amber-500/40 bg-abyss text-amber-200 hover:bg-amber-500/15"
                    >
                      <Sun className="size-3" /> Short Rest
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => handlePartyRest("long")}
                      className="border-sky-500/40 bg-abyss text-sky-200 hover:bg-sky-500/15"
                    >
                      <Moon className="size-3" /> Long Rest
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => handleOpenStoryGallery("npc")}
                      className="border-gold/45 bg-gold/10 text-gold-bright hover:bg-gold/20"
                    >
                      <ImageIcon className="size-3" /> Galeri Aset
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => handleOpenStoryGallery("companions")}
                      className="border-emerald-rpg/45 bg-emerald-rpg/10 text-emerald-soft hover:bg-emerald-rpg/20"
                    >
                      <PawPrint className="size-3" /> Companion
                    </Button>
                    <Button
                      asChild
                      size="xs"
                      onClick={() => setHubOpen(false)}
                      className={cn(
                        "col-span-2 w-full min-w-0 max-w-full overflow-hidden font-semibold",
                        effectiveHasCombat
                          ? "bg-crimson-rpg text-parchment hover:bg-crimson-rpg/90"
                          : "border border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15",
                      )}
                    >
                      <Link
                        href="/combat"
                        className="flex w-full min-w-0 max-w-full items-center justify-center gap-1.5 overflow-hidden"
                      >
                        <Swords className="size-3.5 shrink-0" />
                        <span className="min-w-0 truncate">
                          {effectiveHasCombat
                            ? `Lompat ke Combat: ${effectiveEncounterName ?? "Aktif"}`
                            : "Buka Combat Tracker"}
                        </span>
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              /* Tab 2: Riwayat Live (Scrollable Dice & Combat Log) */
              <div
                style={{ WebkitOverflowScrolling: "touch" }}
                onTouchMove={(e) => e.stopPropagation()}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 space-y-2 text-xs"
              >
                {campaignLogs.length === 0 ? (
                  <div className="py-8 text-center text-ink-muted space-y-1">
                    <History className="mx-auto size-5 text-gold/60" />
                    <p>Belum ada riwayat dadu atau combat pada sesi ini.</p>
                  </div>
                ) : (
                  campaignLogs.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-md border border-border/80 bg-abyss/80 px-2.5 py-2 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-gold-bright truncate">
                          {entry.actor}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {entry.badge && (
                            <Badge
                              className={cn(
                                "px-1.5 py-0 text-[9px] font-bold uppercase",
                                entry.tone === "crit"
                                  ? "bg-gold text-abyss"
                                  : entry.tone === "fumble" || entry.tone === "fail"
                                    ? "bg-crimson-rpg text-parchment"
                                    : entry.tone === "success"
                                      ? "bg-emerald-rpg text-parchment"
                                      : "bg-surface text-ink-secondary border border-border",
                              )}
                            >
                              {entry.badge}
                            </Badge>
                          )}
                          <span className="font-mono text-[10px] text-ink-muted">
                            {formatShortTime(entry.createdAt)}
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] leading-snug text-parchment">
                        {entry.summary}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* Top of DM Stack: Soft Refresh */}
        {!hubOpen && (
          <div className="pointer-events-auto">
            <SoftRefreshButton
              campaignId={campaignId}
              onAfterRefresh={() => fetchLive(true)}
            />
          </div>
        )}

        {/* Bottom of DM Stack: Aksi DM FAB */}
        <button
          type="button"
          onClick={() => {
            const nextOpen = !hubOpen;
            setHubOpen(nextOpen);
            if (nextOpen && totalIncomingRequests > 0) {
              setActiveTab("controls");
            }
          }}
          aria-expanded={hubOpen}
          aria-label="Pusat Kontrol Aksi DM"
          className={cn(
            "pointer-events-auto relative flex h-12 max-w-[82vw] items-center gap-2 rounded-full border-2 px-4 shadow-[0_8px_28px_rgba(0,0,0,0.75)] transition-all active:scale-95",
            hubOpen
              ? "border-gold-bright bg-gold text-abyss font-bold"
              : totalIncomingRequests > 0
                ? "border-gold-bright bg-gradient-to-r from-[#31230f] via-obsidian to-[#19202e] text-gold-bright font-semibold"
                : "border-gold/55 bg-obsidian/95 text-gold-bright hover:border-gold-bright font-medium",
          )}
        >
          <Crown
            className={cn(
              "size-4 shrink-0",
              totalIncomingRequests > 0 && !hubOpen && "animate-pulse",
            )}
          />
          <span className="truncate text-xs">
            {hubOpen
              ? "Tutup"
              : totalIncomingRequests > 0
                ? `Aksi DM · ${totalIncomingRequests} Ajuan`
                : "Aksi DM"}
          </span>
          {badgeCount > 0 && (
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-crimson-rpg font-mono text-[10px] font-bold text-parchment shadow ring-2 ring-obsidian">
              {badgeCount}
            </span>
          )}
        </button>
      </div>

      {/* Quick Send Skill Check Dialog from 👑 Aksi DM (Draggable + Multi-Target) */}
      <DmSkillCheckDialog
        open={skillDialogOpen}
        onOpenChange={setSkillDialogOpen}
        campaignId={campaignId}
        rulesetId={rulesetId}
        targetMode="all"
        partyMembers={effectivePartyMembers}
      />

      {/* Active Handout Interactive DM Modal (Drag Party Tokens + Size Kecil/Sedang/Besar + Zoom) */}
      {previewHandout && (
        <Dialog
          open={Boolean(previewHandout)}
          onOpenChange={(open) => {
            if (!open) {
              setHandoutPreviewId(null);
              setPreviewPinId(null);
            }
          }}
        >
          <DialogContent
            onPointerDownOutside={(e) => e.preventDefault()}
            onInteractOutside={(e) => e.preventDefault()}
            className="!flex !flex-col !overflow-hidden w-[94vw] max-w-3xl h-[84dvh] max-h-[84dvh] border-gold/45 bg-obsidian !p-0 !gap-0 text-parchment"
          >
            <DialogHeader className="shrink-0 border-b border-gold/25 px-4 pt-3.5 pb-2.5 pr-10 text-left">
              <DialogTitle className="font-display text-lg text-gold-bright truncate">
                Handout Aktif (DM): {previewHandout.title}
              </DialogTitle>
              {previewHandout.subtitle && (
                <DialogDescription className="text-xs text-ink-secondary line-clamp-2">
                  {previewHandout.subtitle}
                </DialogDescription>
              )}
            </DialogHeader>
            <div
              style={{ WebkitOverflowScrolling: "touch" }}
              onTouchMove={(e) => e.stopPropagation()}
              className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y px-4 py-3"
            >
              <HandoutInteractiveViewer
                key={previewHandout.id}
                handout={previewHandout}
                selectedPinId={previewPinId}
                onSelectPin={setPreviewPinId}
                canEditPartyTokens
                partyMembers={effectivePartyMembers}
                isSavingTokens={isPending}
                onSavePartyTokens={(tokens, scale) =>
                  handleSaveHandoutTokens(previewHandout.id, tokens, scale)
                }
              />
            </div>
            <div className="shrink-0 flex justify-end gap-2 border-t border-gold/20 bg-obsidian/95 px-4 py-2.5">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setHandoutPreviewId(null)}
                className="border-border bg-surface text-parchment"
              >
                Tutup
              </Button>
              <Button
                type="button"
                size="xs"
                disabled={isPending}
                onClick={() => handleDismissHandout(previewHandout.id)}
                className="bg-crimson-rpg text-parchment hover:bg-crimson-rpg/90"
              >
                <EyeOff className="size-3.5" /> Matikan Handout Ini
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {/* Boss Victory Pop-Up for DM */}
      <BossVictoryDialog
        isDm={true}
        currentUserId=""
        activeCharacterId={null}
      />
    </>
  );
}
