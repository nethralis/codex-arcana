"use client";

import { codexConfirm } from "@/stores/confirm-dialog-store";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Backpack,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  CopyPlus,
  Crosshair,
  Dices,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  Handshake,
  Heart,
  Loader2,
  Lock,
  Megaphone,
  Minus,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Shield,
  ShieldCheck,
  Skull,
  Sparkles,
  Square,
  Swords,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { RpgIcon } from "@/components/ui/rpg-icon";
import { SafePortraitImage } from "@/components/ui/safe-portrait-image";
import { toast } from "sonner";
import type { CombatWorkspaceData } from "@/lib/data/combat-data";
import type { CombatantKindEnum, EncounterCombatantRow } from "@/types/database";
import type { RollMode } from "@/game/dice";
import {
  acknowledgeAttackRollDismissedAction,
  activateClassCombatFeatureAction,
  addAdHocCombatantAction,
  addMonsterToEncounterAction,
  addPartyToEncounterAction,
  applyCombatantHpAction,
  castCombatSpellAction,
  castMonsterCombatSpellAction,
  castShieldReactionAction,
  createEncounterAction,
  createPvpDuelEncounterAction,
  deleteEncounterAction,
  dmAdjustCharacterSpellSlotAction,
  duplicateCombatantAction,
  duplicateEncounterAction,
  performCombatBasicAction,
  removeCombatantAction,
  requestPartyInitiativeAction,
  requestPlayerAttackApprovalAction,
  rerollMonsterInitiativesAction,
  resetCombatTurnTimerAction,
  resetEncounterAction,
  resolveAttackAction,
  restoreCombatTurnSnapshotAction,
  rollCombatDeathSaveAction,
  rollConcentrationCheckAction,
  rollMonsterSpellSaveAction,
  setCombatAttackApprovalModeAction,
  stepEncounterTurnAction,
  summonPlayersToBattleMapAction,
  toggleEncounterVisibilityAction,
  triggerPartyGameOverAction,
  updateCombatantFieldsAction,
  updateCombatantPositionAction,
  updateCombatTurnTimerConfigAction,
  updateEncounterMapAction,
  updateEncounterStatusAction,
  consumeInventoryItemAction,
  type PartyGameOverPayload,
  type ResolveAttackActionData,
} from "./actions";
import type { CombatConditionOrigin } from "@/game/combat/condition-meta";
import { CombatConditionBadge } from "@/components/combat/combat-condition-badge";
import { DuelVictoryDialog } from "@/components/combat/duel-victory-dialog";
import { PartyGameOverDialog } from "@/components/combat/party-game-over-dialog";
import {
  isPvpDuelEncounter,
  readEncounterApprovalPolicy,
  stripEncounterSystemTags,
  type DuelVictoryPayload,
} from "@/game/combat/duel-rules";
import {
  pruneActiveSpellEffectsForConditions,
  stripCombatantSystemNotes,
} from "@/game/combat/spell-duration";
import type { MonsterCombatWeaponOption } from "@/game/items/srd-equipment-catalog";
import type { MonsterSpellEntry } from "@/game/combat/monster-spells";
import { evaluateCombatAttackEffects } from "@/game/combat/attack-effect-hints";
import { applyHpDelta, DND_CONDITIONS } from "@/game/character/calculations";
import { scheduleGlobalRouterRefresh } from "@/lib/realtime/refresh-scheduler";
import { sendCampaignClientBroadcast } from "@/lib/realtime/campaign-realtime-bus";
import {
  ATTACK_CONDITION_OPTIONS,
  estimateEncounterDifficulty,
  formatChallengeRating,
  formatEnemyHealthForPlayer,
  getFilteredAttackTargets,
  getIncapacitatingCondition,
  sortCombatantsByInitiative,
  suggestMonsterAttackCondition,
  type AttackConditionOption,
} from "@/game/combat/engine";
import {
  classifyCombatSpell,
  evaluateSpellCastEligibility,
} from "@/game/combat/spell-mechanics";
import {
  classifyFloatingCombatFeedback,
  type FloatingCombatFeedbackSpec,
} from "@/game/combat/floating-feedback";
import { useCombatVfxStore } from "@/stores/combat-vfx-store";
import { getConditionSummary } from "@/game/rules/glossary";
import {
  evaluateTargetOptionRange,
  FEET_PER_SQUARE,
  feetToSquares,
  getSpellRangeSquares,
  getWeaponRangeSquares,
  inspectWeaponForDmRequest,
  squaresToFeet,
} from "@/game/rules/grid-units";
import {
  COMBAT_BASIC_ACTIONS,
  EDIT_COMBATANT_CONDITIONS,
  getHelpEligibleAllies,
  getRequiredAmmunitionForWeapon,
  pushFullTurnHistory,
  redoFullTurnHistory,
  undoFullTurnHistory,
  type CharacterSpellSlotsSnapshot,
  type CombatantTurnSnapshot,
  type CombatBasicActionType,
  type FullTurnHistoryState,
  type FullTurnUndoSnapshot,
} from "@/game/combat/official-rules";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { SpellDetailTooltip } from "@/components/spells/spell-detail-tooltip";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { resolveCombatantVisual } from "@/components/monsters/monster-sprites";
import { BattleMapPanel } from "@/components/combat/battle-map-panel";
import type { ClassCombatFeatureId } from "@/game/character/class-profiles";
import { CombatRewardsDialog } from "@/components/combat/combat-rewards-dialog";
import {
  DmTokenPlayerTabs,
  type DmTokenPlayerSubTab,
} from "@/components/combat/dm-token-player-tabs";
import { StoryAssetPicker } from "@/components/campaigns/story-asset-picker";
import {
  DmSkillCheckDialog,
  DmSkillCheckQueuePanel,
  type DmSkillCheckTarget,
} from "@/components/skill-checks/dm-skill-check-dialog";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { useDiceOverlayStore } from "@/stores/dice-overlay-store";
import { useCombatAttackApprovalStore } from "@/stores/combat-attack-approval-store";
import { useBossVictoryStore } from "@/stores/boss-victory-store";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import { useI18n } from "@/lib/i18n/use-i18n";
import { Switch } from "@/components/ui/switch";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import { cn } from "@/lib/utils";

const COMBAT_CONDITIONS = DND_CONDITIONS.slice(0, 12);

const DIFFICULTY_LABELS: Record<string, string> = {
  trivial: "Sangat Mudah",
  easy: "Mudah",
  medium: "Sedang",
  hard: "Sulit",
  deadly: "Mematikan",
  low: "Rendah (Low · 2024)",
  moderate: "Sedang (Moderate · 2024)",
  high: "Tinggi (High · 2024)",
};

const QUICK_DAMAGE_PRESETS = ["1d4+2", "1d6+3", "1d8+3", "1d10+3", "2d6+4"];

export function CombatTrackerClient({ data }: { data: CombatWorkspaceData }) {
  const router = useRouter();
  const { t } = useI18n();
  const [isPending, startTransition] = useTransition();
  const landscapeContainer = useLandscapePortalStore((s) => s.container);
  const isLandscapeFullscreen = Boolean(landscapeContainer);
  const [portraitHelpOpenForId, setPortraitHelpOpenForId] = useState<string | null>(null);
  const [portraitHelpFreeMode, setPortraitHelpFreeMode] = useState(false);
  const [dmPhaseTabOverride, setDmPhaseTabOverride] = useState<{
    encId: string;
    status: string;
    tab: "prep" | "active";
  } | null>(null);
  const [turnHistoryKey, setTurnHistoryKey] = useState("");
  const [turnHistory, setTurnHistory] = useState<FullTurnHistoryState>({
    past: [],
    future: [],
  });
  const [liveAmmoCounts, setLiveAmmoCounts] = useState<
    Record<string, { arrows: number; bolts: number }>
  >({});
  const [liveSpellSlots, setLiveSpellSlots] = useState<
    Record<string, Record<string, { max: number; used: number }>>
  >({});
  const [pendingOpportunityAttack, setPendingOpportunityAttack] = useState<{
    encounterId: string;
    moverId: string;
    moverName: string;
    enemyId: string;
    enemyName: string;
  } | null>(null);
  const [playerOpportunityAttack, setPlayerOpportunityAttack] = useState<{
    encounterId: string;
    moverId: string;
    moverName: string;
    reactorCombatantId: string;
  } | null>(null);
  const [pendingShieldPrompt, setPendingShieldPrompt] = useState<{
    encounterId: string;
    targetCombatantId: string;
    attackerName: string;
    attackTotal: number;
    targetAc: number;
  } | null>(null);
  const [conditionOrigins, setConditionOrigins] = useState<
    Record<string, CombatConditionOrigin>
  >({});
  const [partyGameOver, setPartyGameOver] =
    useState<PartyGameOverPayload | null>(null);
  const [gameOverOpen, setGameOverOpen] = useState(false);
  const [turnChangeNonce, setTurnChangeNonce] = useState(0);
  const [turnTimerEnabled, setTurnTimerEnabled] = useState(true);
  const [turnTimerDurationSeconds, setTurnTimerDurationSeconds] = useState(30);
  const [customTimerInput, setCustomTimerInput] = useState("30");
  const turnTimerDurationRef = useRef(30);
  const [duelOpen, setDuelOpen] = useState(false);
  const [duelP1Id, setDuelP1Id] = useState<string>(
    data.partyCharacters[0]?.id ?? "",
  );
  const [duelP2Id, setDuelP2Id] = useState<string>(
    data.partyCharacters[1]?.id ?? "",
  );
  const [duelMapUrl, setDuelMapUrl] = useState<string>(
    "/images/maps/kota_cobble_square.jpg",
  );
  const [duelArenaName, setDuelArenaName] = useState<string>("");
  const [duelVictory, setDuelVictory] = useState<DuelVictoryPayload | null>(
    null,
  );
  const [duelVictoryOpen, setDuelVictoryOpen] = useState(false);
  /** Holds target IDs whose visual HP bar drop is deferred until the player closes the HASIL DADU pop-up */
  const deferredHpTargetsRef = useRef<Set<string>>(new Set());

  // Optimistic & Realtime Broadcast combatant + encounter patches (0ms updates, zero full-page reload!)
  const [liveCombatantPatches, setLiveCombatantPatches] = useState<
    Record<string, Partial<EncounterCombatantRow>>
  >({});
  const [liveEncounterPatches, setLiveEncounterPatches] = useState<
    Record<string, Partial<CombatWorkspaceData["encounters"][number]>>
  >({});
  const [removedCombatantIds, setRemovedCombatantIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [pendingConcentrationChecks, setPendingConcentrationChecks] = useState<
    Record<
      string,
      {
        combatantId: string;
        combatantName: string;
        dc: number;
        encounterId: string;
      }
    >
  >({});
  const pendingFallbackVfxRef = useRef<
    Map<string, ReturnType<typeof setTimeout>>
  >(new Map());

  useEffect(() => {
    const timers = pendingFallbackVfxRef.current;
    return () => {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
    };
  }, []);

  // Clear stale optimistic/broadcast patches whenever fresh authoritative server data arrives (e.g. manual 🔄 Sync or wake auto-resync)
  const [prevServerEncounters, setPrevServerEncounters] = useState(data.encounters);
  const [prevServerPartyChars, setPrevServerPartyChars] = useState(data.partyCharacters);
  if (prevServerEncounters !== data.encounters || prevServerPartyChars !== data.partyCharacters) {
    setPrevServerEncounters(data.encounters);
    setPrevServerPartyChars(data.partyCharacters);
    setLiveCombatantPatches({});
    setLiveEncounterPatches({});
    setRemovedCombatantIds(new Set());
    setLiveSpellSlots({});
    setLiveAmmoCounts({});
  }

  // Live Supabase Realtime sync: patch token_moved / hp_updated / turn / fields / attack directly in React state (0ms),
  // and only schedule 1 globally-debounced router.refresh() (>=2500ms / 4000ms cooldown) for structural updates!
  const realtimeStatus = useCampaignRealtime({
    campaignId: data.activeCampaignId,
    tables: ["encounters", "encounter_combatants", "skill_check_requests"],
    events: ["combat", "skill_check", "rest", "campaign"],
    debounceMs: 80,
    refreshRouter: false,
    onUpdate: (eventType, source, meta) => {
      if (
        source === "soft_refresh" ||
        source === "visibility_resume" ||
        source === "focus_resume" ||
        source === "online_resume"
      ) {
        router.refresh();
        return;
      }

      if (eventType === "combat" && source === "floating_fx" && meta) {
        const targetId =
          typeof meta.targetId === "string" ? meta.targetId : null;
        const specs = Array.isArray(meta.specs)
          ? (meta.specs as FloatingCombatFeedbackSpec[])
          : [];
        if (targetId && specs.length > 0) {
          const prevFallback = pendingFallbackVfxRef.current.get(targetId);
          if (prevFallback) {
            clearTimeout(prevFallback);
            pendingFallbackVfxRef.current.delete(targetId);
          }
          useCombatVfxStore.getState().emitVfx(targetId, specs);
        }
        return;
      }

      if (eventType === "combat" && source === "initiative_rerolled" && meta) {
        const initMap =
          meta.initiatives && typeof meta.initiatives === "object"
            ? (meta.initiatives as Record<string, unknown>)
            : null;
        if (initMap) {
          setLiveCombatantPatches((prev) => {
            const next = { ...prev };
            for (const [cid, val] of Object.entries(initMap)) {
              if (typeof val === "number") {
                next[cid] = { ...next[cid], initiative: val };
              }
            }
            return next;
          });
          return;
        }
      }
      if (eventType === "combat" && source === "token_moved" && meta) {
        const cid = typeof meta.combatantId === "string" ? meta.combatantId : null;
        const x =
          typeof meta.pos_x === "number"
            ? meta.pos_x
            : typeof meta.x === "number"
              ? meta.x
              : null;
        const y =
          typeof meta.pos_y === "number"
            ? meta.pos_y
            : typeof meta.y === "number"
              ? meta.y
              : null;
        const movementUsed =
          typeof meta.movement_used === "number"
            ? meta.movement_used
            : typeof meta.movementUsed === "number"
              ? meta.movementUsed
              : undefined;
        if (cid && x !== null && y !== null) {
          setLiveCombatantPatches((prev) => ({
            ...prev,
            [cid]: {
              ...prev[cid],
              token_x: x,
              token_y: y,
              ...(movementUsed !== undefined ? { movement_used: movementUsed } : {}),
            },
          }));
          return;
        }
      }

      if (eventType === "combat" && source === "visibility_changed" && meta) {
        const encId = typeof meta.encounterId === "string" ? meta.encounterId : null;
        if (encId && typeof meta.isVisibleToPlayers === "boolean") {
          setLiveEncounterPatches((prev) => ({
            ...prev,
            [encId]: {
              ...prev[encId],
              is_visible_to_players: meta.isVisibleToPlayers as boolean,
            },
          }));
          if (!data.isDm && meta.isVisibleToPlayers === true) {
            setSelectedEncId(encId);
            if (!data.encounters.some((e) => e.id === encId)) {
              scheduleGlobalRouterRefresh(() => router.refresh(), 150);
            }
          }
        }
        return;
      }

      if (eventType === "combat" && source === "summon_battle_map" && meta) {
        const encId = typeof meta.encounterId === "string" ? meta.encounterId : null;
        if (encId) {
          setLiveEncounterPatches((prev) => ({
            ...prev,
            [encId]: {
              ...prev[encId],
              is_visible_to_players: true,
            },
          }));
          setSelectedEncId(encId);
          if (!data.encounters.some((e) => e.id === encId)) {
            scheduleGlobalRouterRefresh(() => router.refresh(), 100);
          }
        }
        return;
      }

      if (eventType === "combat" && source === "encounter_reset" && meta) {
        const encId = typeof meta.encounterId === "string" ? meta.encounterId : null;
        if (encId) {
          setLiveEncounterPatches((prev) => ({
            ...prev,
            [encId]: {
              ...prev[encId],
              status: "prep",
              round_number: 1,
              active_turn_index: 0,
              activeTurnCombatantId: null,
            },
          }));
          const resetTarget = data.encounters.find((e) => e.id === encId);
          if (resetTarget) {
            setLiveCombatantPatches((prev) => {
              const next = { ...prev };
              for (const c of resetTarget.combatants) {
                next[c.id] = {
                  ...next[c.id],
                  initiative: 0,
                  conditions: [],
                  action_used: false,
                  bonus_action_used: false,
                  reaction_used: false,
                  movement_used: 0,
                  is_concentrating: false,
                  ...(c.kind === "monster"
                    ? {
                        hp_current: c.hp_max,
                        hp_temp: 0,
                        death_save_successes: 0,
                        death_save_failures: 0,
                      }
                    : {}),
                };
              }
              return next;
            });
          }
          useBossVictoryStore.getState().clearEncounterStats(encId);
          scheduleGlobalRouterRefresh(() => router.refresh(), 250);
        }
        return;
      }

      if (eventType === "combat" && source === "boss_victory_force_close") {
        useBossVictoryStore.getState().forceCloseBossVictory();
        return;
      }

      // Live 0ms Encounter Phase / Status Sync (prep -> active -> completed) so BattleMapPanel never gets stuck!
      if (
        eventType === "combat" &&
        (source === "phase_changed" || source === "status_changed") &&
        meta
      ) {
        const encId = typeof meta.encounterId === "string" ? meta.encounterId : null;
        const phase =
          meta.phase === "prep" ||
          meta.phase === "active" ||
          meta.phase === "completed"
            ? meta.phase
            : null;
        if (encId && phase) {
          setLiveEncounterPatches((prev) => ({
            ...prev,
            [encId]: {
              ...prev[encId],
              status: phase,
              ...(phase === "active"
                ? {
                    round_number:
                      typeof meta.roundNumber === "number" ? meta.roundNumber : 1,
                    active_turn_index:
                      typeof meta.activeTurnIndex === "number"
                        ? meta.activeTurnIndex
                        : 0,
                    ...(typeof meta.activeTurnCombatantId === "string"
                      ? { activeTurnCombatantId: meta.activeTurnCombatantId }
                      : {}),
                  }
                : {}),
            },
          }));
          // Auto-switch player directly to newly active/prep encounter (never stay stuck on a completed tab!)
          if (phase === "active" || phase === "prep") {
            setSelectedEncId((prevId) => {
              const curEnc = data.encounters.find((e) => e.id === prevId);
              if (!curEnc || curEnc.status === "completed" || !data.isDm) {
                return encId;
              }
              return prevId;
            });
          }
          // Reset movement & actions optimistically when Combat starts Round 1
          if (phase === "active") {
            const targetEnc = data.encounters.find((e) => e.id === encId);
            if (targetEnc) {
              setLiveCombatantPatches((prev) => {
                const next = { ...prev };
                for (const c of targetEnc.combatants) {
                  next[c.id] = {
                    ...next[c.id],
                    movement_used: 0,
                    action_used: false,
                    bonus_action_used: false,
                    reaction_used: false,
                  };
                }
                return next;
              });
            }
          }
          return;
        }
      }

      if (eventType === "combat" && source === "spell_save_cast" && meta) {
        if (typeof meta.summary === "string") {
          toast.info(meta.summary, { id: "combat-spell-save", duration: 5000 });
        }
        if (
          data.isDm &&
          typeof meta.encounterId === "string" &&
          typeof meta.spellName === "string" &&
          typeof meta.spellSaveDc === "number"
        ) {
          setPendingSpellSave({
            encounterId: meta.encounterId,
            casterId: typeof meta.casterId === "string" ? meta.casterId : null,
            casterName:
              typeof meta.casterName === "string" ? meta.casterName : "Pemain",
            spellName: meta.spellName,
            duration: typeof meta.duration === "string" ? meta.duration : null,
            concentration: Boolean(meta.concentration),
            spellSaveDc: meta.spellSaveDc,
            saveAbility:
              meta.saveAbility === "str" ||
              meta.saveAbility === "dex" ||
              meta.saveAbility === "con" ||
              meta.saveAbility === "int" ||
              meta.saveAbility === "wis" ||
              meta.saveAbility === "cha"
                ? meta.saveAbility
                : "dex",
            baseDamage:
              typeof meta.damageTotal === "number" ? meta.damageTotal : 0,
            halfOnSave: Boolean(meta.halfOnSave),
            appliesCondition:
              typeof meta.appliesCondition === "string"
                ? meta.appliesCondition
                : null,
            suggestedTargetId:
              typeof meta.targetId === "string" ? meta.targetId : null,
          });
        }
        return;
      }

      if (eventType === "combat" && source === "hp_updated" && meta) {
        const cid = typeof meta.combatantId === "string" ? meta.combatantId : null;
        if (cid) {
          const nextHp = typeof meta.hpCurrent === "number" ? meta.hpCurrent : null;
          setLiveCombatantPatches((prev) => {
            if (nextHp !== null) {
              const baseComb = data.encounters
                .flatMap((e) => e.combatants)
                .find((c) => c.id === cid);
              const prevHp =
                typeof prev[cid]?.hp_current === "number"
                  ? prev[cid]!.hp_current!
                  : (baseComb?.hp_current ?? nextHp);
              if (prevHp !== nextHp) {
                const vfx = classifyFloatingCombatFeedback({
                  kind: "hp_change",
                  prevHp,
                  nextHp,
                });
                if (vfx.length > 0) {
                  useCombatVfxStore.getState().emitVfx(cid, vfx);
                }
              }
            }
            return {
              ...prev,
              [cid]: {
                ...prev[cid],
                ...(nextHp !== null ? { hp_current: nextHp } : {}),
                ...(typeof meta.hpTemp === "number"
                  ? { hp_temp: meta.hpTemp }
                  : {}),
                ...(typeof meta.isConcentrating === "boolean"
                  ? { is_concentrating: meta.isConcentrating }
                  : {}),
                ...(typeof meta.deathSaveSuccesses === "number"
                  ? { death_save_successes: meta.deathSaveSuccesses }
                  : {}),
                ...(typeof meta.deathSaveFailures === "number"
                  ? { death_save_failures: meta.deathSaveFailures }
                  : {}),
              },
            };
          });
          const concDc =
            typeof meta.concentrationCheckDc === "number" &&
            meta.concentrationCheckDc > 0
              ? meta.concentrationCheckDc
              : null;
          if (concDc && (nextHp === null || nextHp > 0)) {
            const cObj = data.encounters
              .flatMap((e) => e.combatants)
              .find((c) => c.id === cid);
            setPendingConcentrationChecks((prev) => ({
              ...prev,
              [cid]: {
                combatantId: cid,
                combatantName: cObj?.name ?? "Karakter",
                dc: Math.max(prev[cid]?.dc ?? 0, concDc),
                encounterId:
                  typeof meta.encounterId === "string"
                    ? meta.encounterId
                    : (cObj?.encounter_id ?? ""),
              },
            }));
          } else if (meta.isConcentrating === false || (nextHp !== null && nextHp <= 0)) {
            setPendingConcentrationChecks((prev) => {
              if (!prev[cid]) return prev;
              const next = { ...prev };
              delete next[cid];
              return next;
            });
          }
          return;
        }
      }

      if (eventType === "combat" && source === "fields_updated" && meta) {
        const cid = typeof meta.combatantId === "string" ? meta.combatantId : null;
        const patch =
          meta.patch && typeof meta.patch === "object"
            ? (meta.patch as Partial<EncounterCombatantRow>)
            : null;
        if (cid && patch) {
          setLiveCombatantPatches((prev) => {
            const baseComb = data.encounters
              .flatMap((e) => e.combatants)
              .find((c) => c.id === cid);
            if (typeof patch.hp_current === "number") {
              const prevHp =
                typeof prev[cid]?.hp_current === "number"
                  ? prev[cid]!.hp_current!
                  : (baseComb?.hp_current ?? patch.hp_current);
              if (prevHp !== patch.hp_current) {
                const hpVfx = classifyFloatingCombatFeedback({
                  kind: "hp_change",
                  prevHp,
                  nextHp: patch.hp_current,
                });
                if (hpVfx.length > 0) {
                  useCombatVfxStore.getState().emitVfx(cid, hpVfx);
                }
              }
            }
            if (Array.isArray(patch.conditions)) {
              const prevConds = new Set(
                prev[cid]?.conditions ?? baseComb?.conditions ?? [],
              );
              for (const cond of patch.conditions) {
                if (typeof cond === "string" && !prevConds.has(cond)) {
                  const condVfx = classifyFloatingCombatFeedback({
                    kind: "condition",
                    condition: cond,
                  });
                  if (condVfx.length > 0) {
                    useCombatVfxStore.getState().emitVfx(cid, condVfx);
                  }
                }
              }
            }
            return {
              ...prev,
              [cid]: { ...prev[cid], ...patch },
            };
          });
          // Track live Boss Victory Heal stat when spell heal is cast
          const healEncId =
            typeof meta.encounterId === "string" ? meta.encounterId : null;
          const casterCharId =
            typeof meta.casterCharId === "string" ? meta.casterCharId : null;
          const healTotal =
            typeof meta.healTotal === "number" ? meta.healTotal : 0;
          if (healEncId && casterCharId && healTotal > 0) {
            const pc = data.partyCharacters.find((p) => p.id === casterCharId);
            if (pc) {
              useBossVictoryStore.getState().recordCombatStatDelta(
                healEncId,
                {
                  characterId: pc.id,
                  userId: pc.owner_id,
                  characterName: pc.name,
                  className: pc.class_name,
                  portraitPath: pc.portrait_path,
                },
                { totalHeal: healTotal },
              );
            }
          }
          if (typeof meta.toastSummary === "string") {
            if (useLandscapePortalStore.getState().isFullscreen) {
              useLandscapePortalStore
                .getState()
                .showInStageToast(meta.toastSummary, "info");
            } else {
              toast.info(meta.toastSummary, {
                id: "combat-action-live",
                duration: 4500,
              });
            }
          }
          return;
        }
      }

      if (eventType === "combat" && source === "slots_updated" && meta) {
        const charId =
          typeof meta.characterId === "string" ? meta.characterId : null;
        if (charId && meta.spellSlots && typeof meta.spellSlots === "object") {
          setLiveSpellSlots((prev) => ({
            ...prev,
            [charId]: meta.spellSlots as Record<
              string,
              { max: number; used: number }
            >,
          }));
        }
        return;
      }

      if (eventType === "combat" && source === "turn_snapshot_restored" && meta) {
        if (meta.patches && typeof meta.patches === "object") {
          const incoming = meta.patches as Record<
            string,
            Partial<EncounterCombatantRow>
          >;
          setLiveCombatantPatches((prev) => {
            const next = { ...prev };
            for (const [cid, patch] of Object.entries(incoming)) {
              next[cid] = { ...next[cid], ...patch };
            }
            return next;
          });
        }
        if (meta.spellSlots && typeof meta.spellSlots === "object") {
          const incomingSlots = meta.spellSlots as Record<
            string,
            Record<string, { max: number; used: number }>
          >;
          setLiveSpellSlots((prev) => ({ ...prev, ...incomingSlots }));
        }
        if (
          typeof meta.encounterId === "string" &&
          Array.isArray(meta.clearedActorIds) &&
          meta.clearedActorIds.length > 0
        ) {
          useCombatAttackApprovalStore
            .getState()
            .clearPendingForActors(
              meta.encounterId,
              meta.clearedActorIds.filter(
                (id): id is string => typeof id === "string",
              ),
            );
        }
        if (
          typeof meta.summary === "string" &&
          !useLandscapePortalStore.getState().isFullscreen
        ) {
          toast.info(meta.summary, { id: "combat-undo-live", duration: 4000 });
        }
        return;
      }

      if (
        eventType === "combat" &&
        source === "opportunity_attack_prompt" &&
        meta
      ) {
        const encId =
          typeof meta.encounterId === "string" ? meta.encounterId : null;
        const moverId =
          typeof meta.moverId === "string" ? meta.moverId : null;
        const moverName =
          typeof meta.moverName === "string" ? meta.moverName : "Musuh";
        const triggers = Array.isArray(meta.triggers)
          ? (meta.triggers as Array<{
              enemyId?: string;
              enemyName?: string;
              enemyKind?: "pc" | "monster" | "npc";
            }>)
          : [];

        if (data.isDm) {
          // DM ONLY receives Opportunity Attack modal when the REACTOR is a monster
          // (when a player retreats out of 1 sq of a monster without Disengage).
          // When a monster leaves a PC's 1 sq reach, ONLY that owning player rolls their OA!
          const enc = data.encounters.find((e) => e.id === encId);
          const monsterReactor = triggers.find((t) => {
            if (!t.enemyId) return false;
            if (t.enemyKind) return t.enemyKind === "monster";
            const c = enc?.combatants.find((x) => x.id === t.enemyId);
            return c?.kind === "monster";
          });
          if (
            encId &&
            moverId &&
            monsterReactor?.enemyId &&
            monsterReactor?.enemyName
          ) {
            setPendingOpportunityAttack({
              encounterId: encId,
              moverId,
              moverName,
              enemyId: monsterReactor.enemyId,
              enemyName: monsterReactor.enemyName,
            });
          }
        } else if (encId && moverId) {
          const enc = data.encounters.find((e) => e.id === encId);
          const matchingPc = triggers.find((t) => {
            if (!t.enemyId) return false;
            const c = enc?.combatants.find((x) => x.id === t.enemyId);
            return Boolean(
              c &&
                c.kind === "pc" &&
                c.character_id &&
                data.ownedCharacterIds.includes(c.character_id),
            );
          });
          if (matchingPc?.enemyId) {
            setPlayerOpportunityAttack({
              encounterId: encId,
              moverId,
              moverName,
              reactorCombatantId: matchingPc.enemyId,
            });
          }
        }
        return;
      }

      if (eventType === "combat" && source === "shield_reaction_prompt" && meta) {
        const encId =
          typeof meta.encounterId === "string" ? meta.encounterId : null;
        const targetCid =
          typeof meta.targetCombatantId === "string"
            ? meta.targetCombatantId
            : null;
        if (!data.isDm && encId && targetCid) {
          const enc = data.encounters.find((e) => e.id === encId);
          const targetComb = enc?.combatants.find((x) => x.id === targetCid);
          if (
            targetComb?.character_id &&
            data.ownedCharacterIds.includes(targetComb.character_id)
          ) {
            setPendingShieldPrompt({
              encounterId: encId,
              targetCombatantId: targetCid,
              attackerName:
                typeof meta.attackerName === "string"
                  ? meta.attackerName
                  : "Musuh",
              attackTotal:
                typeof meta.attackTotal === "number" ? meta.attackTotal : 0,
              targetAc:
                typeof meta.targetAc === "number"
                  ? meta.targetAc
                  : targetComb.armor_class,
            });
          }
        }
        return;
      }

      if (eventType === "combat" && source === "party_game_over" && meta) {
        if (meta.gameOver && typeof meta.gameOver === "object") {
          const go = meta.gameOver as PartyGameOverPayload;
          setPartyGameOver(go);
          setGameOverOpen(true);
          setLiveEncounterPatches((prev) => ({
            ...prev,
            [go.encounterId]: { ...prev[go.encounterId], status: "completed" },
          }));
        }
        return;
      }

      if (eventType === "combat" && source === "duel_victory" && meta) {
        if (meta.duelVictory && typeof meta.duelVictory === "object") {
          const dv = meta.duelVictory as DuelVictoryPayload;
          setDuelVictory(dv);
          setDuelVictoryOpen(true);
          setLiveEncounterPatches((prev) => ({
            ...prev,
            [dv.encounterId]: { ...prev[dv.encounterId], status: "completed" },
          }));
        }
        return;
      }

      if (eventType === "combat" && source === "turn_timer_reset") {
        setTurnChangeNonce((n) => n + 1);
        toast.info(
          `⏱️ DM mereset timer giliran ke ${turnTimerDurationRef.current} detik!`,
          {
            id: "combat-turn-timer-reset",
            duration: 3000,
          },
        );
        return;
      }

      if (eventType === "combat" && source === "turn_timer_config" && meta) {
        const nextEnabled =
          typeof meta.enabled === "boolean" ? meta.enabled : true;
        const rawDur =
          typeof meta.durationSeconds === "number" ? meta.durationSeconds : 30;
        const clampedDur = Math.max(5, Math.min(600, Math.round(rawDur)));
        turnTimerDurationRef.current = clampedDur;
        setTurnTimerEnabled(nextEnabled);
        setTurnTimerDurationSeconds(clampedDur);
        setCustomTimerInput(String(clampedDur));
        setTurnChangeNonce((n) => n + 1);
        toast.info(
          nextEnabled
            ? `⏱️ DM mengatur Timer Giliran ke ${clampedDur} detik`
            : "⏱️ DM menonaktifkan Timer Giliran",
          {
            id: "combat-turn-timer-config",
            duration: 3200,
          },
        );
        return;
      }

      if (eventType === "combat" && source === "shield_reaction" && meta) {
        setPendingShieldPrompt(null);
        const cid =
          typeof meta.combatantId === "string" ? meta.combatantId : null;
        if (cid) {
          setLiveCombatantPatches((prev) => ({
            ...prev,
            [cid]: {
              ...prev[cid],
              ...(typeof meta.armorClass === "number"
                ? { armor_class: meta.armorClass }
                : {}),
              reaction_used: true,
              ...(Array.isArray(meta.conditions)
                ? {
                    conditions: meta.conditions.filter(
                      (x): x is string => typeof x === "string",
                    ),
                  }
                : {}),
            },
          }));
          if (
            typeof meta.characterId === "string" &&
            meta.spellSlots &&
            typeof meta.spellSlots === "object"
          ) {
            setLiveSpellSlots((prev) => ({
              ...prev,
              [meta.characterId as string]: meta.spellSlots as Record<
                string,
                { max: number; used: number }
              >,
            }));
          }
        }
        return;
      }

      if (eventType === "combat" && source === "consumable_used" && meta) {
        const cid =
          typeof meta.combatantId === "string" ? meta.combatantId : null;
        if (cid) {
          setLiveCombatantPatches((prev) => ({
            ...prev,
            [cid]: {
              ...prev[cid],
              ...(typeof meta.hpCurrent === "number"
                ? { hp_current: meta.hpCurrent }
                : {}),
              ...(meta.bonusActionUsed === true
                ? { bonus_action_used: true }
                : {}),
            },
          }));
        }
        scheduleGlobalRouterRefresh(() => router.refresh(), 1200);
        return;
      }

      if (eventType === "combat" && source === "attack_policy" && meta) {
        if (data.activeCampaignId && typeof meta.requireApproval === "boolean") {
          useCombatAttackApprovalStore
            .getState()
            .setRequireDmApproval(data.activeCampaignId, meta.requireApproval);
          toast.info(
            meta.requireApproval
              ? "🛡️ Mode Wajib Izin Serang DM diaktifkan."
              : "⚡ Mode Serang Bebas diaktifkan oleh DM (tanpa tunggu izin).",
            { id: "attack-policy-live", duration: 4500 },
          );
        }
        return;
      }

      if (eventType === "combat" && source === "attack_requested" && meta) {
        // Centralized inside global 👑 Aksi DM (`dm-action-hub.tsx`) — no stacked banner on /combat!
        return;
      }

      if (eventType === "combat" && source === "attack_approved" && meta) {
        const reqId = typeof meta.requestId === "string" ? meta.requestId : null;
        if (reqId) {
          useCombatAttackApprovalStore.getState().removePendingRequest(reqId);
        }
        // Player roll is now explicitly triggered via Golden Pop-Up "⚔️ DM Mengizinkan! Siap Lempar Dadu" in PlayerActionHub (no auto-roll).
        return;
      }

      if (eventType === "combat" && source === "attack_rejected" && meta) {
        const reqId = typeof meta.requestId === "string" ? meta.requestId : null;
        if (reqId) {
          useCombatAttackApprovalStore.getState().removePendingRequest(reqId);
        }
        const targetUid =
          typeof meta.targetUserId === "string" ? meta.targetUserId : null;
        if (!data.isDm && targetUid === data.userId) {
          toast.error(
            typeof meta.summary === "string"
              ? meta.summary
              : "❌ DM menolak ajuan seranganmu.",
            { id: "atk-rejected-live", duration: 4500 },
          );
        }
        return;
      }

      if (eventType === "combat" && source === "spell_cast" && meta) {
        const encId =
          typeof meta.encounterId === "string"
            ? meta.encounterId
            : (data.encounters[0]?.id ?? null);
        const charId = typeof meta.characterId === "string" ? meta.characterId : null;
        if (encId && charId) {
          const pc = data.partyCharacters.find((p) => p.id === charId);
          if (pc) {
            useBossVictoryStore.getState().recordCombatStatDelta(
              encId,
              {
                characterId: pc.id,
                userId: pc.owner_id,
                characterName: pc.name,
                className: pc.class_name,
                portraitPath: pc.portrait_path,
              },
              { utilitySuccesses: 1 },
            );
          }
        }
        if (
          typeof meta.targetId === "string" &&
          typeof meta.appliedCondition === "string" &&
          meta.appliedCondition
        ) {
          const key = `${meta.targetId}:${meta.appliedCondition.trim().toLowerCase()}`;
          setConditionOrigins((prev) => ({
            ...prev,
            [key]: {
              sourceName:
                typeof meta.casterName === "string" ? meta.casterName : "Spell",
              durationText:
                typeof meta.durationText === "string"
                  ? meta.durationText
                  : "Konsentrasi",
            },
          }));
        }
        return;
      }

      if (eventType === "combat" && source === "attack_resolved" && meta) {
        const encId =
          typeof meta.encounterId === "string"
            ? meta.encounterId
            : (data.encounters[0]?.id ?? null);
        const targetId = typeof meta.targetId === "string" ? meta.targetId : null;
        const attackerId =
          typeof meta.attackerId === "string" ? meta.attackerId : null;
        const atkCharId =
          typeof meta.attackerCharId === "string" ? meta.attackerCharId : null;
        if (
          atkCharId &&
          meta.ammoUsed &&
          typeof meta.ammoUsed === "object" &&
          "kind" in meta.ammoUsed &&
          "remaining" in meta.ammoUsed
        ) {
          const ammoMeta = meta.ammoUsed as {
            kind: "arrows" | "bolts";
            remaining: number;
          };
          setLiveAmmoCounts((prev) => {
            const base = prev[atkCharId] ??
              data.partyCharacters.find((p) => p.id === atkCharId)?.ammoCounts ?? {
                arrows: 0,
                bolts: 0,
              };
            return {
              ...prev,
              [atkCharId]: { ...base, [ammoMeta.kind]: ammoMeta.remaining },
            };
          });
        }
        const dmg = typeof meta.damageTotal === "number" ? meta.damageTotal : 0;
        const isHit = meta.isHit === true;
        const isCrit = meta.isCrit === true;
        const sourceName =
          typeof meta.weaponName === "string" && meta.weaponName.trim()
            ? meta.weaponName.trim()
            : "Serangan";
        const sourceKind: "weapon" | "spell" =
          meta.sourceKind === "spell" ? "spell" : "weapon";

        // Track live Boss Victory stats for attacker PC & tanked target PC
        if (encId) {
          const attackerCharId =
            typeof meta.attackerCharId === "string" ? meta.attackerCharId : null;
          if (attackerCharId && isHit) {
            const pc = data.partyCharacters.find((p) => p.id === attackerCharId);
            if (pc) {
              useBossVictoryStore.getState().recordCombatStatDelta(
                encId,
                {
                  characterId: pc.id,
                  userId: pc.owner_id,
                  characterName: pc.name,
                  className: pc.class_name,
                  portraitPath: pc.portrait_path,
                },
                {
                  damageDealt: dmg,
                  hits: 1,
                  criticalHits: isCrit ? 1 : 0,
                  sourceName,
                  sourceKind,
                },
              );
            }
          }
          const targetCharId =
            typeof meta.targetCharId === "string" ? meta.targetCharId : null;
          if (targetCharId && dmg > 0) {
            const pc = data.partyCharacters.find((p) => p.id === targetCharId);
            if (pc) {
              useBossVictoryStore.getState().recordCombatStatDelta(
                encId,
                {
                  characterId: pc.id,
                  userId: pc.owner_id,
                  characterName: pc.name,
                  className: pc.class_name,
                  portraitPath: pc.portrait_path,
                },
                { damageTaken: dmg },
              );
            }
          }
        }

        if (targetId || attackerId) {
          const isDeferredTarget = Boolean(
            targetId && deferredHpTargetsRef.current.has(targetId),
          );
          if (
            targetId &&
            typeof meta.appliedCondition === "string" &&
            meta.appliedCondition
          ) {
            const cKey = `${targetId}:${meta.appliedCondition.trim().toLowerCase()}`;
            setConditionOrigins((prev) => ({
              ...prev,
              [cKey]: {
                sourceName:
                  typeof meta.attackerName === "string"
                    ? meta.attackerName
                    : "Serangan",
              },
            }));
          }
          setLiveCombatantPatches((prev) => {
            const next = { ...prev };
            if (attackerId) {
              next[attackerId] = {
                ...next[attackerId],
                ...(meta.isReaction === true
                  ? { reaction_used: true }
                  : { action_used: true }),
              };
            }
            if (targetId && !isDeferredTarget) {
              const baseTarget = data.encounters
                .flatMap((e) => e.combatants)
                .find((c) => c.id === targetId);
              const prevHp =
                typeof prev[targetId]?.hp_current === "number"
                  ? prev[targetId]!.hp_current!
                  : (baseTarget?.hp_current ?? null);
              const prevConds = new Set(
                prev[targetId]?.conditions ?? baseTarget?.conditions ?? [],
              );
              const incomingConds = Array.isArray(meta.conditions)
                ? meta.conditions.filter((c): c is string => typeof c === "string")
                : [];
              const newlyAppliedCond =
                incomingConds.find((c) => !prevConds.has(c)) ?? null;
              const vfxSpecs = classifyFloatingCombatFeedback({
                kind: "attack",
                isHit,
                isCrit,
                damageTotal: dmg,
                prevHp,
                targetHpAfter:
                  typeof meta.hpCurrent === "number" ? meta.hpCurrent : null,
                appliedCondition: newlyAppliedCond,
              });
              if (vfxSpecs.length > 0) {
                // Defer slightly so synchronized client-to-client `floating_fx` fired right when
                // the attacker closes their dice modal plays simultaneously on every screen!
                const prevTimer = pendingFallbackVfxRef.current.get(targetId);
                if (prevTimer) clearTimeout(prevTimer);
                const fallbackTimer = setTimeout(() => {
                  pendingFallbackVfxRef.current.delete(targetId);
                  useCombatVfxStore.getState().emitVfx(targetId, vfxSpecs);
                }, 2200);
                pendingFallbackVfxRef.current.set(targetId, fallbackTimer);
              }
              next[targetId] = {
                ...next[targetId],
                ...(typeof meta.hpCurrent === "number"
                  ? { hp_current: meta.hpCurrent }
                  : {}),
                ...(typeof meta.hpTemp === "number"
                  ? { hp_temp: meta.hpTemp }
                  : {}),
                ...(typeof meta.isConcentrating === "boolean"
                  ? { is_concentrating: meta.isConcentrating }
                  : {}),
                ...(typeof meta.deathSaveSuccesses === "number"
                  ? { death_save_successes: meta.deathSaveSuccesses }
                  : {}),
                ...(typeof meta.deathSaveFailures === "number"
                  ? { death_save_failures: meta.deathSaveFailures }
                  : {}),
                ...(Array.isArray(meta.conditions)
                  ? {
                      conditions: incomingConds,
                    }
                  : {}),
              };
            }
            return next;
          });
          if (targetId) {
            const concDc =
              typeof meta.concentrationCheckDc === "number" &&
              meta.concentrationCheckDc > 0
                ? meta.concentrationCheckDc
                : null;
            const targetHpVal =
              typeof meta.hpCurrent === "number" ? meta.hpCurrent : null;
            if (concDc && (targetHpVal === null || targetHpVal > 0)) {
              const cObj = data.encounters
                .flatMap((e) => e.combatants)
                .find((c) => c.id === targetId);
              setPendingConcentrationChecks((prev) => ({
                ...prev,
                [targetId]: {
                  combatantId: targetId,
                  combatantName: cObj?.name ?? "Karakter",
                  dc: Math.max(prev[targetId]?.dc ?? 0, concDc),
                  encounterId: encId ?? cObj?.encounter_id ?? "",
                },
              }));
            } else if (
              meta.isConcentrating === false ||
              (targetHpVal !== null && targetHpVal <= 0)
            ) {
              setPendingConcentrationChecks((prev) => {
                if (!prev[targetId]) return prev;
                const next = { ...prev };
                delete next[targetId];
                return next;
              });
            }
          }
          return;
        }
      }

      if (eventType === "combat" && source.startsWith("turn_") && meta) {
        setPlayerOpportunityAttack(null);
        setPendingShieldPrompt(null);
        setTurnChangeNonce((n) => n + 1);
        const encId = typeof meta.encounterId === "string" ? meta.encounterId : null;
        if (encId && typeof meta.roundNumber === "number" && typeof meta.activeTurnIndex === "number") {
          setLiveEncounterPatches((prev) => ({
            ...prev,
            [encId]: {
              ...prev[encId],
              round_number: meta.roundNumber as number,
              active_turn_index: meta.activeTurnIndex as number,
              ...(typeof meta.activeTurnCombatantId === "string"
                ? { activeTurnCombatantId: meta.activeTurnCombatantId }
                : {}),
            },
          }));
          const resetId =
            typeof meta.resetCombatantId === "string" ? meta.resetCombatantId : null;
          if (meta.resetAllActions === true) {
            const enc = data.encounters.find((e) => e.id === encId);
            if (enc) {
              setLiveCombatantPatches((prev) => {
                const next = { ...prev };
                for (const c of enc.combatants) {
                  next[c.id] = {
                    ...next[c.id],
                    action_used: false,
                    bonus_action_used: false,
                    reaction_used: false,
                    movement_used: 0,
                  };
                }
                return next;
              });
            }
          } else if (resetId) {
            setLiveCombatantPatches((prev) => ({
              ...prev,
              [resetId]: {
                ...prev[resetId],
                action_used: false,
                bonus_action_used: false,
                reaction_used: false,
                movement_used: 0,
              },
            }));
          }
          return;
        }
      }

      if (eventType === "combat" && source === "combatant_removed" && meta) {
        const cid = typeof meta.combatantId === "string" ? meta.combatantId : null;
        if (cid) {
          setRemovedCombatantIds((prev) => {
            const next = new Set(prev);
            next.add(cid);
            return next;
          });
          return;
        }
      }

      if (eventType === "combat" && source === "pc_hp_synced" && meta) {
        const charId =
          typeof meta.characterId === "string" ? meta.characterId : null;
        if (charId) {
          const matchingIds = data.encounters.flatMap((enc) =>
            enc.combatants
              .filter((c) => c.character_id === charId)
              .map((c) => c.id),
          );
          if (matchingIds.length > 0) {
            setLiveCombatantPatches((prev) => {
              const next = { ...prev };
              for (const cid of matchingIds) {
                next[cid] = {
                  ...next[cid],
                  ...(typeof meta.hpCurrent === "number"
                    ? { hp_current: meta.hpCurrent }
                    : {}),
                  ...(typeof meta.hpMax === "number"
                    ? { hp_max: meta.hpMax }
                    : {}),
                  ...(typeof meta.hpTemp === "number"
                    ? { hp_temp: meta.hpTemp }
                    : {}),
                };
              }
              return next;
            });
            return;
          }
        }
      }

      // Skip full-page refresh for pg:encounter_combatants echo immediately after broadcast
      if (source === "pg:encounter_combatants") {
        scheduleGlobalRouterRefresh(() => router.refresh(), 3000);
        return;
      }

      scheduleGlobalRouterRefresh(() => router.refresh());
    },
  });

  // Multi-Session Encounter Filter (v1.30.0): defaults automatically to campaign's Active Session!
  const [prevActiveSession, setPrevActiveSession] = useState(
    data.activeSessionNumber,
  );
  const [selectedSessionFilter, setSelectedSessionFilter] = useState<
    number | "all"
  >(data.activeSessionNumber);
  if (prevActiveSession !== data.activeSessionNumber) {
    setPrevActiveSession(data.activeSessionNumber);
    setSelectedSessionFilter(data.activeSessionNumber);
  }

  const sessionTabs = useMemo(() => {
    const map = new Map<
      number,
      { sessionNumber: number; title: string; status: "active" | "completed"; count: number }
    >();
    for (const s of data.storySessions) {
      map.set(s.sessionNumber, {
        sessionNumber: s.sessionNumber,
        title: s.title,
        status: s.status,
        count: 0,
      });
    }
    if (!map.has(data.activeSessionNumber)) {
      map.set(data.activeSessionNumber, {
        sessionNumber: data.activeSessionNumber,
        title: `Sesi ${data.activeSessionNumber}`,
        status: "active",
        count: 0,
      });
    }
    for (const enc of data.encounters) {
      const sn = enc.session_number ?? 1;
      const existing = map.get(sn);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(sn, {
          sessionNumber: sn,
          title: `Sesi ${sn}`,
          status: sn < data.activeSessionNumber ? "completed" : "active",
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => a.sessionNumber - b.sessionNumber,
    );
  }, [data.storySessions, data.encounters, data.activeSessionNumber]);

  const filteredEncounters = useMemo(() => {
    if (data.isDm) {
      if (selectedSessionFilter === "all") return data.encounters;
      return data.encounters.filter(
        (e) => (e.session_number ?? 1) === selectedSessionFilter,
      );
    }
    // Players focus cleanly on the active session + any live active/visible prep encounter
    const activeSessionEncs = data.encounters.filter(
      (e) => (e.session_number ?? 1) === data.activeSessionNumber,
    );
    const liveCrossSessionEncs = data.encounters.filter((e) => {
      if ((e.session_number ?? 1) === data.activeSessionNumber) return false;
      const st = liveEncounterPatches[e.id]?.status ?? e.status;
      const vis =
        liveEncounterPatches[e.id]?.is_visible_to_players ??
        e.is_visible_to_players;
      return st === "active" || (st === "prep" && vis);
    });
    const combined = [...activeSessionEncs, ...liveCrossSessionEncs];
    return combined.length > 0 ? combined : data.encounters;
  }, [
    data.isDm,
    data.encounters,
    data.activeSessionNumber,
    selectedSessionFilter,
    liveEncounterPatches,
  ]);

  const defaultEncounterId = useMemo(() => {
    const activeEnc = filteredEncounters.find((e) => {
      const st = liveEncounterPatches[e.id]?.status ?? e.status;
      return st === "active";
    });
    if (activeEnc) return activeEnc.id;
    const prepEnc = filteredEncounters.find((e) => {
      const st = liveEncounterPatches[e.id]?.status ?? e.status;
      const vis =
        liveEncounterPatches[e.id]?.is_visible_to_players ??
        e.is_visible_to_players;
      return st === "prep" && (data.isDm || vis);
    });
    if (prepEnc) return prepEnc.id;
    return filteredEncounters[0]?.id ?? "";
  }, [filteredEncounters, data.isDm, liveEncounterPatches]);

  const [selectedEncId, setSelectedEncId] = useState<string>(defaultEncounterId);

  // Support deep-link `/combat?enc=<id>` (e.g. from "📢 Tarik Semua Pemain ke Battle Map")
  useEffect(() => {
    if (typeof window === "undefined") return;
    const encParam = new URLSearchParams(window.location.search).get("enc");
    if (!encParam) return;
    const target = data.encounters.find((e) => e.id === encParam);
    if (target && (data.isDm || target.status !== "completed")) {
      setSelectedEncId(target.id);
    }
  }, [data.encounters, data.isDm]);

  // Ensure players never stay stuck on a `completed` encounter when an active/prep one exists
  const selectedEncObj = filteredEncounters.find((e) => e.id === selectedEncId);
  const selectedEncStatus = selectedEncObj
    ? (liveEncounterPatches[selectedEncObj.id]?.status ?? selectedEncObj.status)
    : null;
  const effectiveSelectedEncId =
    !data.isDm &&
    selectedEncStatus === "completed" &&
    defaultEncounterId &&
    defaultEncounterId !== selectedEncId
      ? defaultEncounterId
      : selectedEncId;

  const rawActiveEncounter =
    filteredEncounters.find((e) => e.id === effectiveSelectedEncId) ??
    filteredEncounters.find((e) => e.id === defaultEncounterId) ??
    filteredEncounters[0] ??
    null;

  // Merge 0ms optimistic & broadcast patches onto active encounter & combatants
  // and re-sort by initiative so Phase 2 party Initiative rolls reorder live!
  const activeEncounter = useMemo(() => {
    if (!rawActiveEncounter) return null;
    const encPatch = liveEncounterPatches[rawActiveEncounter.id];
    const hasCombPatches = Object.keys(liveCombatantPatches).length > 0;
    const hasRemoved = removedCombatantIds.size > 0;
    if (!encPatch && !hasCombPatches && !hasRemoved) return rawActiveEncounter;
    const patchedCombatants = sortCombatantsByInitiative(
      rawActiveEncounter.combatants
        .filter((c) => !removedCombatantIds.has(c.id))
        .map((c) => {
          const patch = liveCombatantPatches[c.id];
          const merged = patch ? { ...c, ...patch } : c;
          return { ...merged, dexTiebreaker: merged.dex_tiebreaker };
        }),
    );
    return {
      ...rawActiveEncounter,
      ...encPatch,
      combatants: patchedCombatants,
    };
  }, [
    rawActiveEncounter,
    liveEncounterPatches,
    liveCombatantPatches,
    removedCombatantIds,
  ]);

  // Combat Spell Modal state (4-type SRD auto-roll: Attack / Heal / Save / Utility)
  const [spellCaster, setSpellCaster] =
    useState<EncounterCombatantRow | null>(null);
  const [selectedSpellId, setSelectedSpellId] = useState<string>("");
  const [spellTargetId, setSpellTargetId] = useState<string>("");
  const [spellRollMode, setSpellRollMode] = useState<RollMode>("normal");
  const [pendingSpellSave, setPendingSpellSave] = useState<{
    encounterId: string;
    casterId?: string | null;
    casterName: string;
    spellName: string;
    duration?: string | null;
    concentration?: boolean;
    spellSaveDc: number;
    saveAbility: "str" | "dex" | "con" | "int" | "wis" | "cha";
    baseDamage: number;
    halfOnSave: boolean;
    appliesCondition: string | null;
    suggestedTargetId: string | null;
  } | null>(null);

  // Map party characters by id so PC combatants display their pixel-art portraits
  const partyCharMap = useMemo(
    () => new Map(data.partyCharacters.map((c) => [c.id, c])),
    [data.partyCharacters],
  );
  const ownedCharSet = useMemo(
    () => new Set(data.ownedCharacterIds),
    [data.ownedCharacterIds],
  );
  const monsterSlugMap = useMemo(
    () => new Map(data.monsters.map((m) => [m.id, m.slug])),
    [data.monsters],
  );

  // Per-row quick damage/heal input values & progressive disclosure expansion
  const [hpAmounts, setHpAmounts] = useState<Record<string, string>>({});
  const [expandedCombatantIds, setExpandedCombatantIds] = useState<Set<string>>(
    () => new Set(),
  );
  const toggleCombatantExpanded = (combatantId: string) => {
    setExpandedCombatantIds((prev) => {
      const next = new Set(prev);
      if (next.has(combatantId)) next.delete(combatantId);
      else next.add(combatantId);
      return next;
    });
  };

  // "Serang Target" Attack Dialog + Latest Result Banner State
  const [attackAttacker, setAttackAttacker] =
    useState<EncounterCombatantRow | null>(null);
  const [attackTargetId, setAttackTargetId] = useState<string>("");
  const [attackMode, setAttackMode] = useState<RollMode>("normal");
  const [attackBonus, setAttackBonus] = useState<number>(5);
  const [attackDamageDice, setAttackDamageDice] = useState<string>("1d8+3");
  const [attackWeaponName, setAttackWeaponName] = useState<string>("");
  const [attackOnHitCondition, setAttackOnHitCondition] = useState<
    AttackConditionOption | ""
  >("");
  const [attackInventoryItemId, setAttackInventoryItemId] = useState<string>("");
  const [lastAttackResult, setLastAttackResult] =
    useState<ResolveAttackActionData | null>(null);

  // Auto-dismiss Combat Attack Outcome banner after 4.5s (full history remains in Combat Log & 👑 Aksi DM)
  useEffect(() => {
    if (!lastAttackResult) return;
    const timer = setTimeout(() => {
      setLastAttackResult(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [lastAttackResult]);

  // DM-Approved Skill Check modal state
  const [skillCheckOpen, setSkillCheckOpen] = useState(false);
  const [skillCheckMode, setSkillCheckMode] = useState<"single" | "all">("single");
  const [skillCheckTarget, setSkillCheckTarget] =
    useState<DmSkillCheckTarget | null>(null);
  const [rewardsDialogOpen, setRewardsDialogOpen] = useState(false);

  // DM Attack Approval Toggle (Default ON; incoming requests are centralized in 👑 Aksi DM)
  const requireDmApproval = useCombatAttackApprovalStore((s) =>
    data.activeCampaignId
      ? (s.requireDmApprovalByCampaign[data.activeCampaignId] ?? true)
      : true,
  );
  const setRequireDmApproval = useCombatAttackApprovalStore(
    (s) => s.setRequireDmApproval,
  );

  // Sync persisted DM Attack Approval policy from DB (`encounters.description`) on mount/refresh/encounter switch!
  const activeEncIdForPolicy = activeEncounter?.id ?? null;
  const activeEncDescForPolicy = activeEncounter?.description ?? null;
  useEffect(() => {
    if (!data.activeCampaignId || !activeEncIdForPolicy) return;
    const persistedPolicy = readEncounterApprovalPolicy(activeEncDescForPolicy);
    setRequireDmApproval(data.activeCampaignId, persistedPolicy);
  }, [
    data.activeCampaignId,
    activeEncIdForPolicy,
    activeEncDescForPolicy,
    setRequireDmApproval,
  ]);

  const allMonstersDefeated = useMemo(() => {
    if (!activeEncounter) return false;
    const monstersInEnc = activeEncounter.combatants.filter(
      (c) => c.kind === "monster",
    );
    return (
      monstersInEnc.length > 0 &&
      monstersInEnc.every((m) => m.hp_current <= 0)
    );
  }, [activeEncounter]);

  function openSkillCheckForPc(pc: NonNullable<ReturnType<typeof partyCharMap.get>>) {
    setSkillCheckMode("single");
    setSkillCheckTarget({
      userId: pc.owner_id,
      displayName: pc.name,
      characterId: pc.id,
      characterName: pc.name,
    });
    setSkillCheckOpen(true);
  }

  function openSkillCheckForParty() {
    setSkillCheckMode("all");
    setSkillCheckTarget(null);
    setSkillCheckOpen(true);
  }

  // Encounter Builder Modal State
  const [builderOpen, setBuilderOpen] = useState(false);
  const [encName, setEncName] = useState("");
  const [encDesc, setEncDesc] = useState("");
  const [useFormationPhase, setUseFormationPhase] = useState(true);
  const [pickedCharIds, setPickedCharIds] = useState<string[]>(() =>
    data.partyCharacters.map((c) => c.id),
  );
  const [monsterQuantities, setMonsterQuantities] = useState<
    Record<string, number>
  >({});
  const [builderMonsterSearch, setBuilderMonsterSearch] = useState("");

  // Add Combatant to Active Encounter Modal
  const [addCombOpen, setAddCombOpen] = useState(false);
  const [addMonsterId, setAddMonsterId] = useState(data.monsters[0]?.id ?? "");
  const [addMonsterQty, setAddMonsterQty] = useState(1);
  const [adHocName, setAdHocName] = useState("");
  const [adHocKind, setAdHocKind] = useState<CombatantKindEnum>("monster");
  const [adHocInit, setAdHocInit] = useState(12);
  const [adHocAc, setAdHocAc] = useState(13);
  const [adHocHp, setAdHocHp] = useState(20);
  const [adHocTokenImage, setAdHocTokenImage] = useState("/sprites/monsters/goblin.png");
  const [adHocTokenSize, setAdHocTokenSize] = useState<
    "small" | "medium" | "large" | "huge"
  >("medium");

  // Edit Combatant Modal State (Full CRUD: Name, HP, Temp HP, AC, Initiative, Speed sq, Conditions, Concentration, Action Economy, Death Saves, Token, Notes)
  const [editingComb, setEditingComb] = useState<EncounterCombatantRow | null>(null);
  const [editModalTab, setEditModalTab] = useState<"combat" | DmTokenPlayerSubTab>("combat");
  const [editName, setEditName] = useState("");
  const [editHpCurrent, setEditHpCurrent] = useState(10);
  const [editHpMax, setEditHpMax] = useState(10);
  const [editHpTemp, setEditHpTemp] = useState(0);
  const [editAc, setEditAc] = useState(12);
  const [editInit, setEditInit] = useState(10);
  const [editSpeedSq, setEditSpeedSq] = useState(3);
  const [editConditions, setEditConditions] = useState<string[]>([]);
  const [editConcentrating, setEditConcentrating] = useState(false);
  const [editActionUsed, setEditActionUsed] = useState(false);
  const [editBonusActionUsed, setEditBonusActionUsed] = useState(false);
  const [editReactionUsed, setEditReactionUsed] = useState(false);
  const [editDeathSuccesses, setEditDeathSuccesses] = useState(0);
  const [editDeathFailures, setEditDeathFailures] = useState(0);
  const [editTokenImage, setEditTokenImage] = useState("");
  const [editTokenSize, setEditTokenSize] = useState<
    "small" | "medium" | "large" | "huge"
  >("medium");
  const [editNotes, setEditNotes] = useState("");

  function openEditCombatantDialog(comb: EncounterCombatantRow) {
    setEditingComb(comb);
    setEditModalTab("combat");
    setEditName(comb.name);
    setEditHpCurrent(comb.hp_current);
    setEditHpMax(comb.hp_max);
    setEditHpTemp(comb.hp_temp ?? 0);
    setEditAc(comb.armor_class);
    setEditInit(comb.initiative);
    setEditSpeedSq(Math.max(1, feetToSquares(comb.movement_max)));
    setEditConditions([...(comb.conditions ?? [])]);
    setEditConcentrating(Boolean(comb.is_concentrating));
    setEditActionUsed(Boolean(comb.action_used));
    setEditBonusActionUsed(Boolean(comb.bonus_action_used));
    setEditReactionUsed(Boolean(comb.reaction_used));
    setEditDeathSuccesses(comb.death_save_successes ?? 0);
    setEditDeathFailures(comb.death_save_failures ?? 0);
    setEditTokenImage(comb.token_image ?? "");
    const sz = comb.token_size;
    setEditTokenSize(
      sz === "small" || sz === "large" || sz === "huge" ? sz : "medium",
    );
    setEditNotes(stripCombatantSystemNotes(comb.notes));
  }

  function handleSaveCombatantEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingComb) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      toast.error("Nama peserta wajib diisi.");
      return;
    }
    const safeMax = Math.max(1, Math.trunc(editHpMax) || 1);
    const safeCur = Math.max(0, Math.min(safeMax, Math.trunc(editHpCurrent) || 0));
    const safeTemp = Math.max(0, Math.trunc(editHpTemp) || 0);
    const safeSpeedSq = Math.max(1, Math.min(30, Math.trunc(editSpeedSq) || 3));
    // Auto-clear Stabilized whenever DM restores HP > 0
    const cleanedConditions =
      safeCur > 0
        ? editConditions.filter((c) => c !== "Stabilized")
        : [...editConditions];
    startTransition(async () => {
      const patch = {
        name: trimmed,
        hp_max: safeMax,
        hp_current: safeCur,
        hp_temp: safeTemp,
        armor_class: Math.min(40, Math.max(1, Math.trunc(editAc) || 10)),
        initiative: Math.trunc(editInit) || 0,
        movement_max: squaresToFeet(safeSpeedSq),
        conditions: cleanedConditions,
        is_concentrating: editConcentrating,
        action_used: editActionUsed,
        bonus_action_used: editBonusActionUsed,
        reaction_used: editReactionUsed,
        death_save_successes:
          safeCur > 0 ? 0 : Math.max(0, Math.min(3, Math.trunc(editDeathSuccesses) || 0)),
        death_save_failures:
          safeCur > 0 ? 0 : Math.max(0, Math.min(3, Math.trunc(editDeathFailures) || 0)),
        token_image: editTokenImage.trim() || null,
        token_size: editTokenSize,
        notes: editNotes.trim(),
      };
      const res = await updateCombatantFieldsAction(editingComb.id, patch);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memperbarui data peserta.");
        return;
      }
      const prunedNotes = pruneActiveSpellEffectsForConditions(
        editingComb.notes,
        cleanedConditions,
      );
      setLiveCombatantPatches((prev) => ({
        ...prev,
        [editingComb.id]: {
          ...prev[editingComb.id],
          ...patch,
          notes:
            prunedNotes.removedCount > 0 ? prunedNotes.notes : patch.notes,
        },
      }));
      toast.success(`"${trimmed}" berhasil diperbarui!`);
      setEditingComb(null);
    });
  }

  function handleDuplicateCombatant(comb: EncounterCombatantRow) {
    startTransition(async () => {
      const res = await duplicateCombatantAction(comb.id);
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menduplikat peserta.");
        return;
      }
      toast.success(`"${res.data.name}" berhasil diduplikat ke Battle Map!`);
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  function handleDuplicateEncounter() {
    if (!activeEncounter) return;
    startTransition(async () => {
      const res = await duplicateEncounterAction(activeEncounter.id);
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menduplikat encounter.");
        return;
      }
      toast.success(`Encounter "${res.data.name}" berhasil dibuat!`);
      setSelectedEncId(res.data.id);
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  // Auto-reset Full Turn Undo/Redo stack whenever encounter, round, or active turn changes
  const activeTurnUndoKey = activeEncounter
    ? `${activeEncounter.id}:${activeEncounter.round_number}:${activeEncounter.activeTurnCombatantId ?? activeEncounter.active_turn_index}`
    : "";
  if (turnHistoryKey !== activeTurnUndoKey) {
    setTurnHistoryKey(activeTurnUndoKey);
    if (turnHistory.past.length > 0 || turnHistory.future.length > 0) {
      setTurnHistory({ past: [], future: [] });
    }
  }

  function captureCurrentTurnSnapshot(label: string): FullTurnUndoSnapshot | null {
    if (!activeEncounter) return null;
    const combatants: CombatantTurnSnapshot[] = activeEncounter.combatants.map((c) => ({
      combatantId: c.id,
      token_x: c.token_x ?? null,
      token_y: c.token_y ?? null,
      movement_used: c.movement_used,
      action_used: c.action_used,
      bonus_action_used: c.bonus_action_used,
      reaction_used: c.reaction_used,
      conditions: [...(c.conditions ?? [])],
      hp_current: c.hp_current,
      hp_temp: c.hp_temp,
      is_concentrating: c.is_concentrating,
      death_save_successes: c.death_save_successes,
      death_save_failures: c.death_save_failures,
      armor_class: c.armor_class,
      notes: c.notes ?? null,
    }));
    const spellSlots: CharacterSpellSlotsSnapshot[] = data.partyCharacters.map((pc) => {
      const currentSlots = liveSpellSlots[pc.id] ?? pc.spellSlots ?? {};
      const cloned: Record<string, { max: number; used: number }> = {};
      for (const [lvl, val] of Object.entries(currentSlots)) {
        cloned[lvl] = { max: val.max, used: val.used };
      }
      return { characterId: pc.id, spellSlots: cloned };
    });
    return { label, combatants, spellSlots };
  }

  function recordTurnUndoPoint(label: string) {
    const snap = captureCurrentTurnSnapshot(label);
    if (!snap) return;
    setTurnHistory((prev) => pushFullTurnHistory(prev, snap));
  }

  function applyAndPersistTurnSnapshot(
    restore: FullTurnUndoSnapshot,
    mode: "undo" | "redo",
  ) {
    if (!activeEncounter) return;
    // 0ms optimistic rollback/redo for all combatants + spell slots!
    setLiveCombatantPatches((prev) => {
      const next = { ...prev };
      for (const snap of restore.combatants) {
        next[snap.combatantId] = {
          ...next[snap.combatantId],
          token_x: snap.token_x,
          token_y: snap.token_y,
          movement_used: snap.movement_used,
          action_used: snap.action_used,
          bonus_action_used: snap.bonus_action_used,
          reaction_used: snap.reaction_used,
          conditions: [...snap.conditions],
          hp_current: snap.hp_current,
          hp_temp: snap.hp_temp,
          is_concentrating: snap.is_concentrating,
          death_save_successes: snap.death_save_successes,
          death_save_failures: snap.death_save_failures,
          ...(typeof snap.armor_class === "number"
            ? { armor_class: snap.armor_class }
            : {}),
          ...(snap.notes !== undefined ? { notes: snap.notes } : {}),
        };
      }
      return next;
    });
    if (restore.spellSlots.length > 0) {
      setLiveSpellSlots((prev) => {
        const next = { ...prev };
        for (const s of restore.spellSlots) {
          next[s.characterId] = s.spellSlots;
        }
        return next;
      });
    }
    startTransition(async () => {
      const res = await restoreCombatTurnSnapshotAction({
        encounterId: activeEncounter.id,
        combatants: restore.combatants,
        spellSlots: restore.spellSlots,
        label: restore.label,
      });
      if (!res.ok) {
        const msg = res.error ?? "Gagal memulihkan langkah giliran.";
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(msg, "error");
        } else {
          toast.error(msg);
        }
        scheduleGlobalRouterRefresh(() => router.refresh());
        return;
      }
      if (res.data?.patches) {
        setLiveCombatantPatches((prev) => {
          const next = { ...prev };
          for (const [cid, patch] of Object.entries(res.data!.patches)) {
            next[cid] = { ...next[cid], ...patch };
          }
          return next;
        });
      }
      if (res.data?.spellSlots && Object.keys(res.data.spellSlots).length > 0) {
        setLiveSpellSlots((prev) => ({ ...prev, ...res.data!.spellSlots }));
      }
      if (res.data?.clearedActorIds && res.data.clearedActorIds.length > 0) {
        useCombatAttackApprovalStore
          .getState()
          .clearPendingForActors(activeEncounter.id, res.data.clearedActorIds);
      }
      scheduleGlobalRouterRefresh(() => router.refresh(), 350);
      if (!useLandscapePortalStore.getState().isFullscreen) {
        toast.info(
          mode === "undo"
            ? `↶ Undo penuh: ${restore.label} dikembalikan.`
            : `↷ Redo: ${restore.label} diulangi.`,
          { id: "combat-turn-undo", duration: 4000 },
        );
      }
    });
  }

  function handleFullTurnUndo() {
    const current = captureCurrentTurnSnapshot("Langkah saat ini");
    if (!current) return;
    const { nextHistory, restore } = undoFullTurnHistory(turnHistory, current);
    if (!restore) return;
    setTurnHistory(nextHistory);
    applyAndPersistTurnSnapshot(restore, "undo");
  }

  function handleFullTurnRedo() {
    const current = captureCurrentTurnSnapshot("Langkah sebelumnya");
    if (!current) return;
    const { nextHistory, restore } = redoFullTurnHistory(turnHistory, current);
    if (!restore) return;
    setTurnHistory(nextHistory);
    applyAndPersistTurnSnapshot(restore, "redo");
  }

  function handleMoveToken(
    combatantId: string,
    x: number,
    y: number,
    opts?: { movementUsedOverride?: number; isUndoRedo?: boolean },
  ) {
    if (!opts?.isUndoRedo) {
      const mover = activeEncounter?.combatants.find((c) => c.id === combatantId);
      recordTurnUndoPoint(`Gerak ${mover?.name ?? "Token"}`);
    }
    // Save previous move fields so a rejected move snaps back ONLY position/movement without clobbering concurrent Realtime patches!
    const prevPos = {
      token_x: liveCombatantPatches[combatantId]?.token_x,
      token_y: liveCombatantPatches[combatantId]?.token_y,
      movement_used: liveCombatantPatches[combatantId]?.movement_used,
    };
    // 0ms Optimistic UI patch (zero router.refresh() needed!)
    setLiveCombatantPatches((prev) => ({
      ...prev,
      [combatantId]: {
        ...prev[combatantId],
        token_x: x,
        token_y: y,
        ...(typeof opts?.movementUsedOverride === "number"
          ? { movement_used: opts.movementUsedOverride }
          : {}),
      },
    }));
    startTransition(async () => {
      const res = await updateCombatantPositionAction({
        combatantId,
        x,
        y,
        movementUsedOverride: opts?.movementUsedOverride,
        isUndoRedo: opts?.isUndoRedo,
      });
      if (!res.ok) {
        // Snap back ONLY position/movement fields while preserving any concurrent HP/condition patches!
        setLiveCombatantPatches((prev) => {
          const cur = { ...(prev[combatantId] ?? {}) };
          if (prevPos.token_x !== undefined) cur.token_x = prevPos.token_x;
          else delete cur.token_x;
          if (prevPos.token_y !== undefined) cur.token_y = prevPos.token_y;
          else delete cur.token_y;
          if (prevPos.movement_used !== undefined) cur.movement_used = prevPos.movement_used;
          else delete cur.movement_used;
          const next = { ...prev };
          if (Object.keys(cur).length > 0) next[combatantId] = cur;
          else delete next[combatantId];
          return next;
        });
        const errMsg = res.error ?? "Gagal menyimpan posisi token.";
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(errMsg, "error");
        } else {
          toast.error(errMsg);
        }
        return;
      }
      if (typeof res.data?.movementUsed === "number") {
        setLiveCombatantPatches((prev) => ({
          ...prev,
          [combatantId]: {
            ...prev[combatantId],
            movement_used: res.data!.movementUsed!,
          },
        }));
      }
      if (
        data.isDm &&
        activeEncounter &&
        res.data?.opportunityAttacks &&
        res.data.opportunityAttacks.length > 0
      ) {
        // DM ONLY receives the Opportunity Attack modal when the REACTOR is a monster
        // (i.e. a player moved away from a monster). If a monster moved away from a PC,
        // ONLY the owning player rolls their Opportunity Attack!
        const monsterReactor = res.data.opportunityAttacks.find((t) => {
          const c = activeEncounter.combatants.find((x) => x.id === t.enemyId);
          return c?.kind === "monster";
        });
        if (monsterReactor) {
          const mover = activeEncounter.combatants.find((c) => c.id === combatantId);
          setPendingOpportunityAttack({
            encounterId: activeEncounter.id,
            moverId: combatantId,
            moverName: mover?.name ?? "Pemain",
            enemyId: monsterReactor.enemyId,
            enemyName: monsterReactor.enemyName,
          });
        }
      }
    });
  }

  function handleUpdateBattleMap(patch: {
    battleMapUrl?: string | null;
    showGrid?: boolean;
  }) {
    if (!activeEncounter) return;
    const encId = activeEncounter.id;
    setLiveEncounterPatches((prev) => ({
      ...prev,
      [encId]: {
        ...prev[encId],
        ...(patch.battleMapUrl !== undefined
          ? { battle_map_url: patch.battleMapUrl?.trim() || null }
          : {}),
        ...(patch.showGrid !== undefined ? { show_grid: patch.showGrid } : {}),
      },
    }));
    startTransition(async () => {
      const res = await updateEncounterMapAction({
        encounterId: encId,
        battleMapUrl: patch.battleMapUrl,
        showGrid: patch.showGrid,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memperbarui Battle Map.");
        return;
      }
      if (patch.battleMapUrl !== undefined) {
        toast.success("Gambar Battle Map berhasil diperbarui!");
      }
    });
  }

  // Encounter Difficulty Preview inside Builder
  const difficultyPreview = useMemo(() => {
    const partyLevels = data.partyCharacters
      .filter((c) => pickedCharIds.includes(c.id))
      .map((c) => c.level);
    const xpList: number[] = [];
    for (const [mId, qty] of Object.entries(monsterQuantities)) {
      if (qty <= 0) continue;
      const mon = data.monsters.find((m) => m.id === mId);
      if (mon) {
        for (let i = 0; i < qty; i++) xpList.push(mon.xp);
      }
    }
    return estimateEncounterDifficulty(
      partyLevels,
      xpList,
      data.activeCampaignRulesetId,
    );
  }, [
    data.partyCharacters,
    data.monsters,
    data.activeCampaignRulesetId,
    pickedCharIds,
    monsterQuantities,
  ]);

  const filteredBuilderMonsters = useMemo(() => {
    const q = builderMonsterSearch.trim().toLowerCase();
    if (!q) return data.monsters;
    return data.monsters.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.creature_type.toLowerCase().includes(q),
    );
  }, [data.monsters, builderMonsterSearch]);

  function handleCreateEncounter(e: React.FormEvent) {
    e.preventDefault();
    if (!data.activeCampaignId) return;
    const monsters = Object.entries(monsterQuantities)
      .filter(([, q]) => q > 0)
      .map(([monsterId, quantity]) => ({ monsterId, quantity }));

    const targetSessionNumber =
      selectedSessionFilter === "all"
        ? data.activeSessionNumber
        : selectedSessionFilter;

    startTransition(async () => {
      const res = await createEncounterAction({
        campaignId: data.activeCampaignId!,
        name: encName,
        description: encDesc,
        sessionNumber: targetSessionNumber,
        useFormationPhase,
        characterIds: pickedCharIds,
        monsters,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal membuat encounter");
        return;
      }
      toast.success(
        useFormationPhase
          ? `Encounter "${encName}" (Sesi ${targetSessionNumber}) dibuat dalam Fase Formasi`
          : `Encounter "${encName}" (Sesi ${targetSessionNumber}) langsung dimulai di Ronde 1!`,
      );
      setSelectedEncId(res.data.id);
      setEncName("");
      setEncDesc("");
      setUseFormationPhase(true);
      setMonsterQuantities({});
      setBuilderOpen(false);
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  function handleHpDelta(comb: EncounterCombatantRow, sign: 1 | -1) {
    const raw = Number(hpAmounts[comb.id] ?? "5") || 1;
    const delta = Math.max(1, raw) * sign;

    // 0ms Optimistic HP update (save ONLY HP fields so rollback never clobbers concurrent Realtime patches!)
    const prevHpFields = {
      hp_current: liveCombatantPatches[comb.id]?.hp_current,
      hp_temp: liveCombatantPatches[comb.id]?.hp_temp,
    };
    const optimistic = applyHpDelta(
      { current: comb.hp_current, max: comb.hp_max, temp: comb.hp_temp },
      delta,
    );
    const localHpVfx = classifyFloatingCombatFeedback({
      kind: "hp_change",
      prevHp: comb.hp_current,
      nextHp: optimistic.current,
    });
    if (localHpVfx.length > 0) {
      useCombatVfxStore.getState().emitVfx(comb.id, localHpVfx);
    }
    setLiveCombatantPatches((prev) => ({
      ...prev,
      [comb.id]: {
        ...prev[comb.id],
        hp_current: optimistic.current,
        hp_temp: optimistic.temp,
      },
    }));

    startTransition(async () => {
      const res = await applyCombatantHpAction(comb.id, delta);
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memperbarui HP");
        // Revert ONLY HP fields cleanly
        setLiveCombatantPatches((prev) => {
          const cur = { ...(prev[comb.id] ?? {}) };
          if (prevHpFields.hp_current !== undefined) cur.hp_current = prevHpFields.hp_current;
          else delete cur.hp_current;
          if (prevHpFields.hp_temp !== undefined) cur.hp_temp = prevHpFields.hp_temp;
          else delete cur.hp_temp;
          const next = { ...prev };
          if (Object.keys(cur).length > 0) next[comb.id] = cur;
          else delete next[comb.id];
          return next;
        });
        return;
      }
      // Lock in authoritative server HP & death save values
      setLiveCombatantPatches((prev) => ({
        ...prev,
        [comb.id]: {
          ...prev[comb.id],
          hp_current: res.data!.hpCurrent,
          hp_temp: res.data!.hpTemp,
          is_concentrating: res.data!.isConcentrating,
          death_save_successes: res.data!.deathSaveSuccesses,
          death_save_failures: res.data!.deathSaveFailures,
        },
      }));
      if (res.data.instantDeath) {
        toast.error(
          `MASSIVE DAMAGE! ${comb.name} langsung gugur seketika (Death Saves 3/3)!`,
        );
      } else if (res.data.concentrationCheckDc) {
        const dcVal = res.data.concentrationCheckDc;
        setPendingConcentrationChecks((prev) => ({
          ...prev,
          [comb.id]: {
            combatantId: comb.id,
            combatantName: comb.name,
            dc: Math.max(prev[comb.id]?.dc ?? 0, dcVal),
            encounterId: comb.encounter_id,
          },
        }));
        toast.warning(
          `${comb.name} wajib melakukan Constitution Saving Throw DC ${dcVal} untuk menjaga Konsentrasi!`,
        );
      } else if (!res.data.isConcentrating || res.data.hpCurrent <= 0) {
        setPendingConcentrationChecks((prev) => {
          if (!prev[comb.id]) return prev;
          const next = { ...prev };
          delete next[comb.id];
          return next;
        });
      }
    });
  }

  function patchCombatantOptimistic(
    combatantId: string,
    patch: Partial<EncounterCombatantRow>,
  ) {
    setLiveCombatantPatches((prev) => ({
      ...prev,
      [combatantId]: { ...prev[combatantId], ...patch },
    }));
    startTransition(async () => {
      const res = await updateCombatantFieldsAction(combatantId, patch);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memperbarui peserta.");
        scheduleGlobalRouterRefresh(() => router.refresh());
      }
    });
  }

  function handleRemoveCombatantOptimistic(combatantId: string) {
    setRemovedCombatantIds((prev) => {
      const next = new Set(prev);
      next.add(combatantId);
      return next;
    });
    startTransition(async () => {
      const res = await removeCombatantAction(combatantId);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menghapus peserta.");
        setRemovedCombatantIds((prev) => {
          const next = new Set(prev);
          next.delete(combatantId);
          return next;
        });
      }
    });
  }

  function handleCreatePvpDuel(e: React.FormEvent) {
    e.preventDefault();
    if (!data.activeCampaignId) return;
    if (!duelP1Id || !duelP2Id || duelP1Id === duelP2Id) {
      toast.error("Pilih 2 pemain berbeda untuk memulai Duel 1v1.");
      return;
    }
    const duelSessionNumber =
      selectedSessionFilter === "all"
        ? data.activeSessionNumber
        : selectedSessionFilter;
    startTransition(async () => {
      const res = await createPvpDuelEncounterAction({
        campaignId: data.activeCampaignId!,
        player1CharacterId: duelP1Id,
        player2CharacterId: duelP2Id,
        mapImageUrl: duelMapUrl.trim() || null,
        arenaName: duelArenaName.trim() || null,
        sessionNumber: duelSessionNumber,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memulai Duel 1v1.");
        return;
      }
      toast.success("⚔️ Arena Duel 1v1 (Non-Lethal Sparring) siap!");
      setDuelOpen(false);
      setDuelArenaName("");
      if (res.data?.id) setSelectedEncId(res.data.id);
      router.refresh();
    });
  }

  function handleResetTurnTimer() {
    if (!data.isDm || !data.activeCampaignId || !activeEncounter) return;
    const dur = turnTimerDurationRef.current;
    setTurnChangeNonce((n) => n + 1);
    startTransition(async () => {
      const res = await resetCombatTurnTimerAction({
        campaignId: data.activeCampaignId!,
        encounterId: activeEncounter.id,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mereset timer giliran.");
      } else {
        toast.success(`⏱️ Timer giliran direset ke ${dur} detik!`);
      }
    });
  }

  function handleUpdateTurnTimerConfig(next: {
    enabled: boolean;
    durationSeconds: number;
  }) {
    if (!data.isDm || !data.activeCampaignId || !activeEncounter) return;
    const clamped = Math.max(
      5,
      Math.min(600, Math.round(Number(next.durationSeconds) || 30)),
    );
    turnTimerDurationRef.current = clamped;
    setTurnTimerEnabled(next.enabled);
    setTurnTimerDurationSeconds(clamped);
    setCustomTimerInput(String(clamped));
    setTurnChangeNonce((n) => n + 1);
    startTransition(async () => {
      const res = await updateCombatTurnTimerConfigAction({
        campaignId: data.activeCampaignId!,
        encounterId: activeEncounter.id,
        enabled: next.enabled,
        durationSeconds: clamped,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyimpan pengaturan timer giliran.");
      } else {
        toast.success(
          next.enabled
            ? `⏱️ Timer Giliran aktif (${clamped} detik) untuk semua pemain.`
            : "⏱️ Timer Giliran dimatikan — tidak ada batas waktu giliran.",
          { id: "combat-turn-timer-config" },
        );
      }
    });
  }

  function handleDmMonsterCastSpell(opts: {
    caster: EncounterCombatantRow;
    target: EncounterCombatantRow;
    spell: MonsterSpellEntry;
  }) {
    if (!data.isDm || !activeEncounter || !data.activeCampaignId) return;
    startTransition(async () => {
      const res = await castMonsterCombatSpellAction({
        campaignId: data.activeCampaignId!,
        encounterId: activeEncounter.id,
        casterCombatantId: opts.caster.id,
        spellId: opts.spell.spellId,
        targetCombatantId: opts.target.id,
        rollMode: "normal",
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal merapal spell monster.");
        return;
      }
      const d = res.data;
      setLiveCombatantPatches((prev) => {
        const next: Record<string, Partial<EncounterCombatantRow>> = {
          ...prev,
          [opts.caster.id]: {
            ...prev[opts.caster.id],
            ...(d.economy === "bonus_action"
              ? { bonus_action_used: true }
              : d.economy === "reaction"
                ? { reaction_used: true }
                : { action_used: true }),
          },
        };
        if (d.targetId && d.targetHpAfter !== null) {
          next[d.targetId] = {
            ...prev[d.targetId],
            hp_current: d.targetHpAfter,
            conditions: d.targetConditions,
          };
        }
        return next;
      });
      if (d.multiRolls && d.multiRolls.length > 0) {
        useDiceOverlayStore.getState().triggerRoll({
          title: `🐉 ${d.spellName} → ${d.targetName ?? "Target"}`,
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
        useDiceOverlayStore.getState().triggerRoll({
          title: `🐉 ${d.spellName} → ${d.targetName ?? "Target"}`,
          subtitle: `${d.casterName} (AC ${r.targetAc})`,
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
      } else if (d.category === "heal" && d.healTotal !== null) {
        useDiceOverlayStore.getState().triggerRoll({
          title: `🐉💚 ${d.spellName} → ${d.targetName ?? d.casterName}`,
          subtitle: d.casterName,
          naturalD20: Math.min(20, d.healTotal),
          modifier: 0,
          total: d.healTotal,
          breakdown: d.healBreakdown ?? `+${d.healTotal} HP`,
          outcomeLabel: `PULIH +${d.healTotal} HP!`,
          outcomeTone: "success",
        });
      } else {
        toast.success(d.summary, { id: "dm-monster-spell", duration: 5000 });
      }
    });
  }

  function handleDmMonsterWeaponAttack(opts: {
    attacker: EncounterCombatantRow;
    target: EncounterCombatantRow;
    weapon: MonsterCombatWeaponOption;
    mode?: "normal" | "advantage" | "disadvantage";
  }) {
    if (!data.isDm || !activeEncounter) return;
    startTransition(async () => {
      const res = await resolveAttackAction({
        encounterId: activeEncounter.id,
        attackerCombatantId: opts.attacker.id,
        targetCombatantId: opts.target.id,
        attackBonus: opts.weapon.attackBonus,
        damageDice: opts.weapon.damageDice,
        weaponName: opts.weapon.name,
        isRanged: opts.weapon.isRanged,
        damageType: opts.weapon.damageType,
        mode: opts.mode ?? "normal",
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal melancarkan serangan monster.");
        return;
      }
      const d = res.data;
      const r = d.resolution;
      setLiveCombatantPatches((prev) => ({
        ...prev,
        [opts.attacker.id]: { ...prev[opts.attacker.id], action_used: true },
        [opts.target.id]: {
          ...prev[opts.target.id],
          hp_current: d.targetHpAfter,
          conditions: d.targetConditions,
        },
      }));
      useDiceOverlayStore.getState().triggerRoll({
        title: `Serangan (${opts.weapon.name})`,
        subtitle: `${d.attackerName} → ${d.targetName} (AC ${r.targetAc})`,
        naturalD20: r.naturalD20,
        d20Rolls: r.d20Rolls,
        mode: r.mode,
        modifier: r.attackBonus,
        total: r.attackTotal,
        breakdown: r.attackBreakdown ?? undefined,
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
        extraLine:
          r.outcome === "critical_hit" || r.outcome === "hit"
            ? `Damage: ${r.damageTotal} (${r.damageBreakdown})`
            : `vs AC ${r.targetAc}`,
      });
    });
  }

  function handleStepTurn(direction: "next" | "prev" | "next_round") {
    if (!activeEncounter || activeEncounter.combatants.length === 0) return;
    setTurnChangeNonce((n) => n + 1);
    const count = activeEncounter.combatants.length;
    const curIdx = Math.min(activeEncounter.active_turn_index, count - 1);
    let nextRound = activeEncounter.round_number;
    let nextIdx = curIdx;

    if (direction === "next") {
      if (curIdx + 1 >= count) {
        nextRound += 1;
        nextIdx = 0;
      } else {
        nextIdx = curIdx + 1;
      }
    } else if (direction === "prev") {
      if (curIdx - 1 < 0) {
        nextRound = Math.max(1, nextRound - 1);
        nextIdx = count - 1;
      } else {
        nextIdx = curIdx - 1;
      }
    } else {
      nextRound += 1;
      nextIdx = 0;
    }

    const targetComb = activeEncounter.combatants[nextIdx] ?? null;
    // 0ms Optimistic turn & action economy reset (zero router.refresh()!)
    setLiveEncounterPatches((prev) => ({
      ...prev,
      [activeEncounter.id]: {
        ...prev[activeEncounter.id],
        round_number: nextRound,
        active_turn_index: nextIdx,
        activeTurnCombatantId: targetComb?.id ?? null,
      },
    }));
    if (direction === "next_round") {
      setLiveCombatantPatches((prev) => {
        const next = { ...prev };
        for (const c of activeEncounter.combatants) {
          next[c.id] = {
            ...next[c.id],
            action_used: false,
            bonus_action_used: false,
            reaction_used: false,
            movement_used: 0,
          };
        }
        return next;
      });
    } else if (direction === "next" || direction === "prev") {
      // Undo ("< Sebelum") also resets action economy & movement optimistically!
      if (targetComb) {
        setLiveCombatantPatches((prev) => ({
          ...prev,
          [targetComb.id]: {
            ...prev[targetComb.id],
            action_used: false,
            bonus_action_used: false,
            reaction_used: false,
            movement_used: 0,
          },
        }));
      }
    }

    startTransition(async () => {
      const res = await stepEncounterTurnAction(activeEncounter.id, direction);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengubah giliran");
        scheduleGlobalRouterRefresh(() => router.refresh());
      }
    });
  }

  function handleStatusToggle(status: "prep" | "active" | "completed") {
    if (!activeEncounter) return;
    const encId = activeEncounter.id;
    setLiveEncounterPatches((prev) => ({
      ...prev,
      [encId]: {
        ...prev[encId],
        status,
        ...(status === "active" ? { round_number: 1, active_turn_index: 0 } : {}),
      },
    }));
    startTransition(async () => {
      const res = await updateEncounterStatusAction(encId, status);
      if (res.ok) {
        toast.success(
          status === "active"
            ? "Pertarungan dimulai — Ronde 1!"
            : status === "completed"
              ? "Pertarungan selesai"
              : "Dikembalikan ke mode persiapan",
        );
      } else {
        toast.error(res.error ?? "Gagal mengubah status");
        scheduleGlobalRouterRefresh(() => router.refresh());
      }
    });
  }

  function handleRerollMonsters() {
    if (!activeEncounter) return;
    startTransition(async () => {
      const res = await rerollMonsterInitiativesAction(activeEncounter.id);
      if (res.ok) {
        if (res.data?.initiatives) {
          const initMap = res.data.initiatives;
          setLiveCombatantPatches((prev) => {
            const next = { ...prev };
            for (const [cid, val] of Object.entries(initMap)) {
              next[cid] = { ...next[cid], initiative: val };
            }
            return next;
          });
        }
        toast.success("Initiative seluruh monster dilempar ulang");
      }
    });
  }

  function handleSummonPlayersToBattleMap() {
    if (!activeEncounter || !data.activeCampaignId) return;
    const encId = activeEncounter.id;
    startTransition(async () => {
      const res = await summonPlayersToBattleMapAction({
        campaignId: data.activeCampaignId!,
        encounterId: encId,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memanggil pemain ke Battle Map.");
        return;
      }
      setLiveEncounterPatches((prev) => ({
        ...prev,
        [encId]: { ...prev[encId], is_visible_to_players: true },
      }));
      toast.success(
        `📢 Panggilan Battle Map dikirim ke semua pemain (${res.data.encounterName})!`,
      );
    });
  }

  async function handleResetEncounter() {
    if (!activeEncounter) return;
    const confirmed = await codexConfirm({
      title: `Reset Encounter "${activeEncounter.name}"?`,
      message: "Encounter akan dikembalikan ke kondisi awal:",
      bullets: [
        "Kembali ke Fase Formasi (Ronde 1)",
        "HP seluruh monster dipulihkan penuh",
        "Initiative, aksi, & seluruh kondisi dibersihkan",
      ],
      confirmLabel: "Reset Encounter",
      variant: "warning",
    });
    if (!confirmed) return;
    const encId = activeEncounter.id;
    startTransition(async () => {
      const res = await resetEncounterAction(encId);
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal mereset encounter.");
        return;
      }
      setLiveEncounterPatches((prev) => ({
        ...prev,
        [encId]: {
          ...prev[encId],
          status: "prep",
          round_number: 1,
          active_turn_index: 0,
          activeTurnCombatantId: null,
        },
      }));
      setLiveCombatantPatches((prev) => {
        const next = { ...prev };
        for (const c of activeEncounter.combatants) {
          next[c.id] = {
            ...next[c.id],
            initiative: 0,
            conditions: [],
            action_used: false,
            bonus_action_used: false,
            reaction_used: false,
            movement_used: 0,
            is_concentrating: false,
            ...(c.kind === "monster"
              ? {
                  hp_current: c.hp_max,
                  hp_temp: 0,
                  death_save_successes: 0,
                  death_save_failures: 0,
                }
              : {}),
          };
        }
        return next;
      });
      useBossVictoryStore.getState().clearEncounterStats(encId);
      toast.success(
        `🔄 Encounter "${res.data.encounterName}" berhasil direset ke Fase Formasi!`,
      );
      scheduleGlobalRouterRefresh(() => router.refresh(), 250);
    });
  }

  function toggleCondition(comb: EncounterCombatantRow, cond: string) {
    const key = cond.trim().toLowerCase();
    const hasCond = (comb.conditions ?? []).some(
      (c) => c.trim().toLowerCase() === key,
    );
    const next = hasCond
      ? (comb.conditions ?? []).filter((c) => c.trim().toLowerCase() !== key)
      : [...(comb.conditions ?? []), cond];
    const pruned = pruneActiveSpellEffectsForConditions(comb.notes, next);
    patchCombatantOptimistic(comb.id, {
      conditions: next,
      ...(pruned.removedCount > 0 ? { notes: pruned.notes } : {}),
    });
  }

  function clearAllConditions(comb: EncounterCombatantRow) {
    const pruned = pruneActiveSpellEffectsForConditions(comb.notes, []);
    patchCombatantOptimistic(comb.id, {
      conditions: [],
      ...(pruned.removedCount > 0 ? { notes: pruned.notes } : {}),
    });
  }

  function handleAddMonsterNow() {
    if (!activeEncounter || !addMonsterId) return;
    startTransition(async () => {
      const res = await addMonsterToEncounterAction(
        activeEncounter.id,
        addMonsterId,
        addMonsterQty,
      );
      if (res.ok) {
        toast.success("Monster ditambahkan ke urutan Initiative");
        setAddCombOpen(false);
        scheduleGlobalRouterRefresh(() => router.refresh());
      } else {
        toast.error(res.error ?? "Gagal menambahkan monster");
      }
    });
  }

  function handleAddAdHoc(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEncounter || !data.activeCampaignId) return;
    startTransition(async () => {
      const res = await addAdHocCombatantAction({
        encounterId: activeEncounter.id,
        campaignId: data.activeCampaignId!,
        name: adHocName,
        kind: adHocKind,
        initiative: adHocInit,
        armorClass: adHocAc,
        hpMax: adHocHp,
        tokenImage: adHocTokenImage || null,
        tokenSize: adHocTokenSize,
      });
      if (res.ok) {
        toast.success(`${adHocName} berhasil ditambahkan`);
        setAdHocName("");
        setAddCombOpen(false);
        scheduleGlobalRouterRefresh(() => router.refresh());
      } else {
        toast.error(res.error ?? "Gagal menambahkan peserta");
      }
    });
  }

  function handleAddPartyToEncounter() {
    if (!activeEncounter) return;
    startTransition(async () => {
      const res = await addPartyToEncounterAction(activeEncounter.id);
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memasukkan party ke encounter.");
        return;
      }
      if (res.data.addedCount === 0) {
        toast.info("Semua anggota party sudah ada di encounter ini.");
        return;
      }
      toast.success(
        `${res.data.addedCount} anggota party masuk ke encounter (${res.data.names.join(", ")})!`,
      );
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  function openAttackDialog(
    attacker: EncounterCombatantRow,
    preselectedTargetId?: string,
  ) {
    if (!activeEncounter) return;
    const { targets, defaultTarget } = getFilteredAttackTargets(
      attacker,
      activeEncounter.combatants,
      data.isDm || isPvpDuelEncounter(activeEncounter),
    );
    const chosenTargetId =
      preselectedTargetId && targets.some((t) => t.id === preselectedTargetId)
        ? preselectedTargetId
        : (defaultTarget?.id ?? "");
    setAttackAttacker(attacker);
    setAttackTargetId(chosenTargetId);
    setAttackMode("normal");
    setAttackWeaponName("");
    const mSlug = attacker.monster_id
      ? monsterSlugMap.get(attacker.monster_id)
      : null;
    setAttackOnHitCondition(
      attacker.kind === "monster"
        ? suggestMonsterAttackCondition(attacker.name, mSlug)
        : "",
    );
    const pc = attacker.character_id
      ? partyCharMap.get(attacker.character_id)
      : null;
    const defaultWeapon =
      pc?.weapons.find((w) => w.equipped) ?? pc?.weapons[0] ?? null;
    setAttackInventoryItemId(defaultWeapon?.id ?? "");
  }

  function runAuthoritativeAttack(opts: {
    encounterId: string;
    attackerId: string;
    targetId: string;
    mode: RollMode;
    inventoryItemId?: string | null;
    dmAttackBonus?: number;
    dmDamageDice?: string;
    dmWeaponName?: string;
    dmOnHitCondition?: AttackConditionOption | null;
    isReaction?: boolean;
  }) {
    const atkName =
      activeEncounter?.combatants.find((c) => c.id === opts.attackerId)?.name ??
      "Peserta";
    recordTurnUndoPoint(`Serangan ${atkName}`);
    // Hold target HP bar visually until the player closes the HASIL DADU pop-up!
    deferredHpTargetsRef.current.add(opts.targetId);
    startTransition(async () => {
      const res = await resolveAttackAction({
        encounterId: opts.encounterId,
        attackerCombatantId: opts.attackerId,
        targetCombatantId: opts.targetId,
        attackBonus: data.isDm ? opts.dmAttackBonus : undefined,
        damageDice: data.isDm ? opts.dmDamageDice : undefined,
        mode: opts.mode,
        weaponName: data.isDm ? opts.dmWeaponName : undefined,
        inventoryItemId: !data.isDm ? (opts.inventoryItemId ?? null) : null,
        onHitCondition: data.isDm ? (opts.dmOnHitCondition ?? null) : null,
        isReaction: Boolean(opts.isReaction),
      });
      if (!res.ok || !res.data) {
        deferredHpTargetsRef.current.delete(opts.targetId);
        toast.error(res.error ?? "Serangan gagal diproses.");
        return;
      }
      setLastAttackResult(res.data);
      const attackerId = opts.attackerId;
      const targetId = opts.targetId;
      const targetHpAfter = res.data.targetHpAfter;
      const targetConditions = res.data.targetConditions;
      const instantDeath = res.data.instantDeath;
      setAttackAttacker(null);

      // Update attacker economy immediately; defer target HP bar drop until HASIL DADU closes!
      setLiveCombatantPatches((prev) => ({
        ...prev,
        [attackerId]: {
          ...prev[attackerId],
          ...(opts.isReaction ? { reaction_used: true } : { action_used: true }),
        },
      }));
      const atkComb = activeEncounter?.combatants.find((c) => c.id === attackerId);
      if (atkComb?.character_id && res.data.ammoUsed) {
        const charId = atkComb.character_id;
        const ammo = res.data.ammoUsed;
        setLiveAmmoCounts((prev) => {
          const base = prev[charId] ??
            partyCharMap.get(charId)?.ammoCounts ?? { arrows: 0, bolts: 0 };
          return {
            ...prev,
            [charId]: { ...base, [ammo.kind]: ammo.remaining },
          };
        });
      }

      // Trigger dramatic center-screen d20 roll overlay; release HP bar drop + token shake + floating VFX together on close!
      const r = res.data.resolution;
      const pendingDmg = res.data.pendingDamage ?? null;
      const weaponSuffix = res.data.weaponName ? ` · ${res.data.weaponName}` : "";

      if (pendingDmg) {
        // 2-Stage Attack Roll (Stage 1 HIT): HP target BELUM berkurang!
        deferredHpTargetsRef.current.delete(targetId);
        useDiceOverlayStore.getState().triggerRoll({
          title: `Tahap 1 Hit${weaponSuffix}`,
          subtitle: `${res.data.attackerName} → ${res.data.targetName} (AC ${r.targetAc})`,
          naturalD20: r.naturalD20,
          d20Rolls: r.d20Rolls,
          mode: r.mode,
          modifier: r.attackBonus,
          total: r.attackTotal,
          breakdown: r.attackBreakdown ?? undefined,
          outcomeLabel: r.isCrit ? "CRITICAL HIT!" : "KENA!",
          outcomeTone: r.isCrit ? "crit" : "success",
          extraLine: pendingDmg.approved
            ? `Siap Lempar Damage (${pendingDmg.approvedDamageDice})!`
            : "Menunggu DM mengizinkan Roll Damage…",
          onDismiss: () => {
            if (pendingDmg.approved) {
              useCombatAttackApprovalStore
                .getState()
                .addReadyDamageRoll(pendingDmg);
            } else {
              if (data.activeCampaignId) {
                sendCampaignClientBroadcast(
                  data.activeCampaignId,
                  "combat",
                  "attack_roll_dismissed",
                  {
                    encounterId: pendingDmg.encounterId,
                    pendingId: pendingDmg.pendingId,
                  },
                );
                void acknowledgeAttackRollDismissedAction({
                  campaignId: data.activeCampaignId,
                  encounterId: pendingDmg.encounterId,
                  pendingId: pendingDmg.pendingId,
                });
              }
              if (useLandscapePortalStore.getState().isFullscreen) {
                useLandscapePortalStore
                  .getState()
                  .showInStageToast(
                    `✅ KENA! Menunggu DM izinkan Roll Damage (${pendingDmg.recommendedDamageDice})…`,
                    "info",
                  );
              } else {
                toast.info(
                  `✅ KENA! Menunggu DM izinkan Roll Damage (${pendingDmg.recommendedDamageDice})…`,
                  { id: `wait-dmg-${pendingDmg.pendingId}`, duration: 2200 },
                );
              }
            }
          },
        });
        return;
      }

      const localAtkVfx = classifyFloatingCombatFeedback({
        kind: "attack",
        isHit: r.outcome === "hit" || r.outcome === "critical_hit",
        isCrit: r.outcome === "critical_hit",
        damageTotal: r.damageTotal,
        targetHpAfter,
        appliedCondition: res.data.appliedCondition,
      });
      useDiceOverlayStore.getState().triggerRoll({
        title: `Serangan${weaponSuffix}`,
        subtitle: `${res.data.attackerName} → ${res.data.targetName} (AC ${r.targetAc})`,
        naturalD20: r.naturalD20,
        d20Rolls: r.d20Rolls,
        mode: r.mode,
        modifier: r.attackBonus,
        total: r.attackTotal,
        breakdown: r.attackBreakdown ?? undefined,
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
        extraLine:
          r.outcome === "critical_hit" || r.outcome === "hit"
            ? `Damage: ${r.damageTotal} (${r.damageBreakdown})`
            : `vs AC ${r.targetAc}`,
        onDismiss: () => {
          deferredHpTargetsRef.current.delete(targetId);
          setLiveCombatantPatches((prev) => ({
            ...prev,
            [targetId]: {
              ...prev[targetId],
              hp_current: targetHpAfter,
              conditions: targetConditions,
              ...(instantDeath ? { death_save_failures: 3 } : {}),
            },
          }));
          if (localAtkVfx.length > 0) {
            useCombatVfxStore.getState().emitVfx(opts.targetId, localAtkVfx);
            sendCampaignClientBroadcast(
              data.activeCampaignId,
              "combat",
              "floating_fx",
              { targetId: opts.targetId, specs: localAtkVfx },
            );
          }
        },
      });

      // Center-screen HASIL DADU pop-up already displays the hit/crit/miss result — NO duplicate Sonner toast!
      if (res.data.instantDeath) {
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore
            .getState()
            .showInStageToast(
              `💀 MASSIVE DAMAGE! ${res.data.targetName} langsung gugur seketika!`,
              "error",
            );
        } else {
          toast.error(
            `MASSIVE DAMAGE! ${res.data.targetName} langsung gugur seketika (Instant Death)!`,
          );
        }
      } else if (res.data.concentrationCheckDc) {
        const dcVal = res.data.concentrationCheckDc;
        setPendingConcentrationChecks((prev) => ({
          ...prev,
          [targetId]: {
            combatantId: targetId,
            combatantName: res.data!.targetName,
            dc: Math.max(prev[targetId]?.dc ?? 0, dcVal),
            encounterId: opts.encounterId,
          },
        }));
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore
            .getState()
            .showInStageToast(
              `🧠 ${res.data.targetName} wajib CON Save DC ${dcVal} (Konsentrasi)!`,
              "info",
            );
        } else {
          toast.warning(
            `${res.data.targetName} wajib melakukan Constitution Save DC ${dcVal} untuk Konsentrasi!`,
          );
        }
      }
    });
  }

  function handleResolveAttack(e: React.FormEvent) {
    e.preventDefault();
    if (!activeEncounter || !attackAttacker || !attackTargetId) {
      toast.error("Pilih target serangan terlebih dahulu.");
      return;
    }

    // Player Attack Approval Gate (when DM toggle "Wajib Izin Serang DM" is ON)
    if (!data.isDm && requireDmApproval && data.activeCampaignId) {
      const pc = attackAttacker.character_id
        ? partyCharMap.get(attackAttacker.character_id)
        : null;
      const chosenWeapon =
        pc?.weapons.find((w) => w.id === attackInventoryItemId) ?? null;
      const weaponLabel =
        chosenWeapon?.name ??
        pc?.unarmedAttack.weaponName ??
        "Serangan Tangan Kosong";

      startTransition(async () => {
        const res = await requestPlayerAttackApprovalAction({
          campaignId: data.activeCampaignId!,
          encounterId: activeEncounter.id,
          attackerCombatantId: attackAttacker.id,
          targetCombatantId: attackTargetId,
          weaponName: weaponLabel,
          inventoryItemId: attackInventoryItemId || null,
        });
        if (!res.ok) {
          toast.error(res.error ?? "Gagal mengajukan serangan ke DM.");
          return;
        }
        setAttackAttacker(null);
        toast.info(
          `⚔️ Ajuan serang (${weaponLabel}) terkirim ke DM — tunggu 1-klik izin DM untuk lempar dadu!`,
          { id: "atk-req-sent", duration: 4500 },
        );
      });
      return;
    }

    runAuthoritativeAttack({
      encounterId: activeEncounter.id,
      attackerId: attackAttacker.id,
      targetId: attackTargetId,
      mode: attackMode,
      inventoryItemId: attackInventoryItemId || null,
      dmAttackBonus: Number(attackBonus) || 0,
      dmDamageDice: attackDamageDice.trim() || "1d8+3",
      dmWeaponName: attackWeaponName.trim() || undefined,
      dmOnHitCondition: attackOnHitCondition || null,
    });
  }

  function handleToggleRequireDmApproval(nextVal: boolean) {
    if (!data.activeCampaignId || !activeEncounter) return;
    setRequireDmApproval(data.activeCampaignId, nextVal);
    startTransition(async () => {
      const res = await setCombatAttackApprovalModeAction({
        campaignId: data.activeCampaignId!,
        encounterId: activeEncounter.id,
        requireApproval: nextVal,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengubah mode izin serang.");
        setRequireDmApproval(data.activeCampaignId!, !nextVal);
      }
    });
  }

  function handleRequestPartyInitiative() {
    if (!data.activeCampaignId || !activeEncounter) return;
    startTransition(async () => {
      const res = await requestPartyInitiativeAction({
        campaignId: data.activeCampaignId!,
        encounterId: activeEncounter.id,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal meminta Roll Initiative party.");
        return;
      }
      toast.success(
        `🎲 Permintaan Roll Initiative (1d20 + DEX) terkirim ke ${res.data.sentCount} pemain!`,
        { id: "party-init-req", duration: 4500 },
      );
    });
  }

  function handleDmAdjustSpellSlot(
    characterId: string,
    spellLevel: string,
    delta: 1 | -1,
  ) {
    if (!data.activeCampaignId) return;
    startTransition(async () => {
      const res = await dmAdjustCharacterSpellSlotAction({
        campaignId: data.activeCampaignId!,
        characterId,
        spellLevel,
        delta,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal mengubah Spell Slot.");
        return;
      }
      setLiveSpellSlots((prev) => ({
        ...prev,
        [characterId]: res.data!.spellSlots,
      }));
      toast.success(
        delta > 0
          ? `✨ +1 Spell Slot Lv ${spellLevel} ditambahkan!`
          : `✨ -1 Spell Slot Lv ${spellLevel} dikurangi.`,
        { id: "dm-slot-adjust", duration: 4000 },
      );
    });
  }

  function handleBasicAction(
    comb: EncounterCombatantRow,
    actionType: CombatBasicActionType,
    helpTargetCombatantId?: string | null,
  ) {
    if (!activeEncounter) return;
    recordTurnUndoPoint(`Aksi ${actionType.toUpperCase()} (${comb.name})`);
    startTransition(async () => {
      const res = await performCombatBasicAction({
        encounterId: activeEncounter.id,
        combatantId: comb.id,
        actionType,
        helpTargetCombatantId: helpTargetCombatantId ?? null,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menjalankan aksi tempur.");
        return;
      }
      setLiveCombatantPatches((prev) => ({
        ...prev,
        [comb.id]: {
          ...prev[comb.id],
          action_used: res.data!.actionUsed,
          conditions: res.data!.conditions,
        },
        ...(res.data!.helpedAllyId && res.data!.helpedAllyConditions
          ? {
              [res.data!.helpedAllyId]: {
                ...prev[res.data!.helpedAllyId],
                conditions: res.data!.helpedAllyConditions,
              },
            }
          : {}),
      }));
    });
  }

  function handleActivateClassFeature(
    comb: EncounterCombatantRow,
    featureId: ClassCombatFeatureId,
  ) {
    if (!activeEncounter) return;
    recordTurnUndoPoint(`Fitur Kelas (${comb.name})`);
    startTransition(async () => {
      const res = await activateClassCombatFeatureAction({
        encounterId: activeEncounter.id,
        combatantId: comb.id,
        featureId,
      });
      if (!res.ok || !res.data) {
        const errMsg = res.error ?? "Gagal mengaktifkan fitur kelas.";
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(errMsg, "error");
        } else {
          toast.error(errMsg);
        }
        return;
      }
      setLiveCombatantPatches((prev) => ({
        ...prev,
        [comb.id]: {
          ...prev[comb.id],
          ...res.data!.patch,
        },
      }));
      if (res.data.spellSlots && comb.character_id) {
        setLiveSpellSlots((prev) => ({
          ...prev,
          [comb.character_id!]: res.data!.spellSlots!,
        }));
      }
      if (useLandscapePortalStore.getState().isFullscreen) {
        useLandscapePortalStore
          .getState()
          .showInStageToast(res.data.summary, "success");
      } else {
        toast.success(res.data.summary);
      }
    });
  }

  function handleRollConcentrationCheck(combatantId: string, dc: number) {
    if (!activeEncounter) return;
    startTransition(async () => {
      const res = await rollConcentrationCheckAction({
        encounterId: activeEncounter.id,
        combatantId,
        dc,
      });
      if (!res.ok || !res.data) {
        const errMsg = res.error ?? "Gagal melempar Cek Konsentrasi.";
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(errMsg, "error");
        } else {
          toast.error(errMsg);
        }
        return;
      }
      const d = res.data;
      setPendingConcentrationChecks((prev) => {
        if (!prev[combatantId]) return prev;
        const next = { ...prev };
        delete next[combatantId];
        return next;
      });
      if (!d.passed) {
        setLiveCombatantPatches((prev) => ({
          ...prev,
          [combatantId]: {
            ...prev[combatantId],
            is_concentrating: false,
          },
        }));
      }
      useDiceOverlayStore.getState().triggerRoll({
        title: "Cek Konsentrasi",
        subtitle: `${d.combatantName} · CON Save vs DC ${d.dc}`,
        naturalD20: d.naturalD20,
        modifier: d.modifier,
        total: d.total,
        outcomeLabel: d.passed ? "KONSENTRASI BERTAHAN!" : "KONSENTRASI PUTUS!",
        outcomeTone: d.passed ? "success" : "fail",
        extraLine: d.passed
          ? "Spell konsentrasi tetap aktif"
          : "Status Konsentrasi otomatis dilepas",
      });
      if (useLandscapePortalStore.getState().isFullscreen) {
        useLandscapePortalStore
          .getState()
          .showInStageToast(d.summary, d.passed ? "success" : "error");
      } else if (d.passed) {
        toast.success(d.summary, { id: "combat-conc-check" });
      } else {
        toast.error(d.summary, { id: "combat-conc-check" });
      }
    });
  }

  function handleRollDeathSave(comb: EncounterCombatantRow) {
    if (!activeEncounter) return;
    startTransition(async () => {
      const res = await rollCombatDeathSaveAction({
        encounterId: activeEncounter.id,
        combatantId: comb.id,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal melempar Death Save.");
        return;
      }
      const d = res.data;
      setLiveCombatantPatches((prev) => ({
        ...prev,
        [comb.id]: {
          ...prev[comb.id],
          hp_current: d.hpCurrent,
          death_save_successes: d.successes,
          death_save_failures: d.failures,
          conditions: d.conditions,
          action_used: d.actionUsed,
        },
      }));
      useDiceOverlayStore.getState().triggerRoll({
        title: `Death Save — ${comb.name}`,
        subtitle: "1d20 Death Saving Throw",
        naturalD20: d.naturalD20,
        modifier: 0,
        total: d.naturalD20,
        breakdown: `1d20 = ${d.naturalD20} (${d.successes}✓ / ${d.failures}✗)`,
        outcomeLabel:
          d.outcome === "nat20_revive"
            ? "NAT 20 · SIUMAN (1 HP)!"
            : d.outcome === "stabilized"
              ? "STABIL (3× BERHASIL)"
              : d.outcome === "dead"
                ? "GUGUR (3× GAGAL)"
                : d.outcome === "nat1_double_failure"
                  ? "NAT 1 · 2× GAGAL"
                  : d.outcome === "success"
                    ? "BERHASIL"
                    : "GAGAL",
        outcomeTone:
          d.outcome === "nat20_revive"
            ? "crit"
            : d.outcome === "nat1_double_failure" || d.dead
              ? "fumble"
              : d.outcome === "success" || d.stabilized
                ? "success"
                : "fail",
      });
    });
  }

  function handleToggleEncounterVisibility(visible: boolean) {
    if (!activeEncounter) return;
    const encId = activeEncounter.id;
    setLiveEncounterPatches((prev) => ({
      ...prev,
      [encId]: { ...prev[encId], is_visible_to_players: visible },
    }));
    startTransition(async () => {
      const res = await toggleEncounterVisibilityAction({
        encounterId: encId,
        visible,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengubah visibilitas encounter.");
        setLiveEncounterPatches((prev) => ({
          ...prev,
          [encId]: { ...prev[encId], is_visible_to_players: !visible },
        }));
        return;
      }
      toast.success(
        visible
          ? "👁️ Fase Persiapan dibuka ke pemain — pop-up Atur Formasi terkirim!"
          : "🔒 Encounter disembunyikan kembali dari pemain.",
        { id: "enc-vis-toggle", duration: 4500 },
      );
    });
  }

  function openSpellDialog(
    caster: EncounterCombatantRow,
    preselectedTargetId?: string,
  ) {
    if (!activeEncounter || !caster.character_id) return;
    const pc = partyCharMap.get(caster.character_id);
    if (!pc || pc.spells.length === 0) {
      toast.info(`${caster.name} belum memiliki spell di Spellbook.`);
      return;
    }
    const firstSpell =
      pc.spells.find(
        (sp) =>
          evaluateSpellCastEligibility({
            castingTime: sp.castingTime,
            spellName: sp.name,
            spellLevel: sp.level,
            actionUsed: caster.action_used,
            bonusActionUsed: caster.bonus_action_used,
            reactionUsed: caster.reaction_used,
            spellSlots: pc.spellSlots,
            isDm: data.isDm,
          }).allowed,
      ) ?? pc.spells[0]!;
    const profile = classifyCombatSpell({
      name: firstSpell.name,
      slug: firstSpell.slug,
      level: firstSpell.level,
      rangeText: firstSpell.rangeText,
      description: firstSpell.description,
      casterLevel: pc.level,
    });
    const { defaultTarget } = getFilteredAttackTargets(
      caster,
      activeEncounter.combatants,
      data.isDm || isPvpDuelEncounter(activeEncounter),
    );
    setSpellCaster(caster);
    setSelectedSpellId(firstSpell.spellId);
    setSpellRollMode("normal");
    setSpellTargetId(
      preselectedTargetId ??
        (profile.category === "heal" ? caster.id : (defaultTarget?.id ?? "")),
    );
  }

  function handleDirectAttackFromMap(opts: {
    attacker: EncounterCombatantRow;
    target: EncounterCombatantRow;
    inventoryItemId: string | null;
    weaponName: string;
  }) {
    if (!activeEncounter) return;
    if (!data.isDm && requireDmApproval && data.activeCampaignId) {
      startTransition(async () => {
        const res = await requestPlayerAttackApprovalAction({
          campaignId: data.activeCampaignId!,
          encounterId: activeEncounter.id,
          attackerCombatantId: opts.attacker.id,
          targetCombatantId: opts.target.id,
          weaponName: opts.weaponName,
          inventoryItemId: opts.inventoryItemId,
        });
        if (!res.ok) {
          const msg = res.error ?? "Gagal mengajukan serangan ke DM.";
          if (useLandscapePortalStore.getState().isFullscreen) {
            useLandscapePortalStore.getState().showInStageToast(msg, "error");
          } else {
            toast.error(msg);
          }
          return;
        }
        const okMsg = `⚔️ Ajuan serang (${opts.weaponName} → ${opts.target.name}) terkirim ke DM!`;
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(okMsg, "info");
        } else {
          toast.info(okMsg, { id: "atk-req-sent", duration: 4000 });
        }
      });
      return;
    }

    runAuthoritativeAttack({
      encounterId: activeEncounter.id,
      attackerId: opts.attacker.id,
      targetId: opts.target.id,
      mode: "normal",
      inventoryItemId: opts.inventoryItemId,
    });
  }

  function handleCastShieldReaction(comb: EncounterCombatantRow) {
    if (!activeEncounter || !data.activeCampaignId) return;
    if (!data.isDm && requireDmApproval) {
      startTransition(async () => {
        const res = await requestPlayerAttackApprovalAction({
          campaignId: data.activeCampaignId!,
          encounterId: activeEncounter.id,
          attackerCombatantId: comb.id,
          targetCombatantId: comb.id,
          weaponName: "🟣 Reaction: Shield (+5 AC)",
          inventoryItemId: null,
          spellId: "__shield_reaction__",
          isReaction: true,
        });
        if (!res.ok) {
          const msg = res.error ?? "Gagal mengajukan Shield ke DM.";
          if (useLandscapePortalStore.getState().isFullscreen) {
            useLandscapePortalStore.getState().showInStageToast(msg, "error");
          } else {
            toast.error(msg);
          }
          return;
        }
        const okMsg = "🟣 Ajuan Reaction Shield (+5 AC) terkirim ke DM!";
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(okMsg, "info");
        } else {
          toast.info(okMsg, { id: "shield-req-sent", duration: 4000 });
        }
      });
      return;
    }

    startTransition(async () => {
      const res = await castShieldReactionAction({
        encounterId: activeEncounter.id,
        combatantId: comb.id,
      });
      if (!res.ok || !res.data) {
        const msg = res.error ?? "Gagal merapal Shield.";
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(msg, "error");
        } else {
          toast.error(msg);
        }
        return;
      }
      const d = res.data;
      setPendingShieldPrompt(null);
      setLiveCombatantPatches((prev) => ({
        ...prev,
        [comb.id]: {
          ...prev[comb.id],
          armor_class: d.newAc,
          reaction_used: true,
          conditions: d.conditions,
        },
      }));
      if (useLandscapePortalStore.getState().isFullscreen) {
        useLandscapePortalStore.getState().showInStageToast(d.summary, "success");
      } else {
        toast.success(d.summary, { id: "shield-reaction-ok" });
      }
      scheduleGlobalRouterRefresh(() => router.refresh(), 900);
    });
  }

  function handleUseConsumable(
    comb: EncounterCombatantRow,
    inventoryItemId: string,
    targetCombatantId?: string | null,
  ) {
    if (!activeEncounter || !comb.character_id) return;
    startTransition(async () => {
      const res = await consumeInventoryItemAction({
        characterId: comb.character_id!,
        inventoryItemId,
        encounterId: activeEncounter.id,
        combatantId: comb.id,
        targetCombatantId: targetCombatantId ?? comb.id,
      });
      if (!res.ok || !res.data) {
        const msg = res.error ?? "Gagal memakai item consumable.";
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(msg, "error");
        } else {
          toast.error(msg);
        }
        return;
      }
      const d = res.data;
      const recipientId = d.targetCombatantId ?? comb.id;
      setLiveCombatantPatches((prev) => ({
        ...prev,
        [comb.id]: {
          ...prev[comb.id],
          bonus_action_used: true,
        },
        [recipientId]: {
          ...prev[recipientId],
          hp_current: d.newHp,
          conditions: d.targetConditions,
          ...(recipientId === comb.id ? { bonus_action_used: true } : {}),
        },
      }));
      if (d.healedAmount > 0) {
        useDiceOverlayStore.getState().triggerRoll({
          title: `🧪 ${d.itemName}`,
          subtitle:
            recipientId !== comb.id
              ? `${comb.name} → ${d.targetName}`
              : comb.name,
          naturalD20: Math.min(20, d.healedAmount),
          modifier: 0,
          total: d.healedAmount,
          breakdown: d.rollBreakdown ?? `+${d.healedAmount} HP`,
          outcomeLabel: `PULIH +${d.healedAmount} HP!`,
          outcomeTone: "success",
        });
      } else if (useLandscapePortalStore.getState().isFullscreen) {
        useLandscapePortalStore.getState().showInStageToast(d.summary, "success");
      } else {
        toast.success(d.summary, { id: "consumable-used-ok", duration: 2200 });
      }
      scheduleGlobalRouterRefresh(() => router.refresh(), 900);
    });
  }

  async function handleTriggerGameOver() {
    if (!activeEncounter || !data.activeCampaignId) return;
    const confirmed = await codexConfirm({
      title: `Akhiri "${activeEncounter.name}" sebagai Game Over (TPK)?`,
      message:
        "Pertarungan akan ditutup sebagai kekalahan total party tanpa membagikan XP, koin, atau loot. Pop-up dramatis PARTY GUGUR akan tampil di layar semua pemain.",
      confirmLabel: "💀 Ya, Game Over",
      variant: "danger",
    });
    if (!confirmed) return;

    const trackedStats =
      useBossVictoryStore.getState().statsByEncounter[activeEncounter.id] ?? {};
    const pcStats = activeEncounter.combatants
      .filter((c) => c.kind === "pc" && c.character_id)
      .map((c) => {
        const st = trackedStats[c.character_id!];
        const pc = partyCharMap.get(c.character_id!);
        return {
          characterId: c.character_id!,
          characterName: c.name,
          className: pc?.class_name ?? null,
          damageDealt: st?.damageDealt ?? 0,
          damageTaken: st?.damageTaken ?? 0,
          hits: st?.hits ?? 0,
          criticalHits: st?.criticalHits ?? 0,
        };
      });

    startTransition(async () => {
      const res = await triggerPartyGameOverAction({
        campaignId: data.activeCampaignId!,
        encounterId: activeEncounter.id,
        encounterName: activeEncounter.name,
        roundsSurvived: activeEncounter.round_number,
        playerStats: pcStats,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memicu Game Over.");
        return;
      }
      setPartyGameOver(res.data.payload);
      setGameOverOpen(true);
      setLiveEncounterPatches((prev) => ({
        ...prev,
        [activeEncounter.id]: {
          ...prev[activeEncounter.id],
          status: "completed",
        },
      }));
    });
  }

  function handleExecuteOpportunityAttack(
    reactor: EncounterCombatantRow,
    targetId: string,
  ) {
    if (!activeEncounter || !data.activeCampaignId) return;
    const target = activeEncounter.combatants.find((c) => c.id === targetId);
    if (!target) {
      setPlayerOpportunityAttack(null);
      return;
    }
    const pc = reactor.character_id
      ? partyCharMap.get(reactor.character_id)
      : null;
    const meleeWeapon =
      pc?.weapons.find((w) => w.equipped && !w.ranged) ??
      pc?.weapons.find((w) => !w.ranged) ??
      null;
    const weaponName =
      meleeWeapon?.name ?? pc?.unarmedAttack.weaponName ?? "Serangan Melee";

    setPlayerOpportunityAttack(null);

    if (!data.isDm && requireDmApproval) {
      startTransition(async () => {
        const res = await requestPlayerAttackApprovalAction({
          campaignId: data.activeCampaignId!,
          encounterId: activeEncounter.id,
          attackerCombatantId: reactor.id,
          targetCombatantId: target.id,
          weaponName: `🟣 Opportunity Attack (${weaponName})`,
          inventoryItemId: meleeWeapon?.id ?? null,
          isReaction: true,
        });
        if (!res.ok) {
          const msg = res.error ?? "Gagal mengajukan Opportunity Attack.";
          if (useLandscapePortalStore.getState().isFullscreen) {
            useLandscapePortalStore.getState().showInStageToast(msg, "error");
          } else {
            toast.error(msg);
          }
          return;
        }
        const okMsg = `🟣 Ajuan Opportunity Attack (${weaponName} → ${target.name}) terkirim ke DM!`;
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(okMsg, "info");
        } else {
          toast.info(okMsg, { id: "oa-req-sent", duration: 4000 });
        }
      });
      return;
    }

    runAuthoritativeAttack({
      encounterId: activeEncounter.id,
      attackerId: reactor.id,
      targetId: target.id,
      mode: "normal",
      inventoryItemId: meleeWeapon?.id ?? null,
      isReaction: true,
    });
  }

  function executeCombatSpell(opts: {
    caster: EncounterCombatantRow;
    spellId: string;
    targetId: string | null;
    rollMode?: "normal" | "advantage" | "disadvantage";
  }) {
    if (!activeEncounter || !data.activeCampaignId) return;

    // Consistent DM Approval Gate for player combat spells when "Wajib Izin Serang DM" is ON
    if (!data.isDm && requireDmApproval) {
      const pc = opts.caster.character_id
        ? partyCharMap.get(opts.caster.character_id)
        : null;
      const chosenSpell = pc?.spells.find((s) => s.spellId === opts.spellId);
      const effectiveTarget =
        activeEncounter.combatants.find((c) => c.id === opts.targetId) ??
        opts.caster;
      startTransition(async () => {
        const res = await requestPlayerAttackApprovalAction({
          campaignId: data.activeCampaignId!,
          encounterId: activeEncounter.id,
          attackerCombatantId: opts.caster.id,
          targetCombatantId: effectiveTarget.id,
          weaponName: chosenSpell ? `✨ ${chosenSpell.name}` : "✨ Spell",
          inventoryItemId: null,
          spellId: opts.spellId,
        });
        if (!res.ok) {
          const msg = res.error ?? "Gagal mengajukan spell ke DM.";
          if (useLandscapePortalStore.getState().isFullscreen) {
            useLandscapePortalStore.getState().showInStageToast(msg, "error");
          } else {
            toast.error(msg);
          }
          return;
        }
        setSpellCaster(null);
        const okMsg = `✨ Ajuan spell (${chosenSpell?.name ?? "Spell"} → ${effectiveTarget.name}) terkirim ke DM!`;
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(okMsg, "info");
        } else {
          toast.info(okMsg, { id: "spell-req-sent", duration: 4000 });
        }
      });
      return;
    }

    recordTurnUndoPoint(`Spell (${opts.caster.name})`);
    startTransition(async () => {
      const res = await castCombatSpellAction({
        campaignId: data.activeCampaignId!,
        encounterId: activeEncounter.id,
        casterCombatantId: opts.caster.id,
        spellId: opts.spellId,
        targetCombatantId: opts.targetId,
        rollMode: opts.rollMode ?? "normal",
      });
      if (!res.ok || !res.data) {
        const msg = res.error ?? "Gagal merapal spell.";
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(msg, "error");
        } else {
          toast.error(msg);
        }
        return;
      }
      const d = res.data;
      setSpellCaster(null);

      const willShowDicePopup = Boolean(
        (d.multiRolls && d.multiRolls.length > 0) ||
          (d.category === "attack" && d.attackResolution) ||
          (d.category === "heal" && d.healTotal !== null),
      );
      if (willShowDicePopup && d.targetId && d.targetHpAfter !== null) {
        deferredHpTargetsRef.current.add(d.targetId);
      }

      // 0ms Optimistic Action / Bonus Action / Reaction update for caster; defer target HP drop until dice pop-up closes!
      setLiveCombatantPatches((prev) => {
        const next: Record<string, Partial<EncounterCombatantRow>> = {
          ...prev,
          [opts.caster.id]: {
            ...prev[opts.caster.id],
            ...(d.economy === "bonus_action"
              ? { bonus_action_used: true }
              : d.economy === "reaction"
                ? { reaction_used: true }
                : { action_used: true }),
          },
        };
        if (d.targetId && !willShowDicePopup) {
          next[d.targetId] = {
            ...prev[d.targetId],
            ...(d.targetHpAfter !== null ? { hp_current: d.targetHpAfter } : {}),
            conditions: d.targetConditions,
          };
        }
        return next;
      });

      const spellSyncVfxTargetId = d.targetId;
      let spellSyncVfx: FloatingCombatFeedbackSpec[] = [];
      if (d.targetId && d.targetHpAfter !== null) {
        const prevTarget = activeEncounter.combatants.find((c) => c.id === d.targetId);
        if (d.multiRolls && d.multiRolls.length > 0) {
          spellSyncVfx = classifyFloatingCombatFeedback({
            kind: "attack",
            isHit: (d.multiRollTotal ?? 0) > 0,
            isCrit: false,
            damageTotal: d.multiRollTotal ?? 0,
            prevHp: prevTarget?.hp_current ?? null,
            targetHpAfter: d.targetHpAfter,
          });
        } else if (d.category === "attack" && d.attackResolution) {
          spellSyncVfx = classifyFloatingCombatFeedback({
            kind: "attack",
            isHit: d.attackResolution.isHit,
            isCrit: d.attackResolution.isCrit,
            damageTotal: d.attackResolution.damageTotal,
            prevHp: prevTarget?.hp_current ?? null,
            targetHpAfter: d.targetHpAfter,
          });
        } else if (d.category === "heal" && prevTarget) {
          spellSyncVfx = classifyFloatingCombatFeedback({
            kind: "hp_change",
            prevHp: prevTarget.hp_current,
            nextHp: d.targetHpAfter,
          });
        }
      }

      const emitSpellVfxSynchronized = () => {
        if (spellSyncVfxTargetId) {
          deferredHpTargetsRef.current.delete(spellSyncVfxTargetId);
          if (d.targetHpAfter !== null) {
            setLiveCombatantPatches((prev) => ({
              ...prev,
              [spellSyncVfxTargetId]: {
                ...prev[spellSyncVfxTargetId],
                hp_current: d.targetHpAfter!,
                conditions: d.targetConditions,
              },
            }));
          }
        }
        if (spellSyncVfxTargetId && spellSyncVfx.length > 0) {
          useCombatVfxStore
            .getState()
            .emitVfx(spellSyncVfxTargetId, spellSyncVfx);
          sendCampaignClientBroadcast(
            data.activeCampaignId,
            "combat",
            "floating_fx",
            { targetId: spellSyncVfxTargetId, specs: spellSyncVfx },
          );
        }
      };

      // Show center-screen 3D Dice Overlay (including Multi-Roll 1->2->3 for Magic Missile!)
      if (d.multiRolls && d.multiRolls.length > 0) {
        useDiceOverlayStore.getState().triggerRoll({
          title: `${d.spellName} → ${d.targetName ?? "Target"}`,
          subtitle: `${d.casterName}${d.conditionNotes.length > 0 ? ` · ${d.conditionNotes.join(", ")}` : ""}`,
          naturalD20: 20,
          modifier: 0,
          total: d.multiRollTotal ?? 0,
          multiRolls: d.multiRolls,
          outcomeLabel: `TOTAL -${d.multiRollTotal ?? 0} FORCE HP!`,
          outcomeTone: (d.multiRollTotal ?? 0) > 0 ? "success" : "fail",
          onDismiss: emitSpellVfxSynchronized,
        });
      } else if (d.category === "attack" && d.attackResolution) {
        const r = d.attackResolution;
        const pendingDmg = d.pendingDamage ?? null;
        if (pendingDmg) {
          if (spellSyncVfxTargetId) {
            deferredHpTargetsRef.current.delete(spellSyncVfxTargetId);
          }
          useDiceOverlayStore.getState().triggerRoll({
            title: `Tahap 1 Hit · ${d.spellName}`,
            subtitle: `${d.casterName} → ${d.targetName ?? "Target"} (AC ${r.targetAc})`,
            naturalD20: r.naturalD20,
            d20Rolls: r.d20Rolls,
            mode: r.mode,
            modifier: r.attackBonus,
            total: r.attackTotal,
            breakdown: r.attackBreakdown ?? undefined,
            outcomeLabel: r.isCrit ? "CRITICAL HIT!" : "KENA!",
            outcomeTone: r.isCrit ? "crit" : "success",
            extraLine: pendingDmg.approved
              ? `Siap Lempar Damage (${pendingDmg.approvedDamageDice})!`
              : "Menunggu DM mengizinkan Roll Damage…",
            onDismiss: () => {
              if (pendingDmg.approved) {
                useCombatAttackApprovalStore
                  .getState()
                  .addReadyDamageRoll(pendingDmg);
              } else {
                if (data.activeCampaignId) {
                  sendCampaignClientBroadcast(
                    data.activeCampaignId,
                    "combat",
                    "attack_roll_dismissed",
                    {
                      encounterId: pendingDmg.encounterId,
                      pendingId: pendingDmg.pendingId,
                    },
                  );
                  void acknowledgeAttackRollDismissedAction({
                    campaignId: data.activeCampaignId,
                    encounterId: pendingDmg.encounterId,
                    pendingId: pendingDmg.pendingId,
                  });
                }
                if (useLandscapePortalStore.getState().isFullscreen) {
                  useLandscapePortalStore
                    .getState()
                    .showInStageToast(
                      `✅ KENA! Menunggu DM izinkan Roll Damage (${pendingDmg.recommendedDamageDice})…`,
                      "info",
                    );
                } else {
                  toast.info(
                    `✅ KENA! Menunggu DM izinkan Roll Damage (${pendingDmg.recommendedDamageDice})…`,
                    { id: `wait-dmg-${pendingDmg.pendingId}`, duration: 2200 },
                  );
                }
              }
            },
          });
        } else {
          useDiceOverlayStore.getState().triggerRoll({
            title: `${d.spellName} → ${d.targetName ?? "Target"}`,
            subtitle: `${d.casterName}${d.conditionNotes.length > 0 ? ` · ${d.conditionNotes.join(", ")}` : ""}`,
            naturalD20: r.naturalD20,
            d20Rolls: r.d20Rolls,
            mode: r.mode,
            modifier: r.attackBonus,
            total: r.attackTotal,
            breakdown: r.attackBreakdown
              ? r.isHit
                ? `${r.attackBreakdown} · Damage: ${r.damageTotal} (${r.damageBreakdown ?? r.damageFormula})`
                : `${r.attackBreakdown} vs AC ${r.targetAc}`
              : r.isHit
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
            onDismiss: emitSpellVfxSynchronized,
          });
        }
      } else if (d.category === "heal" && d.healTotal !== null) {
        useDiceOverlayStore.getState().triggerRoll({
          title: `💚 ${d.spellName} → ${d.targetName ?? d.casterName}`,
          subtitle: d.casterName,
          naturalD20: Math.min(20, d.healTotal),
          modifier: 0,
          total: d.healTotal,
          breakdown: d.healBreakdown ?? `+${d.healTotal} HP`,
          outcomeLabel: `PULIH +${d.healTotal} HP!`,
          outcomeTone: "success",
          onDismiss: emitSpellVfxSynchronized,
        });
      } else if (d.category === "save") {
        if (data.isDm) {
          setPendingSpellSave({
            encounterId: activeEncounter.id,
            casterId: d.casterId ?? null,
            casterName: d.casterName,
            spellName: d.spellName,
            duration: d.duration ?? null,
            concentration: Boolean(d.concentration),
            spellSaveDc: d.spellSaveDc,
            saveAbility: d.saveAbility ?? "dex",
            baseDamage: d.saveDamageTotal ?? 0,
            halfOnSave: d.halfOnSave,
            appliesCondition: d.appliesCondition,
            suggestedTargetId: d.targetId,
          });
        }
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(d.summary, "info");
        } else {
          toast.info(d.summary, { id: "combat-spell-save", duration: 5000 });
        }
      } else {
        if (useLandscapePortalStore.getState().isFullscreen) {
          useLandscapePortalStore.getState().showInStageToast(d.summary, "success");
        } else {
          toast.success(d.summary, { id: "combat-spell-utility", duration: 4500 });
        }
      }
    });
  }

  function handleCastCombatSpell(e: React.FormEvent) {
    e.preventDefault();
    if (!spellCaster || !selectedSpellId) return;
    executeCombatSpell({
      caster: spellCaster,
      spellId: selectedSpellId,
      targetId: spellTargetId || null,
      rollMode: spellRollMode,
    });
  }

  function handleRollMonsterSave(targetId: string) {
    if (!pendingSpellSave) return;
    startTransition(async () => {
      const res = await rollMonsterSpellSaveAction({
        encounterId: pendingSpellSave.encounterId,
        targetCombatantId: targetId,
        spellName: pendingSpellSave.spellName,
        spellSaveDc: pendingSpellSave.spellSaveDc,
        saveAbility: pendingSpellSave.saveAbility,
        baseDamage: pendingSpellSave.baseDamage,
        halfOnSave: pendingSpellSave.halfOnSave,
        appliesCondition: pendingSpellSave.appliesCondition,
        casterId: pendingSpellSave.casterId ?? null,
        casterName: pendingSpellSave.casterName,
        duration: pendingSpellSave.duration ?? null,
        concentration: Boolean(pendingSpellSave.concentration),
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal melempar Saving Throw musuh.");
        return;
      }
      const d = res.data;
      setLiveCombatantPatches((prev) => ({
        ...prev,
        [targetId]: {
          ...prev[targetId],
          hp_current: d.hpCurrent,
          conditions: d.conditions,
        },
      }));
      useDiceOverlayStore.getState().triggerRoll({
        title: `${pendingSpellSave.saveAbility.toUpperCase()} Save vs ${pendingSpellSave.spellName}`,
        subtitle: `Spell Save DC ${pendingSpellSave.spellSaveDc}`,
        naturalD20: d.naturalD20,
        modifier: d.saveMod,
        total: d.saveTotal,
        outcomeLabel: d.saved
          ? d.appliedDamage > 0
            ? `BERHASIL (-${d.appliedDamage} HP ½)`
            : "BERHASIL SAVE!"
          : `GAGAL!${d.appliedDamage > 0 ? ` -${d.appliedDamage} HP` : ""}`,
        outcomeTone: d.saved ? "success" : "fail",
      });
      toast.info(d.summary, { id: "monster-spell-save", duration: 5000 });
    });
  }

  // Compute live tactical Attack / Spell Range Overlay on Battle Map (0% server load!)
  const activeRangeOverlay = useMemo(() => {
    if (attackAttacker) {
      const pc = attackAttacker.character_id
        ? partyCharMap.get(attackAttacker.character_id)
        : null;
      const chosenWeapon = pc?.weapons.find((w) => w.id === attackInventoryItemId);
      const wName =
        chosenWeapon?.name ??
        attackWeaponName ??
        pc?.unarmedAttack.weaponName ??
        "Serangan Melee";
      return {
        originCombatantId: attackAttacker.id,
        label: wName,
        range: getWeaponRangeSquares(wName, chosenWeapon?.ranged),
      };
    }
    if (spellCaster && selectedSpellId) {
      const pc = spellCaster.character_id
        ? partyCharMap.get(spellCaster.character_id)
        : null;
      const sp = pc?.spells.find((s) => s.spellId === selectedSpellId);
      if (sp) {
        return {
          originCombatantId: spellCaster.id,
          label: sp.name,
          range: getSpellRangeSquares(sp.rangeText),
        };
      }
    }
    return null;
  }, [
    attackAttacker,
    attackInventoryItemId,
    attackWeaponName,
    spellCaster,
    selectedSpellId,
    partyCharMap,
  ]);

  const activeEncounterLogs = useMemo(() => {
    if (!activeEncounter) return [];
    return data.combatLogs.filter(
      (l) => !l.entity_id || l.entity_id === activeEncounter.id,
    );
  }, [data.combatLogs, activeEncounter]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Back to Active Campaign Bar */}
      {data.activeCampaignId && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/campaigns/${data.activeCampaignId}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border/90 bg-surface/85 px-3 py-1.5 text-xs font-medium text-gold shadow-xs transition-all hover:border-gold/55 hover:bg-surface-elevated hover:text-gold-bright active:scale-[0.98]"
          >
            <ArrowLeft className="size-3.5" /> Kembali ke Campaign{" "}
            {data.activeCampaignName ? `(${data.activeCampaignName})` : "Aktif"}
          </Link>
          {data.isDm && (
            <Link
              href={`/campaigns/${data.activeCampaignId}?tab=story`}
              className="inline-flex items-center gap-1.5 rounded border border-gold/35 bg-obsidian px-2.5 py-1 text-[11px] font-medium text-gold-bright hover:bg-gold/15"
            >
              <BookOpen className="size-3" /> Panduan Cerita DM
            </Link>
          )}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-widest text-gold uppercase">
            {t.combat.eyebrow}
          </p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl truncate">
              {t.combat.title}
            </h1>
            <PageHelpTooltip
              pageKey="combat"
              role={data.isDm ? "dm" : "player"}
            />
          </div>
          <p className="text-sm text-ink-secondary">
            {data.activeCampaignName
              ? `${t.combat.subtitle} (${data.activeCampaignName})`
              : t.combat.noCampaignTitle}
          </p>
        </div>

        {/* Mobile Header Actions: 1 primary CTA + Dropdown (DM Only) */}
        {data.isDm && data.activeCampaignId && (
          <div className="flex items-center gap-2 sm:hidden">
            <Button
              size="sm"
              onClick={() => setBuilderOpen(true)}
              className="flex-1 bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Plus className="size-4" /> {t.combat.newEncounter}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="border-border bg-surface text-parchment"
                >
                  Alat DM <ChevronDown className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-56 border-border bg-popover text-parchment"
              >
                <DropdownMenuItem
                  onClick={openSkillCheckForParty}
                  className="gap-2 cursor-pointer text-gold-bright"
                >
                  <ShieldCheck className="size-4" /> Cek Skill Semua Party
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/monsters" className="gap-2">
                    <Skull className="size-4 text-gold" /> Bestiarium Monster
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {/* Desktop Header Actions with Beginner Tooltips (DM Only for Bestiary & Tools) */}
        {data.isDm && (
          <div className="hidden sm:flex flex-wrap items-center gap-2">
            <ActionTooltip
              title="Bestiarium Monster"
              content="Lihat daftar stat monster D&D (HP, AC, serangan, dan aksi spesial)."
            >
              <Button
                asChild
                size="sm"
                variant="outline"
                className="border-border bg-surface text-parchment"
              >
                <Link href="/monsters">
                  <Skull className="size-4 text-gold" /> Bestiarium Monster
                </Link>
              </Button>
            </ActionTooltip>
            {data.activeCampaignId && (
              <>
                <ActionTooltip
                  title="Izin Cek Skill Serentak"
                  content="Kirim permintaan lempar skill (mis. Perception / Stealth) ke HP semua pemain sekaligus."
                >
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={openSkillCheckForParty}
                    className="border-gold/40 bg-gold/10 text-gold-bright hover:bg-gold/20"
                  >
                    <ShieldCheck className="size-4" /> Cek Skill Semua Party
                  </Button>
                </ActionTooltip>
                <ActionTooltip
                  title="Duel 1v1 (PvP Sparring)"
                  content="Buat arena Duel 1v1 Non-Lethal antar 2 pemain party — Anti Friendly-Fire otomatis dibuka & pemenang diumumkan saat lawan 0 HP."
                >
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={data.partyCharacters.length < 2}
                    onClick={() => {
                      if (!duelP1Id && data.partyCharacters[0]) {
                        setDuelP1Id(data.partyCharacters[0].id);
                      }
                      if (
                        (!duelP2Id || duelP2Id === duelP1Id) &&
                        data.partyCharacters[1]
                      ) {
                        setDuelP2Id(data.partyCharacters[1].id);
                      }
                      setDuelOpen(true);
                    }}
                    className="border-amber-400/60 bg-amber-500/15 text-amber-200 font-semibold hover:bg-amber-500/25 disabled:opacity-45"
                  >
                    <Swords className="size-4" /> Duel 1v1
                  </Button>
                </ActionTooltip>
                <ActionTooltip
                  title="Susun Pertarungan Baru"
                  content="Pilih monster & hero party untuk membuat encounter baru dengan kalkulasi tingkat kesulitan otomatis."
                >
                  <Button
                    size="sm"
                    onClick={() => setBuilderOpen(true)}
                    className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                  >
                    <Plus className="size-4" /> {t.combat.newEncounter}
                  </Button>
                </ActionTooltip>
              </>
            )}
          </div>
        )}
      </div>

      {data.isDm && data.activeCampaignId && (
        <DmSkillCheckQueuePanel requests={data.skillCheckRequests} />
      )}

      {!data.activeCampaignId ? (
        <div className="panel-stone rounded-md p-10 text-center space-y-2">
          <Swords className="mx-auto size-8 text-gold" />
          <p className="text-sm text-ink-secondary">
            Buat atau gabung ke campaign terlebih dahulu untuk menjalankan pertarungan.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* DM Multi-Session Encounter Filter Bar (Auto-synced to Active Session!) */}
          {data.isDm && (sessionTabs.length > 1 || data.activeSessionNumber > 1) && (
            <div className="panel-stone rounded-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted mr-1">
                  <BookOpen className="size-3.5 shrink-0 text-gold" /> Filter Sesi:
                </span>
                {sessionTabs.map((tab) => {
                  const isSelectedTab = selectedSessionFilter === tab.sessionNumber;
                  const isActiveCampSession =
                    tab.sessionNumber === data.activeSessionNumber;
                  return (
                    <button
                      key={tab.sessionNumber}
                      type="button"
                      title={tab.title}
                      onClick={() => setSelectedSessionFilter(tab.sessionNumber)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors",
                        isSelectedTab
                          ? "border-gold bg-gold/20 text-gold-bright"
                          : "border-border bg-abyss/80 text-ink-secondary hover:border-gold/45 hover:text-parchment",
                      )}
                    >
                      <span>Sesi {tab.sessionNumber}</span>
                      <span className="font-mono text-[10px] opacity-80">
                        ({tab.count})
                      </span>
                      {isActiveCampSession && (
                        <span className="rounded bg-gold/25 px-1 py-0 text-[9px] font-bold text-gold-bright">
                          Aktif
                        </span>
                      )}
                      {tab.status === "completed" && !isActiveCampSession && (
                        <span className="text-[9.5px] text-emerald-300">✓</span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSelectedSessionFilter("all")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors",
                    selectedSessionFilter === "all"
                      ? "border-gold bg-gold/20 text-gold-bright"
                      : "border-border bg-abyss/80 text-ink-secondary hover:border-gold/45 hover:text-parchment",
                  )}
                >
                  Semua ({data.encounters.length})
                </button>
              </div>
              <span className="text-[11px] text-ink-muted">
                Encounter baru otomatis masuk ke{" "}
                <strong className="text-gold-bright">
                  Sesi{" "}
                  {selectedSessionFilter === "all"
                    ? data.activeSessionNumber
                    : selectedSessionFilter}
                </strong>
              </span>
            </div>
          )}

          {filteredEncounters.length === 0 ? (
            <div className="panel-stone rounded-md p-10 text-center space-y-3">
              <Swords className="mx-auto size-8 text-gold" />
              <h2 className="font-display text-lg font-semibold text-parchment">
                {data.isDm && typeof selectedSessionFilter === "number" && data.encounters.length > 0
                  ? `Belum Ada Encounter di Sesi ${selectedSessionFilter}`
                  : "Belum Ada Encounter Disiapkan"}
              </h2>
              <p className="mx-auto max-w-md text-sm text-ink-secondary">
                {data.isDm
                  ? typeof selectedSessionFilter === "number" && data.encounters.length > 0
                    ? `Sesi ${selectedSessionFilter} masih bersih & siap diisi encounter baru. Arsip encounter Sesi sebelumnya tetap tersimpan aman.`
                    : "Buat encounter pertamamu dengan menambahkan hero party dan monster SRD beserta kalkulasi XP otomatis."
                  : "Dungeon Master belum mengaktifkan pertarungan."}
              </p>
              {data.isDm && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    onClick={() => setBuilderOpen(true)}
                    className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                  >
                    <Plus className="size-4" />
                    {typeof selectedSessionFilter === "number"
                      ? `Buat Encounter Sesi ${selectedSessionFilter}`
                      : "Buka Penyusun Encounter"}
                  </Button>
                  {data.encounters.length > 0 && selectedSessionFilter !== "all" && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setSelectedSessionFilter("all")}
                      className="border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15"
                    >
                      Lihat Arsip ({data.encounters.length} Encounter)
                    </Button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Encounter Switcher Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {filteredEncounters.map((enc) => {
                    const encStatus =
                      liveEncounterPatches[enc.id]?.status ?? enc.status;
                    const isCompleted = encStatus === "completed";
                    const isLockedForPlayer = !data.isDm && isCompleted;
                    const isSelected = activeEncounter?.id === enc.id;
                    return (
                      <button
                        key={enc.id}
                        type="button"
                        disabled={isLockedForPlayer}
                        title={
                          isLockedForPlayer
                            ? "Encounter ini sudah selesai dan dikunci."
                            : undefined
                        }
                        onClick={() => {
                          if (isLockedForPlayer) return;
                          setSelectedEncId(enc.id);
                        }}
                        className={cn(
                          "inline-flex items-center gap-2 rounded border px-3 py-1.5 text-xs font-medium transition-colors",
                          isLockedForPlayer
                            ? "border-border/50 bg-abyss/50 text-ink-muted opacity-55 cursor-not-allowed"
                            : isSelected
                              ? "border-gold bg-gold/15 text-gold-bright"
                              : "border-border bg-obsidian text-ink-secondary hover:text-parchment",
                        )}
                      >
                        {data.isDm && selectedSessionFilter === "all" && (
                          <span className="rounded bg-abyss px-1 py-0 font-mono text-[9.5px] text-gold/90">
                            S{enc.session_number ?? 1}
                          </span>
                        )}
                        <span className={cn(isLockedForPlayer && "line-through")}>
                          {enc.name}
                        </span>
                        <span
                          className={cn(
                            "font-mono text-[10px] uppercase",
                            encStatus === "active"
                              ? "text-emerald-300 font-bold"
                              : encStatus === "prep"
                                ? "text-amber-300"
                                : "text-ink-muted",
                          )}
                        >
                          {encStatus === "prep"
                            ? "Formasi"
                            : encStatus === "active"
                              ? "Aktif"
                              : "✓ Selesai"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

          {/* Active Combat Control Bar */}
          {activeEncounter && (() => {
            const partyCombs = activeEncounter.combatants.filter(
              (c) => c.kind === "pc",
            );
            const hasDeployedParty = partyCombs.length > 0;
            const partyInitReadyCount = partyCombs.filter(
              (c) => c.initiative > 0,
            ).length;
            const partyInitTotalCount = Math.max(
              partyCombs.length,
              data.partyCharacters.length,
            );
            const startDisabledNoParty = !hasDeployedParty;
            const activeDmTab: "prep" | "active" =
              dmPhaseTabOverride &&
              dmPhaseTabOverride.encId === activeEncounter.id &&
              dmPhaseTabOverride.status === activeEncounter.status
                ? dmPhaseTabOverride.tab
                : activeEncounter.status === "active"
                  ? "active"
                  : "prep";

            return (
            <section className="panel-parchment-edge rounded-md p-4 sm:p-5 space-y-3.5">
              {/* Row 1: Encounter Title/Badges (Left) + Compact 📢 Tarik Pemain Button & Admin Overflow (Top-Right) */}
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-semibold text-parchment">
                      {activeEncounter.name}
                    </h2>
                    <Badge
                      className={cn(
                        "uppercase text-[10px]",
                        activeEncounter.status === "active"
                          ? "bg-emerald-rpg text-parchment"
                          : activeEncounter.status === "completed"
                            ? "bg-surface text-ink-muted"
                            : "bg-gold/20 text-gold-bright border border-gold/40",
                      )}
                    >
                      {activeEncounter.status === "prep"
                        ? "Fase Formasi"
                        : activeEncounter.status === "active"
                          ? "Aktif"
                          : "✓ Selesai"}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-gold/40 font-mono text-gold"
                    >
                      {t.combat.roundLabel} {activeEncounter.round_number}
                    </Badge>
                    {realtimeStatus === "live" && (
                      <Badge
                        variant="outline"
                        className="border-emerald-500/40 bg-emerald-500/10 text-[10px] text-emerald-300"
                      >
                        <span className="mr-1.5 inline-block size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        {t.combat.liveSync}
                      </Badge>
                    )}
                  </div>
                  {activeEncounter.description && (
                    <p className="text-xs text-ink-secondary">
                      {stripEncounterSystemTags(activeEncounter.description)}
                    </p>
                  )}
                </div>

                {/* Always-Visible Top-Right Quick Summon + Minimal Admin Overflow (DM Only) */}
                {data.isDm && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <ActionTooltip
                      title="Tarik Semua Pemain ke Battle Map"
                      content="1 klik mengirim panggilan cepat ke layar semua pemain agar langsung masuk ke Battle Map encounter ini."
                    >
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isPending}
                        onClick={handleSummonPlayersToBattleMap}
                        className="h-8 border-emerald-400/55 bg-emerald-950/35 px-2.5 text-emerald-200 hover:bg-emerald-rpg/30 font-semibold gap-1.5"
                      >
                        <Megaphone className="size-3.5 text-emerald-300" />
                        <span className="hidden sm:inline">
                          Tarik Semua Pemain ke Battle Map
                        </span>
                        <span className="sm:hidden">Tarik Pemain</span>
                      </Button>
                    </ActionTooltip>

                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="outline"
                          aria-label="Lainnya (Duplikat / Hapus Encounter)"
                          className="size-8 shrink-0 border-border bg-obsidian text-ink-secondary hover:border-gold/40 hover:text-parchment"
                        >
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="w-56 border-gold/40 bg-popover text-parchment"
                      >
                        <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-ink-muted">
                          Kelola Encounter
                        </DropdownMenuLabel>
                        {activeEncounter.status === "active" && (
                          <>
                            <DropdownMenuItem
                              disabled={isPending}
                              onClick={() => handleStepTurn("next_round")}
                              className="gap-2 cursor-pointer"
                            >
                              <RotateCw className="size-4 text-gold" />
                              <span>Lompat ke Ronde Berikut</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={isPending}
                              onClick={() => handleStatusToggle("completed")}
                              className="gap-2 cursor-pointer text-ink-secondary"
                            >
                              <Square className="size-4" />
                              <span>Akhiri Tanpa Bagi Hadiah</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                          </>
                        )}
                        <DropdownMenuItem
                          disabled={isPending}
                          onClick={handleDuplicateEncounter}
                          className="gap-2 cursor-pointer"
                        >
                          <CopyPlus className="size-4 text-gold" />
                          <span>Duplikat Encounter</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          disabled={isPending}
                          onClick={async () => {
                            const ok = await codexConfirm({
                              title: `Hapus Encounter "${activeEncounter.name}"?`,
                              message: "Encounter beserta seluruh peserta di dalamnya akan dihapus permanen.",
                              confirmLabel: "Hapus Permanen",
                              variant: "danger",
                            });
                            if (!ok) {
                              return;
                            }
                            startTransition(async () => {
                              await deleteEncounterAction(activeEncounter.id);
                              scheduleGlobalRouterRefresh(() => router.refresh());
                            });
                          }}
                          className="gap-2 cursor-pointer text-crimson-soft focus:text-crimson-soft"
                        >
                          <Trash2 className="size-4" />
                          <span>Hapus Encounter</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                )}
              </div>

              {/* Row 2: Sticky 2-Tab DM Phase & Turn Control Bar (Fase Formasi | Fase Pertarungan) */}
              {data.isDm && (
                <div
                  style={{ top: "calc(3.5rem + env(safe-area-inset-top, 0px))" }}
                  className="sticky z-20 -mx-2 space-y-2.5 rounded-md border border-gold/30 bg-[#0d1017]/95 px-2.5 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.65)] sm:-mx-3 sm:px-3"
                >
                  {/* 2 Clear Phase Tabs */}
                  <div className="grid grid-cols-2 gap-1 rounded-md border border-border/80 bg-abyss/90 p-1 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setDmPhaseTabOverride({
                          encId: activeEncounter.id,
                          status: activeEncounter.status,
                          tab: "prep",
                        })
                      }
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 font-semibold transition-colors",
                        activeDmTab === "prep"
                          ? "bg-gold text-abyss shadow-sm"
                          : "text-ink-secondary hover:text-parchment",
                      )}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Shield className="size-3.5 shrink-0" /> Fase Formasi
                      </span>
                      {activeEncounter.status === "prep" && (
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            activeDmTab === "prep" ? "bg-abyss" : "bg-amber-400 animate-pulse",
                          )}
                        />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDmPhaseTabOverride({
                          encId: activeEncounter.id,
                          status: activeEncounter.status,
                          tab: "active",
                        })
                      }
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 font-semibold transition-colors",
                        activeDmTab === "active"
                          ? "bg-emerald-rpg text-parchment shadow-sm"
                          : "text-ink-secondary hover:text-parchment",
                      )}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Swords className="size-3.5 shrink-0" /> Fase Pertarungan
                      </span>
                      {activeEncounter.status === "active" && (
                        <span className="size-1.5 rounded-full bg-emerald-200 animate-pulse" />
                      )}
                    </button>
                  </div>

                  {/* Tab 1 Content: 🛡️ Fase Formasi (Strict Prep Flow 1 -> 2 -> 3 -> 4) */}
                  {activeDmTab === "prep" ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {/* 1. Deploy Party */}
                      <ActionTooltip
                        title="1. Deploy Party ke Battle Map"
                        content="Masukkan semua karakter pemain (PC) ke Battle Map lengkap dengan avatar, HP, AC, & posisi awal."
                      >
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={handleAddPartyToEncounter}
                          className={cn(
                            "font-semibold",
                            !hasDeployedParty
                              ? "border-gold bg-gold/15 text-gold-bright hover:bg-gold hover:text-abyss ring-1 ring-gold/50"
                              : "border-emerald-rpg/55 bg-emerald-950/30 text-emerald-soft hover:bg-emerald-rpg/25",
                          )}
                        >
                          <Users className="size-3.5" /> Deploy Party
                        </Button>
                      </ActionTooltip>

                      {/* 2. Buka / Sembunyikan Map ke Pemain */}
                      <ActionTooltip
                        title="2. Buka / Sembunyikan Map ke Pemain"
                        content="Buka akses Battle Map ke pemain agar mereka dapat menggeser token awalnya di Fase Formasi, atau sembunyikan untuk anti-spoiler."
                      >
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() =>
                            handleToggleEncounterVisibility(
                              !activeEncounter.is_visible_to_players,
                            )
                          }
                          className={cn(
                            "font-medium",
                            activeEncounter.is_visible_to_players
                              ? "border-sky-400/55 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25"
                              : "border-border bg-surface text-parchment hover:border-gold/45",
                          )}
                        >
                          {activeEncounter.is_visible_to_players ? (
                            <>
                              <EyeOff className="size-3.5 text-sky-300" /> Sembunyikan Map
                            </>
                          ) : (
                            <>
                              <Eye className="size-3.5 text-gold" /> Buka Map ke Pemain
                            </>
                          )}
                        </Button>
                      </ActionTooltip>

                      {/* 3. Minta Roll Init Pemain + Roll Init Musuh + Progres X/Y Pemain Siap */}
                      <ActionTooltip
                        title="3. Minta Roll Initiative Pemain"
                        content="Kirim pop-up lempar 1d20 + DEX ke HP semua pemain. Hasilnya otomatis mengisi & mengurutkan giliran!"
                      >
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={handleRequestPartyInitiative}
                          className="border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 font-semibold"
                        >
                          <Dices className="size-3.5" /> Minta Roll Init Pemain
                        </Button>
                      </ActionTooltip>

                      <ActionTooltip
                        title="Roll Init Musuh"
                        content="Lempar ulang 1d20 inisiatif untuk semua monster agar urutan giliran otomatis diurutkan."
                      >
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={handleRerollMonsters}
                          className="border-border bg-surface text-parchment"
                        >
                          <Dices className="size-3.5 text-gold" /> Roll Init Musuh
                        </Button>
                      </ActionTooltip>

                      <Badge
                        variant="outline"
                        className={cn(
                          "font-mono text-[11px] px-2.5 py-1",
                          partyInitTotalCount > 0 &&
                            partyInitReadyCount >= partyInitTotalCount
                            ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200"
                            : "border-amber-400/50 bg-amber-500/10 text-amber-200",
                        )}
                      >
                        <GlossaryTerm
                          term="initiative"
                          title="Progres Initiative Party (Fase Formasi)"
                          description={`Menunjukkan ${partyInitReadyCount} dari ${partyInitTotalCount} pemain party sudah melempar Initiative untuk menentukan urutan giliran Ronde 1. Nilai otomatis ter-update real-time saat pemain melempar dadu.`}
                          rule="1d20 + DEX Mod · Urutan tertinggi jalan duluan"
                          className="inline-flex items-center gap-1"
                        >
                          <Dices className="size-3.5 shrink-0" /> Init: {partyInitReadyCount}/{partyInitTotalCount} Siap
                        </GlossaryTerm>
                      </Badge>

                      {/* 4. Mulai Pertarungan (Requires Deploy Party; auto-switches to ⚔️ Fase Pertarungan!) */}
                      <ActionTooltip
                        title={
                          startDisabledNoParty
                            ? "Deploy Party Dulu"
                            : "4. Mulai Pertarungan"
                        }
                        content={
                          startDisabledNoParty
                            ? "Deploy Party dulu sebelum mulai agar minimal 1 token party ada di peta."
                            : "Aktifkan Ronde 1 dan langsung pindah ke Tab Fase Pertarungan."
                        }
                      >
                        <span
                          className="inline-flex sm:ml-auto"
                          title={
                            startDisabledNoParty
                              ? "Deploy Party dulu sebelum mulai"
                              : undefined
                          }
                        >
                          <Button
                            size="sm"
                            disabled={
                              isPending ||
                              startDisabledNoParty ||
                              activeEncounter.status === "active"
                            }
                            onClick={() => {
                              setDmPhaseTabOverride({
                                encId: activeEncounter.id,
                                status: "active",
                                tab: "active",
                              });
                              handleStatusToggle("active");
                            }}
                            className="bg-emerald-rpg text-parchment font-bold hover:bg-emerald-rpg/90 disabled:opacity-50"
                          >
                            {startDisabledNoParty ? (
                              <Lock className="size-3.5" />
                            ) : (
                              <Play className="size-3.5" />
                            )}
                            {activeEncounter.status === "active"
                              ? "Pertarungan Aktif"
                              : "Mulai Pertarungan"}
                          </Button>
                        </span>
                      </ActionTooltip>
                    </div>
                  ) : (
                    /* Tab 2 Content: ⚔️ Fase Pertarungan */
                    <div className="flex flex-wrap items-center gap-2">
                      <ActionTooltip content="Mundur satu giliran jika sebelumnya terlewat">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => handleStepTurn("prev")}
                          className="border-border bg-surface text-parchment"
                        >
                          <ChevronLeft className="size-4" /> Sebelum
                        </Button>
                      </ActionTooltip>

                      <ActionTooltip
                        title="Lanjut Giliran Berikut"
                        content="Pindahkan sorotan giliran aktif ke peserta berikutnya (otomatis reset Aksi & Gerak)."
                      >
                        <Button
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleStepTurn("next")}
                          className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                        >
                          Giliran Berikut <ChevronRight className="size-4" />
                        </Button>
                      </ActionTooltip>

                      <ActionTooltip content="Tambahkan monster, NPC, atau bala bantuan baru di tengah pertarungan">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setAddCombOpen(true)}
                          className="border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
                        >
                          <UserPlus className="size-3.5" /> Tambah Monster
                        </Button>
                      </ActionTooltip>

                      <label className="inline-flex items-center gap-1.5 rounded-md border border-border bg-abyss px-2.5 py-1.5 text-[11px] font-medium text-parchment cursor-pointer">
                        <ShieldCheck className="size-3.5 text-gold" />
                        <span>Wajib Izin Serang DM</span>
                        <Switch
                          checked={requireDmApproval}
                          onCheckedChange={handleToggleRequireDmApproval}
                        />
                      </label>

                      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-border bg-abyss px-2.5 py-1 text-[11px] text-parchment">
                        <label className="inline-flex items-center gap-1.5 font-medium cursor-pointer">
                          <Clock className="size-3.5 shrink-0 text-gold" />
                          <span>Timer</span>
                          <Switch
                            checked={turnTimerEnabled}
                            onCheckedChange={(checked) =>
                              handleUpdateTurnTimerConfig({
                                enabled: checked,
                                durationSeconds: turnTimerDurationSeconds,
                              })
                            }
                          />
                        </label>
                        {turnTimerEnabled && (
                          <>
                            <span className="h-3.5 w-px bg-border/80" />
                            <div className="inline-flex items-center gap-1">
                              {[15, 30, 60, 90].map((presetSec) => (
                                <button
                                  key={presetSec}
                                  type="button"
                                  disabled={isPending}
                                  onClick={() =>
                                    handleUpdateTurnTimerConfig({
                                      enabled: true,
                                      durationSeconds: presetSec,
                                    })
                                  }
                                  className={cn(
                                    "rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors",
                                    turnTimerDurationSeconds === presetSec
                                      ? "bg-gold text-abyss"
                                      : "bg-surface text-ink-muted hover:text-parchment border border-border/70",
                                  )}
                                >
                                  {presetSec}s
                                </button>
                              ))}
                            </div>
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const parsed = Number.parseInt(
                                  customTimerInput,
                                  10,
                                );
                                if (!Number.isFinite(parsed)) return;
                                handleUpdateTurnTimerConfig({
                                  enabled: true,
                                  durationSeconds: parsed,
                                });
                              }}
                              className="inline-flex items-center gap-1"
                            >
                              <Input
                                type="number"
                                min={5}
                                max={600}
                                value={customTimerInput}
                                onChange={(e) =>
                                  setCustomTimerInput(e.target.value)
                                }
                                aria-label="Durasi timer giliran (detik)"
                                className="h-6 w-14 border-border bg-surface px-1.5 font-mono text-[10px] text-parchment"
                              />
                              <Button
                                type="submit"
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                className="h-6 px-1.5 text-[10px] border-gold/40 bg-gold/10 text-gold-bright hover:bg-gold/20"
                              >
                                Set
                              </Button>
                            </form>
                            <ActionTooltip content="Reset ulang hitung mundur timer giliran aktif sekarang">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={handleResetTurnTimer}
                                className="h-6 px-2 text-[10px] border-sky-500/40 bg-sky-950/50 text-sky-200 hover:bg-sky-900/60"
                              >
                                <RefreshCw className="size-3 shrink-0" /> Reset
                              </Button>
                            </ActionTooltip>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                        <ActionTooltip
                          title="Selesaikan & Bagi Hadiah"
                          content="Akhiri pertarungan dan bagikan XP, Koin, serta Loot Boss langsung ke Character Sheet party."
                        >
                          <Button
                            size="sm"
                            onClick={() => setRewardsDialogOpen(true)}
                            className={cn(
                              "font-semibold shadow-sm",
                              allMonstersDefeated
                                ? "bg-gradient-to-r from-gold via-amber-400 to-gold-bright text-abyss ring-2 ring-gold/60 animate-pulse"
                                : "border border-gold/50 bg-gold/15 text-gold-bright hover:bg-gold hover:text-abyss",
                            )}
                          >
                            <Trophy className="size-3.5" /> Selesaikan &amp; Bagi Hadiah
                          </Button>
                        </ActionTooltip>

                        {(() => {
                          const pcs = activeEncounter.combatants.filter(
                            (c) => c.kind === "pc",
                          );
                          const allPartyDowned =
                            pcs.length > 0 &&
                            pcs.every((c) => c.hp_current <= 0);
                          return (
                            <ActionTooltip
                              title="Akhiri sebagai Kekalahan (Game Over)"
                              content="Akhiri pertarungan sebagai TPK / Party Gugur tanpa membagikan XP atau loot."
                            >
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() => void handleTriggerGameOver()}
                                className={cn(
                                  "font-semibold",
                                  allPartyDowned
                                    ? "border-crimson-soft bg-crimson-rpg text-parchment ring-2 ring-crimson-soft/75 animate-pulse hover:bg-crimson-rpg/90"
                                    : "border-crimson-rpg/55 bg-crimson-rpg/15 text-crimson-soft hover:bg-crimson-rpg hover:text-parchment",
                                )}
                              >
                                <Skull className="size-3.5" /> Game Over
                              </Button>
                            </ActionTooltip>
                          );
                        })()}

                        <ActionTooltip
                          title="Reset Encounter"
                          content="Kembalikan encounter ke Fase Formasi (Ronde 1), pulihkan penuh HP monster, dan bersihkan initiative & kondisi."
                        >
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={handleResetEncounter}
                            className="border-amber-400/50 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                          >
                            <RotateCcw className="size-3.5" /> Reset Encounter
                          </Button>
                        </ActionTooltip>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Victory Banner when all monsters are defeated (DM Only) */}
              {data.isDm &&
                allMonstersDefeated &&
                activeEncounter.status !== "completed" && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border-2 border-gold/75 bg-gradient-to-r from-[#2c2210] via-[#1c1a15] to-[#112018] px-4 py-3 shadow-lg">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Trophy className="size-5 shrink-0 text-gold-bright" />
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-gold-bright">
                          Semua Monster Telah Dikalahkan!
                        </p>
                        <p className="text-xs text-ink-secondary">
                          Bagikan XP, koin (GP/SP/CP), dan item loot langsung ke party sekarang.
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setRewardsDialogOpen(true)}
                      className="bg-gold text-abyss font-bold hover:bg-gold-bright shrink-0"
                    >
                      <Trophy className="size-4" /> Selesaikan &amp; Bagi Hadiah
                    </Button>
                  </div>
                )}

              {/* Mobile-Friendly Attack Outcome Banner */}
              {lastAttackResult && (
                <div
                  className={cn(
                    "relative rounded-md border-2 p-3.5 sm:p-4 shadow-lg",
                    lastAttackResult.resolution.outcome === "critical_hit"
                      ? "border-gold bg-gradient-to-r from-gold/25 via-amber-950/60 to-obsidian"
                      : lastAttackResult.resolution.outcome === "hit"
                        ? "border-emerald-rpg/70 bg-gradient-to-r from-emerald-950/60 via-obsidian to-obsidian"
                        : lastAttackResult.resolution.outcome === "critical_miss"
                          ? "border-crimson-soft bg-gradient-to-r from-crimson-rpg/30 via-obsidian to-obsidian"
                          : "border-sky-500/50 bg-gradient-to-r from-sky-950/50 via-obsidian to-obsidian",
                  )}
                >
                  <button
                    type="button"
                    aria-label="Tutup hasil serangan"
                    onClick={() => setLastAttackResult(null)}
                    className="absolute top-2.5 right-2.5 rounded p-1 text-ink-muted hover:bg-surface hover:text-parchment"
                  >
                    <X className="size-4" />
                  </button>
                  <div className="flex flex-col gap-2 pr-7 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          className={cn(
                            "font-mono text-xs font-bold uppercase tracking-wider",
                            lastAttackResult.resolution.outcome === "critical_hit"
                              ? "bg-gold text-abyss"
                              : lastAttackResult.resolution.outcome === "hit"
                                ? "bg-emerald-rpg text-parchment"
                                : lastAttackResult.resolution.outcome === "critical_miss"
                                  ? "bg-crimson-rpg text-parchment"
                                  : "bg-sky-700 text-parchment",
                          )}
                        >
                          {lastAttackResult.resolution.outcome === "critical_hit"
                            ? "CRITICAL HIT (2× DADU)"
                            : lastAttackResult.resolution.outcome === "hit"
                              ? "HIT"
                              : lastAttackResult.resolution.outcome === "critical_miss"
                                ? "CRITICAL MISS"
                                : "MISS / DIHINDARI"}
                        </Badge>
                        <span className="text-sm font-semibold text-parchment">
                          {lastAttackResult.attackerName}
                          {lastAttackResult.weaponName
                            ? ` (${lastAttackResult.weaponName})`
                            : ""}{" "}
                          → {lastAttackResult.targetName}
                        </span>
                      </div>
                      <p className="font-mono text-xs text-ink-secondary">
                        Lemparan d20:{" "}
                        <span className="font-bold text-gold-bright">
                          [{lastAttackResult.resolution.d20Rolls.join(", ")}]
                        </span>{" "}
                        → {lastAttackResult.resolution.naturalD20}{" "}
                        {lastAttackResult.resolution.attackBonus >= 0 ? "+" : ""}
                        {lastAttackResult.resolution.attackBonus} ={" "}
                        <span className="font-bold text-parchment">
                          {lastAttackResult.resolution.attackTotal}
                        </span>{" "}
                        vs AC {lastAttackResult.resolution.targetAc}
                      </p>
                      {lastAttackResult.resolution.isHit && (
                        <p className="font-mono text-xs text-emerald-soft">
                          Damage ({lastAttackResult.resolution.damageFormula}):{" "}
                          {lastAttackResult.resolution.damageBreakdown} ·{" "}
                          {data.isDm ||
                          activeEncounter.combatants.find(
                            (c) => c.name === lastAttackResult.targetName,
                          )?.kind !== "monster" ? (
                            <>
                              HP {lastAttackResult.targetName}:{" "}
                              {lastAttackResult.targetHpBefore} →{" "}
                              <span className="font-bold text-parchment">
                                {lastAttackResult.targetHpAfter}/
                                {lastAttackResult.targetHpMax}
                              </span>
                            </>
                          ) : (
                            <>
                              Kondisi {lastAttackResult.targetName}:{" "}
                              <span className="font-bold text-parchment">
                                {
                                  formatEnemyHealthForPlayer(
                                    lastAttackResult.targetHpAfter,
                                    lastAttackResult.targetHpMax,
                                  ).label
                                }
                              </span>
                            </>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Live Synced Combat Attack Feed */}
              {activeEncounterLogs.length > 0 && (
                <div className="rounded border border-border bg-abyss/70 px-3 py-2 space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">
                    Log Serangan Terkini (Sinkron Live)
                  </p>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto overscroll-contain pr-1">
                    {activeEncounterLogs.map((entry) => (
                      <p
                        key={entry.id}
                        className="font-mono text-[11px] leading-relaxed text-ink-secondary whitespace-normal break-words"
                      >
                        • {entry.summary}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* DM Quick Monster Saving Throw Panel (when a Spell Save is cast) */}
              {data.isDm &&
                pendingSpellSave &&
                pendingSpellSave.encounterId === activeEncounter.id && (
                  <div className="rounded-lg border border-amber-400/60 bg-gradient-to-r from-[#2c1a0e] via-obsidian to-[#191524] p-3 text-xs space-y-2 shadow-lg">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-amber-300">
                          <Flame className="size-4 shrink-0 text-amber-400" /> Saving Throw Spell: {pendingSpellSave.spellName} (DC{" "}
                          {pendingSpellSave.spellSaveDc} ·{" "}
                          {pendingSpellSave.saveAbility.toUpperCase()})
                        </p>
                        <p className="text-[11px] text-ink-secondary">
                          Dirapal oleh {pendingSpellSave.casterName}
                          {pendingSpellSave.baseDamage > 0
                            ? ` · Damage: ${pendingSpellSave.baseDamage} HP${pendingSpellSave.halfOnSave ? " (Save = ½)" : ""}`
                            : ""}
                          {pendingSpellSave.appliesCondition
                            ? ` · Efek gagal: ${pendingSpellSave.appliesCondition}`
                            : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingSpellSave(null)}
                        className="rounded p-1 text-ink-muted hover:bg-surface hover:text-parchment"
                        aria-label="Tutup panel Saving Throw"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeEncounter.combatants
                        .filter((c) => c.kind === "monster" && c.hp_current > 0)
                        .map((mon) => (
                          <Button
                            key={mon.id}
                            type="button"
                            size="xs"
                            disabled={isPending}
                            onClick={() => handleRollMonsterSave(mon.id)}
                            className={cn(
                              "font-semibold",
                              pendingSpellSave.suggestedTargetId === mon.id
                                ? "bg-amber-400 text-abyss hover:bg-amber-300"
                                : "border border-amber-400/50 bg-obsidian text-amber-200 hover:bg-amber-500/20",
                            )}
                          >
                            <Dices className="size-3.5 shrink-0" /> Roll Save: {mon.name}
                          </Button>
                        ))}
                    </div>
                  </div>
                )}

              {/* Interactive Visual Battle Map (Fixed 16×9 Grid + Chess Movement & Attack Range Highlights + Edge-to-Edge Fullscreen v2) */}
              <BattleMapPanel
                key={activeEncounter.id}
                encounter={activeEncounter}
                campaignWorldMapPath={data.activeCampaignWorldMapPath}
                userId={data.userId}
                isDm={data.isDm}
                isPending={isPending}
                partyCharMap={partyCharMap}
                ownedCharSet={ownedCharSet}
                monsterSlugMap={monsterSlugMap}
                onMoveToken={handleMoveToken}
                onUpdateMap={handleUpdateBattleMap}
                onEditCombatant={openEditCombatantDialog}
                onDuplicateCombatant={handleDuplicateCombatant}
                onDeleteCombatant={(comb) => {
                  handleRemoveCombatantOptimistic(comb.id);
                }}
                onOpenAddCombatant={() => setAddCombOpen(true)}
                onQuickAttack={openAttackDialog}
                onQuickSpell={openSpellDialog}
                onDirectAttackTarget={handleDirectAttackFromMap}
                onDirectCastSpell={({ caster, spellId, targetId }) =>
                  executeCombatSpell({ caster, spellId, targetId })
                }
                onStartCombat={() => handleStatusToggle("active")}
                onToggleVisibility={handleToggleEncounterVisibility}
                onRequestPartyInitiative={handleRequestPartyInitiative}
                onBasicAction={handleBasicAction}
                onActivateClassFeature={handleActivateClassFeature}
                onRollDeathSave={handleRollDeathSave}
                pendingConcentrationChecks={pendingConcentrationChecks}
                onRollConcentrationCheck={handleRollConcentrationCheck}
                onCastShieldReaction={handleCastShieldReaction}
                pendingShieldPrompt={
                  pendingShieldPrompt &&
                  pendingShieldPrompt.encounterId === activeEncounter.id
                    ? {
                        targetCombatantId: pendingShieldPrompt.targetCombatantId,
                        attackerName: pendingShieldPrompt.attackerName,
                        attackTotal: pendingShieldPrompt.attackTotal,
                        targetAc: pendingShieldPrompt.targetAc,
                      }
                    : null
                }
                onDismissShieldPrompt={() => setPendingShieldPrompt(null)}
                onUseConsumable={handleUseConsumable}
                requireDmApproval={requireDmApproval}
                conditionOrigins={conditionOrigins}
                pendingOpportunityAttack={
                  playerOpportunityAttack &&
                  playerOpportunityAttack.encounterId === activeEncounter.id
                    ? {
                        moverId: playerOpportunityAttack.moverId,
                        moverName: playerOpportunityAttack.moverName,
                        reactorCombatantId:
                          playerOpportunityAttack.reactorCombatantId,
                      }
                    : null
                }
                onExecuteOpportunityAttack={handleExecuteOpportunityAttack}
                onDismissOpportunityAttack={() =>
                  setPlayerOpportunityAttack(null)
                }
                onEndTurn={() => handleStepTurn("next")}
                onSoftRefresh={() => router.refresh()}
                canUndoTurn={turnHistory.past.length > 0}
                canRedoTurn={turnHistory.future.length > 0}
                onUndoTurn={handleFullTurnUndo}
                onRedoTurn={handleFullTurnRedo}
                activeRangeOverlay={activeRangeOverlay}
                turnChangeNonce={turnChangeNonce}
                turnTimerEnabled={turnTimerEnabled}
                turnTimerDurationSeconds={turnTimerDurationSeconds}
                onResetTurnTimer={handleResetTurnTimer}
                monsters={data.monsters}
                onDmMonsterWeaponAttack={handleDmMonsterWeaponAttack}
                onDmMonsterCastSpell={handleDmMonsterCastSpell}
              />

              {/* Initiative Order Combatant List */}
              {activeEncounter.combatants.length === 0 ? (
                <p className="rounded border border-dashed border-border py-8 text-center text-xs text-ink-muted">
                  Belum ada peserta di dalam encounter ini.
                </p>
              ) : (
                <div className="space-y-3">
                  {activeEncounter.combatants.map((comb, idx) => {
                    const isTurn =
                      activeEncounter.status === "active" &&
                      (activeEncounter.activeTurnCombatantId
                        ? comb.id === activeEncounter.activeTurnCombatantId
                        : idx ===
                          Math.min(
                            activeEncounter.active_turn_index,
                            activeEncounter.combatants.length - 1,
                          ));
                    const hpPct = Math.max(
                      0,
                      Math.min(
                        100,
                        Math.round((comb.hp_current / comb.hp_max) * 100),
                      ),
                    );
                    const pc = comb.character_id
                      ? partyCharMap.get(comb.character_id)
                      : null;
                    const monsterSlug = comb.monster_id
                      ? monsterSlugMap.get(comb.monster_id)
                      : null;
                    const combatantVisual = resolveCombatantVisual({
                      customTokenImage: comb.token_image,
                      slug: monsterSlug,
                      name: comb.name,
                      kind: comb.kind,
                    });
                    const canAttackThisTurn =
                      isTurn &&
                      activeEncounter.combatants.length > 1 &&
                      (data.isDm ||
                        (!comb.action_used &&
                          comb.character_id !== null &&
                          ownedCharSet.has(comb.character_id)));
                    const isExpanded = expandedCombatantIds.has(comb.id);

                    return (
                      <article
                        key={comb.id}
                        className={cn(
                          "rounded-md border-2 p-3 sm:p-3.5 transition-all space-y-2.5",
                          isTurn
                            ? "border-gold bg-gradient-to-r from-[#231f16] via-[#171a21] to-[#14171b] shadow-[0_0_24px_-10px_rgba(198,167,107,0.55)]"
                            : "border-border bg-abyss/75",
                          comb.hp_current === 0 && "opacity-75",
                        )}
                      >
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                          {/* Left: Initiative + Avatar + Compact Identity & HP Bar */}
                          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                            <div className="flex flex-col items-center shrink-0">
                              <GlossaryTerm
                                term="initiative"
                                className="text-[9px] uppercase text-ink-muted"
                              >
                                Init
                              </GlossaryTerm>
                              {data.isDm ? (
                                <Input
                                  type="number"
                                  defaultValue={comb.initiative}
                                  onBlur={(e) => {
                                    const val = Number(e.target.value);
                                    if (!Number.isNaN(val) && val !== comb.initiative) {
                                      patchCombatantOptimistic(comb.id, {
                                        initiative: Math.trunc(val),
                                      });
                                    }
                                  }}
                                  className="h-8 w-12 sm:h-9 sm:w-14 bg-obsidian border-gold/40 px-1 text-center font-mono text-sm sm:text-base font-bold text-gold-bright"
                                />
                              ) : (
                                <span className="flex h-8 w-11 sm:h-9 sm:w-12 items-center justify-center rounded border border-gold/40 bg-obsidian font-mono text-sm sm:text-base font-bold text-gold-bright">
                                  {comb.initiative}
                                </span>
                              )}
                            </div>

                            {pc ? (
                              <CharacterAvatar
                                config={pc.appearance_config}
                                portraitUrl={pc.portrait_path}
                                speciesSlug={pc.species_slug}
                                classSlug={pc.class_slug}
                                name={pc.name}
                                size="sm"
                              />
                            ) : (
                              <div
                                className={cn(
                                  "flex size-10 sm:size-11 shrink-0 items-center justify-center overflow-hidden rounded-md border",
                                  combatantVisual.isPixelSprite ? "p-1" : "p-0",
                                  combatantVisual.isBoss
                                    ? "border-amber-400/80 bg-crimson-rpg/25 ring-1 ring-gold/40"
                                    : comb.kind === "monster"
                                      ? "border-crimson-rpg/60 bg-crimson-rpg/15"
                                      : "border-gold/40 bg-obsidian",
                                )}
                              >
                                {(() => {
                                  const rowFallback =
                                    comb.kind === "pc" || comb.kind === "npc" ? (
                                      <span className="font-display text-xs font-bold tracking-wider text-gold-bright">
                                        {comb.name
                                          .trim()
                                          .split(/\s+/)
                                          .slice(0, 2)
                                          .map((w) => w[0]?.toUpperCase() ?? "")
                                          .join("") || "P"}
                                      </span>
                                    ) : (
                                      <Skull className="size-5 text-crimson-soft" />
                                    );
                                  return combatantVisual.src ? (
                                    <SafePortraitImage
                                      src={combatantVisual.src}
                                      alt={comb.name}
                                      className={cn(
                                        "size-full",
                                        combatantVisual.isPixelSprite
                                          ? "object-contain [image-rendering:pixelated]"
                                          : "object-cover",
                                      )}
                                      fallback={rowFallback}
                                    />
                                  ) : (
                                    rowFallback
                                  );
                                })()}
                              </div>
                            )}

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-display text-sm sm:text-base font-semibold text-parchment truncate">
                                  {comb.name}
                                </span>
                                {isTurn && (
                                  <Badge className="bg-gold text-abyss font-bold text-[10px] uppercase">
                                    GILIRAN AKTIF
                                  </Badge>
                                )}
                                <GlossaryTerm
                                  term="ac"
                                  className="inline-flex items-center gap-1 font-mono text-xs text-gold"
                                >
                                  <Shield className="size-3" /> AC {comb.armor_class}
                                </GlossaryTerm>
                                {comb.is_concentrating && (
                                  <GlossaryTerm
                                    term="concentration"
                                    className="no-underline"
                                  >
                                    <Badge className="bg-[#2755c4]/30 border border-[#56a0ff]/50 text-[#89c4ff] text-[10px]">
                                      <Sparkles className="mr-1 size-2.5" /> Kons.
                                    </Badge>
                                  </GlossaryTerm>
                                )}
                                {comb.conditions.map((cond) => (
                                  <CombatConditionBadge
                                    key={cond}
                                    condition={cond}
                                    combatantNotes={comb.notes}
                                    origin={
                                      conditionOrigins[
                                        `${comb.id}:${cond.trim().toLowerCase()}`
                                      ]
                                    }
                                  />
                                ))}
                              </div>

                              {/* Amber-gold JRPG HP bar */}
                              <div className="flex items-center gap-2 max-w-xs">
                                <div className="h-2.5 flex-1 overflow-hidden rounded-xs bg-[#1e2430]">
                                  <div
                                    className={cn(
                                      "h-full transition-all",
                                      hpPct > 35
                                        ? "bg-gradient-to-r from-[#d4821a] to-[#f4c64f]"
                                        : "bg-gradient-to-r from-[#9e2b2b] to-[#df5656]",
                                    )}
                                    style={{ width: `${hpPct}%` }}
                                  />
                                </div>
                                <span className="font-mono text-xs text-parchment shrink-0">
                                  <Heart className="inline size-3 text-emerald-soft mr-0.5" />
                                  {!data.isDm && comb.kind === "monster" ? (
                                    <span className="text-gold-bright">
                                      {
                                        formatEnemyHealthForPlayer(
                                          comb.hp_current,
                                          comb.hp_max,
                                        ).label
                                      }
                                    </span>
                                  ) : (
                                    <>
                                      {comb.hp_current}/{comb.hp_max}
                                      {comb.hp_temp > 0 ? ` (+${comb.hp_temp})` : ""}
                                    </>
                                  )}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Right: Active-Turn Attack & Spell Buttons + Compact Expand Toggle */}
                          <div className="flex items-center justify-end gap-1.5 shrink-0">
                            {canAttackThisTurn && (
                              <ActionTooltip
                                title="Serang Target Otomatis"
                                content="Pilih musuh & dadu serangan — sistem otomatis menghitung 1d20 + Bonus vs AC (termasuk efek kondisi Advantage/Disadvantage & Auto-Crit vs Paralyzed!)."
                              >
                                <Button
                                  type="button"
                                  size="xs"
                                  disabled={isPending}
                                  onClick={() => openAttackDialog(comb)}
                                  className="bg-gold text-abyss font-bold hover:bg-gold-bright shadow-sm"
                                >
                                  <Crosshair className="size-3.5" /> Serang
                                </Button>
                              </ActionTooltip>
                            )}
                            {pc &&
                              pc.spells.length > 0 &&
                              (data.isDm ||
                                (comb.character_id !== null &&
                                  ownedCharSet.has(comb.character_id) &&
                                  (isTurn || activeEncounter.status === "prep"))) && (
                                <Button
                                  type="button"
                                  size="xs"
                                  disabled={isPending}
                                  onClick={() => openSpellDialog(comb)}
                                  className="border border-sky-400/60 bg-sky-500/20 text-sky-100 hover:bg-sky-500/35 font-semibold"
                                >
                                  <Sparkles className="size-3.5" /> Spell
                                </Button>
                              )}
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => toggleCombatantExpanded(comb.id)}
                              aria-expanded={isExpanded}
                              className="border-border bg-surface text-ink-secondary hover:border-gold/40 hover:text-parchment"
                            >
                              <span>{data.isDm ? "Kontrol" : "Aksi"}</span>
                              <ChevronDown
                                className={cn(
                                  "size-3.5 transition-transform",
                                  isExpanded && "rotate-180",
                                )}
                              />
                            </Button>
                          </div>
                        </div>

                        {/* Progressive Disclosure: Folded Advanced Controls & Action Economy */}
                        {isExpanded && (
                          <div className="space-y-2.5 border-t border-border/60 pt-2.5 text-[11px]">
                            {/* DM-Only HP Adjustment & Management Controls (strictly hidden from Players!) */}
                            {data.isDm && (
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Input
                                    type="number"
                                    min={1}
                                    value={hpAmounts[comb.id] ?? "5"}
                                    onChange={(e) =>
                                      setHpAmounts((prev) => ({
                                        ...prev,
                                        [comb.id]: e.target.value,
                                      }))
                                    }
                                    aria-label={`Jumlah HP untuk ${comb.name}`}
                                    className="h-8 w-14 sm:w-16 bg-surface border-border font-mono text-xs text-center"
                                  />
                                  <Button
                                    type="button"
                                    size="xs"
                                    disabled={isPending}
                                    onClick={() => handleHpDelta(comb, -1)}
                                    className="bg-crimson-rpg text-parchment hover:bg-crimson-rpg/90"
                                  >
                                    {t.combat.damageBtn}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="xs"
                                    disabled={isPending}
                                    onClick={() => handleHpDelta(comb, 1)}
                                    className="bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90"
                                  >
                                    {t.combat.healBtn}
                                  </Button>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  {pc && (
                                    <Button
                                      type="button"
                                      size="xs"
                                      variant="outline"
                                      disabled={isPending}
                                      onClick={() => openSkillCheckForPc(pc)}
                                      className="border-gold/45 bg-gold/10 text-gold-bright hover:bg-gold/20"
                                    >
                                      <Dices className="size-3.5" /> Cek Skill
                                    </Button>
                                  )}
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    onClick={() =>
                                      patchCombatantOptimistic(comb.id, {
                                        is_concentrating: !comb.is_concentrating,
                                      })
                                    }
                                    className={cn(
                                      "border-border text-xs",
                                      comb.is_concentrating
                                        ? "bg-[#2755c4]/25 border-[#56a0ff]/50 text-[#89c4ff]"
                                        : "bg-surface text-ink-muted",
                                    )}
                                  >
                                    Kons.
                                  </Button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      patchCombatantOptimistic(comb.id, {
                                        is_hidden: !comb.is_hidden,
                                      })
                                    }
                                    title={
                                      comb.is_hidden
                                        ? "Tampilkan ke pemain"
                                        : "Sembunyikan dari pemain"
                                    }
                                    className="rounded p-1.5 text-ink-muted hover:bg-surface hover:text-parchment"
                                  >
                                    {comb.is_hidden ? (
                                      <EyeOff className="size-3.5 text-gold" />
                                    ) : (
                                      <Eye className="size-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditCombatantDialog(comb)}
                                    className="rounded p-1.5 text-ink-muted hover:bg-surface hover:text-gold-bright"
                                    aria-label={`Edit ${comb.name}`}
                                  >
                                    <Pencil className="size-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() => handleDuplicateCombatant(comb)}
                                    className="rounded p-1.5 text-ink-muted hover:bg-surface hover:text-sky-300"
                                    aria-label={`Duplikat ${comb.name}`}
                                  >
                                    <CopyPlus className="size-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveCombatantOptimistic(comb.id)
                                    }
                                    className="rounded p-1.5 text-ink-muted hover:text-crimson-soft"
                                    aria-label={`Hapus ${comb.name}`}
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Turn Action Economy + Movement + DM Condition Toggles */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {(
                                  [
                                    ["action_used", "Aksi", comb.action_used, "action"],
                                    ["bonus_action_used", "Bonus", comb.bonus_action_used, "bonus_action"],
                                    ["reaction_used", "Reaksi", comb.reaction_used, "reaction"],
                                  ] as const
                                ).map(([field, label, used, glossKey]) => (
                                  <div
                                    key={field}
                                    className={cn(
                                      "inline-flex items-center gap-1 rounded border px-2 py-0.5 font-medium transition-colors",
                                      used
                                        ? "border-border bg-obsidian text-ink-muted line-through"
                                        : "border-gold/40 bg-gold/10 text-gold-bright",
                                    )}
                                  >
                                    <GlossaryTerm term={glossKey} className="text-[11px]">
                                      {label}
                                    </GlossaryTerm>
                                    {data.isDm && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          patchCombatantOptimistic(comb.id, {
                                            [field]: !used,
                                          })
                                        }
                                        className="ml-0.5 text-[10px] text-ink-secondary hover:text-parchment"
                                        aria-label={`Ubah status ${label}`}
                                      >
                                        {used ? "↺" : "✓"}
                                      </button>
                                    )}
                                  </div>
                                ))}

                                <span className="inline-flex items-center gap-1 rounded border border-border bg-obsidian px-2 py-0.5 font-mono text-ink-secondary">
                                  <Footprints className="size-3 text-gold" />
                                  <GlossaryTerm term="sq">
                                    {feetToSquares(comb.movement_used)}/
                                    {feetToSquares(comb.movement_max)} sq
                                  </GlossaryTerm>
                                  {data.isDm && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextMove =
                                          comb.movement_used + FEET_PER_SQUARE > comb.movement_max
                                            ? 0
                                            : comb.movement_used + FEET_PER_SQUARE;
                                        patchCombatantOptimistic(comb.id, {
                                          movement_used: nextMove,
                                        });
                                      }}
                                      className="ml-1 text-gold hover:underline"
                                    >
                                      +1 sq
                                    </button>
                                  )}
                                </span>
                              </div>

                              {/* PC Spell Quick Reference (Dotted-Underline Indonesian Details right inside Combat) */}
                              {pc && (
                                <div className="space-y-2 rounded border border-gold/25 bg-obsidian/70 px-2.5 py-2 text-[11px]">
                                  {data.isDm && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-1.5">
                                      <Link
                                        href={`/characters/${pc.id}`}
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-bright hover:underline"
                                      >
                                        <BookOpen className="size-3" /> Lihat Sheet Lengkap ({pc.name})
                                      </Link>
                                      {(() => {
                                        const activeSlots =
                                          liveSpellSlots[pc.id] ?? pc.spellSlots ?? {};
                                        const levels = Object.keys(activeSlots).sort(
                                          (a, b) => Number(a) - Number(b),
                                        );
                                        if (levels.length === 0) return null;
                                        return (
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-[10px] text-ink-muted">
                                              Spell Slots:
                                            </span>
                                            {levels.map((lvl) => {
                                              const pool = activeSlots[lvl] ?? {
                                                max: 0,
                                                used: 0,
                                              };
                                              const rem = Math.max(
                                                0,
                                                pool.max - pool.used,
                                              );
                                              return (
                                                <span
                                                  key={lvl}
                                                  className="inline-flex items-center gap-1 rounded border border-gold/35 bg-abyss px-1.5 py-0.5 font-mono text-[10px] text-parchment"
                                                >
                                                  <span className="text-gold">
                                                    Lv{lvl}:
                                                  </span>
                                                  <span>
                                                    {rem}/{pool.max}
                                                  </span>
                                                  <button
                                                    type="button"
                                                    disabled={isPending || rem <= 0}
                                                    onClick={() =>
                                                      handleDmAdjustSpellSlot(
                                                        pc.id,
                                                        lvl,
                                                        -1,
                                                      )
                                                    }
                                                    aria-label={`Kurangi slot Lv ${lvl}`}
                                                    className="rounded bg-crimson-rpg/25 px-1 text-crimson-soft hover:bg-crimson-rpg/45 disabled:opacity-40"
                                                  >
                                                    −
                                                  </button>
                                                  <button
                                                    type="button"
                                                    disabled={isPending}
                                                    onClick={() =>
                                                      handleDmAdjustSpellSlot(
                                                        pc.id,
                                                        lvl,
                                                        1,
                                                      )
                                                    }
                                                    aria-label={`Tambah slot Lv ${lvl}`}
                                                    className="rounded bg-emerald-rpg/25 px-1 text-emerald-soft hover:bg-emerald-rpg/45 disabled:opacity-40"
                                                  >
                                                    +
                                                  </button>
                                                </span>
                                              );
                                            })}
                                          </div>
                                        );
                                      })()}
                                    </div>
                                  )}

                                  {pc.spells.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-gold shrink-0">
                                        <Sparkles className="size-3" /> Spell:
                                      </span>
                                      {pc.spells.slice(0, 8).map((sp) => (
                                        <SpellDetailTooltip
                                          key={sp.id}
                                          spell={sp}
                                          locale="id"
                                          className="rounded border border-border/70 bg-abyss px-1.5 py-0.5 text-[10.5px] font-medium text-parchment hover:border-gold/50"
                                        >
                                          {sp.name}
                                        </SpellDetailTooltip>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* DM Condition Picker (strictly hidden from Players) */}
                              {data.isDm && (
                                <div className="flex flex-wrap gap-1">
                                  {COMBAT_CONDITIONS.slice(0, 8).map((cond) => {
                                    const key = cond.toLowerCase();
                                    const active = (comb.conditions ?? []).some(
                                      (c) => c.trim().toLowerCase() === key,
                                    );
                                    return (
                                      <button
                                        key={cond}
                                        type="button"
                                        onClick={() => toggleCondition(comb, cond)}
                                        className={cn(
                                          "rounded border px-1.5 py-0.5 text-[10px]",
                                          active
                                            ? "border-crimson-soft bg-crimson-rpg/25 text-parchment font-semibold"
                                            : "border-border/70 bg-obsidian text-ink-muted hover:text-ink-secondary",
                                        )}
                                      >
                                        {cond}
                                      </button>
                                    );
                                  })}
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <button
                                        type="button"
                                        className="inline-flex items-center gap-1 rounded border border-border bg-obsidian px-2 py-0.5 text-[10px] text-ink-secondary hover:border-gold/40 hover:text-parchment"
                                      >
                                        Lainnya <ChevronDown className="size-3" />
                                      </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                      align="end"
                                      className="w-48 border-border bg-popover text-parchment max-h-60 overflow-y-auto"
                                    >
                                      <DropdownMenuLabel className="text-[10px] uppercase text-ink-muted">
                                        Semua Kondisi D&amp;D
                                      </DropdownMenuLabel>
                                      {COMBAT_CONDITIONS.map((cond) => {
                                        const key = cond.toLowerCase();
                                        const active = (comb.conditions ?? []).some(
                                          (c) => c.trim().toLowerCase() === key,
                                        );
                                        return (
                                          <DropdownMenuItem
                                            key={cond}
                                            onClick={() => toggleCondition(comb, cond)}
                                            className="flex items-center justify-between gap-2 cursor-pointer text-xs"
                                          >
                                            <span>{cond}</span>
                                            {active && (
                                              <Check className="size-3.5 text-crimson-soft" />
                                            )}
                                          </DropdownMenuItem>
                                        );
                                      })}
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                  {(comb.conditions ?? []).length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => clearAllConditions(comb)}
                                      className="rounded border border-crimson-soft/50 bg-crimson-rpg/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-200 hover:bg-crimson-rpg/30"
                                    >
                                      × Bersihkan Semua
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Incapacitated Warning Banner (Stunned / Paralyzed / Incapacitated) on Active Turn */}
                        {isTurn &&
                          (() => {
                            const incap = getIncapacitatingCondition(
                              comb.conditions,
                            );
                            if (!incap) return null;
                            return (
                              <div className="inline-flex items-center gap-1.5 rounded border border-crimson-soft/70 bg-crimson-rpg/20 px-3 py-1.5 text-xs font-semibold text-red-100">
                                <AlertTriangle className="size-3.5 shrink-0 text-amber-300" /> Tidak bisa beraksi ({incap}) saat giliran ini!
                              </div>
                            );
                          })()}

                        {/* 4 Official D&D 5e Basic Combat Actions on Active Turn (Direct-Tap on Mobile + Separate Glossary '?') */}
                        {isTurn &&
                          comb.hp_current > 0 &&
                          (data.isDm ||
                            (comb.character_id !== null &&
                              ownedCharSet.has(comb.character_id))) && (
                            <div className="flex flex-wrap items-center gap-1.5 rounded border border-gold/25 bg-obsidian/65 px-2.5 py-1.5 text-[11px]">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted mr-0.5">
                                Aksi Dasar:
                              </span>
                              {COMBAT_BASIC_ACTIONS.map((act) => {
                                const usedThisTurn = comb.conditions.includes(
                                  act.conditionTag,
                                );
                                if (act.type === "help") {
                                  const portraitHelp = getHelpEligibleAllies(
                                    comb,
                                    activeEncounter.combatants,
                                    data.isDm || portraitHelpFreeMode,
                                  );
                                  return (
                                    <Popover
                                      key={act.type}
                                      open={portraitHelpOpenForId === comb.id}
                                      onOpenChange={(nextOpen) => {
                                        if (
                                          nextOpen &&
                                          !data.isDm &&
                                          comb.action_used
                                        ) {
                                          toast.info(
                                            "Action sudah terpakai di giliran ini — kamu masih bisa memakai sisa gerak / Bonus Action, atau klik Akhiri Giliran.",
                                            { id: "action-used-notice", duration: 4500 },
                                          );
                                          return;
                                        }
                                        setPortraitHelpOpenForId(
                                          nextOpen ? comb.id : null,
                                        );
                                      }}
                                    >
                                      <div
                                        className={cn(
                                          "inline-flex items-center rounded border overflow-hidden",
                                          usedThisTurn
                                            ? "border-emerald-rpg/60 bg-emerald-rpg/20 text-emerald-soft"
                                            : "border-border bg-surface text-parchment",
                                        )}
                                      >
                                        <PopoverTrigger asChild>
                                          <button
                                            type="button"
                                            disabled={isPending}
                                            className={cn(
                                              "inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium transition-colors hover:text-gold-bright",
                                              !data.isDm &&
                                                comb.action_used &&
                                                "opacity-55",
                                            )}
                                          >
                                            <RpgIcon name={act.emoji} className="size-3.5 text-gold" />
                                            <span>{act.labelId}</span>
                                          </button>
                                        </PopoverTrigger>
                                        <GlossaryTerm
                                          term={act.glossaryKey}
                                          className="no-underline border-l border-border/60 px-1.5 py-0.5 text-[10px] text-ink-muted hover:text-gold-bright"
                                        >
                                          ?
                                        </GlossaryTerm>
                                      </div>
                                      <PopoverContent
                                        align="start"
                                        side="top"
                                        className="w-64 sm:w-72 border-gold/50 bg-obsidian text-parchment p-2.5 space-y-2 text-xs"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <p className="inline-flex items-center gap-1.5 font-display font-bold text-gold-bright text-xs min-w-0">
                                            <Handshake className="size-3.5 shrink-0 text-gold" /> Pilih Rekan yang Dibantu
                                          </p>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPortraitHelpFreeMode((v) => !v)
                                            }
                                            className="shrink-0 whitespace-nowrap text-[10px] text-sky-300 hover:underline"
                                          >
                                            {portraitHelpFreeMode
                                              ? "Mode 1 sq"
                                              : "Semua Rekan"}
                                          </button>
                                        </div>
                                        {portraitHelp.allies.length === 0 ? (
                                          <div className="space-y-1.5">
                                            <p className="text-[11px] text-ink-secondary">
                                              Belum ada rekan/musuh dalam jarak 1 sq darimu.
                                            </p>
                                            <Button
                                              type="button"
                                              size="xs"
                                              variant="outline"
                                              onClick={() =>
                                                setPortraitHelpFreeMode(true)
                                              }
                                              className="w-full border-gold/40 text-gold-bright"
                                            >
                                              Tampilkan Semua Rekan Hidup
                                            </Button>
                                          </div>
                                        ) : (
                                          <div className="space-y-1">
                                            {portraitHelp.allies.map((ally) => (
                                              <button
                                                key={ally.id}
                                                type="button"
                                                onClick={() => {
                                                  setPortraitHelpOpenForId(null);
                                                  handleBasicAction(
                                                    comb,
                                                    "help",
                                                    ally.id,
                                                  );
                                                }}
                                                className="flex w-full items-center justify-between gap-2 rounded border border-border bg-abyss/80 px-2.5 py-1.5 text-left hover:border-gold/60 hover:bg-gold/10"
                                              >
                                                <span className="min-w-0 flex-1 truncate font-semibold text-parchment">
                                                  {ally.name}
                                                </span>
                                                <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-emerald-soft">
                                                  +Advantage ({ally.distanceSq} sq)
                                                </span>
                                              </button>
                                            ))}
                                          </div>
                                        )}
                                      </PopoverContent>
                                    </Popover>
                                  );
                                }
                                return (
                                  <div
                                    key={act.type}
                                    className={cn(
                                      "inline-flex items-center rounded border overflow-hidden",
                                      usedThisTurn
                                        ? "border-emerald-rpg/60 bg-emerald-rpg/20 text-emerald-soft"
                                        : "border-border bg-surface text-parchment",
                                    )}
                                  >
                                    <button
                                      type="button"
                                      disabled={isPending}
                                      onClick={() => {
                                        if (!data.isDm && comb.action_used) {
                                          toast.info(
                                            "Action sudah terpakai di giliran ini — kamu masih bisa memakai sisa gerak / Bonus Action, atau klik Akhiri Giliran.",
                                            { id: "action-used-notice", duration: 4500 },
                                          );
                                          return;
                                        }
                                        handleBasicAction(comb, act.type);
                                      }}
                                      className={cn(
                                        "inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium transition-colors hover:text-gold-bright",
                                        !data.isDm && comb.action_used && "opacity-55",
                                      )}
                                    >
                                      <RpgIcon name={act.emoji} className="size-3.5 text-gold" />
                                      <span>{act.labelId}</span>
                                    </button>
                                    <GlossaryTerm
                                      term={act.glossaryKey}
                                      className="no-underline border-l border-border/60 px-1.5 py-0.5 text-[10px] text-ink-muted hover:text-gold-bright"
                                    >
                                      ?
                                    </GlossaryTerm>
                                  </div>
                                );
                              })}
                              {turnHistory.past.length > 0 && (
                                <Button
                                  type="button"
                                  size="xs"
                                  variant="outline"
                                  disabled={isPending}
                                  onClick={handleFullTurnUndo}
                                  className="border-gold/45 bg-abyss text-gold-bright hover:bg-gold/15 h-6 px-2 text-[10.5px]"
                                >
                                  ↶ Undo
                                </Button>
                              )}
                              {!data.isDm && (
                                <Button
                                  type="button"
                                  size="xs"
                                  disabled={isPending}
                                  onClick={() => handleStepTurn("next")}
                                  className="ml-auto bg-emerald-rpg text-parchment font-bold hover:bg-emerald-rpg/90 h-6 px-2 text-[10.5px]"
                                >
                                  <CheckCircle2 className="size-3.5 shrink-0" /> Akhiri Giliran
                                </Button>
                              )}
                            </div>
                          )}

                        {/* Monster defeated badge at 0 HP (NO Death Saving Throws for monsters!) */}
                        {comb.hp_current === 0 && comb.kind === "monster" && (
                          <div className="flex items-center justify-between rounded border border-crimson-rpg/45 bg-crimson-rpg/10 px-3 py-1.5 text-xs">
                            <span className="font-semibold text-crimson-soft inline-flex items-center gap-1.5">
                              <Skull className="size-3.5" /> Tewas / Kalah
                            </span>
                            <Badge className="bg-crimson-rpg/30 border border-crimson-soft/50 text-red-200 text-[10px] uppercase">
                              0% · Gugur
                            </Badge>
                          </div>
                        )}

                        {/* Death Saves strip ONLY for Player Characters (pc) at 0 HP */}
                        {comb.hp_current === 0 && comb.kind === "pc" && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-crimson-rpg/50 bg-crimson-rpg/10 px-3 py-1.5 text-xs">
                            <span className="font-semibold text-crimson-soft inline-flex items-center gap-1.5">
                              <Skull className="size-3.5" /> Tumbang —{" "}
                              <GlossaryTerm
                                term="death_saves"
                                className="text-crimson-soft"
                              >
                                Death Saving Throw
                              </GlossaryTerm>
                            </span>
                            <div className="flex flex-wrap items-center gap-3">
                              {(data.isDm ||
                                (isTurn &&
                                  comb.character_id !== null &&
                                  ownedCharSet.has(comb.character_id))) &&
                                comb.death_save_successes < 3 &&
                                comb.death_save_failures < 3 && (
                                  <Button
                                    type="button"
                                    size="xs"
                                    disabled={isPending}
                                    onClick={() => handleRollDeathSave(comb)}
                                    className="bg-crimson-rpg text-parchment font-bold hover:bg-crimson-rpg/90 shadow-sm"
                                  >
                                    <Skull className="size-3.5 shrink-0" /> Lempar Death Save (1d20)
                                  </Button>
                                )}
                              <div className="flex items-center gap-1">
                                <span className="text-[10px] text-emerald-soft">Sukses</span>
                                {[1, 2, 3].map((n) => (
                                  <button
                                    key={n}
                                    type="button"
                                    disabled={!data.isDm}
                                    onClick={() =>
                                      patchCombatantOptimistic(comb.id, {
                                        death_save_successes:
                                          comb.death_save_successes === n ? n - 1 : n,
                                      })
                                    }
                                    className={cn(
                                      "size-3.5 rounded-full border",
                                      n <= comb.death_save_successes
                                        ? "border-emerald-soft bg-emerald-soft"
                                        : "border-border bg-surface",
                                    )}
                                  />
                                ))}
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="text-[10px] text-crimson-soft">Gagal</span>
                                {[1, 2, 3].map((n) => (
                                  <button
                                    key={n}
                                    type="button"
                                    disabled={!data.isDm}
                                    onClick={() =>
                                      patchCombatantOptimistic(comb.id, {
                                        death_save_failures:
                                          comb.death_save_failures === n ? n - 1 : n,
                                      })
                                    }
                                    className={cn(
                                      "size-3.5 rounded-full border",
                                      n <= comb.death_save_failures
                                        ? "border-crimson-soft bg-crimson-soft"
                                        : "border-border bg-surface",
                                    )}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
            );
          })()}
            </div>
          )}
        </div>
      )}

      {/* Encounter Builder Modal */}
      <Dialog open={builderOpen} onOpenChange={setBuilderOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-border bg-obsidian text-parchment sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-gold-bright flex flex-wrap items-center gap-2">
              <Flame className="size-5" /> Penyusun Encounter
              <Badge
                variant="outline"
                className="inline-flex items-center gap-1 border-gold/50 bg-gold/15 font-mono text-[11px] text-gold-bright"
              >
                <BookOpen className="size-3 shrink-0" /> Sesi{" "}
                {selectedSessionFilter === "all"
                  ? data.activeSessionNumber
                  : selectedSessionFilter}
              </Badge>
            </DialogTitle>
            <DialogDescription className="text-ink-secondary">
              Gabungkan karakter party &amp; monster — tingkat kesulitan dan Initiative monster dihitung otomatis.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateEncounter} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="eb-name">Nama Encounter *</Label>
                <Input
                  id="eb-name"
                  required
                  value={encName}
                  onChange={(e) => setEncName(e.target.value)}
                  placeholder="Penyergapan Goblin di Jalan Raya"
                  className="bg-surface border-border"
                />
              </div>
              <div className="rounded border border-gold/30 bg-abyss px-3 py-2 flex items-center justify-between text-xs">
                <div>
                  <p className="text-ink-muted">Estimasi Kesulitan</p>
                  <p className="font-mono text-gold-bright font-semibold uppercase">
                    {DIFFICULTY_LABELS[difficultyPreview.difficulty] ??
                      difficultyPreview.difficulty}{" "}
                    ({difficultyPreview.adjustedXp.toLocaleString()} XP)
                  </p>
                </div>
                <span className="font-mono text-ink-muted">
                  Dasar: {difficultyPreview.totalMonsterXp.toLocaleString()} XP
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="eb-desc">Catatan Arena / Taktik</Label>
              <Textarea
                id="eb-desc"
                rows={2}
                value={encDesc}
                onChange={(e) => setEncDesc(e.target.value)}
                placeholder="Rintangan medan, kondisi kejutan, pencahayaan…"
                className="bg-surface border-border"
              />
            </div>

            {/* Option: Use Formation Phase (Prep) vs Direct Active Combat (Ambush) */}
            <label className="flex items-start gap-2.5 rounded-md border border-gold/30 bg-abyss/80 px-3 py-2.5 cursor-pointer hover:border-gold/55 transition-colors">
              <input
                type="checkbox"
                checked={useFormationPhase}
                onChange={(e) => setUseFormationPhase(e.target.checked)}
                className="mt-0.5 size-4 accent-gold shrink-0"
              />
              <span className="min-w-0 space-y-0.5 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-parchment">
                  <Shield className="size-3.5 shrink-0 text-gold" /> Gunakan{" "}
                  <GlossaryTerm term="fase_formasi" className="text-gold-bright">
                    Fase Formasi
                  </GlossaryTerm>
                </span>
                <span className="block text-[11px] leading-snug text-ink-secondary">
                  {useFormationPhase
                    ? "Encounter dimulai di Fase Formasi agar party dapat mengatur posisi awal (Marching Order) sebelum DM menekan Mulai Pertarungan."
                    : "Situasi Ambush / langsung tempur: encounter langsung dimulai di Ronde 1 (Aktif) tanpa Fase Formasi."}
                </span>
              </span>
            </label>

            {/* Party PC Selection */}
            {data.partyCharacters.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs text-ink-secondary">
                  Sertakan Karakter Party ({pickedCharIds.length} dipilih)
                </Label>
                <div className="flex flex-wrap gap-2">
                  {data.partyCharacters.map((c) => {
                    const checked = pickedCharIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          setPickedCharIds((prev) =>
                            checked
                              ? prev.filter((id) => id !== c.id)
                              : [...prev, c.id],
                          )
                        }
                        className={cn(
                          "rounded border px-2.5 py-1 text-xs transition-colors",
                          checked
                            ? "border-gold bg-gold/15 text-gold-bright"
                            : "border-border bg-surface text-ink-muted",
                        )}
                      >
                        {c.name} (Lv {c.level})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Monster Quantity Picker */}
            <div className="space-y-2">
              <Label className="text-xs text-ink-secondary">
                Pilih Monster &amp; Jumlah
              </Label>
              <Input
                value={builderMonsterSearch}
                onChange={(e) => setBuilderMonsterSearch(e.target.value)}
                placeholder="Cari monster (Goblin, Skeleton, Dragon…)"
                className="h-8 bg-surface border-border text-xs"
              />
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {filteredBuilderMonsters.map((m) => {
                  const qty = monsterQuantities[m.id] ?? 0;
                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "flex items-center justify-between rounded border px-3 py-1.5 text-xs",
                        qty > 0
                          ? "border-gold/50 bg-gold/10"
                          : "border-border bg-abyss/60",
                      )}
                    >
                      <div>
                        <span className="font-semibold text-parchment">
                          {m.name}
                        </span>
                        <span className="ml-2 font-mono text-[11px] text-ink-muted">
                          CR {formatChallengeRating(Number(m.challenge_rating))} ·
                          AC {m.armor_class} · HP {m.hit_points}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="outline"
                          disabled={qty <= 0}
                          onClick={() =>
                            setMonsterQuantities((prev) => ({
                              ...prev,
                              [m.id]: Math.max(0, (prev[m.id] ?? 0) - 1),
                            }))
                          }
                        >
                          <Minus className="size-3" />
                        </Button>
                        <span className="w-6 text-center font-mono font-semibold text-parchment">
                          {qty}
                        </span>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="outline"
                          onClick={() =>
                            setMonsterQuantities((prev) => ({
                              ...prev,
                              [m.id]: Math.min(20, (prev[m.id] ?? 0) + 1),
                            }))
                          }
                        >
                          <Plus className="size-3" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBuilderOpen(false)}
                className="border-border bg-surface"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isPending && <Loader2 className="size-4 animate-spin" />}
                Buat Encounter
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Combatant to Active Encounter Modal */}
      <Dialog open={addCombOpen} onOpenChange={setAddCombOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Tambah Peserta ke Urutan Initiative
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded border border-border bg-abyss/70 p-3.5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold">
                Dari Bestiarium Monster
              </p>
              <div className="flex gap-2">
                <div className="flex-1">
                  <FantasySelect
                    size="sm"
                    value={addMonsterId}
                    onValueChange={setAddMonsterId}
                    options={data.monsters.map((m) => ({
                      value: m.id,
                      label: `${m.name} (CR ${formatChallengeRating(Number(m.challenge_rating))})`,
                    }))}
                  />
                </div>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={addMonsterQty}
                  onChange={(e) =>
                    setAddMonsterQty(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="h-8 w-16 bg-surface border-border font-mono text-center"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={handleAddMonsterNow}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  Tambah
                </Button>
              </div>
            </div>

            <form
              onSubmit={handleAddAdHoc}
              className="rounded border border-border bg-abyss/70 p-3.5 space-y-3"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-gold">
                Peserta Kustom / NPC Sekutu
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  required
                  value={adHocName}
                  onChange={(e) => setAdHocName(e.target.value)}
                  placeholder="Nama (cth. Penjaga Kota)"
                  className="h-8 bg-surface border-border text-xs"
                />
                <FantasySelect
                  size="sm"
                  value={adHocKind}
                  onValueChange={(v) => setAdHocKind(v as CombatantKindEnum)}
                  options={[
                    { value: "npc", label: "NPC / Sekutu" },
                    { value: "monster", label: "Monster / Musuh" },
                    { value: "pc", label: "Karakter Pemain" },
                  ]}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-0.5">
                  <Label className="text-[11px]">Initiative</Label>
                  <Input
                    type="number"
                    value={adHocInit}
                    onChange={(e) => setAdHocInit(Number(e.target.value) || 0)}
                    className="h-8 bg-surface border-border font-mono"
                  />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-[11px]">AC</Label>
                  <Input
                    type="number"
                    value={adHocAc}
                    onChange={(e) => setAdHocAc(Number(e.target.value) || 10)}
                    className="h-8 bg-surface border-border font-mono"
                  />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-[11px]">HP Maks</Label>
                  <Input
                    type="number"
                    value={adHocHp}
                    onChange={(e) => setAdHocHp(Number(e.target.value) || 10)}
                    className="h-8 bg-surface border-border font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Ukuran Token Battle Map</Label>
                  <FantasySelect
                    size="sm"
                    value={adHocTokenSize}
                    onValueChange={(v) =>
                      setAdHocTokenSize(
                        v as "small" | "medium" | "large" | "huge",
                      )
                    }
                    options={[
                      { value: "small", label: "Kecil (Small)" },
                      { value: "medium", label: "Sedang (Medium)" },
                      { value: "large", label: "Besar (Large / Mini-Boss)" },
                      { value: "huge", label: "Raksasa (Huge / Boss)" },
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Token Aset public/ atau Upload</Label>
                  <StoryAssetPicker
                    kind="monster"
                    value={adHocTokenImage}
                    onChange={setAdHocTokenImage}
                    userId={data.userId}
                    compact
                  />
                </div>
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="w-full bg-surface border border-gold/40 text-gold-bright hover:bg-gold/15"
              >
                Tambah Peserta Kustom ke Battle Map
              </Button>
            </form>
          </div>
        </DialogContent>
      </Dialog>

      {/* "Serang Target" Attack Resolution Modal (Compact in Landscape Fullscreen!) */}
      <Dialog
        open={Boolean(attackAttacker)}
        onOpenChange={(open) => !open && setAttackAttacker(null)}
      >
        <DialogContent
          className={cn(
            "w-[95vw] max-w-md max-h-[88dvh] overflow-y-auto overflow-x-hidden border-gold/40 bg-obsidian text-parchment",
            isLandscapeFullscreen ? "p-3.5 gap-2.5 text-xs" : "p-4 sm:p-5",
          )}
        >
          {attackAttacker && activeEncounter && (
            <>
              <DialogHeader className={isLandscapeFullscreen ? "gap-1" : undefined}>
                <DialogTitle
                  className={cn(
                    "font-display text-gold-bright flex items-center gap-2",
                    isLandscapeFullscreen ? "text-base" : "text-xl",
                  )}
                >
                  <Crosshair className={isLandscapeFullscreen ? "size-4" : "size-5"} /> Serang Target
                </DialogTitle>
                <DialogDescription className="text-ink-secondary text-xs">
                  Penyerang:{" "}
                  <span className="font-semibold text-parchment">
                    {attackAttacker.name}
                  </span>{" "}
                  — lemparan 1d20 + bonus dibandingkan otomatis dengan{" "}
                  <GlossaryTerm term="ac" className="text-parchment">
                    AC
                  </GlossaryTerm>{" "}
                  target (
                  <GlossaryTerm term="critical_hit" className="text-gold-bright">
                    Nat 20 = Critical Hit
                  </GlossaryTerm>{" "}
                  2× dadu, Nat 1 = Critical Miss).
                </DialogDescription>
              </DialogHeader>

              <form
                onSubmit={handleResolveAttack}
                className="min-w-0 space-y-3"
              >
                <div className="min-w-0 space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Pilih Target *</Label>
                  {(() => {
                    const pcForRange = attackAttacker.character_id
                      ? partyCharMap.get(attackAttacker.character_id)
                      : null;
                    const activeWeaponForRange =
                      pcForRange?.weapons.find((w) => w.id === attackInventoryItemId) ??
                      null;
                    const weaponNameForRange = data.isDm
                      ? attackWeaponName.trim() || "Serangan"
                      : activeWeaponForRange?.name ??
                        pcForRange?.unarmedAttack.weaponName ??
                        "Serangan Tangan Kosong";
                    const weaponSpec = inspectWeaponForDmRequest({
                      weaponName: weaponNameForRange,
                      isRanged: activeWeaponForRange?.ranged,
                    });
                    const isPvpDuelActive = isPvpDuelEncounter(activeEncounter);
                    const targetOptions = getFilteredAttackTargets(
                      attackAttacker,
                      activeEncounter.combatants,
                      data.isDm || isPvpDuelActive,
                    ).targets.map((c) => {
                      const baseLabel =
                        !data.isDm && c.kind === "monster"
                          ? `${c.name} (${formatEnemyHealthForPlayer(c.hp_current, c.hp_max).label})`
                          : `${c.name} (AC ${c.armor_class} · HP ${c.hp_current}/${c.hp_max})`;
                      const rangeEval = evaluateTargetOptionRange({
                        attackerX: attackAttacker.token_x,
                        attackerY: attackAttacker.token_y,
                        targetX: c.token_x,
                        targetY: c.token_y,
                        isDm: data.isDm,
                        spec: weaponSpec,
                      });
                      return {
                        value: c.id,
                        label: `${baseLabel}${rangeEval.suffixLabel}`,
                        disabled: rangeEval.disabled,
                      };
                    });
                    const selectedOpt = targetOptions.find(
                      (o) => o.value === attackTargetId,
                    );
                    return (
                      <>
                        <FantasySelect
                          value={attackTargetId}
                          onValueChange={setAttackTargetId}
                          options={targetOptions}
                        />
                        {!data.isDm && selectedOpt?.disabled && (
                          <p className="inline-flex items-center gap-1 text-[10.5px] font-medium text-crimson-soft">
                            <CircleAlert className="size-3.5 shrink-0" /> Target di luar jangkauan senjata ({weaponSpec.rangeSummary}). Dekati musuh atau ganti senjata jarak jauh.
                          </p>
                        )}
                      </>
                    );
                  })()}
                </div>

                {data.isDm &&
                  (() => {
                    const selectedTargetComb =
                      activeEncounter.combatants.find((c) => c.id === attackTargetId) ??
                      null;
                    if (!selectedTargetComb) return null;
                    const dmEffects = evaluateCombatAttackEffects({
                      attacker: attackAttacker,
                      target: selectedTargetComb,
                    });
                    if (dmEffects.hints.length === 0) return null;
                    return (
                      <div className="rounded-lg border border-amber-400/45 bg-amber-500/10 p-2 space-y-1">
                        <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                          <AlertTriangle className="size-3.5 shrink-0" /> Buff / Kondisi Aktif Penyerang &amp; Target
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {dmEffects.hints.map((h) => (
                            <span
                              key={h.id}
                              className={cn(
                                "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-tight",
                                h.tone === "advantage"
                                  ? "border-emerald-400/55 bg-emerald-500/15 text-emerald-200"
                                  : h.tone === "disadvantage"
                                    ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                                    : h.tone === "bonus"
                                      ? "border-sky-400/55 bg-sky-500/15 text-sky-200"
                                      : h.tone === "warning"
                                        ? "border-crimson-soft/60 bg-crimson-rpg/20 text-red-200"
                                        : "border-gold/45 bg-gold/10 text-gold-bright",
                              )}
                            >
                              {h.label}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <Label className="text-xs shrink-0">Mode Lemparan d20</Label>
                    <span className="text-[10px] text-ink-muted whitespace-nowrap">
                      <GlossaryTerm term="advantage">Adv</GlossaryTerm> /{" "}
                      <GlossaryTerm term="disadvantage">
                        Disadv
                      </GlossaryTerm>
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded border border-border bg-abyss p-1 overflow-hidden">
                    {(
                      [
                        ["normal", "Normal", "Normal"],
                        ["advantage", "Advantage", "Adv"],
                        ["disadvantage", "Disadvantage", "Disadv"],
                      ] as const
                    ).map(([m, label, shortLabel]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setAttackMode(m)}
                        className={cn(
                          "min-w-0 truncate rounded px-1 py-1 text-center font-medium transition-colors",
                          isLandscapeFullscreen ? "text-[10px]" : "text-xs py-1.5",
                          attackMode === m
                            ? "bg-gold text-abyss font-semibold"
                            : "text-ink-secondary hover:text-parchment",
                        )}
                      >
                        {isLandscapeFullscreen ? shortLabel : label}
                      </button>
                    ))}
                  </div>
                </div>
                </div>

                <div className="min-w-0 space-y-3">
                {data.isDm ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="atk-bonus" className="text-xs">
                          Bonus Serangan (To Hit)
                        </Label>
                        <Input
                          id="atk-bonus"
                          type="number"
                          min={-10}
                          max={30}
                          value={attackBonus}
                          onChange={(e) =>
                            setAttackBonus(Number(e.target.value) || 0)
                          }
                          className="bg-surface border-border font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="atk-dmg" className="text-xs">
                          Dadu Damage *
                        </Label>
                        <Input
                          id="atk-dmg"
                          required
                          value={attackDamageDice}
                          onChange={(e) => setAttackDamageDice(e.target.value)}
                          placeholder="1d8+3"
                          className="bg-surface border-border font-mono"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_DAMAGE_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAttackDamageDice(preset)}
                          className={cn(
                            "rounded border px-2 py-0.5 font-mono text-[11px] transition-colors",
                            attackDamageDice === preset
                              ? "border-gold bg-gold/20 text-gold-bright font-semibold"
                              : "border-border bg-abyss text-ink-muted hover:text-parchment",
                          )}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="atk-weapon" className="text-xs">
                        Nama Senjata / Spell (opsional)
                      </Label>
                      <Input
                        id="atk-weapon"
                        value={attackWeaponName}
                        onChange={(e) => setAttackWeaponName(e.target.value)}
                        placeholder="cth. Pedang Panjang, Gigitan Berbisa, Fire Bolt"
                        className="bg-surface border-border text-sm"
                      />
                    </div>

                    <div className="space-y-1 rounded-md border border-crimson-rpg/35 bg-crimson-rpg/5 p-2.5">
                      <Label className="text-xs text-parchment">
                        Efek Kondisi jika Kena (opsional)
                      </Label>
                      <FantasySelect
                        size="sm"
                        value={attackOnHitCondition}
                        onValueChange={(val) =>
                          setAttackOnHitCondition(
                            val as AttackConditionOption | "",
                          )
                        }
                        options={[
                          { value: "", label: "Tidak Ada (Hanya Damage)" },
                          ...ATTACK_CONDITION_OPTIONS.map((cond) => ({
                            value: cond,
                            label: `${cond} — ${getConditionSummary(cond, "id").slice(0, 48)}…`,
                          })),
                        ]}
                      />
                      {attackOnHitCondition && (
                        <p className="text-[11px] leading-snug text-crimson-soft">
                          Jika kena, target otomatis terkena{" "}
                          <strong>{attackOnHitCondition}</strong> dan layar pemain akan langsung menampilkan pop-up efeknya:{" "}
                          {getConditionSummary(attackOnHitCondition, "id")}
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  (() => {
                    const pc = attackAttacker.character_id
                      ? partyCharMap.get(attackAttacker.character_id)
                      : null;
                    const pcAmmo = pc
                      ? (liveAmmoCounts[pc.id] ?? pc.ammoCounts)
                      : { arrows: 0, bolts: 0 };
                    const weapons = pc?.weapons ?? [];
                    const activeWeapon =
                      weapons.find((w) => w.id === attackInventoryItemId) ??
                      null;
                    const activeWeaponAmmoSpec = activeWeapon
                      ? getRequiredAmmunitionForWeapon(activeWeapon.name)
                      : null;
                    const activeWeaponAmmoLeft = activeWeaponAmmoSpec
                      ? pcAmmo[activeWeaponAmmoSpec.kind]
                      : null;
                    const isOutOfAmmo =
                      activeWeaponAmmoLeft !== null && activeWeaponAmmoLeft <= 0;
                    const previewToHit = activeWeapon
                      ? activeWeapon.toHitBonus
                      : (pc?.unarmedAttack.attackBonus ?? 0);
                    const previewDamage = activeWeapon
                      ? activeWeapon.damageDice
                      : (pc?.unarmedAttack.damageDice ?? "1d4");

                    return (
                      <div className="space-y-2 rounded-md border border-gold/30 bg-abyss/80 p-2.5">
                        <div className="space-y-1">
                          <Label className="text-xs">
                            Senjata Karakter (Dihitung Otomatis Server)
                          </Label>
                          <FantasySelect
                            size="sm"
                            value={attackInventoryItemId}
                            onValueChange={setAttackInventoryItemId}
                            options={[
                              ...weapons.map((w) => {
                                const req = getRequiredAmmunitionForWeapon(w.name);
                                const rem = req ? pcAmmo[req.kind] : null;
                                const ammoTag =
                                  req && rem !== null
                                    ? rem > 0
                                      ? ` · Sisa ${rem} ${req.shortLabel}`
                                      : ` · ⚠️ Habis (0 ${req.shortLabel})`
                                    : "";
                                return {
                                  value: w.id,
                                  label: `${w.name} (${w.toHitBonus >= 0 ? "+" : ""}${w.toHitBonus} · ${w.damageDice}${ammoTag})`,
                                };
                              }),
                              {
                                value: "",
                                label: `${pc?.unarmedAttack.weaponName ?? "Serangan Tangan Kosong"} (${(pc?.unarmedAttack.attackBonus ?? 0) >= 0 ? "+" : ""}${pc?.unarmedAttack.attackBonus ?? 0} · ${pc?.unarmedAttack.damageDice ?? "1d4"})`,
                              },
                            ]}
                          />
                        </div>
                        {isOutOfAmmo && activeWeaponAmmoSpec && (
                          <p className="rounded border border-crimson-soft/60 bg-crimson-rpg/20 px-2 py-1 text-[11px] font-semibold text-red-100">
                            ⚠️ Amunisi habis! ({activeWeaponAmmoSpec.label}: 0) — Ganti senjata atau isi ulang amunisi.
                          </p>
                        )}
                        <p className="font-mono text-[11px] text-ink-secondary">
                          Stat Otoritatif:{" "}
                          <span className="font-semibold text-gold-bright">
                            {previewToHit >= 0 ? "+" : ""}
                            {previewToHit} To Hit
                          </span>{" "}
                          · Damage{" "}
                          <span className="font-semibold text-parchment">
                            {previewDamage}
                          </span>
                          {activeWeaponAmmoSpec && activeWeaponAmmoLeft !== null && (
                            <>
                              {" "}
                              ·{" "}
                              <span
                                className={
                                  activeWeaponAmmoLeft > 0
                                    ? "font-semibold text-emerald-soft"
                                    : "font-semibold text-crimson-soft"
                                }
                              >
                                {activeWeaponAmmoSpec.shortLabel}: {activeWeaponAmmoLeft}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    );
                  })()
                )}

                <DialogFooter className="flex-wrap justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAttackAttacker(null)}
                    className="min-w-0 border-border bg-surface"
                  >
                    Batal
                  </Button>
                  {(() => {
                    const pc = !data.isDm && attackAttacker.character_id
                      ? partyCharMap.get(attackAttacker.character_id)
                      : null;
                    const chosenW = pc?.weapons.find(
                      (w) => w.id === attackInventoryItemId,
                    );
                    const reqAmmo = chosenW
                      ? getRequiredAmmunitionForWeapon(chosenW.name)
                      : null;
                    const pcAmmo = pc
                      ? (liveAmmoCounts[pc.id] ?? pc.ammoCounts)
                      : null;
                    const blockedByAmmo = Boolean(
                      reqAmmo && pcAmmo && pcAmmo[reqAmmo.kind] <= 0,
                    );
                    const chosenTarget = activeEncounter.combatants.find(
                      (c) => c.id === attackTargetId,
                    );
                    const weaponNameForRange = data.isDm
                      ? attackWeaponName.trim() || "Serangan"
                      : chosenW?.name ??
                        pc?.unarmedAttack.weaponName ??
                        "Serangan Tangan Kosong";
                    const blockedByRange = Boolean(
                      !data.isDm &&
                        chosenTarget &&
                        evaluateTargetOptionRange({
                          attackerX: attackAttacker.token_x,
                          attackerY: attackAttacker.token_y,
                          targetX: chosenTarget.token_x,
                          targetY: chosenTarget.token_y,
                          isDm: false,
                          spec: inspectWeaponForDmRequest({
                            weaponName: weaponNameForRange,
                            isRanged: chosenW?.ranged,
                          }),
                        }).disabled,
                    );
                    const blockedByFriendlyFire = Boolean(
                      !data.isDm &&
                        !isPvpDuelEncounter(activeEncounter) &&
                        chosenTarget &&
                        chosenTarget.kind !== "monster",
                    );
                    return (
                      <Button
                        type="submit"
                        disabled={
                          isPending ||
                          !attackTargetId ||
                          blockedByAmmo ||
                          blockedByRange ||
                          blockedByFriendlyFire
                        }
                        className="bg-gold text-abyss font-semibold hover:bg-gold-bright disabled:opacity-50"
                      >
                        {isPending ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Swords className="size-4" />
                        )}
                        {!data.isDm && requireDmApproval
                          ? "Ajukan Serang (Izin DM)"
                          : "Lempar Serangan"}
                      </Button>
                    );
                  })()}
                </DialogFooter>
                </div>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Combatant Modal (Full CRUD + 4-Tab Player Quick Edit for PCs!) */}
      <Dialog
        open={Boolean(editingComb)}
        onOpenChange={(open) => !open && setEditingComb(null)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-lg">
          {editingComb && (() => {
            const isEditablePcToken = Boolean(
              data.isDm &&
                editingComb.kind === "pc" &&
                editingComb.character_id &&
                data.activeCampaignId,
            );
            return (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-xl text-gold-bright flex items-center gap-2">
                  <Pencil className="size-4 text-gold" /> Edit Peserta &amp; Token
                </DialogTitle>
                <DialogDescription className="text-xs text-ink-secondary">
                  {isEditablePcToken
                    ? "Edit Combat & Token, Inventori, Spell & Slot, serta Stats & Koin pemain secara real-time."
                    : "Sesuaikan nama, HP, AC, Inisiatif, gambar token dari galeri aset, dan ukuran token di Battle Map."}
                </DialogDescription>
              </DialogHeader>

              {/* 4-Tab Full Player Quick Edit Bar (PC tokens only!) */}
              {isEditablePcToken && (
                <div className="grid grid-cols-4 gap-1 rounded-md border border-border bg-abyss p-1 text-[10.5px]">
                  {(
                    [
                      ["combat", "Combat & Token", Swords],
                      ["bag", "Inventori", Backpack],
                      ["spells", "Spell & Slot", Sparkles],
                      ["stats", "Stats & Koin", BarChart3],
                    ] as const
                  ).map(([key, label, TabIcon]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setEditModalTab(key)}
                      className={cn(
                        "inline-flex items-center justify-center gap-1 rounded px-1.5 py-1.5 font-semibold transition-colors truncate",
                        editModalTab === key
                          ? "bg-gold text-abyss shadow-sm"
                          : "text-ink-secondary hover:text-parchment",
                      )}
                    >
                      <TabIcon className="size-3.5 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              )}

              {isEditablePcToken && editModalTab !== "combat" ? (
                <div className="space-y-3">
                  <DmTokenPlayerTabs
                    key={editingComb.character_id}
                    campaignId={data.activeCampaignId!}
                    characterId={editingComb.character_id!}
                    activeTab={editModalTab}
                    onVitalsSynced={({ hpCurrent, hpTemp }) => {
                      setEditHpCurrent(hpCurrent);
                      setEditHpTemp(hpTemp);
                      setLiveCombatantPatches((prev) => ({
                        ...prev,
                        [editingComb.id]: {
                          ...prev[editingComb.id],
                          hp_current: hpCurrent,
                          hp_temp: hpTemp,
                        },
                      }));
                    }}
                    onSpellSlotsSynced={(slots) => {
                      if (!editingComb.character_id) return;
                      setLiveSpellSlots((prev) => ({
                        ...prev,
                        [editingComb.character_id!]: slots,
                      }));
                    }}
                    onMutated={() =>
                      scheduleGlobalRouterRefresh(() => router.refresh(), 400)
                    }
                  />
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEditingComb(null)}
                      className="border-gold/40 bg-surface text-parchment"
                    >
                      Tutup
                    </Button>
                  </DialogFooter>
                </div>
              ) : (
              <form onSubmit={handleSaveCombatantEdit} className="space-y-3.5">
                <div className="space-y-1">
                  <Label htmlFor="ec-name" className="text-xs">
                    Nama Peserta *
                  </Label>
                  <Input
                    id="ec-name"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="bg-surface border-border"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="ec-hp" className="text-[11px]">
                      HP Saat Ini
                    </Label>
                    <Input
                      id="ec-hp"
                      type="number"
                      min={0}
                      value={editHpCurrent}
                      onChange={(e) => {
                        const nextHp = Number(e.target.value) || 0;
                        setEditHpCurrent(nextHp);
                        if (nextHp > 0) {
                          setEditConditions((prev) =>
                            prev.filter((c) => c !== "Stabilized"),
                          );
                        }
                      }}
                      className="bg-surface border-border font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ec-hpmax" className="text-[11px]">
                      HP Maks
                    </Label>
                    <Input
                      id="ec-hpmax"
                      type="number"
                      min={1}
                      value={editHpMax}
                      onChange={(e) => setEditHpMax(Number(e.target.value) || 1)}
                      className="bg-surface border-border font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ec-hptemp" className="text-[11px]">
                      Temp HP
                    </Label>
                    <Input
                      id="ec-hptemp"
                      type="number"
                      min={0}
                      value={editHpTemp}
                      onChange={(e) => setEditHpTemp(Math.max(0, Number(e.target.value) || 0))}
                      className="bg-surface border-border font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ec-ac" className="text-[11px]">
                      Armor Class (AC)
                    </Label>
                    <Input
                      id="ec-ac"
                      type="number"
                      min={1}
                      max={40}
                      value={editAc}
                      onChange={(e) => setEditAc(Number(e.target.value) || 10)}
                      className="bg-surface border-border font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ec-init" className="text-[11px]">
                      Inisiatif
                    </Label>
                    <Input
                      id="ec-init"
                      type="number"
                      value={editInit}
                      onChange={(e) => setEditInit(Number(e.target.value) || 0)}
                      className="bg-surface border-border font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="ec-speed-sq" className="text-[11px]">
                      Kecepatan (sq)
                    </Label>
                    <Input
                      id="ec-speed-sq"
                      type="number"
                      min={1}
                      max={30}
                      value={editSpeedSq}
                      onChange={(e) => setEditSpeedSq(Number(e.target.value) || 1)}
                      className="bg-surface border-border font-mono"
                    />
                  </div>
                </div>

                {/* Kontrol Cepat: Konsentrasi + Aksi/Bonus/Reaksi & Reset Death Saves */}
                <div className="rounded-md border border-gold/25 bg-abyss/70 p-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-parchment cursor-pointer">
                      <Switch
                        checked={editConcentrating}
                        onCheckedChange={setEditConcentrating}
                      />
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="size-3.5 shrink-0 text-gold" /> Konsentrasi Aktif
                      </span>
                    </label>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setEditActionUsed(false);
                        setEditBonusActionUsed(false);
                        setEditReactionUsed(false);
                        setEditDeathSuccesses(0);
                        setEditDeathFailures(0);
                        if (editHpCurrent > 0) {
                          setEditConditions((prev) =>
                            prev.filter((c) => c !== "Stabilized"),
                          );
                        }
                      }}
                      className="border-emerald-400/50 bg-emerald-500/10 text-emerald-soft hover:bg-emerald-500/20 h-6 px-2 text-[10.5px]"
                    >
                      <RefreshCw className="size-3 shrink-0" /> Reset Aksi / Bonus / Reaksi &amp; Death Saves
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                    <button
                      type="button"
                      onClick={() => setEditActionUsed((v) => !v)}
                      className={cn(
                        "rounded-full border px-2 py-0.5 font-medium transition-colors",
                        editActionUsed
                          ? "border-border bg-surface text-ink-muted line-through"
                          : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
                      )}
                    >
                      Aksi: {editActionUsed ? "Terpakai" : "Siap"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditBonusActionUsed((v) => !v)}
                      className={cn(
                        "rounded-full border px-2 py-0.5 font-medium transition-colors",
                        editBonusActionUsed
                          ? "border-border bg-surface text-ink-muted line-through"
                          : "border-amber-400/50 bg-amber-500/15 text-amber-200",
                      )}
                    >
                      Bonus: {editBonusActionUsed ? "Terpakai" : "Siap"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditReactionUsed((v) => !v)}
                      className={cn(
                        "rounded-full border px-2 py-0.5 font-medium transition-colors",
                        editReactionUsed
                          ? "border-border bg-surface text-ink-muted line-through"
                          : "border-sky-400/50 bg-sky-500/15 text-sky-200",
                      )}
                    >
                      Reaksi: {editReactionUsed ? "Terpakai" : "Siap"}
                    </button>
                    <span className="font-mono text-[10px] text-ink-secondary ml-auto">
                      Death Saves: {editDeathSuccesses}✓ / {editDeathFailures}✗
                    </span>
                  </div>
                </div>

                {/* Status & Kondisi Aktif (Semua 18 Kondisi + Bersihkan Semua) */}
                <div className="rounded-md border border-border bg-abyss/60 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs font-semibold text-gold-bright">
                      Status &amp; Kondisi Aktif ({editConditions.length})
                    </Label>
                    {editConditions.length > 0 && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => setEditConditions([])}
                        className="border-crimson-soft/50 bg-crimson-rpg/15 text-red-200 hover:bg-crimson-rpg/30 h-6 px-2 text-[10px]"
                      >
                        Bersihkan Semua Status
                      </Button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(() => {
                      const seen = new Set<string>();
                      const merged: string[] = [];
                      for (const c of [...EDIT_COMBATANT_CONDITIONS, ...editConditions]) {
                        const k = c.trim().toLowerCase();
                        if (!k || seen.has(k)) continue;
                        seen.add(k);
                        merged.push(c);
                      }
                      return merged.map((cond) => {
                        const key = cond.trim().toLowerCase();
                        const active = editConditions.some(
                          (c) => c.trim().toLowerCase() === key,
                        );
                        return (
                          <button
                            key={cond}
                            type="button"
                            onClick={() =>
                              setEditConditions((prev) =>
                                prev.some((c) => c.trim().toLowerCase() === key)
                                  ? prev.filter((c) => c.trim().toLowerCase() !== key)
                                  : [...prev, cond],
                              )
                            }
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors",
                              active
                                ? "border-crimson-soft bg-crimson-rpg/35 text-red-100 font-semibold"
                                : "border-border bg-surface text-ink-secondary hover:border-gold/50 hover:text-parchment",
                            )}
                          >
                            {active ? `✓ ${cond}` : cond}
                          </button>
                        );
                      });
                    })()}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Ukuran Token di Battle Map</Label>
                    <FantasySelect
                      size="sm"
                      value={editTokenSize}
                      onValueChange={(v) =>
                        setEditTokenSize(
                          v as "small" | "medium" | "large" | "huge",
                        )
                      }
                      options={[
                        { value: "small", label: "Kecil (Small)" },
                        { value: "medium", label: "Sedang (Medium)" },
                        { value: "large", label: "Besar (Large / Mini-Boss)" },
                        { value: "huge", label: "Raksasa (Huge / Boss)" },
                      ]}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Gambar Token (Aset public/ / Upload)</Label>
                    <StoryAssetPicker
                      kind="monster"
                      value={editTokenImage}
                      onChange={setEditTokenImage}
                      userId={data.userId}
                      compact
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="ec-notes" className="text-xs">
                    Catatan DM / Aksi Khusus
                  </Label>
                  <Textarea
                    id="ec-notes"
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Multiattack, kelemahan, atau taktik khusus…"
                    className="bg-surface border-border text-xs"
                  />
                </div>

                <DialogFooter className="gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditingComb(null)}
                    className="border-border bg-surface"
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                  >
                    {isPending && <Loader2 className="size-4 animate-spin" />}
                    Simpan Perubahan
                  </Button>
                </DialogFooter>
              </form>
              )}
            </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* ✨ Combat Spell Auto-Roll Modal (4 SRD Types: Attack / Heal / Save / Utility) */}
      <Dialog
        open={Boolean(spellCaster)}
        onOpenChange={(open) => {
          if (!open) setSpellCaster(null);
        }}
      >
        <DialogContent
          className={cn(
            "w-[95vw] max-w-md max-h-[88dvh] overflow-y-auto overflow-x-hidden border-sky-400/50 bg-obsidian text-parchment",
            isLandscapeFullscreen ? "p-3.5 gap-2.5 text-xs" : "p-4 sm:p-5",
          )}
        >
          {spellCaster &&
            activeEncounter &&
            (() => {
              const pc = spellCaster.character_id
                ? partyCharMap.get(spellCaster.character_id)
                : null;
              const spells = pc?.spells ?? [];
              const chosenSpell =
                spells.find((s) => s.spellId === selectedSpellId) ??
                spells[0] ??
                null;
              const profile = chosenSpell
                ? classifyCombatSpell({
                    name: chosenSpell.name,
                    slug: chosenSpell.slug,
                    level: chosenSpell.level,
                    rangeText: chosenSpell.rangeText,
                    description: chosenSpell.description,
                    casterLevel: pc?.level ?? 1,
                  })
                : null;
              const catLabel =
                profile?.category === "attack"
                  ? "⚔️ Spell Attack (1d20 + Spell Atk vs AC)"
                  : profile?.category === "heal"
                    ? "💚 Spell Heal (Auto-Roll HP + Sync Sheet)"
                    : profile?.category === "save"
                      ? `🔥 Saving Throw (${(profile.saveAbility ?? "dex").toUpperCase()} Save vs DC)`
                      : "✨ Utilitas / Buff (Aktif Langsung)";
              const targetList =
                profile?.category === "heal"
                  ? activeEncounter.combatants.filter(
                      (c) => c.kind === "pc" || c.kind === "npc",
                    )
                  : activeEncounter.combatants.filter((c) => {
                      if (c.id === spellCaster.id) return false;
                      if (!data.isDm && c.is_hidden) return false;
                      // Anti Friendly-Fire: Players cannot target fellow PCs or allied NPCs with offensive spells (relaxed in PvP Duel 1v1!)
                      if (
                        !data.isDm &&
                        !isPvpDuelEncounter(activeEncounter) &&
                        c.kind !== "monster"
                      ) {
                        return false;
                      }
                      return true;
                    });
              const spellRangeSpec = getSpellRangeSquares(chosenSpell?.rangeText);
              const spellTargetOptions = targetList.map((c) => {
                const baseLabel =
                  c.kind === "pc"
                    ? `${c.name} (HP ${c.hp_current}/${c.hp_max})`
                    : !data.isDm && c.kind === "monster"
                      ? `${c.name} (${formatEnemyHealthForPlayer(c.hp_current, c.hp_max).label})`
                      : `${c.name} (AC ${c.armor_class})`;
                const rangeEval =
                  spellRangeSpec.normalSq > 0 && c.id !== spellCaster.id
                    ? evaluateTargetOptionRange({
                        attackerX: spellCaster.token_x,
                        attackerY: spellCaster.token_y,
                        targetX: c.token_x,
                        targetY: c.token_y,
                        isDm: data.isDm,
                        spec: {
                          normalSq: spellRangeSpec.normalSq,
                          maxSq: spellRangeSpec.maxSq,
                          isThrown: false,
                        },
                      })
                    : { disabled: false, suffixLabel: "" };
                return {
                  value: c.id,
                  label: `${baseLabel}${rangeEval.suffixLabel}`,
                  disabled: rangeEval.disabled,
                };
              });
              const selectedSpellTargetOpt = spellTargetOptions.find(
                (o) => o.value === spellTargetId,
              );
              const blockedSpellTarget = Boolean(
                !data.isDm &&
                  profile &&
                  profile.category !== "utility" &&
                  selectedSpellTargetOpt?.disabled,
              );

              return (
                <>
                  <DialogHeader className={isLandscapeFullscreen ? "gap-1" : undefined}>
                    <DialogTitle
                      className={cn(
                        "font-display text-sky-300 flex items-center gap-2",
                        isLandscapeFullscreen ? "text-base" : "text-lg",
                      )}
                    >
                      <Sparkles className="size-4 text-sky-400" />
                      Rapal Spell — {spellCaster.name}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-ink-secondary">
                      Pilih spell &amp; target: dadu serangan, heal, damage, dan efek kondisi otomatis diproses sesuai aturan D&amp;D 5e.
                    </DialogDescription>
                  </DialogHeader>

                  <form
                    onSubmit={handleCastCombatSpell}
                    className="min-w-0 space-y-3 text-xs"
                  >
                    <div className="min-w-0 space-y-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-parchment">Pilih Spell</Label>
                        <FantasySelect
                          aria-label="Pilih spell combat"
                          value={chosenSpell?.spellId ?? ""}
                          onValueChange={(nextId) => {
                            setSelectedSpellId(nextId);
                            const sp = spells.find((s) => s.spellId === nextId);
                            if (sp) {
                              const nextProf = classifyCombatSpell({
                                name: sp.name,
                                slug: sp.slug,
                                level: sp.level,
                                rangeText: sp.rangeText,
                                description: sp.description,
                                casterLevel: pc?.level ?? 1,
                              });
                              if (nextProf.category === "heal") {
                                setSpellTargetId(spellCaster.id);
                              }
                            }
                          }}
                          options={spells.map((sp) => {
                            const elig = evaluateSpellCastEligibility({
                              castingTime: sp.castingTime,
                              spellName: sp.name,
                              spellLevel: sp.level,
                              actionUsed: spellCaster.action_used,
                              bonusActionUsed: spellCaster.bonus_action_used,
                              reactionUsed: spellCaster.reaction_used,
                              spellSlots: pc?.spellSlots,
                              isDm: data.isDm,
                            });
                            const econTag =
                              elig.economy === "bonus_action"
                                ? " · Bonus"
                                : elig.economy === "reaction"
                                  ? " · Reaksi"
                                  : "";
                            return {
                              value: sp.spellId,
                              disabled: !elig.allowed,
                              label: `${sp.name} (${sp.level === 0 ? "Cantrip" : `Lv ${sp.level}`}${econTag} · ${getSpellRangeSquares(sp.rangeText).label})${
                                !elig.allowed && elig.reason ? ` — ${elig.reason}` : ""
                              }`,
                            };
                          })}
                        />
                      </div>

                      {chosenSpell && profile && (
                        <div className="rounded-md border border-sky-400/35 bg-abyss/85 p-2 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <Badge className="bg-sky-500/20 border border-sky-400/50 text-sky-200 text-[10px]">
                              {catLabel}
                            </Badge>
                            {profile.diceFormula && (
                              <span className="font-mono text-[11px] font-bold text-gold-bright">
                                Dadu: {profile.diceFormula}
                                {profile.addsSpellMod ? " + Spell Mod" : ""}
                              </span>
                            )}
                          </div>
                          {profile.effectNoteId && (
                            <p className="text-[11px] text-ink-secondary">
                              {profile.effectNoteId}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 space-y-3">
                      {profile &&
                        (profile.category !== "utility" ||
                          profile.targetKind === "enemy") && (
                        <div className="space-y-1">
                          <Label className="text-xs text-parchment">
                            {profile.category === "heal"
                              ? "Target Rekan / Diri Sendiri"
                              : "Target Musuh"}
                          </Label>
                          <FantasySelect
                            aria-label="Target spell"
                            value={spellTargetId}
                            onValueChange={setSpellTargetId}
                            options={spellTargetOptions}
                          />
                          {blockedSpellTarget && (
                            <p className="inline-flex items-center gap-1 text-[10.5px] font-medium text-crimson-soft">
                              <CircleAlert className="size-3.5 shrink-0" /> Target di luar jangkauan spell ({spellRangeSpec.label}).
                            </p>
                          )}
                        </div>
                      )}

                      {profile?.category === "attack" && data.isDm && (
                        <div className="grid grid-cols-3 gap-1 overflow-hidden">
                          {(
                            [
                              ["normal", "Normal", "Normal"],
                              ["advantage", "Advantage", "Adv"],
                              ["disadvantage", "Disadvantage", "Disadv"],
                            ] as const
                          ).map(([m, label, shortLabel]) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setSpellRollMode(m)}
                              className={cn(
                                "min-w-0 truncate rounded border px-1.5 py-1 text-center font-semibold",
                                isLandscapeFullscreen ? "text-[10px]" : "text-[11px]",
                                spellRollMode === m
                                  ? "border-gold bg-gold text-abyss"
                                  : "border-border bg-abyss text-ink-secondary",
                              )}
                            >
                              {isLandscapeFullscreen ? shortLabel : label}
                            </button>
                          ))}
                        </div>
                      )}

                      <DialogFooter className="flex-wrap justify-end gap-2 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setSpellCaster(null)}
                          className="min-w-0 border-border bg-surface"
                        >
                          Batal
                        </Button>
                        <Button
                          type="submit"
                          disabled={isPending || !chosenSpell || blockedSpellTarget}
                          className="min-w-0 bg-sky-500 text-abyss font-bold hover:bg-sky-400 disabled:opacity-50"
                        >
                          {isPending && <Loader2 className="size-3.5 animate-spin" />}
                          <Sparkles className="size-3.5" />
                          {profile?.category === "attack"
                            ? "Lempar Serangan Spell!"
                            : profile?.category === "heal"
                              ? "Roll Heal & Pulihkan HP!"
                              : profile?.category === "save"
                                ? "Rapal & Roll Damage!"
                                : "Aktifkan Spell"}
                        </Button>
                      </DialogFooter>
                    </div>
                  </form>
                </>
              );
            })()}
        </DialogContent>
      </Dialog>

      {data.isDm && activeEncounter && (
        <CombatRewardsDialog
          open={rewardsDialogOpen}
          onOpenChange={setRewardsDialogOpen}
          encounter={activeEncounter}
          partyCharacters={data.partyCharacters}
          monsters={data.monsters}
        />
      )}

      {data.isDm && data.activeCampaignId && (
        <DmSkillCheckDialog
          open={skillCheckOpen}
          onOpenChange={setSkillCheckOpen}
          campaignId={data.activeCampaignId}
          rulesetId={data.activeCampaignRulesetId}
          targetMode={skillCheckMode}
          targetMember={skillCheckTarget}
        />
      )}

      {/* Official D&D 5e Opportunity Attack 1-Click DM Confirmation Pop-Up (Landscape-Portal Safe) */}
      {data.isDm &&
        pendingOpportunityAttack &&
        activeEncounter &&
        pendingOpportunityAttack.encounterId === activeEncounter.id &&
        (() => {
          const oa = pendingOpportunityAttack;
          const enemyComb = activeEncounter.combatants.find(
            (c) => c.id === oa.enemyId,
          );
          const oaCard = (
            <div
              role="alertdialog"
              aria-label="Konfirmasi Opportunity Attack"
              data-isolated-notification="true"
              onPointerDown={(e) => e.stopPropagation()}
              className={cn(
                "pointer-events-auto z-[85] w-[min(23rem,90%)] rounded-xl border border-crimson-soft/75 bg-obsidian/96 p-3 text-xs text-parchment shadow-[0_18px_50px_rgba(0,0,0,0.88)] backdrop-blur-md space-y-2.5",
                landscapeContainer
                  ? "absolute bottom-14 left-1/2 -translate-x-1/2"
                  : "fixed bottom-5 left-1/2 -translate-x-1/2",
              )}
            >
              <p className="inline-flex flex-wrap items-center gap-1 font-semibold leading-snug text-parchment">
                <Swords className="size-3.5 shrink-0 text-crimson-soft" />
                <span className="text-gold-bright">{oa.moverName}</span>{" "}
                menjauh dari{" "}
                <span className="text-crimson-soft">{oa.enemyName}</span>! Beri{" "}
                <span className="underline decoration-dotted">
                  Opportunity Attack
                </span>
                ?{" "}
                <span className="text-ink-secondary font-normal">
                  (Memakai Reaction musuh)
                </span>
              </p>
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setPendingOpportunityAttack(null)}
                  className="border-border bg-surface text-ink-secondary hover:text-parchment h-7 px-2.5 text-[11px]"
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="xs"
                  disabled={isPending || !enemyComb}
                  onClick={() => {
                    if (!enemyComb) {
                      setPendingOpportunityAttack(null);
                      return;
                    }
                    patchCombatantOptimistic(enemyComb.id, {
                      reaction_used: true,
                    });
                    setPendingOpportunityAttack(null);
                    openAttackDialog(enemyComb, oa.moverId);
                  }}
                  className="bg-crimson-rpg text-parchment font-bold hover:bg-crimson-rpg/90 h-7 px-3 text-[11px]"
                >
                  <Swords className="size-3.5 shrink-0" /> Ya, Serang
                </Button>
              </div>
            </div>
          );

          return landscapeContainer
            ? createPortal(oaCard, landscapeContainer)
            : oaCard;
        })()}

      {/* Dramatic Party Defeat / Game Over Modal (TPK — No XP/Loot) */}
      <PartyGameOverDialog
        payload={partyGameOver}
        open={gameOverOpen}
        isDm={data.isDm}
        isPending={isPending}
        onOpenChange={setGameOverOpen}
        onResetEncounter={handleResetEncounter}
      />

      {/* Non-Lethal PvP Duel 1v1 Victory Modal */}
      <DuelVictoryDialog
        payload={duelVictory}
        open={duelVictoryOpen}
        isDm={data.isDm}
        isPending={isPending}
        onOpenChange={setDuelVictoryOpen}
        onResetDuel={handleResetEncounter}
      />

      {/* DM Modal: Create Duel 1v1 (PvP Non-Lethal Sparring) */}
      {data.isDm && data.activeCampaignId && (
        <Dialog open={duelOpen} onOpenChange={setDuelOpen}>
          <DialogContent className="border-gold/55 bg-obsidian text-parchment sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-lg text-gold-bright flex items-center gap-2">
                <Swords className="size-4 text-gold" /> Mulai Duel 1v1 (PvP Sparring)
              </DialogTitle>
              <DialogDescription className="text-xs text-ink-secondary">
                Pilih 2 pemain dari party dan peta arena. Anti Friendly-Fire dibuka khusus untuk arena ini — saat salah satu mencapai 0 HP, duel langsung selesai secara <strong className="text-amber-300">Non-Lethal</strong> (pingsan, bukan mati permanen).
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreatePvpDuel} className="space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-parchment">Pemain 1 (Sisi Kiri)</Label>
                  <FantasySelect
                    size="sm"
                    value={duelP1Id}
                    onValueChange={setDuelP1Id}
                    options={data.partyCharacters.map((c) => ({
                      value: c.id,
                      label: `${c.name} (Lv ${c.level} · HP ${c.hit_points_current}/${c.hit_points_max})`,
                    }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-parchment">Pemain 2 (Sisi Kanan)</Label>
                  <FantasySelect
                    size="sm"
                    value={duelP2Id}
                    onValueChange={setDuelP2Id}
                    options={data.partyCharacters.map((c) => ({
                      value: c.id,
                      label: `${c.name} (Lv ${c.level} · HP ${c.hit_points_current}/${c.hit_points_max})`,
                      disabled: c.id === duelP1Id,
                    }))}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="duel-arena-name" className="text-xs text-parchment">
                  Nama Arena (opsional)
                </Label>
                <Input
                  id="duel-arena-name"
                  value={duelArenaName}
                  onChange={(e) => setDuelArenaName(e.target.value)}
                  placeholder="cth. Arena Latih Tanding Alun-Alun"
                  className="bg-surface border-border text-xs h-8"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-parchment">Peta Arena Battle Map</Label>
                <StoryAssetPicker
                  kind="battle_map"
                  value={duelMapUrl}
                  onChange={setDuelMapUrl}
                  userId={data.userId}
                  compact
                />
              </div>

              <DialogFooter className="pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setDuelOpen(false)}
                  className="border-border bg-abyss text-parchment"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    isPending ||
                    !duelP1Id ||
                    !duelP2Id ||
                    duelP1Id === duelP2Id
                  }
                  className="bg-gold text-abyss font-bold hover:bg-gold-bright"
                >
                  {isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Swords className="size-4" />
                  )}
                  Mulai Duel 1v1!
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
