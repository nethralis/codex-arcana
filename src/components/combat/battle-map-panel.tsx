"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CopyPlus,
  Crosshair,
  Crown,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Move,
  Pencil,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Shield,
  Skull,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EncounterWithCombatants,
  PartyCombatCharacter,
} from "@/lib/data/combat-data";
import type { EncounterCombatantRow, MonsterRow } from "@/types/database";
import { abilityModifier } from "@/game/rules/core";
import {
  resolveMonsterSrdWeapons,
  type MonsterCombatWeaponOption,
} from "@/game/items/srd-equipment-catalog";
import {
  extractMonsterSpells,
  type MonsterSpellEntry,
} from "@/game/combat/monster-spells";
import {
  BattleMapTargetPopup,
  type TargetPopupRole,
} from "@/components/combat/battle-map-target-popup";
import {
  resolveCombatantVisual,
  resolveDefaultBattleMapUrl,
} from "@/components/monsters/monster-sprites";
import {
  getActiveCombatClassFeatures,
  getDefaultWeaponProficienciesForClass,
  isWeaponProficientForClass,
  type ClassCombatFeatureId,
} from "@/game/character/class-profiles";
import { explainDiceFormulaForBeginners } from "@/game/combat/pity-rng";
import type { CombatConditionOrigin } from "@/game/combat/condition-meta";
import { CombatConditionBadge } from "@/components/combat/combat-condition-badge";
import { formatEnemyHealthForPlayer } from "@/game/combat/engine";
import {
  canPlayerMoveToken,
  clampPinchZoom,
  COMBAT_BASIC_ACTIONS,
  getHelpEligibleAllies,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  pushTokenMoveHistory,
  redoTokenMoveHistory,
  undoTokenMoveHistory,
  type CombatBasicActionType,
  type TokenMoveHistoryState,
} from "@/game/combat/official-rules";
import {
  BATTLE_MAP_GRID_COLS,
  BATTLE_MAP_GRID_ROWS,
  chebyshevGridDistance,
  classifyTargetDistance,
  computeKingStepCells,
  computeReachableCells,
  feetToSquares,
  getSpellRangeSquares,
  getWeaponRangeSquares,
  percentToGridCell,
  snapPercentToGridCenter,
  type TacticalRangeSpec,
} from "@/game/rules/grid-units";
import {
  classifyCombatSpell,
  evaluateSpellCastEligibility,
  formatSpellQuickSummary,
  hasAnyEligibleSpellForTurn,
} from "@/game/combat/spell-mechanics";
import {
  isOffensiveOpponent,
  isPvpDuelEncounter,
} from "@/game/combat/duel-rules";
import { SpellDetailTooltip } from "@/components/spells/spell-detail-tooltip";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { useBodyScrollLock } from "@/hooks/use-body-scroll-lock";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import { useCombatVfxStore } from "@/stores/combat-vfx-store";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { StoryAssetPicker } from "@/components/campaigns/story-asset-picker";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface BattleMapPanelProps {
  encounter: EncounterWithCombatants;
  campaignWorldMapPath: string | null;
  userId: string;
  isDm: boolean;
  isPending: boolean;
  partyCharMap: Map<string, PartyCombatCharacter>;
  ownedCharSet: Set<string>;
  monsterSlugMap: Map<string, string>;
  onMoveToken: (
    combatantId: string,
    x: number,
    y: number,
    opts?: { movementUsedOverride?: number; isUndoRedo?: boolean },
  ) => void;
  onUpdateMap: (patch: { battleMapUrl?: string | null; showGrid?: boolean }) => void;
  onEditCombatant: (comb: EncounterCombatantRow) => void;
  onDuplicateCombatant: (comb: EncounterCombatantRow) => void;
  onDeleteCombatant: (comb: EncounterCombatantRow) => void;
  onOpenAddCombatant: () => void;
  onQuickAttack?: (
    attacker: EncounterCombatantRow,
    preselectedTargetId?: string,
  ) => void;
  onQuickSpell?: (
    caster: EncounterCombatantRow,
    preselectedTargetId?: string,
  ) => void;
  /** Direct Battle Map tap-to-attack callback (no blocking modal!) */
  onDirectAttackTarget?: (opts: {
    attacker: EncounterCombatantRow;
    target: EncounterCombatantRow;
    inventoryItemId: string | null;
    weaponName: string;
  }) => void;
  /** Direct Battle Map tap-to-cast-spell callback (no blocking modal!) */
  onDirectCastSpell?: (opts: {
    caster: EncounterCombatantRow;
    spellId: string;
    targetId: string | null;
  }) => void;
  onStartCombat?: () => void;
  onToggleVisibility?: (visible: boolean) => void;
  onRequestPartyInitiative?: () => void;
  onBasicAction?: (
    comb: EncounterCombatantRow,
    actionType: CombatBasicActionType,
    helpTargetCombatantId?: string | null,
  ) => void;
  onActivateClassFeature?: (
    comb: EncounterCombatantRow,
    featureId: ClassCombatFeatureId,
  ) => void;
  onRollDeathSave?: (comb: EncounterCombatantRow) => void;
  onEndTurn?: () => void;
  onSoftRefresh?: () => void;
  canUndoTurn?: boolean;
  canRedoTurn?: boolean;
  onUndoTurn?: () => void;
  onRedoTurn?: () => void;
  /** Pending Concentration Saving Throw prompts triggered automatically on damage */
  pendingConcentrationChecks?: Record<
    string,
    {
      combatantId: string;
      combatantName: string;
      dc: number;
      encounterId: string;
    }
  >;
  onRollConcentrationCheck?: (combatantId: string, dc: number) => void;
  /** Reaction: Cast Shield (+5 AC) until next turn (ONLY shown when targeted by an enemy attack!) */
  onCastShieldReaction?: (comb: EncounterCombatantRow) => void;
  pendingShieldPrompt?: {
    targetCombatantId: string;
    attackerName: string;
    attackTotal: number;
    targetAc: number;
  } | null;
  onDismissShieldPrompt?: () => void;
  /** Quick-use Consumable (e.g. Potion of Healing — Bonus Action in combat, self or 1 sq ally!) */
  onUseConsumable?: (
    comb: EncounterCombatantRow,
    inventoryItemId: string,
    targetCombatantId?: string | null,
  ) => void;
  /** Whether DM attack approval gate is ON (controls mini confirm CTA label) */
  requireDmApproval?: boolean;
  /** Optional status/buff/debuff origin metadata keyed by `${combatantId}:${conditionLower}` */
  conditionOrigins?: Record<string, CombatConditionOrigin>;
  /** Live Opportunity Attack prompt when a monster leaves an owned PC's 1 sq reach */
  pendingOpportunityAttack?: {
    moverId: string;
    moverName: string;
    reactorCombatantId: string;
  } | null;
  onExecuteOpportunityAttack?: (
    reactor: EncounterCombatantRow,
    targetId: string,
  ) => void;
  onDismissOpportunityAttack?: () => void;
  /** Optional active weapon/spell range overlay from parent Attack/Spell dialog (0% server load) */
  activeRangeOverlay?: {
    originCombatantId: string;
    label: string;
    range: TacticalRangeSpec;
  } | null;
  /** Incremented whenever DM/Player advances or rewinds turns so the turn timer resets reliably */
  turnChangeNonce?: number;
  /** Whether the combat turn timer is enabled by the DM (OFF hides timer & unlocks players) */
  turnTimerEnabled?: boolean;
  /** Custom turn timer duration in seconds configured by the DM (default 30s) */
  turnTimerDurationSeconds?: number;
  /** DM 1-click reset for active player's turn timer */
  onResetTurnTimer?: () => void;
  /** Full SRD + custom monster catalog for resolving monster weapons in DM Rules Mode */
  monsters?: MonsterRow[];
  /** DM 1-tap monster weapon attack from the Unified Target Popup */
  onDmMonsterWeaponAttack?: (opts: {
    attacker: EncounterCombatantRow;
    target: EncounterCombatantRow;
    weapon: MonsterCombatWeaponOption;
  }) => void;
  /** DM 1-tap free all-level monster/boss spell cast from the Unified Target Popup */
  onDmMonsterCastSpell?: (opts: {
    caster: EncounterCombatantRow;
    target: EncounterCombatantRow;
    spell: MonsterSpellEntry;
  }) => void;
}

/** Formats a compact token label (max 12 chars by default) for mobile & fullscreen readability. */
export function formatCompactTokenName(name: string, maxLen = 12): string {
  const clean = name.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

/** Computes smart edge-aware placement for the floating token action popover so it never clips. */
export function computeTokenPopoverPlacement(
  xPct: number,
  yPct: number,
): { vertical: "above" | "below"; horizontal: "left" | "center" | "right" } {
  return {
    vertical: yPct > 55 ? "above" : "below",
    horizontal: xPct < 26 ? "left" : xPct > 74 ? "right" : "center",
  };
}

type TokenScaleMode = "small" | "normal" | "large";

const TOKEN_SIZE_BY_SCALE: Record<TokenScaleMode, Record<string, string>> = {
  small: {
    small: "size-6 sm:size-8",
    medium: "size-7 sm:size-10",
    large: "size-9 sm:size-13",
    huge: "size-11 sm:size-16",
  },
  normal: {
    // Mobile default: 28–32px compact tokens (size-7 / size-8) so map stays clean on phones!
    small: "size-7 sm:size-10",
    medium: "size-8 sm:size-12",
    large: "size-10 sm:size-16",
    huge: "size-12 sm:size-20",
  },
  large: {
    small: "size-9 sm:size-12",
    medium: "size-10 sm:size-14",
    large: "size-12 sm:size-18",
    huge: "size-14 sm:size-22",
  },
};

const HP_BAR_WIDTH_BY_SCALE: Record<TokenScaleMode, string> = {
  small: "w-6 sm:w-9",
  normal: "w-7 sm:w-12",
  large: "w-9 sm:w-14",
};

function computeDefaultTokenPos(
  comb: EncounterCombatantRow,
  allCombatants: EncounterCombatantRow[],
): { x: number; y: number } {
  if (comb.token_x !== null && comb.token_x !== undefined && comb.token_y !== null && comb.token_y !== undefined) {
    const nx = Number(comb.token_x);
    const ny = Number(comb.token_y);
    if (Number.isFinite(nx) && Number.isFinite(ny)) {
      return { x: nx, y: ny };
    }
  }

  const isFriendly = comb.kind === "pc" || comb.kind === "npc";
  const sameSide = allCombatants.filter((c) =>
    isFriendly ? c.kind === "pc" || c.kind === "npc" : c.kind === "monster",
  );
  const idx = Math.max(0, sameSide.findIndex((c) => c.id === comb.id));
  const total = Math.max(1, sameSide.length);

  // Arrange neatly in 1-2 staggered columns so tokens never pile on top of each other
  const col = idx % 2;
  const row = Math.floor(idx / 2);
  const rowsCount = Math.max(1, Math.ceil(total / 2));

  const x = isFriendly ? 18 + col * 11 : 78 - col * 12;
  const yStep = 66 / Math.max(1, rowsCount);
  const y = Math.max(15, Math.min(85, 18 + row * yStep + yStep * 0.45));
  const snapped = snapPercentToGridCenter(x, y);
  return { x: snapped.x, y: snapped.y };
}

/** Compact status/condition icon badges pinned to the corner of Battle Map tokens */
const BASIC_ACTION_MINI_CONFIRM_COPY: Record<
  CombatBasicActionType,
  { emoji: string; label: string; shortDesc: string }
> = {
  dash: {
    emoji: "🏃",
    label: "Dash",
    shortDesc: "Gandakan jarak gerakmu (2× sq) pada giliran ini.",
  },
  dodge: {
    emoji: "🛡️",
    label: "Dodge",
    shortDesc: "Serangan musuh ke arahmu jadi Disadvantage hingga giliran berikutnya.",
  },
  disengage: {
    emoji: "🌀",
    label: "Disengage",
    shortDesc: "Mundur aman tanpa memicu Opportunity Attack dari musuh terdekat.",
  },
  help: {
    emoji: "🤝",
    label: "Help",
    shortDesc: "Bantu 1 sekutu agar mendapat Advantage pada serangan berikutnya.",
  },
};

const TOKEN_CONDITION_BADGE_MAP: Record<
  string,
  { icon: string; ringClass: string; label: string }
> = {
  poisoned: { icon: "☠️", ringClass: "border-purple-400 bg-purple-950/95", label: "Poisoned" },
  stunned: { icon: "⚡", ringClass: "border-yellow-400 bg-yellow-950/95", label: "Stunned" },
  paralyzed: { icon: "🧊", ringClass: "border-yellow-300 bg-yellow-950/95", label: "Paralyzed" },
  prone: { icon: "⬇️", ringClass: "border-orange-400 bg-orange-950/95", label: "Prone" },
  bleeding: { icon: "🩸", ringClass: "border-red-400 bg-red-950/95", label: "Bleeding" },
  blinded: { icon: "🙈", ringClass: "border-slate-300 bg-slate-900/95", label: "Blinded" },
  frightened: { icon: "😱", ringClass: "border-orange-400 bg-orange-950/95", label: "Frightened" },
  restrained: { icon: "⛓️", ringClass: "border-orange-400 bg-orange-950/95", label: "Restrained" },
  grappled: { icon: "🤼", ringClass: "border-orange-300 bg-orange-950/95", label: "Grappled" },
  incapacitated: { icon: "💫", ringClass: "border-yellow-400 bg-yellow-950/95", label: "Incapacitated" },
  invisible: { icon: "👻", ringClass: "border-sky-300 bg-sky-950/95", label: "Invisible" },
  charmed: { icon: "💜", ringClass: "border-pink-400 bg-pink-950/95", label: "Charmed" },
  deafened: { icon: "🔇", ringClass: "border-slate-400 bg-slate-900/95", label: "Deafened" },
  exhaustion: { icon: "🥵", ringClass: "border-amber-500 bg-amber-950/95", label: "Exhaustion" },
  stabilized: { icon: "🩹", ringClass: "border-emerald-400 bg-emerald-950/95", label: "Stabilized" },
  dashing: { icon: "💨", ringClass: "border-sky-400 bg-sky-950/95", label: "Dashing" },
  dodging: { icon: "🛡️", ringClass: "border-emerald-400 bg-emerald-950/95", label: "Dodging" },
  disengaging: { icon: "🕊️", ringClass: "border-sky-300 bg-sky-950/95", label: "Disengaging" },
  helped: { icon: "🤝", ringClass: "border-gold bg-obsidian/95", label: "Helped" },
};

function getTokenConditionBadge(cond: string): {
  icon: string;
  ringClass: string;
  label: string;
} {
  const found = TOKEN_CONDITION_BADGE_MAP[cond.trim().toLowerCase()];
  if (found) return found;
  return {
    icon: "✨",
    ringClass: "border-gold/70 bg-obsidian/95",
    label: cond,
  };
}

export function BattleMapPanel({
  encounter,
  campaignWorldMapPath,
  userId,
  isDm,
  isPending,
  partyCharMap,
  ownedCharSet,
  monsterSlugMap,
  onMoveToken,
  onUpdateMap,
  onEditCombatant,
  onDuplicateCombatant,
  onDeleteCombatant,
  onQuickAttack,
  onQuickSpell,
  onDirectAttackTarget,
  onDirectCastSpell,
  onStartCombat,
  onToggleVisibility,
  onBasicAction,
  onActivateClassFeature,
  onRollDeathSave,
  onEndTurn,
  onSoftRefresh,
  canUndoTurn,
  canRedoTurn,
  onUndoTurn,
  onRedoTurn,
  pendingConcentrationChecks,
  onRollConcentrationCheck,
  onCastShieldReaction,
  pendingShieldPrompt = null,
  onDismissShieldPrompt,
  onUseConsumable,
  requireDmApproval = false,
  conditionOrigins,
  pendingOpportunityAttack = null,
  onExecuteOpportunityAttack,
  onDismissOpportunityAttack,
  activeRangeOverlay = null,
  turnChangeNonce = 0,
  turnTimerEnabled = true,
  turnTimerDurationSeconds = 30,
  onResetTurnTimer,
  monsters = [],
  onDmMonsterWeaponAttack,
  onDmMonsterCastSpell,
}: BattleMapPanelProps) {
  // Grid 16×9 is always enabled automatically on Battle Map
  const showGrid = true;
  const isPvpDuel = isPvpDuelEncounter(encounter);
  const effectiveTurnTimerDuration = Math.max(
    5,
    Math.min(600, Math.trunc(turnTimerDurationSeconds || 30)),
  );
  const [hudHidden, setHudHidden] = useState(false);
  const [dmFreeMode, setDmFreeMode] = useState(false);
  const [unifiedPopup, setUnifiedPopup] = useState<{
    role: TargetPopupRole;
    actorId: string;
    targetId: string;
    initialStep?: "menu" | "weapons" | "spells";
  } | null>(null);
  const [turnTimerState, setTurnTimerState] = useState<{
    key: string;
    seconds: number;
  }>({ key: "", seconds: effectiveTurnTimerDuration });
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [cssRotated, setCssRotated] = useState(false);
  const [softRefreshing, setSoftRefreshing] = useState(false);
  const [helpFreeMode, setHelpFreeMode] = useState(false);
  const [classTrayOpen, setClassTrayOpen] = useState(false);
  const [weaponDropupOpen, setWeaponDropupOpen] = useState(false);
  const [potionDropupOpen, setPotionDropupOpen] = useState(false);
  const [showAllWeapons, setShowAllWeapons] = useState(false);
  const [selectedWeaponId, setSelectedWeaponId] = useState<string | null>(null);
  const [attackConfirm, setAttackConfirm] = useState<{
    attacker: EncounterCombatantRow;
    target: EncounterCombatantRow;
    inventoryItemId: string | null;
    weaponName: string;
    damageDice: string;
    isRanged: boolean;
    isProficient: boolean;
    disadvantageReasons: string[];
    showDamageHelp: boolean;
  } | null>(null);
  const [potionTargetConfirm, setPotionTargetConfirm] = useState<{
    giver: EncounterCombatantRow;
    itemId: string;
    itemName: string;
    adjacentAllies: EncounterCombatantRow[];
  } | null>(null);
  const [basicActionConfirm, setBasicActionConfirm] = useState<{
    comb: EncounterCombatantRow;
    actionType: CombatBasicActionType;
    selectedHelpAllyId: string | null;
  } | null>(null);
  const [moveHistoryKey, setMoveHistoryKey] = useState("");
  const [moveHistory, setMoveHistory] = useState<TokenMoveHistoryState>({
    past: [],
    future: [],
  });
  const [labelMode, setLabelMode] = useState<"compact" | "all">("compact");
  const [tokenScale, setTokenScale] = useState<TokenScaleMode>("normal");
  const [zoom, setZoom] = useState(1);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [localPositions, setLocalPositions] = useState<
    Record<string, { x: number; y: number }>
  >({});

  // Toggle Targeting Mode (⚔️ Serang / ✨ Spell) — direct map targeting without blocking modal!
  const [targetingMode, setTargetingMode] = useState<{
    kind: "attack" | "spell";
    actorId: string;
    weaponId: string;
    spellId: string;
    recommendation: {
      message: string;
      switchKind: "attack" | "spell";
      switchId: string;
      switchLabel: string;
    } | null;
  } | null>(null);

  // Global anti scroll-bleed while Battle Map is Fullscreen
  useBodyScrollLock(expanded);

  const fullscreenRootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map(),
  );
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const inStageToast = useLandscapePortalStore((s) => s.inStageToast);
  const setLandscapeContainer = useLandscapePortalStore((s) => s.setContainer);
  const setFullscreenStore = useLandscapePortalStore((s) => s.setFullscreen);
  const showInStageToast = useLandscapePortalStore((s) => s.showInStageToast);

  // Sync global Fullscreen flag & route Radix Popovers/Dialogs inside CSS-rotated container!
  // Body scroll locking is handled exclusively by useBodyScrollLock(expanded) above to avoid race conditions.
  useEffect(() => {
    setFullscreenStore(expanded);
    if (expanded && cssRotated && fullscreenRootRef.current) {
      setLandscapeContainer(fullscreenRootRef.current);
    } else {
      setLandscapeContainer(null);
    }
    return () => {
      setFullscreenStore(false);
      setLandscapeContainer(null);
    };
  }, [expanded, cssRotated, setLandscapeContainer, setFullscreenStore]);

  // Auto-disable CSS 90deg fallback whenever the user physically rotates device to landscape
  useEffect(() => {
    if (!expanded || typeof window === "undefined") return;
    const syncOrientation = () => {
      if (window.innerWidth > window.innerHeight) {
        setCssRotated(false);
      }
    };
    window.addEventListener("resize", syncOrientation);
    window.addEventListener("orientationchange", syncOrientation);
    return () => {
      window.removeEventListener("resize", syncOrientation);
      window.removeEventListener("orientationchange", syncOrientation);
    };
  }, [expanded]);

  const textsByCombatant = useCombatVfxStore((s) => s.textsByCombatant);
  const tokenFxByCombatant = useCombatVfxStore((s) => s.tokenFxByCombatant);

  function notifyMap(message: string, tone: "info" | "success" | "error" = "info") {
    if (expanded) {
      showInStageToast(message, tone);
    } else if (tone === "error") {
      toast.error(message, { id: "battle-map-notice", duration: 3500 });
    } else if (tone === "success") {
      toast.success(message, { id: "battle-map-notice", duration: 3500 });
    } else {
      toast.info(message, { id: "battle-map-notice", duration: 3500 });
    }
  }
  const panRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    moved: boolean;
  } | null>(null);
  const suppressStageClickRef = useRef<boolean>(false);
  const dragRef = useRef<{
    combatantId: string;
    startClientX: number;
    startClientY: number;
    moved: boolean;
    lastX: number;
    lastY: number;
  } | null>(null);

  // Sync native fullscreen exit (e.g., Android system Back / swipe-down exit)
  useEffect(() => {
    function onFsChange() {
      const fsEl =
        document.fullscreenElement ??
        (document as Document & { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement ??
        null;
      if (!fsEl && expanded && !cssRotated) {
        setExpanded(false);
        setIsLandscape(false);
        setZoom(1);
        try {
          const orient = window.screen?.orientation as
            | (ScreenOrientation & { unlock?: () => void })
            | undefined;
          orient?.unlock?.();
        } catch {
          // Ignore
        }
      }
    }
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
    };
  }, [expanded, cssRotated]);

  // Unlock orientation & exit fullscreen cleanly on unmount
  useEffect(() => {
    return () => {
      try {
        if (document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => undefined);
        }
        const orient = window.screen?.orientation as
          | (ScreenOrientation & { unlock?: () => void })
          | undefined;
        orient?.unlock?.();
      } catch {
        // Ignore on unsupported browsers (iOS Safari, desktop)
      }
    };
  }, []);

  async function handleEnterFullscreen() {
    setExpanded(true);

    if (typeof window === "undefined") return;
    const isMobileScreen =
      window.innerWidth < 768 ||
      window.innerHeight > window.innerWidth ||
      window.matchMedia?.("(pointer: coarse)").matches;

    // 1. Call native requestFullscreen() FIRST inside the user click gesture (required by Android Chrome/PWA!)
    const fsTarget = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (typeof fsTarget.requestFullscreen === "function") {
        await fsTarget.requestFullscreen();
      } else if (typeof fsTarget.webkitRequestFullscreen === "function") {
        await fsTarget.webkitRequestFullscreen();
      }
    } catch {
      // iOS Safari or blocked fullscreen — safely continue to CSS fallback below
    }

    // 2. THEN lock native landscape orientation (works natively on Android Chrome/PWA once fullscreen!)
    if (isMobileScreen) {
      const orient = window.screen?.orientation as
        | (ScreenOrientation & {
            lock?: (o: string) => Promise<void>;
            unlock?: () => void;
          })
        | undefined;
      let lockedNative = false;
      try {
        if (orient?.lock) {
          await orient.lock("landscape");
          lockedNative = true;
        }
      } catch {
        lockedNative = false;
      }
      setIsLandscape(true);
      // Only fall back to CSS 90deg rotation if native lock failed AND viewport is currently portrait!
      const isCurrentlyPortrait = window.innerHeight > window.innerWidth;
      setCssRotated(!lockedNative && isCurrentlyPortrait);
    }
  }

  async function handleExitFullscreen() {
    setExpanded(false);
    setIsLandscape(false);
    setCssRotated(false);
    setZoom(1);
    setTargetingMode(null);
    try {
      const orient = window.screen?.orientation as
        | (ScreenOrientation & {
            lock?: (o: string) => Promise<void>;
            unlock?: () => void;
          })
        | undefined;
      orient?.unlock?.();
      const doc = document as Document & {
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
        await document.exitFullscreen().catch(() => undefined);
      } else if (typeof doc.webkitExitFullscreen === "function") {
        await doc.webkitExitFullscreen();
      }
    } catch {
      // Safe fallback on iOS Safari / desktop
    }
  }

  async function handleToggleRotate() {
    const nextLandscape = !isLandscape;
    const orient = window.screen?.orientation as
      | (ScreenOrientation & {
          lock?: (o: string) => Promise<void>;
          unlock?: () => void;
        })
      | undefined;

    if (nextLandscape) {
      let lockedNative = false;
      try {
        if (orient?.lock) {
          await orient.lock("landscape");
          lockedNative = true;
        }
      } catch {
        lockedNative = false;
      }
      setIsLandscape(true);
      setCssRotated(!lockedNative);
    } else {
      try {
        if (orient?.lock) {
          await orient.lock("portrait").catch(() => undefined);
        }
        orient?.unlock?.();
      } catch {
        // Safe fallback
      }
      setIsLandscape(false);
      setCssRotated(false);
    }
  }

  const mapUrl =
    encounter.battle_map_url ||
    resolveDefaultBattleMapUrl(encounter.name, campaignWorldMapPath);

  const visibleCombatants = useMemo(
    () => encounter.combatants.filter((c) => isDm || !c.is_hidden),
    [encounter.combatants, isDm],
  );

  const activeTurnCombatant = useMemo(() => {
    if (encounter.status !== "active" || encounter.combatants.length === 0) {
      return null;
    }
    if (encounter.activeTurnCombatantId) {
      const exact = encounter.combatants.find(
        (c) => c.id === encounter.activeTurnCombatantId,
      );
      if (exact) return exact;
    }
    return (
      encounter.combatants[
        Math.min(encounter.active_turn_index, encounter.combatants.length - 1)
      ] ?? null
    );
  }, [
    encounter.status,
    encounter.combatants,
    encounter.activeTurnCombatantId,
    encounter.active_turn_index,
  ]);
  const activeTurnId = activeTurnCombatant?.id ?? null;

  // Reset per-turn token Undo/Redo stack & Targeting Mode automatically whenever turn or round changes
  const currentTurnHistoryKey = `${encounter.id}:${encounter.round_number}:${activeTurnId ?? "prep"}`;
  if (moveHistoryKey !== currentTurnHistoryKey) {
    setMoveHistoryKey(currentTurnHistoryKey);
    if (moveHistory.past.length > 0 || moveHistory.future.length > 0) {
      setMoveHistory({ past: [], future: [] });
    }
    if (targetingMode !== null) {
      setTargetingMode(null);
    }
    if (weaponDropupOpen) setWeaponDropupOpen(false);
    if (potionDropupOpen) setPotionDropupOpen(false);
  }

  function handleSoftRefreshClick() {
    if (softRefreshing) return;
    setSoftRefreshing(true);
    onSoftRefresh?.();
    if (!expanded) {
      notifyMap("🔄 Data pertarungan disinkronkan!", "success");
    }
    window.setTimeout(() => setSoftRefreshing(false), 650);
  }

  function handleUndoMove() {
    const last = moveHistory.past[moveHistory.past.length - 1];
    if (!last) return;
    const comb = visibleCombatants.find((c) => c.id === last.combatantId);
    if (!comb) return;
    const curPos = computeDefaultTokenPos(comb, visibleCombatants);
    const { nextHistory, restore } = undoTokenMoveHistory(moveHistory, {
      combatantId: comb.id,
      x: curPos.x,
      y: curPos.y,
      movementUsed: comb.movement_used,
    });
    if (!restore) return;
    setMoveHistory(nextHistory);
    onMoveToken(restore.combatantId, restore.x, restore.y, {
      movementUsedOverride: restore.movementUsed,
      isUndoRedo: true,
    });
    if (!expanded) {
      notifyMap("↶ Posisi token & sisa gerak dikembalikan", "info");
    }
  }

  function handleRedoMove() {
    const nextEntry = moveHistory.future[0];
    if (!nextEntry) return;
    const comb = visibleCombatants.find((c) => c.id === nextEntry.combatantId);
    if (!comb) return;
    const curPos = computeDefaultTokenPos(comb, visibleCombatants);
    const { nextHistory, restore } = redoTokenMoveHistory(moveHistory, {
      combatantId: comb.id,
      x: curPos.x,
      y: curPos.y,
      movementUsed: comb.movement_used,
    });
    if (!restore) return;
    setMoveHistory(nextHistory);
    onMoveToken(restore.combatantId, restore.x, restore.y, {
      movementUsedOverride: restore.movementUsed,
      isUndoRedo: true,
    });
    if (!expanded) {
      notifyMap("↷ Posisi token diulangi", "info");
    }
  }

  function handleBasicActionTap(
    comb: EncounterCombatantRow,
    actionType: CombatBasicActionType,
    helpTargetCombatantId?: string | null,
  ) {
    if (!isDm && comb.action_used) {
      notifyMap(
        "Action sudah terpakai di giliran ini — kamu masih bisa memakai sisa gerak / Bonus Action, atau klik Akhiri Giliran.",
        "info",
      );
      return;
    }
    onBasicAction?.(comb, actionType, helpTargetCombatantId);
  }

  const myActiveTurnCombatant =
    !isDm &&
    activeTurnCombatant &&
    activeTurnCombatant.character_id !== null &&
    ownedCharSet.has(activeTurnCombatant.character_id)
      ? activeTurnCombatant
      : null;

  const myOwnedCombatant = useMemo(() => {
    if (isDm) return null;
    if (myActiveTurnCombatant) return myActiveTurnCombatant;
    return (
      visibleCombatants.find(
        (c) =>
          c.kind === "pc" &&
          c.character_id !== null &&
          ownedCharSet.has(c.character_id),
      ) ?? null
    );
  }, [isDm, myActiveTurnCombatant, visibleCombatants, ownedCharSet]);

  const isPlayerWaitingTurn =
    !isDm &&
    encounter.status === "active" &&
    !myActiveTurnCombatant &&
    Boolean(myOwnedCombatant);

  // Custom Turn Timer (DM configurable ON/OFF & duration): resets cleanly on turn/config/DM reset!
  const turnTimerKey = `${encounter.id}:${encounter.round_number}:${activeTurnId ?? ""}:${encounter.status}:${turnChangeNonce}:${turnTimerEnabled ? 1 : 0}:${effectiveTurnTimerDuration}`;
  const turnSecondsLeft =
    turnTimerState.key === turnTimerKey
      ? turnTimerState.seconds
      : effectiveTurnTimerDuration;

  const isPcTurnActiveForTimer =
    turnTimerEnabled &&
    encounter.status === "active" &&
    Boolean(activeTurnId) &&
    activeTurnCombatant?.kind === "pc" &&
    (activeTurnCombatant.hp_current ?? 0) > 0;

  // When turn timer hits 0 on player's turn (and timer is ON), player automatically enters Read/Preview Mode until DM resets or advances turn!
  const isTimerExpiredForPlayer =
    !isDm &&
    turnTimerEnabled &&
    isPcTurnActiveForTimer &&
    Boolean(myActiveTurnCombatant) &&
    turnSecondsLeft === 0;

  const isPlayerReadOnly =
    !isDm &&
    encounter.status === "active" &&
    (isPlayerWaitingTurn || isTimerExpiredForPlayer);

  const playerLockLabel = isTimerExpiredForPlayer
    ? "⏱️ Waktu Habis — Menunggu DM"
    : "⏳ Tunggu giliranmu";

  const monsterById = useMemo(
    () => new Map(monsters.map((m) => [m.id, m])),
    [monsters],
  );

  useEffect(() => {
    if (!isPcTurnActiveForTimer) return;
    const timerId = window.setInterval(() => {
      setTurnTimerState((prev) => {
        const current =
          prev.key === turnTimerKey ? prev.seconds : effectiveTurnTimerDuration;
        return {
          key: turnTimerKey,
          seconds: current > 0 ? current - 1 : 0,
        };
      });
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [isPcTurnActiveForTimer, turnTimerKey, effectiveTurnTimerDuration]);

  // Compute remaining movement (sq) & reachable 16x9 cells for Chess/Fire Emblem highlight (0% server load)
  const movementHighlightCombatant = isDm
    ? activeTurnCombatant
    : myActiveTurnCombatant;
  const movementHighlightData = useMemo(() => {
    if (
      encounter.status !== "active" ||
      !movementHighlightCombatant ||
      movementHighlightCombatant.hp_current <= 0
    ) {
      return null;
    }
    const isDashing = (movementHighlightCombatant.conditions ?? []).includes(
      "Dashing",
    );
    const maxSq = feetToSquares(
      isDashing
        ? movementHighlightCombatant.movement_max * 2
        : movementHighlightCombatant.movement_max,
    );
    const usedSq = feetToSquares(movementHighlightCombatant.movement_used);
    const remainingSq = Math.max(0, maxSq - usedSq);
    const originPos = computeDefaultTokenPos(
      movementHighlightCombatant,
      visibleCombatants,
    );
    const originCell = percentToGridCell(originPos.x, originPos.y);
    const cells =
      remainingSq > 0
        ? computeReachableCells(
            originCell,
            remainingSq,
            BATTLE_MAP_GRID_COLS,
            BATTLE_MAP_GRID_ROWS,
          )
        : [];
    return {
      combatantId: movementHighlightCombatant.id,
      originCell,
      originPos,
      remainingSq,
      maxSq,
      cells,
    };
  }, [encounter.status, movementHighlightCombatant, visibleCombatants]);

  // King-style Tap-to-Move (Ring 1 — max 8 adjacent cells, 1 sq straight/diagonal):
  // - Active for Player on their turn (unless 30s timer expired!)
  // - Active for DM in Rules Mode (`!dmFreeMode`) when a Monster's turn is active!
  // - Strictly blocks stepping onto ANY occupied cell (both enemies AND allies — zero token stacking!)
  const kingStepActor = !isDm
    ? !isTimerExpiredForPlayer
      ? myActiveTurnCombatant
      : null
    : !dmFreeMode && activeTurnCombatant?.kind === "monster"
      ? activeTurnCombatant
      : null;

  const kingStepData = useMemo(() => {
    if (
      encounter.status !== "active" ||
      !kingStepActor ||
      kingStepActor.hp_current <= 0 ||
      targetingMode !== null
    ) {
      return null;
    }
    const isDashing = (kingStepActor.conditions ?? []).includes("Dashing");
    const isDisengaged = (kingStepActor.conditions ?? []).some(
      (c) => c === "Disengaged" || c === "Disengaging",
    );
    const maxSq = feetToSquares(
      isDashing
        ? kingStepActor.movement_max * 2
        : kingStepActor.movement_max,
    );
    const remainingSq = Math.max(
      0,
      maxSq - feetToSquares(kingStepActor.movement_used),
    );
    if (remainingSq <= 0) return null;

    const originPos = computeDefaultTokenPos(
      kingStepActor,
      visibleCombatants,
    );
    const originCell = percentToGridCell(originPos.x, originPos.y);
    const enemyCells = visibleCombatants
      .filter(
        (c) =>
          c.id !== kingStepActor.id &&
          c.hp_current > 0 &&
          isOffensiveOpponent({
            attackerKind: kingStepActor.kind,
            attackerId: kingStepActor.id,
            targetKind: c.kind,
            targetId: c.id,
            isPvpDuel: isPvpDuelEncounter({ description: encounter.description }),
          }),
      )
      .map((c) => {
        const p = computeDefaultTokenPos(c, visibleCombatants);
        return percentToGridCell(p.x, p.y);
      });

    // Strict occupancy: neither enemies NOR allies can be stepped on (zero stacking!)
    const occupiedCells = visibleCombatants
      .filter((c) => c.id !== kingStepActor.id && c.hp_current > 0)
      .map((c) => {
        const p = computeDefaultTokenPos(c, visibleCombatants);
        return percentToGridCell(p.x, p.y);
      });

    const cells = computeKingStepCells({
      originCell,
      enemyCells,
      occupiedCells,
      isDisengaged,
      cols: BATTLE_MAP_GRID_COLS,
      rows: BATTLE_MAP_GRID_ROWS,
    });

    return {
      combatantId: kingStepActor.id,
      actor: kingStepActor,
      originPos,
      originCell,
      remainingSq,
      cells,
    };
  }, [
    encounter.status,
    encounter.description,
    kingStepActor,
    targetingMode,
    visibleCombatants,
  ]);

  // Active Quick-Weapon metadata + Auto 1-Tap Direct Attack emerald targets (also available in read/preview mode while waiting turn!)
  const quickWeaponOwnerCombatant = myActiveTurnCombatant ?? myOwnedCombatant;
  const activeQuickWeaponMeta = useMemo(() => {
    if (!quickWeaponOwnerCombatant) return null;
    const pc = quickWeaponOwnerCombatant.character_id
      ? partyCharMap.get(quickWeaponOwnerCombatant.character_id) ?? null
      : null;
    const weapons = pc?.weapons ?? [];
    const matchedSelected =
      selectedWeaponId === ""
        ? null
        : selectedWeaponId
          ? weapons.find((w) => w.id === selectedWeaponId) ?? null
          : weapons.find((w) => w.equipped) ?? weapons[0] ?? null;
    const weaponId =
      selectedWeaponId === "" ? "" : (matchedSelected?.id ?? "");
    const weaponName =
      matchedSelected?.name ??
      pc?.unarmedAttack.weaponName ??
      "Tangan Kosong";
    const isRanged = Boolean(matchedSelected?.ranged);
    const rangeSpec = getWeaponRangeSquares(weaponName, isRanged);

    const autoInRangeEnemyIds = new Set<string>();
    if (
      !isDm &&
      encounter.status === "active" &&
      myActiveTurnCombatant &&
      myActiveTurnCombatant.hp_current > 0 &&
      !myActiveTurnCombatant.action_used &&
      !targetingMode
    ) {
      const originPos = computeDefaultTokenPos(
        myActiveTurnCombatant,
        visibleCombatants,
      );
      const originCell = percentToGridCell(originPos.x, originPos.y);
      for (const c of visibleCombatants) {
        if (
          c.hp_current <= 0 ||
          !isOffensiveOpponent({
            attackerKind: myActiveTurnCombatant.kind,
            attackerId: myActiveTurnCombatant.id,
            targetKind: c.kind,
            targetId: c.id,
            isPvpDuel: isPvpDuelEncounter({ description: encounter.description }),
          })
        ) {
          continue;
        }
        const cPos = computeDefaultTokenPos(c, visibleCombatants);
        const distSq = chebyshevGridDistance(
          originCell,
          percentToGridCell(cPos.x, cPos.y),
        );
        if (distSq <= rangeSpec.maxSq) {
          autoInRangeEnemyIds.add(c.id);
        }
      }
    }

    const classProfs = getDefaultWeaponProficienciesForClass(pc?.class_slug);
    const enrichedWeapons = weapons.map((w) => ({
      ...w,
      isProficient: isWeaponProficientForClass(
        { name: w.name, category: "weapon" },
        classProfs,
        pc?.class_slug,
      ),
    }));
    const proficientWeapons = enrichedWeapons.filter((w) => w.isProficient);
    const nonProficientCount = enrichedWeapons.length - proficientWeapons.length;
    const damageDice =
      matchedSelected?.damageDice ?? pc?.unarmedAttack.damageDice ?? "1d4";
    const isProficient = matchedSelected
      ? isWeaponProficientForClass(
          { name: matchedSelected.name, category: "weapon" },
          classProfs,
          pc?.class_slug,
        )
      : true;

    return {
      pc,
      weapons: enrichedWeapons,
      proficientWeapons,
      nonProficientCount,
      weaponId,
      weaponName,
      damageDice,
      isProficient,
      isRanged,
      rangeSpec,
      autoInRangeEnemyIds,
    };
  }, [
    quickWeaponOwnerCombatant,
    myActiveTurnCombatant,
    encounter.description,
    partyCharMap,
    selectedWeaponId,
    isDm,
    encounter.status,
    targetingMode,
    visibleCombatants,
  ]);

  // Conditional 🟣 Shield (+5 AC): ONLY visible when an owned PC is actively targeted by an enemy attack AND has Shield + Lv 1+ slot + Reaction ready!
  const shieldReactionCombatant = useMemo(() => {
    if (
      isDm ||
      encounter.status !== "active" ||
      !onCastShieldReaction ||
      !pendingShieldPrompt
    ) {
      return null;
    }
    const c = visibleCombatants.find(
      (x) => x.id === pendingShieldPrompt.targetCombatantId,
    );
    if (
      !c ||
      c.kind !== "pc" ||
      c.hp_current <= 0 ||
      c.reaction_used ||
      !c.character_id ||
      !ownedCharSet.has(c.character_id)
    ) {
      return null;
    }
    if ((c.conditions ?? []).includes("Shield (+5 AC)")) return null;
    const pc = partyCharMap.get(c.character_id);
    if (!pc) return null;
    const knowsShield = pc.spells.some(
      (sp) =>
        sp.slug === "shield" || sp.name.trim().toLowerCase() === "shield",
    );
    if (!knowsShield) return null;
    const hasSlot = Object.entries(pc.spellSlots ?? {}).some(
      ([lvl, s]) => Number(lvl) >= 1 && s && s.used < s.max,
    );
    return hasSlot ? c : null;
  }, [
    isDm,
    encounter.status,
    onCastShieldReaction,
    pendingShieldPrompt,
    visibleCombatants,
    ownedCharSet,
    partyCharMap,
  ]);

  // Active Opportunity Attack reaction target for the current player
  const activeOpportunityReactor = useMemo(() => {
    if (
      isDm ||
      encounter.status !== "active" ||
      !pendingOpportunityAttack ||
      !onExecuteOpportunityAttack
    ) {
      return null;
    }
    const reactor = visibleCombatants.find(
      (c) =>
        c.id === pendingOpportunityAttack.reactorCombatantId &&
        c.hp_current > 0 &&
        !c.reaction_used &&
        c.character_id !== null &&
        ownedCharSet.has(c.character_id),
    );
    if (!reactor) return null;
    const targetAlive = visibleCombatants.some(
      (c) => c.id === pendingOpportunityAttack.moverId && c.hp_current > 0,
    );
    if (!targetAlive) return null;
    return {
      reactor,
      moverId: pendingOpportunityAttack.moverId,
      moverName: pendingOpportunityAttack.moverName,
    };
  }, [
    isDm,
    encounter.status,
    pendingOpportunityAttack,
    onExecuteOpportunityAttack,
    visibleCombatants,
    ownedCharSet,
  ]);

  // Compute active Toggle Targeting Mode metadata (range spec, eligible targets, in-range emerald tokens!)
  const targetingMeta = useMemo(() => {
    if (!targetingMode) return null;
    const actor = visibleCombatants.find((c) => c.id === targetingMode.actorId);
    if (!actor || actor.hp_current <= 0) return null;
    const pc = actor.character_id ? partyCharMap.get(actor.character_id) ?? null : null;
    const actorPos = computeDefaultTokenPos(actor, visibleCombatants);
    const actorCell = percentToGridCell(actorPos.x, actorPos.y);

    if (targetingMode.kind === "attack") {
      const chosenWeapon =
        pc?.weapons.find((w) => w.id === targetingMode.weaponId) ?? null;
      const weaponName =
        chosenWeapon?.name ??
        pc?.unarmedAttack.weaponName ??
        "Serangan Melee";
      const rangeSpec = getWeaponRangeSquares(weaponName, chosenWeapon?.ranged);

      const validTargetIds = new Set<string>();
      const inRangeTargetIds = new Set<string>();
      for (const c of visibleCombatants) {
        if (c.id === actor.id || c.hp_current <= 0) continue;
        const isValidEnemy = isDm
          ? true
          : isOffensiveOpponent({
              attackerKind: actor.kind,
              attackerId: actor.id,
              targetKind: c.kind,
              targetId: c.id,
              isPvpDuel,
            });
        if (!isValidEnemy) continue;
        validTargetIds.add(c.id);
        const cPos = computeDefaultTokenPos(c, visibleCombatants);
        const distSq = chebyshevGridDistance(
          actorCell,
          percentToGridCell(cPos.x, cPos.y),
        );
        if (distSq <= rangeSpec.maxSq) {
          inRangeTargetIds.add(c.id);
        }
      }

      return {
        kind: "attack" as const,
        actor,
        pc,
        actorCell,
        label: weaponName,
        rangeSpec,
        validTargetIds,
        inRangeTargetIds,
        spell: null,
        spellProfile: null,
        spellSummary: null,
      };
    }

    // Spell targeting mode
    const spell =
      pc?.spells.find((s) => s.spellId === targetingMode.spellId) ??
      pc?.spells[0] ??
      null;
    if (!spell || !pc) return null;

    const spellProfile = classifyCombatSpell({
      name: spell.name,
      slug: spell.slug,
      level: spell.level,
      rangeText: spell.rangeText,
      description: spell.description,
      casterLevel: pc.level,
    });
    const rangeSpec = getSpellRangeSquares(spell.rangeText);
    const spellSummary = formatSpellQuickSummary(spell, {
      casterLevel: pc.level,
      rangeSqLabel:
        rangeSpec.maxSq === 0
          ? "Diri Sendiri"
          : `${rangeSpec.maxSq} sq`,
    });

    const validTargetIds = new Set<string>();
    const inRangeTargetIds = new Set<string>();
    for (const c of visibleCombatants) {
      const isOffensive =
        spellProfile.category === "attack" ||
        spellProfile.category === "save" ||
        spellProfile.targetKind === "enemy";
      const isHeal = spellProfile.category === "heal";

      if (isOffensive) {
        if (c.id === actor.id || c.hp_current <= 0) continue;
        if (
          !isDm &&
          !isOffensiveOpponent({
            attackerKind: actor.kind,
            attackerId: actor.id,
            targetKind: c.kind,
            targetId: c.id,
            isPvpDuel,
          })
        ) {
          continue;
        }
      } else if (isHeal) {
        if (!isDm && c.kind === "monster") continue;
      } else {
        // Utility/Buff: self or allies
        if (!isDm && c.kind === "monster") continue;
      }

      validTargetIds.add(c.id);
      if (rangeSpec.maxSq === 0) {
        if (c.id === actor.id) inRangeTargetIds.add(c.id);
      } else {
        const cPos = computeDefaultTokenPos(c, visibleCombatants);
        const distSq = chebyshevGridDistance(
          actorCell,
          percentToGridCell(cPos.x, cPos.y),
        );
        if (distSq <= rangeSpec.maxSq) {
          inRangeTargetIds.add(c.id);
        }
      }
    }

    return {
      kind: "spell" as const,
      actor,
      pc,
      actorCell,
      label: spell.name,
      rangeSpec,
      validTargetIds,
      inRangeTargetIds,
      spell,
      spellProfile,
      spellSummary,
    };
  }, [targetingMode, visibleCombatants, partyCharMap, isDm, isPvpDuel]);

  const effectiveRangeOverlay = useMemo(() => {
    if (targetingMeta) {
      return {
        originCombatantId: targetingMeta.actor.id,
        label: targetingMeta.label,
        range: targetingMeta.rangeSpec,
      };
    }
    return activeRangeOverlay;
  }, [targetingMeta, activeRangeOverlay]);

  // Compute Attack / Spell range cells on 16x9 grid (translucent highlight, 0% server load)
  const attackRangeData = useMemo(() => {
    if (!effectiveRangeOverlay) return null;
    const originComb = visibleCombatants.find(
      (c) => c.id === effectiveRangeOverlay.originCombatantId,
    );
    if (!originComb) return null;
    const originPos = computeDefaultTokenPos(originComb, visibleCombatants);
    const originCell = percentToGridCell(originPos.x, originPos.y);
    const cells =
      effectiveRangeOverlay.range.maxSq > 0
        ? computeReachableCells(
            originCell,
            effectiveRangeOverlay.range.maxSq,
            BATTLE_MAP_GRID_COLS,
            BATTLE_MAP_GRID_ROWS,
          )
        : [];
    return {
      originComb,
      originCell,
      label: effectiveRangeOverlay.label,
      range: effectiveRangeOverlay.range,
      cells,
    };
  }, [effectiveRangeOverlay, visibleCombatants]);

  function enterAttackTargeting(actor: EncounterCombatantRow) {
    if (!isDm && actor.hp_current <= 0) {
      notifyMap(
        "💀 Karaktermu sedang K.O. (0 HP) — lempar Death Save saat giliranmu!",
        "error",
      );
      return;
    }
    if (targetingMode?.kind === "attack" && targetingMode.actorId === actor.id) {
      setTargetingMode(null);
      return;
    }
    if (!isDm && actor.action_used) {
      notifyMap(
        "Action sudah terpakai di giliran ini — kamu masih bisa memakai sisa gerak / Bonus Action, atau klik Akhiri Giliran.",
        "info",
      );
      return;
    }
    // DM controlling a non-PC monster keeps custom DM attack dialog
    if (isDm && !actor.character_id) {
      onQuickAttack?.(actor);
      return;
    }
    const pc = actor.character_id ? partyCharMap.get(actor.character_id) : null;
    const defaultWeapon =
      (selectedWeaponId && pc?.weapons.find((w) => w.id === selectedWeaponId)) ||
      pc?.weapons.find((w) => w.equipped) ||
      pc?.weapons[0] ||
      null;
    setSelectedTokenId(null);
    setWeaponDropupOpen(false);
    setPotionDropupOpen(false);
    setTargetingMode({
      kind: "attack",
      actorId: actor.id,
      weaponId: selectedWeaponId === "" ? "" : (defaultWeapon?.id ?? ""),
      spellId: "",
      recommendation: null,
    });
  }

  function enterSpellTargeting(actor: EncounterCombatantRow) {
    if (!isDm && actor.hp_current <= 0) {
      notifyMap(
        "💀 Karaktermu sedang K.O. (0 HP) — lempar Death Save saat giliranmu!",
        "error",
      );
      return;
    }
    if (targetingMode?.kind === "spell" && targetingMode.actorId === actor.id) {
      setTargetingMode(null);
      return;
    }
    const pc = actor.character_id ? partyCharMap.get(actor.character_id) : null;
    if (!pc || pc.spells.length === 0) {
      notifyMap(`${actor.name} belum memiliki spell di Spellbook.`, "info");
      return;
    }
    const firstEligible = pc.spells.find(
      (sp) =>
        evaluateSpellCastEligibility({
          castingTime: sp.castingTime,
          spellName: sp.name,
          spellLevel: sp.level,
          actionUsed: actor.action_used,
          bonusActionUsed: actor.bonus_action_used,
          reactionUsed: actor.reaction_used,
          spellSlots: pc.spellSlots,
          isDm,
        }).allowed,
    );
    if (!firstEligible) {
      notifyMap(
        actor.action_used
          ? "Action sudah terpakai dan tidak ada spell Bonus Action yang tersedia."
          : "Tidak ada spell yang dapat dirapal saat ini (Slot habis).",
        "info",
      );
      return;
    }
    setSelectedTokenId(null);
    setTargetingMode({
      kind: "spell",
      actorId: actor.id,
      weaponId: "",
      spellId: firstEligible.spellId,
      recommendation: null,
    });
  }

  function openMiniAttackConfirm(opts: {
    attacker: EncounterCombatantRow;
    target: EncounterCombatantRow;
    inventoryItemId: string | null;
    weaponName: string;
  }) {
    const pc = opts.attacker.character_id
      ? partyCharMap.get(opts.attacker.character_id) ?? null
      : null;
    const weapon = opts.inventoryItemId
      ? pc?.weapons.find((w) => w.id === opts.inventoryItemId) ?? null
      : null;
    const damageDice =
      weapon?.damageDice ?? pc?.unarmedAttack.damageDice ?? "1d4";
    const isRanged = Boolean(weapon?.ranged);
    const classProfs = getDefaultWeaponProficienciesForClass(pc?.class_slug);
    const isProficient = weapon
      ? isWeaponProficientForClass(
          { name: weapon.name, category: "weapon" },
          classProfs,
          pc?.class_slug,
        )
      : true;

    const disadvantageReasons: string[] = [];
    // Check ranged attack in melee (living enemy within 1 sq!)
    if (isRanged) {
      const atkPos = computeDefaultTokenPos(opts.attacker, visibleCombatants);
      const atkCell = percentToGridCell(atkPos.x, atkPos.y);
      const adjEnemy = visibleCombatants.find((c) => {
        if (c.kind !== "monster" || c.hp_current <= 0) return false;
        const p = computeDefaultTokenPos(c, visibleCombatants);
        return chebyshevGridDistance(atkCell, percentToGridCell(p.x, p.y)) <= 1;
      });
      if (adjEnemy) {
        disadvantageReasons.push(
          `Menembak jarak jauh saat ${adjEnemy.name} berada di jarak 1 sq`,
        );
      }
    }
    // Check attacker disadvantage conditions
    const disConds = (opts.attacker.conditions ?? []).filter((c) =>
      ["poisoned", "prone", "blinded", "restrained", "frightened"].includes(
        c.trim().toLowerCase(),
      ),
    );
    if (disConds.length > 0) {
      disadvantageReasons.push(`Kondisi aktif: ${disConds.join(", ")}`);
    }
    if ((opts.target.conditions ?? []).includes("Dodging")) {
      disadvantageReasons.push(`${opts.target.name} sedang Dodge`);
    }

    setSelectedTokenId(null);
    setWeaponDropupOpen(false);
    setPotionDropupOpen(false);
    setTargetingMode(null);
    setAttackConfirm({
      attacker: opts.attacker,
      target: opts.target,
      inventoryItemId: opts.inventoryItemId,
      weaponName: opts.weaponName,
      damageDice,
      isRanged,
      isProficient,
      disadvantageReasons,
      showDamageHelp: false,
    });
  }

  function handlePotionItemClick(
    giver: EncounterCombatantRow,
    itemId: string,
    itemName: string,
  ) {
    setPotionDropupOpen(false);
    if (!onUseConsumable) return;
    const giverPos = computeDefaultTokenPos(giver, visibleCombatants);
    const giverCell = percentToGridCell(giverPos.x, giverPos.y);
    const adjacentAllies = visibleCombatants.filter((c) => {
      if (c.id === giver.id || c.kind === "monster") return false;
      const p = computeDefaultTokenPos(c, visibleCombatants);
      return chebyshevGridDistance(giverCell, percentToGridCell(p.x, p.y)) <= 1;
    });
    if (adjacentAllies.length > 0) {
      setPotionTargetConfirm({
        giver,
        itemId,
        itemName,
        adjacentAllies,
      });
      return;
    }
    onUseConsumable(giver, itemId, giver.id);
  }

  function handleTargetingTokenTap(targetComb: EncounterCombatantRow): boolean {
    if (!targetingMeta || !targetingMode) return false;
    const { actor, pc, actorCell, validTargetIds, inRangeTargetIds } = targetingMeta;

    // Clicking own token during attack cancels/selects self unless heal/utility self spell
    const isEnemySpell =
      targetingMeta.kind === "attack" ||
      targetingMeta.spellProfile?.category === "attack" ||
      targetingMeta.spellProfile?.category === "save" ||
      targetingMeta.spellProfile?.targetKind === "enemy";
    if (targetComb.id === actor.id && isEnemySpell) {
      notifyMap(
        "Spell/serangan ini wajib menargetkan MUSUH (bukan diri sendiri)!",
        "info",
      );
      return true;
    }

    // Anti Friendly-Fire feedback when player taps ally during offensive attack/spell
    if (!validTargetIds.has(targetComb.id)) {
      if (isEnemySpell) {
        notifyMap(
          "Anti Friendly-Fire: tap token musuh yang menyala hijau di peta!",
          "info",
        );
      } else {
        notifyMap("Pilih dirimu atau rekan satu party untuk spell ini.", "info");
      }
      return true;
    }

    // Target IS IN RANGE -> Open ~260px Mini Attack Confirm for weapons, or cast spell immediately!
    if (inRangeTargetIds.has(targetComb.id)) {
      if (targetingMeta.kind === "attack") {
        if (onDirectAttackTarget) {
          openMiniAttackConfirm({
            attacker: actor,
            target: targetComb,
            inventoryItemId: targetingMode.weaponId || null,
            weaponName: targetingMeta.label,
          });
        } else {
          onQuickAttack?.(actor, targetComb.id);
          setTargetingMode(null);
        }
        return true;
      }

      if (targetingMeta.spell) {
        if (onDirectCastSpell) {
          onDirectCastSpell({
            caster: actor,
            spellId: targetingMeta.spell.spellId,
            targetId: targetComb.id,
          });
        } else {
          onQuickSpell?.(actor, targetComb.id);
        }
        setTargetingMode(null);
        return true;
      }
    }

    // Target is OUT OF RANGE -> Smart recommendation check for alternative weapons or eligible spells!
    const targetPos = computeDefaultTokenPos(targetComb, visibleCombatants);
    const distSq = chebyshevGridDistance(
      actorCell,
      percentToGridCell(targetPos.x, targetPos.y),
    );

    if (pc) {
      // 1. Check other weapons (only if Action not yet used or DM)
      if (isDm || !actor.action_used) {
        const altWeapon = pc.weapons.find((w) => {
          if (targetingMode.kind === "attack" && w.id === targetingMode.weaponId) {
            return false;
          }
          const spec = getWeaponRangeSquares(w.name, w.ranged);
          return distSq <= spec.maxSq;
        });
        if (altWeapon) {
          setTargetingMode((prev) =>
            prev
              ? {
                  ...prev,
                  recommendation: {
                    message: `${targetingMeta.label} terlalu jauh (${distSq} sq) — ganti ke ${altWeapon.name}?`,
                    switchKind: "attack",
                    switchId: altWeapon.id,
                    switchLabel: altWeapon.name,
                  },
                }
              : null,
          );
          return true;
        }
      }

      // 2. Check eligible offensive/heal spells that reach `distSq`
      const wantHeal = targetingMeta.spellProfile?.category === "heal";
      const altSpell = pc.spells.find((sp) => {
        if (targetingMode.kind === "spell" && sp.spellId === targetingMode.spellId) {
          return false;
        }
        const elig = evaluateSpellCastEligibility({
          castingTime: sp.castingTime,
          spellName: sp.name,
          spellLevel: sp.level,
          actionUsed: actor.action_used,
          bonusActionUsed: actor.bonus_action_used,
          reactionUsed: actor.reaction_used,
          spellSlots: pc.spellSlots,
          isDm,
        });
        if (!elig.allowed) return false;
        const prof = classifyCombatSpell({
          name: sp.name,
          slug: sp.slug,
          level: sp.level,
          rangeText: sp.rangeText,
          description: sp.description,
          casterLevel: pc.level,
        });
        const matchesKind = wantHeal
          ? prof.category === "heal"
          : prof.category === "attack" || prof.category === "save";
        if (!matchesKind) return false;
        const spec = getSpellRangeSquares(sp.rangeText);
        return distSq <= spec.maxSq;
      });
      if (altSpell) {
        setTargetingMode((prev) =>
          prev
            ? {
                ...prev,
                recommendation: {
                  message: `${targetingMeta.label} terlalu jauh (${distSq} sq) — ganti ke ${altSpell.name}?`,
                  switchKind: "spell",
                  switchId: altSpell.spellId,
                  switchLabel: altSpell.name,
                },
              }
            : null,
        );
        return true;
      }
    }

    // Nothing reaches -> concise anti-clutter top-center pill
    setTargetingMode((prev) => (prev ? { ...prev, recommendation: null } : null));
    notifyMap(
      "Target terlalu jauh — dekati musuh dulu atau klik Batal lalu pakai Dash!",
      "error",
    );
    return true;
  }

  const selectedCombatant =
    visibleCombatants.find((c) => c.id === selectedTokenId) ?? null;

  function getTokenMovePermission(comb: EncounterCombatantRow) {
    const isOwnedToken =
      comb.character_id !== null && ownedCharSet.has(comb.character_id);
    return canPlayerMoveToken({
      isDm,
      isOwnedToken,
      encounterStatus: encounter.status,
      isActiveTurn: comb.id === activeTurnId,
    });
  }

  function canDragToken(comb: EncounterCombatantRow): boolean {
    // Active combat for players uses King-style 1-step Tap-to-Move (leaves map stationary & anti-bug on iOS!)
    if (!isDm && encounter.status === "active") return false;
    // DM in Rules Mode (`!dmFreeMode`) uses Tap-to-Move during active combat; enable `👑 Mode Bebas DM` to freely drag any token!
    if (isDm && encounter.status === "active" && !dmFreeMode) return false;
    return getTokenMovePermission(comb).allowed;
  }

  /** Opens the Unified 2-Step Tap Target Popup for Player (enemy/ally/self) or DM Monster turn vs PC */
  function openUnifiedPopupForToken(
    comb: EncounterCombatantRow,
    initialStep: "menu" | "weapons" | "spells" = "menu",
  ): boolean {
    if (encounter.status !== "active") return false;

    if (!isDm) {
      const playerActor = myActiveTurnCombatant ?? myOwnedCombatant;
      if (!playerActor) return false;
      const role: TargetPopupRole =
        comb.id === playerActor.id
          ? "self"
          : isOffensiveOpponent({
                attackerKind: playerActor.kind,
                attackerId: playerActor.id,
                targetKind: comb.kind,
                targetId: comb.id,
                isPvpDuel,
              })
            ? "enemy"
            : "ally";
      setSelectedTokenId(null);
      setWeaponDropupOpen(false);
      setPotionDropupOpen(false);
      setClassTrayOpen(false);
      setUnifiedPopup({
        role,
        actorId: playerActor.id,
        targetId: comb.id,
        initialStep,
      });
      return true;
    }

    // DM in Rules Mode (`!dmFreeMode`) on an active Monster's turn tapping a PC (or self/ally monster if it has spells!)
    if (
      isDm &&
      !dmFreeMode &&
      activeTurnCombatant &&
      activeTurnCombatant.kind === "monster" &&
      activeTurnCombatant.hp_current > 0
    ) {
      const activeMonsterSpells = activeTurnCombatant.monster_id
        ? extractMonsterSpells(
            monsterById.get(activeTurnCombatant.monster_id)?.actions,
          )
        : [];
      if (comb.kind === "pc" || activeMonsterSpells.length > 0) {
        setSelectedTokenId(null);
        setUnifiedPopup({
          role: "dm_monster_vs_pc",
          actorId: activeTurnCombatant.id,
          targetId: comb.id,
          initialStep: "weapons",
        });
        return true;
      }
    }

    return false;
  }

  function handlePointerDown(
    e: React.PointerEvent<HTMLDivElement>,
    comb: EncounterCombatantRow,
  ) {
    e.stopPropagation();
    suppressStageClickRef.current = true;

    // Unified 2-Step Tap Target for active combat (Player tapping enemy/ally/self, or DM Monster tapping PC in Rules Mode!)
    if (!targetingMode && openUnifiedPopupForToken(comb)) {
      window.setTimeout(() => {
        suppressStageClickRef.current = false;
      }, 140);
      return;
    }

    // Intercept token tap when Mode Bidik is active
    if (targetingMode && handleTargetingTokenTap(comb)) {
      window.setTimeout(() => {
        suppressStageClickRef.current = false;
      }, 120);
      return;
    }

    const initial =
      localPositions[comb.id] ?? computeDefaultTokenPos(comb, visibleCombatants);
    setSelectedTokenId(comb.id);

    // Players in active combat (and DM monsters in Rules Mode) move via Tap-to-Move King squares — never start drag
    if (
      (!isDm && encounter.status === "active") ||
      (isDm &&
        encounter.status === "active" &&
        !dmFreeMode &&
        comb.kind === "monster")
    ) {
      window.setTimeout(() => {
        suppressStageClickRef.current = false;
      }, 120);
      return;
    }

    const perm = getTokenMovePermission(comb);
    if (!perm.allowed) {
      // Never return silently when a player attempts to drag a locked token — show clear feedback!
      if (!isDm) {
        const isMyToken =
          comb.character_id !== null && ownedCharSet.has(comb.character_id);
        if (isMyToken || comb.kind === "pc") {
          notifyMap(
            `⏳ ${perm.reason ?? "Token tidak dapat digeser saat ini."}`,
            "info",
          );
        }
      }
      window.setTimeout(() => {
        suppressStageClickRef.current = false;
      }, 120);
      return;
    }

    // Lock drag immediately when player's character is K.O. (0 HP) during active combat
    if (!isDm && encounter.status === "active" && comb.hp_current <= 0) {
      notifyMap(
        "💀 Karaktermu sedang K.O. (0 HP) — tidak bisa bergerak! Lempar Death Save saat giliranmu.",
        "error",
      );
      window.setTimeout(() => {
        suppressStageClickRef.current = false;
      }, 120);
      return;
    }

    // Lock drag immediately when remaining movement is 0 sq during active combat (non-DM)
    if (!isDm && encounter.status === "active") {
      const isDashing = (comb.conditions ?? []).includes("Dashing");
      const maxSq = feetToSquares(
        isDashing ? comb.movement_max * 2 : comb.movement_max,
      );
      const remSq = Math.max(0, maxSq - feetToSquares(comb.movement_used));
      if (remSq <= 0) {
        notifyMap(
          "Sisa gerak habis (0 sq) — gunakan Dash atau Akhiri Giliran.",
          "error",
        );
        window.setTimeout(() => {
          suppressStageClickRef.current = false;
        }, 120);
        return;
      }
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingId(comb.id);
    dragRef.current = {
      combatantId: comb.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
      lastX: initial.x,
      lastY: initial.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || !stageRef.current) return;
    e.stopPropagation();

    const dist = Math.hypot(
      e.clientX - drag.startClientX,
      e.clientY - drag.startClientY,
    );
    if (dist > 4) {
      drag.moved = true;
    }

    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    // Account for CSS 90deg clockwise rotation fallback (iPhone / Safari landscape mode)
    const rawX = cssRotated
      ? ((e.clientY - rect.top) / rect.height) * 100
      : ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = cssRotated
      ? (1 - (e.clientX - rect.left) / rect.width) * 100
      : ((e.clientY - rect.top) / rect.height) * 100;
    const clampedX = Math.max(3, Math.min(97, Math.round(rawX * 10) / 10));
    const clampedY = Math.max(5, Math.min(95, Math.round(rawY * 10) / 10));

    drag.lastX = clampedX;
    drag.lastY = clampedY;
    setLocalPositions((prev) => ({
      ...prev,
      [drag.combatantId]: { x: clampedX, y: clampedY },
    }));
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setDraggingId(null);
    // Keep the dragged or clicked token selected so the bottom action bar stays open!
    setSelectedTokenId(drag.combatantId);
    suppressStageClickRef.current = true;
    window.setTimeout(() => {
      suppressStageClickRef.current = false;
    }, 150);

    if (drag.moved) {
      // Mandatory Snap-to-Grid: always lock token squarely into the center of the nearest 16x9 grid cell
      const snapped = snapPercentToGridCenter(drag.lastX, drag.lastY);
      const comb = visibleCombatants.find((c) => c.id === drag.combatantId);
      const originPos = comb
        ? computeDefaultTokenPos(comb, visibleCombatants)
        : null;
      if (!isDm && encounter.status === "active" && comb && originPos) {
        const originCell = percentToGridCell(originPos.x, originPos.y);
        const movedSq = chebyshevGridDistance(originCell, {
          col: snapped.col,
          row: snapped.row,
        });
        const isDashing = (comb.conditions ?? []).includes("Dashing");
        const maxSq = feetToSquares(
          isDashing ? comb.movement_max * 2 : comb.movement_max,
        );
        const remainingSq = Math.max(
          0,
          maxSq - feetToSquares(comb.movement_used),
        );
        if (remainingSq <= 0) {
          setLocalPositions((prev) => {
            const next = { ...prev };
            delete next[drag.combatantId];
            return next;
          });
          notifyMap(
            "Sisa gerak habis (0 sq) — gunakan Dash atau Akhiri Giliran.",
            "error",
          );
          return;
        }
        if (movedSq > remainingSq) {
          // Reject drop outside Chess movement highlight cleanly and snap back to origin!
          setLocalPositions((prev) => {
            const next = { ...prev };
            delete next[drag.combatantId];
            return next;
          });
          notifyMap(
            `Jarak terlalu jauh! Sisa gerakmu hanya ${remainingSq} sq.`,
            "error",
          );
          return;
        }
      }
      if (comb && originPos) {
        setMoveHistory((prev) =>
          pushTokenMoveHistory(prev, {
            combatantId: comb.id,
            x: originPos.x,
            y: originPos.y,
            movementUsed: comb.movement_used,
          }),
        );
      }
      setLocalPositions((prev) => {
        const next = { ...prev };
        delete next[drag.combatantId];
        return next;
      });
      onMoveToken(drag.combatantId, snapped.x, snapped.y);
    }
  }

  function handleViewportPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    // Never let parent viewport pan/zoom steal an active token drag
    if (dragRef.current) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // 2-Finger Pinch-to-Zoom (100% client-side, 0% server requests)
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
      pinchStartRef.current = { dist: Math.max(1, dist), zoom };
      panRef.current = null;
      return;
    }

    if (zoom <= 1 || !viewportRef.current) return;
    panRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: viewportRef.current.scrollLeft,
      scrollTop: viewportRef.current.scrollTop,
      moved: false,
    };
  }

  function handleViewportPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Active 2-finger pinch zoom
    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const curDist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
      const nextZoom = clampPinchZoom(
        pinchStartRef.current.zoom * (curDist / pinchStartRef.current.dist),
      );
      setZoom(nextZoom);
      suppressStageClickRef.current = true;
      return;
    }

    const pan = panRef.current;
    if (!pan || pan.pointerId !== e.pointerId || !viewportRef.current) return;
    const dx = e.clientX - pan.startX;
    const dy = e.clientY - pan.startY;
    if (Math.hypot(dx, dy) > 4) {
      pan.moved = true;
    }
    if (!pan.moved) return;
    if (cssRotated) {
      viewportRef.current.scrollLeft = pan.scrollLeft - dy;
      viewportRef.current.scrollTop = pan.scrollTop + dx;
    } else {
      viewportRef.current.scrollLeft = pan.scrollLeft - dx;
      viewportRef.current.scrollTop = pan.scrollTop - dy;
    }
  }

  function handleViewportPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    const pan = panRef.current;
    if (!pan || pan.pointerId !== e.pointerId) return;
    if (pan.moved) {
      suppressStageClickRef.current = true;
      window.setTimeout(() => {
        suppressStageClickRef.current = false;
      }, 120);
    }
    panRef.current = null;
  }

  // iOS Safari 90° clockwise CSS-rotated safe-area mapping:
  // Physical top (Dynamic Island / status bar / clock / battery) -> rotated LEFT
  // Physical bottom (Home indicator) -> rotated RIGHT
  const hudSafeLeft = cssRotated
    ? "max(54px, calc(env(safe-area-inset-top) + 12px))"
    : "max(18px, env(safe-area-inset-left))";
  const hudSafeRight = cssRotated
    ? "max(28px, calc(env(safe-area-inset-bottom) + 10px))"
    : "max(18px, env(safe-area-inset-right))";
  const hudSafeTop = cssRotated
    ? "max(10px, env(safe-area-inset-right))"
    : "max(12px, env(safe-area-inset-top))";
  const hudSafeBottom = cssRotated
    ? "max(10px, env(safe-area-inset-left))"
    : "max(12px, env(safe-area-inset-bottom))";

  return (
    <div
      ref={fullscreenRootRef}
      className={cn(
        "rounded-lg border border-gold/35 bg-abyss/90 shadow-xl overflow-hidden",
        expanded
          ? cssRotated
            ? "fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 w-[100dvh] h-[100dvw] z-[45] flex flex-col rounded-none border-0 bg-abyss overflow-hidden overscroll-contain"
            : "fixed inset-0 h-dvh w-dvw z-[45] flex flex-col rounded-none border-0 bg-abyss overflow-hidden overscroll-contain"
          : "relative isolate z-0",
      )}
    >
      {/* Embedded Top Battle Map Toolbar (Hidden in Fullscreen v2 for 100% Edge-to-Edge Map!) */}
      {!expanded && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 border-b border-border bg-obsidian/95 px-2.5 sm:px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-display text-xs sm:text-sm font-semibold text-gold-bright">
            <Move className="size-3.5 text-gold" />
            Battle Map
          </span>
          <Badge
            variant="outline"
            className="border-gold/30 bg-abyss font-mono text-[10px] text-ink-secondary"
          >
            {visibleCombatants.length}
          </Badge>
          {isPvpDuel && (
            <Badge className="border border-amber-400/60 bg-amber-500/20 text-[10px] font-bold text-amber-200">
              ⚔️ Duel 1v1
            </Badge>
          )}
          {encounter.status === "active" && isPcTurnActiveForTimer && (
            <div className="inline-flex items-center gap-1">
              <Badge
                className={cn(
                  "font-mono text-[10px] font-bold border px-2 py-0.5 transition-colors",
                  turnSecondsLeft === 0
                    ? "animate-pulse border-crimson-soft bg-crimson-rpg/90 text-parchment"
                    : turnSecondsLeft <= 5
                      ? "border-amber-400/80 bg-amber-500/25 text-amber-200"
                      : "border-emerald-400/60 bg-emerald-950/75 text-emerald-200",
                )}
              >
                {turnSecondsLeft === 0
                  ? "⏱️ Waktu Habis — Menunggu DM"
                  : `⏱️ ${turnSecondsLeft} dtk`}
              </Badge>
              {isDm && onResetTurnTimer && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => onResetTurnTimer()}
                  title={`Reset Timer Giliran Pemain ke ${effectiveTurnTimerDuration} detik`}
                  className="inline-flex items-center gap-1 rounded border border-gold/50 bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold text-gold-bright hover:bg-gold/25 disabled:opacity-45"
                >
                  🔄 Reset Timer ({effectiveTurnTimerDuration}s)
                </button>
              )}
            </div>
          )}
          {isDm && encounter.status === "active" && (
            <button
              type="button"
              onClick={() => setDmFreeMode((v) => !v)}
              title={
                dmFreeMode
                  ? "Mode Bebas DM AKTIF: bebas drag token siapa saja tanpa batas sq/giliran"
                  : "Mode Aturan: Tap-to-Move 8 petak biru untuk monster & klik pemain untuk senjata SRD"
              }
              className={cn(
                "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold transition-colors",
                dmFreeMode
                  ? "border-gold-bright bg-gold text-abyss shadow"
                  : "border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15",
              )}
            >
              👑 {dmFreeMode ? "Mode Bebas: ON" : "Mode Bebas DM"}
            </button>
          )}
          {isPlayerWaitingTurn && (
            <Badge className="border border-gold/45 bg-abyss/90 text-[10px] font-semibold text-amber-200 px-2 py-0.5">
              ⏳ Tunggu giliranmu...
            </Badge>
          )}
          {isDm && (
            <div className="inline-flex items-center rounded border border-border bg-abyss p-0.5 text-[10px]">
              {(
                [
                  ["small", "Kecil"],
                  ["normal", "Normal"],
                  ["large", "Besar"],
                ] as const
              ).map(([sc, lbl]) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setTokenScale(sc)}
                  className={cn(
                    "rounded-xs px-1.5 py-0.5 font-medium transition-colors",
                    tokenScale === sc
                      ? "bg-gold text-abyss font-semibold"
                      : "text-ink-muted hover:text-parchment",
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
          {/* Undo & Redo in Battle Map Top Bar (compact, matching Landscape style, never overflows) */}
          {(isDm || Boolean(myActiveTurnCombatant) || encounter.status === "prep") && (
            <div className="inline-flex shrink-0 items-center gap-0.5 rounded border border-gold/40 bg-abyss p-0.5">
              <button
                type="button"
                disabled={
                  isPending ||
                  (onUndoTurn ? !canUndoTurn : moveHistory.past.length === 0)
                }
                onClick={() => {
                  if (onUndoTurn) onUndoTurn();
                  else handleUndoMove();
                }}
                title="Undo langkah giliran ini"
                aria-label="Undo"
                className="rounded px-1.5 py-0.5 text-[10.5px] font-semibold text-gold-bright transition-colors hover:bg-gold/15 disabled:opacity-35 whitespace-nowrap"
              >
                ↶ <span className="hidden sm:inline">Undo</span>
              </button>
              <button
                type="button"
                disabled={
                  isPending ||
                  (onRedoTurn ? !canRedoTurn : moveHistory.future.length === 0)
                }
                onClick={() => {
                  if (onRedoTurn) onRedoTurn();
                  else handleRedoMove();
                }}
                title="Redo langkah giliran ini"
                aria-label="Redo"
                className="rounded px-1.5 py-0.5 text-[10.5px] font-semibold text-gold-bright transition-colors hover:bg-gold/15 disabled:opacity-35 whitespace-nowrap"
              >
                ↷ <span className="hidden sm:inline">Redo</span>
              </button>
            </div>
          )}

          {/* Zoom Controls (100%–300% + 2-Finger Pinch-to-Zoom — 100% Client-Side!) */}
          <div className="inline-flex items-center rounded border border-border bg-abyss p-0.5">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => clampPinchZoom(z - 0.25))
              }
              disabled={zoom <= MIN_MAP_ZOOM}
              className="rounded p-1 text-ink-secondary hover:text-parchment disabled:opacity-35"
              aria-label="Perkecil peta"
            >
              <ZoomOut className="size-3" />
            </button>
            <span className="px-1 font-mono text-[10px] text-gold">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setZoom((z) => clampPinchZoom(z + 0.25))
              }
              disabled={zoom >= MAX_MAP_ZOOM}
              className="rounded p-1 text-ink-secondary hover:text-parchment disabled:opacity-35"
              aria-label="Perbesar peta"
            >
              <ZoomIn className="size-3" />
            </button>
            {zoom > MIN_MAP_ZOOM && (
              <button
                type="button"
                onClick={() => setZoom(MIN_MAP_ZOOM)}
                className="rounded p-1 text-ink-secondary hover:text-gold-bright"
                aria-label="Reset zoom"
              >
                <RotateCcw className="size-3" />
              </button>
            )}
          </div>

          {/* Label Density Toggle inside Fullscreen (Ringkas vs Semua) */}
          {expanded && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() =>
                setLabelMode((m) => (m === "compact" ? "all" : "compact"))
              }
              className={cn(
                "text-[11px]",
                labelMode === "all"
                  ? "border-gold bg-gold/20 text-gold-bright font-semibold"
                  : "border-border bg-abyss text-parchment hover:border-gold/40",
              )}
            >
              🏷️ {labelMode === "compact" ? "Nama: Ringkas" : "Nama: Semua"}
            </Button>
          )}

          {/* Manual Rotate (Landscape / Portrait) inside Fullscreen Mode */}
          {expanded && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => void handleToggleRotate()}
              className={cn(
                "text-[11px]",
                isLandscape
                  ? "border-gold bg-gold/20 text-gold-bright font-semibold"
                  : "border-border bg-abyss text-parchment hover:border-gold/40",
              )}
            >
              <RotateCw className="size-3.5" />
              <span>{isLandscape ? "Portrait" : "Putar"}</span>
            </Button>
          )}

          {isDm && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setMapPickerOpen((v) => !v)}
              className={cn(
                "text-[11px]",
                mapPickerOpen
                  ? "border-gold bg-gold/20 text-gold-bright"
                  : "border-border bg-abyss text-parchment hover:border-gold/40",
              )}
            >
              <ImageIcon className="size-3.5 text-gold" />
              <span className="hidden md:inline">Ganti Peta</span>
            </Button>
          )}

          <ActionTooltip
            content={{
              id: expanded
                ? "Keluar layar penuh (otomatis kembali Portrait)"
                : "Buka Battle Map layar penuh + Zoom & Putar",
              en: expanded
                ? "Exit fullscreen (auto-returns to Portrait)"
                : "Expand Battle Map fullscreen with Zoom & Rotate",
            }}
          >
            <Button
              type="button"
              size="icon-xs"
              variant="outline"
              onClick={() => {
                if (expanded) void handleExitFullscreen();
                else void handleEnterFullscreen();
              }}
              aria-label={expanded ? "Keluar layar penuh" : "Buka layar penuh"}
              className="border-gold/40 bg-abyss text-gold-bright hover:bg-gold/20"
            >
              {expanded ? (
                <Minimize2 className="size-3.5" />
              ) : (
                <Maximize2 className="size-3.5" />
              )}
            </Button>
          </ActionTooltip>
        </div>
      </div>
      )}

      {/* Fase Atur Formasi Banner (Prep Phase before Round 1 starts — includes DM anti-spoiler Visibility Toggle) */}
      {!expanded && encounter.status === "prep" && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/45 bg-gradient-to-r from-[#2c210e] via-obsidian to-[#141a24] px-3 py-2 text-xs">
          <div className="min-w-0 space-y-0.5">
            <p className="font-display font-bold text-amber-300 flex items-center gap-1.5">
              🛡️{" "}
              <GlossaryTerm term="fase_formasi" className="text-amber-200">
                Fase Formasi
              </GlossaryTerm>{" "}
              —{" "}
              {isDm
                ? "Atur Posisi Awal (Grid 16×9)"
                : "Menunggu DM mengatur posisi awal"}
            </p>
            <p className="text-[11px] text-ink-secondary">
              {isDm
                ? encounter.is_visible_to_players
                  ? "Formasi TERBUKA ke pemain — hanya DM yang dapat mengatur posisi token sebelum Ronde 1."
                  : "Encounter masih TERSEMBUNYI dari pemain (Anti-Spoiler). Klik 'Buka Formasi ke Pemain' saat siap!"
                : "DM sedang mengatur posisi token di peta. Bersiaplah melempar Initiative saat diminta DM."}
            </p>
          </div>
          {isDm && (
            <Badge
              variant="outline"
              className={cn(
                "shrink-0 text-[10.5px] font-semibold",
                encounter.is_visible_to_players
                  ? "border-sky-400/60 bg-sky-500/15 text-sky-200"
                  : "border-amber-400/60 bg-amber-500/15 text-amber-200",
              )}
            >
              {encounter.is_visible_to_players
                ? "👁️ Terbuka ke Pemain"
                : "🔒 Tersembunyi (Buka di Tab 🛡️ Fase Formasi)"}
            </Badge>
          )}
        </div>
      )}

      {/* Fullscreen Anti-Cluttered Thin 1-Line Top-Center Pill (below Initiative bar, NEVER covers top-right Undo/Redo/🏷️/🔄/×!) */}
      {expanded && inStageToast && (
        <div
          role="status"
          style={{
            top: `calc(${hudSafeTop} + 34px)`,
          }}
          className={cn(
            "pointer-events-none absolute left-1/2 -translate-x-1/2 z-[60] max-w-[74%] truncate whitespace-nowrap rounded-full border px-3 py-1 text-[10.5px] font-semibold shadow-xl backdrop-blur-md transition-opacity duration-200",
            inStageToast.tone === "error"
              ? "border-crimson-soft bg-crimson-rpg/92 text-parchment"
              : inStageToast.tone === "success"
                ? "border-emerald-400 bg-emerald-950/92 text-emerald-100"
                : "border-gold/70 bg-obsidian/92 text-gold-bright",
          )}
        >
          {inStageToast.message}
        </div>
      )}

      {/* Floating Eye Restore Button when HUD is Hidden in Fullscreen (100% map remains interactive!) */}
      {expanded && hudHidden && (
        <div
          style={{
            top: hudSafeTop,
            right: hudSafeRight,
          }}
          className="pointer-events-auto absolute z-40"
        >
          <button
            type="button"
            onClick={() => setHudHidden(false)}
            title="Tampilkan kembali UI Battle Map"
            aria-label="Tampilkan UI Battle Map"
            className="flex size-8 items-center justify-center rounded-full border border-gold-bright bg-obsidian/90 text-gold-bright shadow-xl backdrop-blur-md hover:bg-gold hover:text-abyss transition-colors"
          >
            <Eye className="size-4" />
          </button>
        </div>
      )}

      {/* Fullscreen Safe-Area Top HUD Bar (Compensates Dynamic Island / Clock / Battery in iOS cssRotated!) */}
      {expanded && !hudHidden && (
        <div
          style={{
            top: hudSafeTop,
            paddingLeft: hudSafeLeft,
            paddingRight: hudSafeRight,
          }}
          className="pointer-events-none absolute inset-x-0 z-30 box-border flex w-full max-w-full items-center justify-between gap-1.5"
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {visibleCombatants.length > 0 && (
              <div
                className={cn(
                  "pointer-events-auto flex min-w-0 items-center gap-1 overflow-hidden rounded-full border border-gold/40 bg-obsidian/78 px-2 py-0.5 backdrop-blur-md shadow-lg",
                  targetingMode && targetingMeta
                    ? "max-w-[44%]"
                    : cssRotated
                      ? "max-w-[54%]"
                      : "max-w-[58%]",
                )}
              >
                <Badge className="shrink-0 bg-gold/25 border border-gold/50 text-gold-bright font-mono text-[9.5px] px-1.5 py-0">
                  R{encounter.round_number}
                </Badge>
                <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pr-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,black_88%,transparent)]">
                  {visibleCombatants.map((c) => {
                    const isCActive = c.id === activeTurnId;
                    const isCSel = c.id === selectedTokenId;
                    const cPc = c.character_id ? partyCharMap.get(c.character_id) : null;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedTokenId(c.id)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-1.5 py-0 text-[9.5px] leading-5 font-medium shrink-0 transition-all",
                          isCActive
                            ? "border-gold-bright bg-gold text-abyss font-bold shadow"
                            : isCSel
                              ? "border-gold/70 bg-gold/20 text-gold-bright"
                              : "border-border/70 bg-abyss/80 text-parchment/85 hover:text-parchment",
                          c.hp_current <= 0 && "opacity-45 line-through",
                        )}
                      >
                        <span className="font-mono text-[8.5px] opacity-80">
                          {c.initiative}
                        </span>
                        <span className="max-w-[56px] truncate">
                          {cPc ? cPc.name : formatCompactTokenName(c.name, 8)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Pill Timer Giliran (⏱️ 10 dtk / Waktu Habis!) & Pill Tunggu Giliranmu di Bar Atas Fullscreen */}
            {isPvpDuel && (
              <span className="pointer-events-auto shrink-0 rounded-full border border-amber-400/65 bg-amber-500/20 px-2 py-0.5 text-[9.5px] font-bold text-amber-200 backdrop-blur-md shadow">
                ⚔️ Duel
              </span>
            )}
            {encounter.status === "active" && isPcTurnActiveForTimer && (
              <div className="pointer-events-auto inline-flex shrink-0 items-center gap-1">
                <span
                  className={cn(
                    "shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-bold backdrop-blur-md shadow-lg whitespace-nowrap",
                    turnSecondsLeft === 0
                      ? "animate-pulse border-crimson-soft bg-crimson-rpg/95 text-parchment"
                      : turnSecondsLeft <= 5
                        ? "border-amber-400/80 bg-amber-950/90 text-amber-200"
                        : "border-emerald-400/65 bg-emerald-950/88 text-emerald-200",
                  )}
                >
                  {turnSecondsLeft === 0
                    ? "⏱️ Waktu Habis — Menunggu DM"
                    : `⏱️ ${turnSecondsLeft} dtk`}
                </span>
                {isDm && onResetTurnTimer && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onResetTurnTimer()}
                    title={`Reset Timer Giliran ke ${effectiveTurnTimerDuration} detik`}
                    className="shrink-0 rounded-full border border-gold/60 bg-obsidian/90 px-2 py-0.5 text-[9px] font-bold text-gold-bright hover:bg-gold hover:text-abyss backdrop-blur-md shadow disabled:opacity-45 whitespace-nowrap"
                  >
                    🔄 {effectiveTurnTimerDuration}s
                  </button>
                )}
              </div>
            )}
            {isDm && encounter.status === "active" && (
              <button
                type="button"
                onClick={() => setDmFreeMode((v) => !v)}
                title={
                  dmFreeMode
                    ? "Mode Bebas DM AKTIF (drag bebas tanpa batas sq)"
                    : "Mode Aturan (Tap-to-Move monster & senjata SRD)"
                }
                className={cn(
                  "pointer-events-auto shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-bold backdrop-blur-md shadow whitespace-nowrap transition-colors",
                  dmFreeMode
                    ? "border-gold-bright bg-gold text-abyss"
                    : "border-gold/45 bg-obsidian/88 text-gold-bright hover:bg-gold/20",
                )}
              >
                👑 {dmFreeMode ? "Bebas: ON" : "Bebas"}
              </button>
            )}
            {isPlayerWaitingTurn && (
              <span className="pointer-events-auto shrink-0 rounded-full border border-gold/45 bg-obsidian/88 px-2 py-0.5 text-[9.5px] font-semibold text-amber-200 backdrop-blur-md shadow-lg whitespace-nowrap">
                ⏳ Tunggu giliranmu...
              </span>
            )}

            {/* Ultra-Compact Mode Bidik Pill moved into Top Bar (zero clutter at bottom of Battle Map!) */}
            {targetingMode && targetingMeta && (
              <div className="pointer-events-auto inline-flex min-w-0 max-w-[48%] items-center gap-1.5 rounded-full border border-emerald-400/75 bg-obsidian/92 px-2 py-0.5 text-[9.5px] font-semibold text-emerald-200 backdrop-blur-md shadow-xl">
                <span className="min-w-0 truncate">
                  {targetingMeta.kind === "attack"
                    ? `🎯 Tap musuh`
                    : targetingMeta.spell
                      ? `✨ ${formatCompactTokenName(targetingMeta.spell.name, 12)}`
                      : "✨ Tap target"}
                </span>
                {targetingMeta.kind === "spell" &&
                  targetingMeta.spell &&
                  targetingMeta.spellProfile?.targetKind !== "enemy" &&
                  (targetingMeta.spellProfile?.category === "utility" ||
                    targetingMeta.rangeSpec.maxSq === 0) && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (onDirectCastSpell) {
                          onDirectCastSpell({
                            caster: targetingMeta.actor,
                            spellId: targetingMeta.spell!.spellId,
                            targetId: targetingMeta.actor.id,
                          });
                        } else {
                          onQuickSpell?.(targetingMeta.actor, targetingMeta.actor.id);
                        }
                        setTargetingMode(null);
                      }}
                      className="shrink-0 rounded-full bg-sky-400 px-1.5 py-0 text-[9px] font-bold text-abyss hover:bg-sky-300"
                    >
                      ✨ Rapal
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setTargetingMode(null)}
                  className="shrink-0 rounded-full border border-crimson-soft/70 bg-crimson-rpg/35 px-1.5 py-0 text-[9px] font-bold text-parchment hover:bg-crimson-rpg"
                >
                  ✕ Batal
                </button>
              </div>
            )}
          </div>

          {/* Top-Right Compact Mini-Icons: 👁️ Hide UI, Rotate, Undo, Redo, 🏷️ Label, RefreshCw, ✕ Exit */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setCssRotated((v) => !v)}
              title={
                cssRotated
                  ? "Matikan Rotasi Paksa 90°"
                  : "Putar Layar 90° (Landscape Paksa)"
              }
              aria-label="Putar orientasi peta 90 derajat"
              className={cn(
                "flex size-7 items-center justify-center rounded-full border backdrop-blur-md shadow-lg transition-colors sm:hidden",
                cssRotated
                  ? "border-gold-bright bg-gold text-abyss"
                  : "border-gold/45 bg-obsidian/85 text-gold-bright hover:bg-gold hover:text-abyss",
              )}
            >
              <RotateCw className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setHudHidden(true)}
              title="Sembunyikan UI Battle Map (peta tetap interaktif)"
              aria-label="Sembunyikan UI Battle Map"
              className="flex size-7 items-center justify-center rounded-full border border-gold/45 bg-obsidian/85 text-gold-bright backdrop-blur-md shadow-lg hover:bg-gold hover:text-abyss transition-colors"
            >
              <Eye className="size-3.5" />
            </button>
            {(isDm || Boolean(myActiveTurnCombatant) || encounter.status === "prep") && (
              <div className="inline-flex items-center gap-0.5 rounded-full border border-gold/45 bg-obsidian/85 p-0.5 backdrop-blur-md shadow-lg">
                <button
                  type="button"
                  disabled={
                    isPending ||
                    (onUndoTurn ? !canUndoTurn : moveHistory.past.length === 0)
                  }
                  onClick={() => {
                    if (onUndoTurn) onUndoTurn();
                    else handleUndoMove();
                  }}
                  title="Undo langkah giliran ini"
                  aria-label="Undo"
                  className="flex size-6 items-center justify-center rounded-full text-xs font-bold text-gold-bright hover:bg-gold/20 disabled:opacity-35"
                >
                  ↩
                </button>
                <button
                  type="button"
                  disabled={
                    isPending ||
                    (onRedoTurn ? !canRedoTurn : moveHistory.future.length === 0)
                  }
                  onClick={() => {
                    if (onRedoTurn) onRedoTurn();
                    else handleRedoMove();
                  }}
                  title="Redo langkah giliran ini"
                  aria-label="Redo"
                  className="flex size-6 items-center justify-center rounded-full text-xs font-bold text-gold-bright hover:bg-gold/20 disabled:opacity-35"
                >
                  ↷
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() =>
                setLabelMode((m) => (m === "compact" ? "all" : "compact"))
              }
              title={
                labelMode === "compact"
                  ? "Label Nama: Ringkas (Klik untuk Semua)"
                  : "Label Nama: Semua (Klik untuk Ringkas)"
              }
              aria-label="Toggle kepadatan nama token"
              className={cn(
                "flex size-7 items-center justify-center rounded-full border text-[11px] backdrop-blur-md shadow-lg transition-colors",
                labelMode === "all"
                  ? "border-gold-bright bg-gold/85 text-abyss font-bold"
                  : "border-gold/40 bg-obsidian/75 text-parchment hover:border-gold-bright",
              )}
            >
              🏷️
            </button>
            <button
              type="button"
              onClick={handleSoftRefreshClick}
              disabled={softRefreshing}
              title="Sinkronkan Data — Segarkan status pertarungan terbaru"
              aria-label="Sinkronkan Data"
              className="flex size-7 items-center justify-center rounded-full border border-gold/55 bg-obsidian/95 text-gold-bright shadow-[0_6px_20px_rgba(0,0,0,0.7)] backdrop-blur-md transition-all hover:border-gold-bright hover:bg-gold hover:text-abyss active:scale-95 disabled:opacity-80"
            >
              <RefreshCw
                className={cn("size-3", softRefreshing && "animate-spin")}
              />
            </button>
            <button
              type="button"
              onClick={() => void handleExitFullscreen()}
              title="Keluar Layar Penuh"
              aria-label="Keluar Layar Penuh"
              className="flex size-7 items-center justify-center rounded-full border border-crimson-soft/70 bg-obsidian/80 text-parchment hover:bg-crimson-rpg backdrop-blur-md shadow-lg transition-colors"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Inline Battle Map Gallery & Upload Picker (DM Only) */}
      {isDm && mapPickerOpen && (
        <div className="border-b border-gold/25 bg-obsidian/95 px-3 py-2.5">
          <StoryAssetPicker
            kind="battle_map"
            value={mapUrl}
            userId={userId}
            label="Pilih gambar Battle Map dari galeri aset atau upload PNG/JPG sendiri:"
            onChange={(nextUrl) => {
              onUpdateMap({ battleMapUrl: nextUrl });
              setMapPickerOpen(false);
            }}
          />
        </div>
      )}

      {/* Scrollable Zoom + Pan Viewport */}
      <div
        ref={viewportRef}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={handleViewportPointerUp}
        className={cn(
          "relative overflow-auto bg-abyss",
          zoom > 1 && "cursor-grab active:cursor-grabbing",
          expanded
            ? zoom > 1
              ? "flex-1 flex items-start justify-start p-0 touch-none"
              : "flex-1 flex items-center justify-center p-0 touch-none"
            : "w-full",
        )}
      >
        <div
          ref={stageRef}
          onClick={() => {
            if (suppressStageClickRef.current) return;
            setSelectedTokenId(null);
            setWeaponDropupOpen(false);
            setPotionDropupOpen(false);
          }}
          style={{
            width: zoom > 1 ? `${zoom * 100}%` : "100%",
          }}
          className={cn(
            "relative aspect-[16/9] w-full shrink-0 select-none overflow-hidden bg-abyss",
            expanded && zoom === 1 && "max-h-full max-w-[1280px]",
          )}
        >
          {/* Battle Map Background */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mapUrl}
            alt={`Battle Map — ${encounter.name}`}
            draggable={false}
            className="pointer-events-none size-full object-cover"
          />

          {/* Subtle dark vignette for token readability */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-abyss/55 via-transparent to-abyss/25" />

          {/* Tactical Square Grid Overlay (Always shown in Prep / Dragging or when Grid is ON) */}
          {(showGrid || encounter.status === "prep" || Boolean(draggingId)) && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(232,228,220,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(232,228,220,0.22) 1px, transparent 1px)",
                backgroundSize: `${100 / BATTLE_MAP_GRID_COLS}% ${100 / BATTLE_MAP_GRID_ROWS}%`,
              }}
            />
          )}

          {/* Fixed 16×9 Movement Grid Highlight: Active Players & DM Monster (Rules Mode) get King-style Ring-1 Tap-to-Move! */}
          {kingStepData &&
          kingStepData.cells.length > 0 &&
          !attackRangeData ? (
            <div className="pointer-events-none absolute inset-0 z-[12]">
              {kingStepData.cells.map((cell) => (
                <button
                  key={`king-${cell.col}-${cell.row}`}
                  type="button"
                  disabled={isPending}
                  title={
                    cell.triggersOpportunityAttack
                      ? "⚠️ Pindah ke petak ini memicu Opportunity Attack dari musuh terdekat!"
                      : "Melangkah 1 petak (1 sq)"
                  }
                  aria-label={
                    cell.triggersOpportunityAttack
                      ? `Langkah 1 petak (memicu Opportunity Attack)`
                      : `Langkah 1 petak`
                  }
                  onPointerDown={(e) => {
                    e.stopPropagation();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isPending || !kingStepData?.actor) return;
                    setWeaponDropupOpen(false);
                    setPotionDropupOpen(false);
                    setSelectedTokenId(null);
                    setUnifiedPopup(null);
                    setMoveHistory((prev) =>
                      pushTokenMoveHistory(prev, {
                        combatantId: kingStepData.actor.id,
                        x: kingStepData.originPos.x,
                        y: kingStepData.originPos.y,
                        movementUsed: kingStepData.actor.movement_used,
                      }),
                    );
                    if (cell.triggersOpportunityAttack) {
                      notifyMap(
                        "⚠️ Meninggalkan musuh tanpa Disengage memicu Opportunity Attack!",
                        "info",
                      );
                    }
                    onMoveToken(
                      kingStepData.combatantId,
                      cell.centerX,
                      cell.centerY,
                    );
                  }}
                  className={cn(
                    "pointer-events-auto absolute flex items-center justify-center rounded-[2px] border-2 transition-all active:scale-95 disabled:opacity-45",
                    cell.triggersOpportunityAttack
                      ? "border-amber-400/95 bg-amber-500/30 text-amber-100 shadow-[inset_0_0_12px_rgba(251,191,36,0.45)] hover:bg-amber-500/45"
                      : "border-sky-300/85 bg-sky-400/28 text-sky-100 shadow-[inset_0_0_12px_rgba(56,189,248,0.4)] hover:bg-sky-400/45",
                  )}
                  style={{
                    left: `${(cell.col / BATTLE_MAP_GRID_COLS) * 100}%`,
                    top: `${(cell.row / BATTLE_MAP_GRID_ROWS) * 100}%`,
                    width: `${100 / BATTLE_MAP_GRID_COLS}%`,
                    height: `${100 / BATTLE_MAP_GRID_ROWS}%`,
                  }}
                >
                  {cell.triggersOpportunityAttack && (
                    <span className="pointer-events-none select-none text-[10px] sm:text-xs leading-none text-amber-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                      ⚠️
                    </span>
                  )}
                </button>
              ))}
            </div>
          ) : (
            isDm &&
            movementHighlightData &&
            movementHighlightData.cells.length > 0 &&
            !attackRangeData && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[5] transition-opacity duration-200"
              >
                {movementHighlightData.cells.map((cell) => (
                  <div
                    key={`mv-${cell.col}-${cell.row}`}
                    className="absolute border border-sky-300/30 bg-sky-400/18"
                    style={{
                      left: `${(cell.col / BATTLE_MAP_GRID_COLS) * 100}%`,
                      top: `${(cell.row / BATTLE_MAP_GRID_ROWS) * 100}%`,
                      width: `${100 / BATTLE_MAP_GRID_COLS}%`,
                      height: `${100 / BATTLE_MAP_GRID_ROWS}%`,
                    }}
                  />
                ))}
              </div>
            )
          )}

          {/* Weapon / Spell Tactical Attack Range Highlight (Red Translucent Grid, 0% server load) */}
          {attackRangeData && attackRangeData.cells.length > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[6] transition-opacity duration-200"
            >
              {attackRangeData.cells.map((cell) => (
                <div
                  key={`rng-${cell.col}-${cell.row}`}
                  className="absolute border border-crimson-soft/35 bg-crimson-rpg/20"
                  style={{
                    left: `${(cell.col / BATTLE_MAP_GRID_COLS) * 100}%`,
                    top: `${(cell.row / BATTLE_MAP_GRID_ROWS) * 100}%`,
                    width: `${100 / BATTLE_MAP_GRID_COLS}%`,
                    height: `${100 / BATTLE_MAP_GRID_ROWS}%`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Live Snap-to-Grid Target Cell Highlight while Dragging */}
          {draggingId &&
            (() => {
              const cur = localPositions[draggingId];
              if (!cur) return null;
              const snap = snapPercentToGridCenter(cur.x, cur.y);
              return (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute z-15 rounded-xs border-2 border-gold-bright bg-gold/25 shadow-[0_0_16px_rgba(212,175,55,0.65)] transition-all duration-75"
                  style={{
                    left: `${(snap.col / BATTLE_MAP_GRID_COLS) * 100}%`,
                    top: `${(snap.row / BATTLE_MAP_GRID_ROWS) * 100}%`,
                    width: `${100 / BATTLE_MAP_GRID_COLS}%`,
                    height: `${100 / BATTLE_MAP_GRID_ROWS}%`,
                  }}
                />
              );
            })()}

          {/* Draggable Circular Combatant Tokens */}
          {visibleCombatants.map((comb) => {
            const isDragging = comb.id === draggingId;
            const pos = isDragging
              ? (localPositions[comb.id] ??
                computeDefaultTokenPos(comb, visibleCombatants))
              : computeDefaultTokenPos(comb, visibleCombatants);
            const isTurn = comb.id === activeTurnId;
            const isSelected = comb.id === selectedTokenId;
            const isDead = comb.hp_current <= 0;
            const hpPct = Math.max(
              0,
              Math.min(100, Math.round((comb.hp_current / Math.max(1, comb.hp_max)) * 100)),
            );

            const pc = comb.character_id
              ? partyCharMap.get(comb.character_id)
              : null;
            const monsterSlug = comb.monster_id
              ? monsterSlugMap.get(comb.monster_id)
              : null;
            const monsterTokenFallback = comb.monster_id
              ? (monsterById.get(comb.monster_id)?.token_image_url ?? null)
              : null;
            const visual = resolveCombatantVisual({
              customTokenImage: comb.token_image || monsterTokenFallback,
              slug: monsterSlug,
              name: comb.name,
              kind: comb.kind,
            });

            const effectiveSize =
              comb.token_size && comb.token_size !== "medium"
                ? comb.token_size
                : visual.isBoss
                  ? "large"
                  : "medium";
            const sizeClass =
              TOKEN_SIZE_BY_SCALE[tokenScale][effectiveSize] ??
              TOKEN_SIZE_BY_SCALE[tokenScale].medium;
            const hpBarWidthClass = HP_BAR_WIDTH_BY_SCALE[tokenScale];
            const draggable = canDragToken(comb);

            return (
              <div
                key={comb.id}
                role="button"
                tabIndex={0}
                onPointerDown={(e) => handlePointerDown(e, comb)}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onClick={(e) => {
                  e.stopPropagation();
                  if (openUnifiedPopupForToken(comb)) return;
                  setSelectedTokenId(comb.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (openUnifiedPopupForToken(comb)) return;
                    setSelectedTokenId(comb.id);
                  }
                }}
                style={{
                  left: `${pos.x}%`,
                  top: `${pos.y}%`,
                }}
                className={cn(
                  "group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center focus:outline-none",
                  draggable ? "touch-none cursor-grab active:cursor-grabbing" : "cursor-pointer",
                  isDragging ? "z-40 scale-110" : isTurn ? "z-30" : isSelected ? "z-25" : "z-10",
                  !isDragging && "transition-[left,top,transform] duration-150 ease-out",
                  comb.is_hidden && "opacity-65",
                )}
              >
                {/* Super-Compact Distance Badge ONLY on valid target tokens (enemies for attacks, allies ONLY when healing/buffing!) */}
                {attackRangeData &&
                  comb.id !== attackRangeData.originComb.id &&
                  comb.hp_current > 0 &&
                  (targetingMeta
                    ? targetingMeta.validTargetIds.has(comb.id)
                    : isDm || comb.kind === "monster") &&
                  (() => {
                    const targetCell = percentToGridCell(pos.x, pos.y);
                    const distSq = chebyshevGridDistance(
                      attackRangeData.originCell,
                      targetCell,
                    );
                    const badge = classifyTargetDistance(
                      distSq,
                      attackRangeData.range,
                    );
                    const compactDistanceText =
                      badge.tone === "green"
                        ? `✓ ${distSq} sq`
                        : badge.tone === "yellow"
                          ? `⚠ ${distSq} sq`
                          : `✕ ${distSq} sq`;
                    return (
                      <span
                        title={badge.label}
                        className={cn(
                          "mb-0.5 rounded-full border px-1.5 py-0 font-mono text-[8.5px] sm:text-[9.5px] font-bold whitespace-nowrap shadow-md backdrop-blur-xs",
                          badge.tone === "green"
                            ? "border-emerald-400/75 bg-emerald-950/92 text-emerald-200"
                            : badge.tone === "yellow"
                              ? "border-amber-400/75 bg-amber-950/92 text-amber-200"
                              : "border-crimson-soft/85 bg-crimson-rpg/92 text-red-100",
                        )}
                      >
                        {compactDistanceText}
                      </span>
                    );
                  })()}

                {/* Active Turn Indicator: compact crown icon corner on mobile (<640px), full pill on sm+ */}
                {isTurn && (
                  <span className="mb-0.5 hidden sm:inline-flex items-center gap-0.5 rounded-full bg-gold px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-abyss shadow-md">
                    <Crown className="size-2.5" /> Giliran
                  </span>
                )}

                {/* Circular Token Frame */}
                <div className="relative">
                  {(() => {
                    const fxList = textsByCombatant[comb.id] ?? [];
                    if (fxList.length === 0) return null;
                    return (
                      <div
                        aria-live="polite"
                        className="pointer-events-none absolute -top-3 left-1/2 z-40 select-none"
                      >
                        {fxList.map((fx) => {
                          const toneClass =
                            fx.tone === "crit"
                              ? "text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.95)]"
                              : fx.tone === "downed"
                                ? "text-red-300 drop-shadow-[0_0_10px_rgba(220,38,38,0.95)]"
                                : fx.tone === "damage"
                                  ? "text-red-400 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                                  : fx.tone === "miss"
                                    ? "text-slate-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                                    : fx.tone === "heal"
                                      ? "text-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                                      : fx.tone === "revive"
                                        ? "text-amber-200 drop-shadow-[0_0_10px_rgba(251,191,36,0.95)]"
                                        : fx.tone === "condition_purple"
                                          ? "text-purple-300 drop-shadow-[0_0_8px_rgba(192,132,252,0.9)]"
                                          : fx.tone === "condition_yellow"
                                            ? "text-yellow-300 drop-shadow-[0_0_8px_rgba(253,224,71,0.9)]"
                                            : "text-orange-300 drop-shadow-[0_0_8px_rgba(251,146,60,0.9)]";
                          return (
                            <span
                              key={fx.id}
                              style={{
                                top: `${fx.offsetIndex * -16}px`,
                              }}
                              className={cn(
                                "absolute left-0 whitespace-nowrap font-mono leading-none tracking-tight",
                                fx.dramatic
                                  ? "text-[16px] sm:text-[18px] font-black animate-combat-float-dramatic"
                                  : "text-[12px] sm:text-[14px] font-extrabold animate-combat-float-normal",
                                toneClass,
                              )}
                            >
                              {fx.text}
                            </span>
                          );
                        })}
                      </div>
                    );
                  })()}
                  {isTurn && (
                    <span
                      aria-label="Giliran aktif"
                      className="sm:hidden absolute -top-1.5 -right-1.5 z-20 flex size-4 items-center justify-center rounded-full border border-abyss bg-gold text-abyss shadow-md"
                    >
                      <Crown className="size-2.5" />
                    </span>
                  )}
                  {(() => {
                    const tokenFx = tokenFxByCombatant[comb.id];
                    const shakeClass =
                      tokenFx?.shake === "heavy"
                        ? "animate-token-shake-heavy"
                        : tokenFx?.shake === "normal"
                          ? "animate-token-shake-normal"
                          : "";
                    const flashBgClass =
                      tokenFx?.flash === "red"
                        ? "bg-red-500/55 ring-2 ring-red-400"
                        : tokenFx?.flash === "green"
                          ? "bg-emerald-400/50 ring-2 ring-emerald-300"
                          : tokenFx?.flash === "gold"
                            ? "bg-amber-300/60 ring-2 ring-amber-200"
                            : tokenFx?.flash === "purple"
                              ? "bg-purple-500/55 ring-2 ring-purple-300"
                              : tokenFx?.flash === "yellow"
                                ? "bg-yellow-400/55 ring-2 ring-yellow-200"
                                : tokenFx?.flash === "orange"
                                  ? "bg-orange-500/55 ring-2 ring-orange-300"
                                  : "";
                    const isAutoDirectAttackTarget = Boolean(
                      !targetingMeta &&
                        activeQuickWeaponMeta?.autoInRangeEnemyIds.has(comb.id),
                    );
                    const isTargetInRange = Boolean(
                      targetingMeta?.inRangeTargetIds.has(comb.id) ||
                        isAutoDirectAttackTarget,
                    );
                    const isTargetOutOfRange = Boolean(
                      targetingMeta &&
                        targetingMeta.validTargetIds.has(comb.id) &&
                        !isTargetInRange,
                    );
                    const isPcDying =
                      comb.kind === "pc" &&
                      isDead &&
                      !(comb.conditions ?? []).includes("Stabilized") &&
                      comb.death_save_successes < 3 &&
                      comb.death_save_failures < 3;
                    const isPcStabilized =
                      comb.kind === "pc" &&
                      isDead &&
                      ((comb.conditions ?? []).includes("Stabilized") ||
                        comb.death_save_successes >= 3);
                    return (
                  <div
                    key={tokenFx ? `fx-${tokenFx.seq}` : "fx-idle"}
                    className={cn(
                      "relative rounded-full border-2 overflow-hidden flex items-center justify-center bg-obsidian shadow-[0_4px_16px_rgba(0,0,0,0.8)]",
                      sizeClass,
                      shakeClass,
                      isPcDying
                        ? "border-crimson-soft ring-2 sm:ring-4 ring-crimson-rpg/90 shadow-[0_0_22px_rgba(220,38,38,0.95)] animate-pulse"
                        : isPcStabilized
                          ? "border-emerald-400/80 ring-2 ring-emerald-500/60"
                          : isTargetInRange
                            ? "border-emerald-300 ring-2 sm:ring-4 ring-emerald-400/90 shadow-[0_0_20px_rgba(52,211,153,0.95)] animate-pulse cursor-crosshair"
                            : isTargetOutOfRange
                              ? "border-crimson-soft/60 opacity-60"
                              : isTurn
                                ? "border-gold-bright ring-2 sm:ring-4 ring-gold/85 animate-pulse sm:animate-none shadow-[0_0_20px_rgba(198,167,107,0.95)]"
                                : isSelected
                                  ? "border-gold ring-2 ring-gold/60"
                                  : comb.kind === "pc"
                                    ? "border-emerald-400/90"
                                    : visual.isBoss
                                      ? "border-amber-400 ring-2 ring-crimson-soft/75"
                                      : comb.kind === "monster"
                                        ? "border-crimson-soft/90"
                                        : "border-sky-400/85",
                      isDead && !isPcDying && "grayscale opacity-65",
                      isPcDying && "grayscale-[45%]",
                    )}
                  >
                  {isPcDying && (
                    <span
                      aria-label="Sekarat (0 HP)"
                      title={`K.O. · Death Saves: ${comb.death_save_successes}✓ / ${comb.death_save_failures}✗`}
                      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-crimson-rpg/35 text-sm sm:text-base drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
                    >
                      💀
                    </span>
                  )}
                  {isTargetInRange && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-0.5 -left-0.5 z-20 flex size-4 items-center justify-center rounded-full bg-emerald-500 text-[9px] shadow"
                    >
                      🎯
                    </span>
                  )}
                  {tokenFx && flashBgClass && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute inset-0 z-20 rounded-full animate-token-flash",
                        flashBgClass,
                      )}
                    />
                  )}
                  {(() => {
                    const pcPhoto = pc?.portrait_path || (comb.kind === "pc" ? comb.token_image : null);
                    const heroInitials = comb.name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase() ?? "")
                      .join("") || "P";

                    if (comb.kind === "pc") {
                      if (pcPhoto) {
                        return (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={pcPhoto}
                            alt={comb.name}
                            draggable={false}
                            className="size-full object-cover"
                          />
                        );
                      }
                      if (pc) {
                        return (
                          <CharacterAvatar
                            config={pc.appearance_config}
                            portraitUrl={pc.portrait_path}
                            speciesSlug={pc.species_slug}
                            classSlug={pc.class_slug}
                            name={pc.name}
                            size="sm"
                            className="size-full rounded-full border-0"
                          />
                        );
                      }
                      // Safe Hero Initials fallback — NEVER render a red skull for living players!
                      return (
                        <span className="flex size-full items-center justify-center bg-gradient-to-br from-emerald-950 via-obsidian to-amber-950 font-display text-[11px] sm:text-xs font-bold tracking-wider text-gold-bright">
                          {heroInitials}
                        </span>
                      );
                    }

                    if (visual.src) {
                      return (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={visual.src}
                          alt={comb.name}
                          draggable={false}
                          className={cn(
                            "size-full",
                            visual.isPixelSprite
                              ? "p-1 object-contain [image-rendering:pixelated]"
                              : "object-cover",
                          )}
                        />
                      );
                    }

                    if (comb.kind === "npc") {
                      return (
                        <span className="flex size-full items-center justify-center bg-gradient-to-br from-sky-950 via-obsidian to-slate-900 font-display text-[11px] sm:text-xs font-bold tracking-wider text-sky-200">
                          {heroInitials}
                        </span>
                      );
                    }

                    return <Skull className="size-4 sm:size-5 text-crimson-soft" />;
                  })()}

                  {isDead && (
                    <span className="absolute inset-0 flex items-center justify-center bg-abyss/60">
                      <Skull className="size-3.5 sm:size-4 text-crimson-soft" />
                    </span>
                  )}

                  {comb.is_hidden && (
                    <span className="absolute top-0.5 right-0.5 rounded-full bg-abyss/90 p-0.5 text-gold">
                      <EyeOff className="size-2.5" />
                    </span>
                  )}
                  </div>
                    );
                  })()}
                  {/* Status / Condition Icon Badges pinned cleanly on the corner of Battle Map token */}
                  {Array.isArray(comb.conditions) && comb.conditions.length > 0 && (
                    <div
                      aria-label={`Kondisi: ${comb.conditions.join(", ")}`}
                      className="pointer-events-none absolute -bottom-1 -right-1.5 z-20 flex items-center -space-x-1"
                    >
                      {comb.conditions.slice(0, 3).map((cond) => {
                        const badge = getTokenConditionBadge(cond);
                        return (
                          <span
                            key={cond}
                            title={badge.label}
                            className={cn(
                              "flex size-4 sm:size-[18px] items-center justify-center rounded-full border text-[9px] sm:text-[10px] leading-none shadow-md",
                              badge.ringClass,
                            )}
                          >
                            {badge.icon}
                          </span>
                        );
                      })}
                      {comb.conditions.length > 3 && (
                        <span
                          title={comb.conditions.slice(3).join(", ")}
                          className="flex size-4 sm:size-[18px] items-center justify-center rounded-full border border-gold/70 bg-obsidian/95 font-mono text-[8px] font-bold text-gold-bright shadow-md"
                        >
                          +{comb.conditions.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Thin 3px HP Bar on mobile, 6px on desktop */}
                <div
                  className={cn(
                    "mt-0.5 sm:mt-1 h-[3px] sm:h-1.5 overflow-hidden rounded-full border border-abyss/90 bg-abyss/90 shadow",
                    hpBarWidthClass,
                  )}
                >
                  <div
                    className={cn(
                      "h-full transition-all",
                      comb.kind === "pc"
                        ? hpPct > 35
                          ? "bg-emerald-400"
                          : "bg-crimson-soft"
                        : hpPct > 35
                          ? "bg-gradient-to-r from-[#d4821a] to-[#f4c64f]"
                          : "bg-crimson-soft",
                    )}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>

                {/* Compact Name Label Below Token (Fullscreen Compact mode shows only Active/Selected token to prevent overlap) */}
                {(!expanded || labelMode === "all" || isTurn || isSelected) && (
                  <span
                    title={comb.name}
                    className={cn(
                      "inline-block mt-0.5 max-w-[74px] sm:max-w-[96px] truncate rounded px-1 sm:px-1.5 py-0 text-[9px] sm:text-[9.5px] leading-tight font-semibold shadow backdrop-blur-xs",
                      isTurn
                        ? "bg-gold text-abyss"
                        : "bg-abyss/80 text-parchment border border-border/60",
                    )}
                  >
                    <span className="sm:hidden">
                      {formatCompactTokenName(comb.name, 12)}
                    </span>
                    <span className="hidden sm:inline">{comb.name}</span>
                  </span>
                )}
              </div>
            );
          })}

          {/* Floating Edge-Aware Action Popover Card Right Near Tapped Token */}
          {selectedCombatant &&
            (() => {
              const selPos =
                selectedCombatant.id === draggingId
                  ? (localPositions[selectedCombatant.id] ??
                    computeDefaultTokenPos(selectedCombatant, visibleCombatants))
                  : computeDefaultTokenPos(selectedCombatant, visibleCombatants);
              const placement = computeTokenPopoverPlacement(selPos.x, selPos.y);
              const selHpPct = Math.max(
                0,
                Math.min(
                  100,
                  Math.round(
                    (selectedCombatant.hp_current /
                      Math.max(1, selectedCombatant.hp_max)) *
                      100,
                  ),
                ),
              );
              const isEnemyForPlayer =
                !isDm &&
                (selectedCombatant.kind === "monster" ||
                  (isPvpDuel &&
                    Boolean(myOwnedCombatant) &&
                    selectedCombatant.id !== myOwnedCombatant?.id));
              const enemyHealth = formatEnemyHealthForPlayer(
                selectedCombatant.hp_current,
                selectedCombatant.hp_max,
              );
              const isMyOwnActiveToken =
                !isDm &&
                Boolean(onQuickAttack) &&
                Boolean(myActiveTurnCombatant) &&
                myActiveTurnCombatant?.id === selectedCombatant.id &&
                !myActiveTurnCombatant?.action_used;

              return (
                <div
                  role="dialog"
                  aria-label={`Aksi token ${selectedCombatant.name}`}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                  style={{
                    left: `${selPos.x}%`,
                    top: `${selPos.y}%`,
                  }}
                  className={cn(
                    "absolute z-40 w-52 sm:w-60 rounded-lg border border-gold/60 bg-obsidian/96 p-2.5 text-xs shadow-[0_14px_40px_rgba(0,0,0,0.92)] backdrop-blur-md space-y-2",
                    placement.vertical === "above"
                      ? "-translate-y-[calc(100%+1.75rem)]"
                      : "translate-y-7",
                    placement.horizontal === "left"
                      ? "-translate-x-[12%]"
                      : placement.horizontal === "right"
                        ? "-translate-x-[88%]"
                        : "-translate-x-1/2",
                  )}
                >
                  {/* Header: Name + Close */}
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold text-gold-bright truncate">
                        {selectedCombatant.name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 font-mono text-[10px]">
                        <Badge
                          variant="outline"
                          className="border-gold/35 bg-abyss px-1 py-0 text-[9.5px] text-gold"
                        >
                          <Shield className="mr-0.5 size-2.5" /> AC{" "}
                          {selectedCombatant.armor_class}
                        </Badge>
                        {isDm && (
                          <span className="text-ink-muted">
                            Init {selectedCombatant.initiative}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedTokenId(null)}
                      aria-label="Tutup popover token"
                      className="rounded p-0.5 text-ink-muted hover:bg-surface hover:text-parchment shrink-0"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>

                  {/* HP Display: Exact for DM/Allies, Visual Bar + % & Status (no literal numbers) for Player tapping Enemy */}
                  {isEnemyForPlayer ? (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-semibold text-parchment">
                          {enemyHealth.label}
                        </span>
                        <span className="font-mono text-gold-bright">
                          {selHpPct}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full border border-border bg-abyss">
                        <div
                          className={cn(
                            "h-full transition-all",
                            selHpPct > 50
                              ? "bg-amber-400"
                              : selHpPct > 25
                                ? "bg-orange-500"
                                : "bg-crimson-rpg",
                          )}
                          style={{ width: `${selHpPct}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="text-ink-secondary">HP</span>
                        <span className="font-bold text-parchment">
                          {selectedCombatant.hp_current}/
                          {selectedCombatant.hp_max}
                          {selectedCombatant.hp_temp > 0
                            ? ` (+${selectedCombatant.hp_temp})`
                            : ""}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full border border-border bg-abyss">
                        <div
                          className={cn(
                            "h-full transition-all",
                            selHpPct > 35
                              ? "bg-emerald-400"
                              : "bg-crimson-soft",
                          )}
                          style={{ width: `${selHpPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Active Conditions (clickable for Effect, Origin & Duration popover!) */}
                  {(selectedCombatant.conditions ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {(selectedCombatant.conditions ?? []).map((cond) => (
                        <CombatConditionBadge
                          key={cond}
                          condition={cond}
                          combatantNotes={selectedCombatant.notes}
                          compact
                          origin={
                            conditionOrigins?.[
                              `${selectedCombatant.id}:${cond.trim().toLowerCase()}`
                            ]
                          }
                        />
                      ))}
                    </div>
                  )}

                  {/* Action Buttons */}
                  {isDm ? (
                    <div className="grid grid-cols-2 gap-1 pt-0.5 border-t border-border/60">
                      {onQuickAttack && (
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending}
                          onClick={() => {
                            onQuickAttack(selectedCombatant);
                            setSelectedTokenId(null);
                          }}
                          className="bg-gold text-abyss font-semibold hover:bg-gold-bright text-[10.5px] h-7"
                        >
                          <Crosshair className="size-3" /> Serang
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => {
                          onEditCombatant(selectedCombatant);
                          setSelectedTokenId(null);
                        }}
                        className="border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15 text-[10.5px] h-7"
                      >
                        <Pencil className="size-3" /> Edit
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => {
                          onDuplicateCombatant(selectedCombatant);
                          setSelectedTokenId(null);
                        }}
                        className="border-sky-400/40 bg-abyss text-sky-300 hover:bg-sky-500/15 text-[10.5px] h-7"
                      >
                        <CopyPlus className="size-3" /> Duplikat
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => {
                          onDeleteCombatant(selectedCombatant);
                          setSelectedTokenId(null);
                        }}
                        className="border-crimson-rpg/45 bg-abyss text-crimson-soft hover:bg-crimson-rpg/15 text-[10.5px] h-7"
                      >
                        <Trash2 className="size-3" /> Hapus
                      </Button>
                    </div>
                  ) : isEnemyForPlayer ? (
                    <div className="pt-1 border-t border-border/60 space-y-1">
                      {selectedCombatant.hp_current <= 0 ? (
                        <p className="text-center text-[10px] text-ink-muted">
                          Musuh sudah tumbang.
                        </p>
                      ) : myActiveTurnCombatant ? (
                        <>
                          {(() => {
                            const actionUsed = myActiveTurnCombatant.action_used;
                            const myPc = myActiveTurnCombatant.character_id
                              ? partyCharMap.get(myActiveTurnCombatant.character_id)
                              : null;
                            const canCastAnySpell = Boolean(
                              myPc &&
                                hasAnyEligibleSpellForTurn({
                                  spells: myPc.spells,
                                  actionUsed: myActiveTurnCombatant.action_used,
                                  bonusActionUsed:
                                    myActiveTurnCombatant.bonus_action_used,
                                  reactionUsed:
                                    myActiveTurnCombatant.reaction_used,
                                  spellSlots: myPc.spellSlots,
                                  isDm,
                                }),
                            );
                            return (
                              <>
                                <div className="grid grid-cols-2 gap-1">
                                  <Button
                                    type="button"
                                    size="xs"
                                    disabled={isPending || actionUsed}
                                    onClick={() => {
                                      setSelectedTokenId(null);
                                      enterAttackTargeting(myActiveTurnCombatant);
                                    }}
                                    className="bg-crimson-rpg text-parchment font-bold hover:bg-crimson-rpg/90 text-[10.5px] h-7 disabled:opacity-45"
                                  >
                                    ⚔️ Serang
                                  </Button>
                                  <Button
                                    type="button"
                                    size="xs"
                                    disabled={isPending || !canCastAnySpell}
                                    onClick={() => {
                                      setSelectedTokenId(null);
                                      enterSpellTargeting(myActiveTurnCombatant);
                                    }}
                                    className={cn(
                                      "font-bold text-[10.5px] h-7 disabled:opacity-45",
                                      actionUsed && canCastAnySpell
                                        ? "border border-amber-400/65 bg-amber-500/20 text-amber-100 hover:bg-amber-500/35"
                                        : "border border-sky-400/60 bg-sky-500/25 text-sky-100 hover:bg-sky-500/40",
                                    )}
                                  >
                                    {actionUsed && canCastAnySpell
                                      ? "🟡 Spell"
                                      : "✨ Spell"}
                                  </Button>
                                </div>
                                {actionUsed && (
                                  <p className="text-center text-[10px] font-medium text-amber-300/90">
                                    {canCastAnySpell
                                      ? "Action terpakai · Tersedia spell Bonus Action"
                                      : "Action giliran ini sudah terpakai"}
                                  </p>
                                )}
                              </>
                            );
                          })()}
                        </>
                      ) : (
                        (() => {
                          // Mode Preview/Baca saat bukan giliran pemain: tampilkan jarak & senjata/spell mana yang masuk jarak + kunci tombol eksekusi!
                          const previewActor = myOwnedCombatant;
                          const previewPc = previewActor?.character_id
                            ? partyCharMap.get(previewActor.character_id) ?? null
                            : null;
                          const previewDistSq = previewActor
                            ? chebyshevGridDistance(
                                percentToGridCell(
                                  computeDefaultTokenPos(previewActor, visibleCombatants).x,
                                  computeDefaultTokenPos(previewActor, visibleCombatants).y,
                                ),
                                percentToGridCell(selPos.x, selPos.y),
                              )
                            : null;
                          const inRangeWeapons =
                            previewPc && previewDistSq !== null
                              ? previewPc.weapons.filter(
                                  (w) =>
                                    previewDistSq <=
                                    getWeaponRangeSquares(w.name, w.ranged).maxSq,
                                )
                              : [];
                          const inRangeSpells =
                            previewPc && previewDistSq !== null
                              ? previewPc.spells.filter((sp) => {
                                  const spRange = getSpellRangeSquares(sp.rangeText);
                                  return spRange.maxSq > 0 && previewDistSq <= spRange.maxSq;
                                })
                              : [];
                          return (
                            <div className="space-y-1.5">
                              {previewDistSq !== null && (
                                <div className="rounded border border-border/75 bg-abyss/85 px-2 py-1 text-[10px] space-y-0.5">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-ink-muted">Jarak darimu</span>
                                    <span className="font-mono font-bold text-gold-bright">
                                      {previewDistSq} sq
                                    </span>
                                  </div>
                                  <p className="text-[9.5px] leading-snug text-ink-secondary">
                                    {inRangeWeapons.length > 0 ? (
                                      <span className="text-emerald-300">
                                        ✓ Senjata masuk jarak:{" "}
                                        {inRangeWeapons
                                          .slice(0, 2)
                                          .map((w) => w.name)
                                          .join(", ")}
                                      </span>
                                    ) : (
                                      <span className="text-amber-300/90">
                                        ✗ Senjata belum masuk jarak
                                      </span>
                                    )}
                                  </p>
                                  {previewPc && previewPc.spells.length > 0 && (
                                    <p className="text-[9.5px] leading-snug text-ink-secondary">
                                      {inRangeSpells.length > 0 ? (
                                        <span className="text-sky-300">
                                          ✨ Spell masuk jarak:{" "}
                                          {inRangeSpells
                                            .slice(0, 2)
                                            .map((s) => s.name)
                                            .join(", ")}
                                          {inRangeSpells.length > 2
                                            ? ` +${inRangeSpells.length - 2}`
                                            : ""}
                                        </span>
                                      ) : (
                                        <span className="text-ink-muted">
                                          Spell belum masuk jarak
                                        </span>
                                      )}
                                    </p>
                                  )}
                                </div>
                              )}
                              <Button
                                type="button"
                                size="xs"
                                disabled
                                className="w-full h-7 bg-abyss/80 border border-border/70 text-amber-200/85 text-[10.5px] font-semibold opacity-80 cursor-not-allowed"
                              >
                                ⏳ Tunggu giliranmu
                              </Button>
                            </div>
                          );
                        })()
                      )}
                    </div>
                  ) : isMyOwnActiveToken && myActiveTurnCombatant ? (
                    <div className="pt-0.5 border-t border-border/60">
                      {myActiveTurnCombatant.hp_current <= 0 &&
                      !(myActiveTurnCombatant.conditions ?? []).includes("Stabilized") &&
                      myActiveTurnCombatant.death_save_successes < 3 &&
                      myActiveTurnCombatant.death_save_failures < 3 &&
                      onRollDeathSave ? (
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending}
                          onClick={() => {
                            onRollDeathSave(myActiveTurnCombatant);
                            setSelectedTokenId(null);
                          }}
                          className="w-full bg-crimson-rpg text-parchment font-bold hover:bg-crimson-rpg/90 text-[11px] h-7 animate-pulse"
                        >
                          🎲 Lempar Death Save ({myActiveTurnCombatant.death_save_successes}✓/{myActiveTurnCombatant.death_save_failures}✗)
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending}
                          onClick={() => {
                            enterAttackTargeting(myActiveTurnCombatant);
                            setSelectedTokenId(null);
                          }}
                          className="w-full bg-gold text-abyss font-bold hover:bg-gold-bright text-[11px] h-7"
                        >
                          ⚔️ Serang Musuh
                        </Button>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })()}
        </div>
      </div>

      {/* Portrait Mode Automatic K.O. Death Save & 1-Click Concentration Check Strip */}
      {!expanded &&
        (() => {
          const portraitConcCheck = (() => {
            if (!pendingConcentrationChecks) return null;
            for (const entry of Object.values(pendingConcentrationChecks)) {
              const c = visibleCombatants.find((x) => x.id === entry.combatantId);
              if (!c || !c.is_concentrating || c.hp_current <= 0) continue;
              if (
                isDm ||
                (c.character_id !== null && ownedCharSet.has(c.character_id))
              ) {
                return entry;
              }
            }
            return null;
          })();
          const portraitControlled = isDm ? activeTurnCombatant : myActiveTurnCombatant;
          const portraitNeedsDeathSave =
            Boolean(portraitControlled) &&
            portraitControlled!.hp_current <= 0 &&
            portraitControlled!.kind === "pc" &&
            !(portraitControlled!.conditions ?? []).includes("Stabilized") &&
            portraitControlled!.death_save_successes < 3 &&
            portraitControlled!.death_save_failures < 3;

          if (
            !portraitConcCheck &&
            !portraitNeedsDeathSave &&
            !activeOpportunityReactor &&
            !shieldReactionCombatant &&
            !(
              !isDm &&
              encounter.status === "active" &&
              (myActiveTurnCombatant || myOwnedCombatant) &&
              (myActiveTurnCombatant ?? myOwnedCombatant)!.hp_current > 0 &&
              activeQuickWeaponMeta
            )
          ) {
            return null;
          }

          const portraitConsumables = activeQuickWeaponMeta?.pc?.consumables ?? [];
          const portraitOwner = myActiveTurnCombatant ?? myOwnedCombatant;

          return (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gold/30 bg-obsidian/95 px-3 py-2 text-xs">
              {/* Portrait Quick Weapon & Consumable Controls (Active Turn OR Read/Preview Mode while waiting) */}
              {!isDm &&
                encounter.status === "active" &&
                portraitOwner &&
                portraitOwner.hp_current > 0 &&
                activeQuickWeaponMeta && (
                  <div
                    className={cn(
                      "relative flex flex-wrap items-center gap-1.5",
                      isPlayerWaitingTurn && "opacity-80",
                    )}
                  >
                    <div className="relative">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setPotionDropupOpen(false);
                          setWeaponDropupOpen((v) => !v);
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-full border border-gold/55 bg-abyss px-2.5 text-[11px] font-semibold text-gold-bright hover:border-gold-bright"
                      >
                        <span>
                          {activeQuickWeaponMeta.isRanged ? "🏹" : "🗡️"}{" "}
                          {formatCompactTokenName(activeQuickWeaponMeta.weaponName, 16)}{" "}
                          ({activeQuickWeaponMeta.rangeSpec.maxSq} sq)
                        </span>
                        <span className="text-[9px] opacity-80">▴</span>
                      </button>
                      {weaponDropupOpen && (
                        <div className="absolute bottom-full left-0 z-40 mb-1 w-[230px] max-w-[82vw] rounded-xl border border-gold/60 bg-obsidian/98 p-1.5 shadow-2xl">
                          <p className="px-1.5 pb-1 text-[9.5px] font-semibold uppercase tracking-wider text-ink-muted">
                            Senjata Aktif (Tap Musuh Hijau)
                          </p>
                          <div className="max-h-[96px] space-y-0.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {(showAllWeapons ||
                            activeQuickWeaponMeta.proficientWeapons.length === 0
                              ? activeQuickWeaponMeta.weapons
                              : activeQuickWeaponMeta.proficientWeapons
                            ).map((w) => {
                              const spec = getWeaponRangeSquares(w.name, w.ranged);
                              const active = activeQuickWeaponMeta.weaponId === w.id;
                              return (
                                <button
                                  key={w.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedWeaponId(w.id);
                                    setWeaponDropupOpen(false);
                                  }}
                                  className={cn(
                                    "flex h-[28px] w-full items-center justify-between gap-1 rounded-lg px-2 text-left text-[10.5px] transition-colors",
                                    active
                                      ? "bg-gold text-abyss font-bold"
                                      : "text-parchment hover:bg-gold/15",
                                  )}
                                >
                                  <span className="min-w-0 truncate">
                                    {w.ranged ? "🏹 " : "🗡️ "}
                                    {w.name}
                                    {!w.isProficient && " ⚠️"}
                                  </span>
                                  <span className="shrink-0 font-mono text-[9.5px] opacity-85">
                                    {w.damageDice} · {spec.maxSq} sq
                                  </span>
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedWeaponId("");
                                setWeaponDropupOpen(false);
                              }}
                              className={cn(
                                "flex h-[28px] w-full items-center justify-between gap-1 rounded-lg px-2 text-left text-[10.5px] transition-colors",
                                activeQuickWeaponMeta.weaponId === ""
                                  ? "bg-gold text-abyss font-bold"
                                  : "text-parchment hover:bg-gold/15",
                              )}
                            >
                              <span className="min-w-0 truncate">👊 Tangan Kosong</span>
                              <span className="shrink-0 font-mono text-[9.5px] opacity-85">
                                {activeQuickWeaponMeta.pc?.unarmedAttack.damageDice ?? "1d4"} · 1 sq
                              </span>
                            </button>
                          </div>
                          {activeQuickWeaponMeta.nonProficientCount > 0 && (
                            <button
                              type="button"
                              onClick={() => setShowAllWeapons((v) => !v)}
                              className="mt-0.5 w-full rounded px-1.5 py-0.5 text-center text-[9px] text-ink-muted hover:text-gold-bright"
                            >
                              {showAllWeapons
                                ? "Hanya senjata mahir"
                                : `+ Lihat semua senjata (${activeQuickWeaponMeta.nonProficientCount} non-mahir)`}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {onUseConsumable &&
                      myActiveTurnCombatant &&
                      portraitConsumables.length > 0 && (
                      <div className="relative">
                        <button
                          type="button"
                          disabled={
                            isPending || myActiveTurnCombatant.bonus_action_used
                          }
                          onClick={() => {
                            setWeaponDropupOpen(false);
                            setPotionDropupOpen((v) => !v);
                          }}
                          title="Pakai Potion / Consumable (🟠 Bonus Action)"
                          className="relative inline-flex h-7 items-center gap-1 rounded-full border border-amber-400/60 bg-amber-500/15 px-2.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-45"
                        >
                          <span>🧪 Potion ({portraitConsumables.length})</span>
                          <span className="size-1.5 rounded-full bg-orange-400" />
                        </button>
                        {potionDropupOpen && (
                          <div className="absolute bottom-full left-0 z-40 mb-1 w-[225px] max-w-[82vw] rounded-xl border border-amber-400/60 bg-obsidian/98 p-1.5 shadow-2xl">
                            <p className="px-1.5 pb-1 text-[9.5px] font-semibold uppercase tracking-wider text-amber-200/80">
                              🟠 Bonus Action · Consumable
                            </p>
                            <div className="max-h-[96px] space-y-0.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                              {portraitConsumables.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  disabled={isPending}
                                  onClick={() =>
                                    handlePotionItemClick(
                                      myActiveTurnCombatant,
                                      item.id,
                                      item.name,
                                    )
                                  }
                                  className="flex h-[28px] w-full items-center justify-between gap-1.5 rounded-lg px-2 text-left text-[11px] text-parchment hover:bg-amber-500/20"
                                >
                                  <span className="min-w-0 truncate">
                                    🧪 {item.name}
                                  </span>
                                  <span className="shrink-0 font-mono text-[10px] text-amber-200">
                                    ×{item.quantity}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

              {/* Portrait Reaction Pills (Opportunity Attack & Shield) */}
              {(activeOpportunityReactor || shieldReactionCombatant) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeOpportunityReactor && onExecuteOpportunityAttack && (
                    <div className="inline-flex items-center gap-1 rounded-full border border-purple-400/80 bg-purple-950/90 px-2 py-0.5 shadow-[0_0_14px_rgba(168,85,247,0.55)] animate-pulse">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          onExecuteOpportunityAttack(
                            activeOpportunityReactor.reactor,
                            activeOpportunityReactor.moverId,
                          )
                        }
                        className="text-[11px] font-bold text-purple-100 hover:text-white"
                      >
                        🟣 Reaction: Opportunity Attack! ({formatCompactTokenName(activeOpportunityReactor.moverName, 12)})
                      </button>
                      {onDismissOpportunityAttack && (
                        <button
                          type="button"
                          onClick={onDismissOpportunityAttack}
                          aria-label="Abaikan Opportunity Attack"
                          className="rounded-full p-0.5 text-purple-200 hover:bg-purple-800/60"
                        >
                          <X className="size-3" />
                        </button>
                      )}
                    </div>
                  )}
                  {shieldReactionCombatant && onCastShieldReaction && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => onCastShieldReaction(shieldReactionCombatant)}
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-purple-400/75 bg-purple-900/80 px-2.5 text-[11px] font-bold text-purple-100 hover:bg-purple-800 shadow-[0_0_12px_rgba(168,85,247,0.45)]"
                    >
                      🟣 Shield (+5 AC)
                    </button>
                  )}
                </div>
              )}

              {portraitNeedsDeathSave && portraitControlled && onRollDeathSave && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-crimson-soft">
                    💀 {portraitControlled.name} K.O. (0 HP) — Lempar Death Save!
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    disabled={isPending}
                    onClick={() => onRollDeathSave(portraitControlled)}
                    className="bg-crimson-rpg text-parchment font-bold hover:bg-crimson-rpg/90 animate-pulse"
                  >
                    🎲 Lempar Death Save ({portraitControlled.death_save_successes}✓/{portraitControlled.death_save_failures}✗)
                  </Button>
                </div>
              )}
              {portraitConcCheck && onRollConcentrationCheck && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sky-200">
                    🧠 {portraitConcCheck.combatantName} menerima damage saat Konsentrasi!
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    disabled={isPending}
                    onClick={() =>
                      onRollConcentrationCheck(
                        portraitConcCheck.combatantId,
                        portraitConcCheck.dc,
                      )
                    }
                    className="border border-sky-300/70 bg-sky-700 text-parchment font-bold hover:bg-sky-600 animate-pulse"
                  >
                    🎲 Cek Konsentrasi (DC {portraitConcCheck.dc})
                  </Button>
                </div>
              )}
            </div>
          );
        })()}

      {/* Portrait Embedded Targeting Bar (when Mode Bidik is active outside Fullscreen!) */}
      {!expanded && targetingMode && targetingMeta && (
        <div className="border-t border-emerald-400/45 bg-obsidian/95 px-2.5 py-2 space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            {targetingMeta.kind === "attack" ? (
              <span className="font-semibold text-[11px] text-emerald-300">
                🎯 Mode Serang ({targetingMeta.label} · {targetingMeta.rangeSpec.maxSq} sq) — Tap musuh hijau di peta
              </span>
            ) : targetingMeta.spell && targetingMeta.spellSummary ? (
              <div className="flex min-w-0 flex-1 items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-sky-200 truncate">
                  ✨ {targetingMeta.spell.name}
                </span>
                <span className="text-ink-secondary truncate">
                  · {targetingMeta.spellSummary.castingLabel} · {targetingMeta.spellSummary.rangeLabel} · {targetingMeta.spellSummary.effectLabel}
                </span>
                <SpellDetailTooltip
                  spell={{
                    name: targetingMeta.spell.name,
                    level: targetingMeta.spell.level,
                    school: targetingMeta.spell.school,
                    castingTime: targetingMeta.spell.castingTime,
                    rangeText: targetingMeta.spell.rangeText,
                    duration: targetingMeta.spell.duration,
                    concentration: targetingMeta.spell.concentration,
                    ritual: targetingMeta.spell.ritual,
                    description: targetingMeta.spell.description,
                    higherLevel: targetingMeta.spell.higherLevel,
                  }}
                  className="no-underline shrink-0 inline-flex size-4 items-center justify-center rounded-full border border-sky-400/60 bg-sky-500/20 text-[9.5px] font-bold text-sky-100"
                >
                  ?
                </SpellDetailTooltip>
              </div>
            ) : null}
            <div className="flex items-center gap-1 shrink-0">
              {targetingMeta.kind === "spell" &&
                targetingMeta.spell &&
                (targetingMeta.spellProfile?.category === "utility" ||
                  targetingMeta.rangeSpec.maxSq === 0) && (
                  <Button
                    type="button"
                    size="xs"
                    disabled={isPending}
                    onClick={() => {
                      if (onDirectCastSpell) {
                        onDirectCastSpell({
                          caster: targetingMeta.actor,
                          spellId: targetingMeta.spell!.spellId,
                          targetId: targetingMeta.actor.id,
                        });
                      } else {
                        onQuickSpell?.(targetingMeta.actor, targetingMeta.actor.id);
                      }
                      setTargetingMode(null);
                    }}
                    className="h-6 bg-sky-500 text-abyss font-bold hover:bg-sky-400 px-2 text-[10px]"
                  >
                    ✨ Rapal Sekarang
                  </Button>
                )}
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setTargetingMode(null)}
                className="h-6 border-crimson-soft/60 bg-crimson-rpg/15 text-crimson-soft px-2 text-[10px]"
              >
                ✕ Batal
              </Button>
            </div>
          </div>

          {targetingMode.recommendation && (
            <div className="flex items-center justify-between gap-2 rounded border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[10.5px] text-amber-100">
              <span className="truncate">💡 {targetingMode.recommendation.message}</span>
              <Button
                type="button"
                size="xs"
                onClick={() => {
                  const rec = targetingMode.recommendation!;
                  setTargetingMode((prev) =>
                    prev
                      ? {
                          ...prev,
                          kind: rec.switchKind,
                          weaponId: rec.switchKind === "attack" ? rec.switchId : "",
                          spellId: rec.switchKind === "spell" ? rec.switchId : "",
                          recommendation: null,
                        }
                      : null,
                  );
                }}
                className="h-6 shrink-0 bg-gold text-abyss font-bold px-2 text-[10px]"
              >
                Ganti ke {targetingMode.recommendation.switchLabel}
              </Button>
            </div>
          )}

          {/* Swipeable Weapon / Spell Selector Pills */}
          <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {targetingMeta.kind === "attack" ? (
              <>
                {(targetingMeta.pc?.weapons ?? []).map((w) => {
                  const spec = getWeaponRangeSquares(w.name, w.ranged);
                  const active = targetingMode.weaponId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() =>
                        setTargetingMode((prev) =>
                          prev ? { ...prev, weaponId: w.id, recommendation: null } : null,
                        )
                      }
                      className={cn(
                        "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap",
                        active
                          ? "border-gold bg-gold text-abyss"
                          : "border-border bg-abyss text-parchment hover:border-gold/50",
                      )}
                    >
                      {w.ranged ? "🏹 " : "⚔️ "}
                      {w.name} ({spec.maxSq} sq)
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    setTargetingMode((prev) =>
                      prev ? { ...prev, weaponId: "", recommendation: null } : null,
                    )
                  }
                  className={cn(
                    "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap",
                    targetingMode.weaponId === ""
                      ? "border-gold bg-gold text-abyss"
                      : "border-border bg-abyss text-parchment hover:border-gold/50",
                  )}
                >
                  👊 Tangan Kosong (1 sq)
                </button>
              </>
            ) : (
              (targetingMeta.pc?.spells ?? []).map((sp) => {
                const elig = evaluateSpellCastEligibility({
                  castingTime: sp.castingTime,
                  spellName: sp.name,
                  spellLevel: sp.level,
                  actionUsed: targetingMeta.actor.action_used,
                  bonusActionUsed: targetingMeta.actor.bonus_action_used,
                  reactionUsed: targetingMeta.actor.reaction_used,
                  spellSlots: targetingMeta.pc?.spellSlots,
                  isDm,
                });
                const spec = getSpellRangeSquares(sp.rangeText);
                const active = targetingMode.spellId === sp.spellId;
                return (
                  <button
                    key={sp.spellId}
                    type="button"
                    disabled={!elig.allowed}
                    title={elig.reason}
                    onClick={() =>
                      setTargetingMode((prev) =>
                        prev ? { ...prev, spellId: sp.spellId, recommendation: null } : null,
                      )
                    }
                    className={cn(
                      "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap",
                      !elig.allowed
                        ? "border-border/50 bg-abyss/50 text-ink-muted opacity-45 cursor-not-allowed line-through"
                        : active
                          ? "border-sky-300 bg-sky-400 text-abyss"
                          : elig.economy === "bonus_action"
                            ? "border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                            : "border-sky-400/45 bg-abyss text-sky-100 hover:border-sky-300",
                    )}
                  >
                    {elig.economy === "bonus_action" ? "🟡 " : "✨ "}
                    {sp.name} ({spec.maxSq === 0 ? "Self" : `${spec.maxSq} sq`})
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Compact Non-Overlapping Bottom HUD: Left Active-Turn Pill + Right Clean 4-Icon Dock + ✓ Akhiri + ⭐ */}
      {expanded &&
        !hudHidden &&
        (() => {
          const controlled = isDm
            ? activeTurnCombatant
            : (myActiveTurnCombatant ?? (isPlayerWaitingTurn ? myOwnedCombatant : null));
          const isPreviewDock = !isDm && isPlayerReadOnly && Boolean(controlled);
          const controlledPc = controlled?.character_id
            ? partyCharMap.get(controlled.character_id) ?? null
            : null;
          const isDashing = (activeTurnCombatant?.conditions ?? []).includes(
            "Dashing",
          );
          const maxSq = activeTurnCombatant
            ? feetToSquares(
                isDashing
                  ? activeTurnCombatant.movement_max * 2
                  : activeTurnCombatant.movement_max,
              )
            : 0;
          const remSq = activeTurnCombatant
            ? Math.max(
                0,
                maxSq - feetToSquares(activeTurnCombatant.movement_used),
              )
            : 0;
          const needsDeathSave =
            Boolean(controlled) &&
            controlled!.hp_current <= 0 &&
            controlled!.kind === "pc" &&
            !(controlled!.conditions ?? []).includes("Stabilized") &&
            controlled!.death_save_successes < 3 &&
            controlled!.death_save_failures < 3;
          const activeConcentrationCheck = (() => {
            if (!pendingConcentrationChecks) return null;
            for (const entry of Object.values(pendingConcentrationChecks)) {
              const c = visibleCombatants.find((x) => x.id === entry.combatantId);
              if (!c || !c.is_concentrating || c.hp_current <= 0) continue;
              if (
                isDm ||
                (c.character_id !== null && ownedCharSet.has(c.character_id))
              ) {
                return entry;
              }
            }
            return null;
          })();
          const helpCandidates = controlled
            ? getHelpEligibleAllies(
                controlled,
                visibleCombatants,
                helpFreeMode || isDm,
              )
            : { allies: [], hasAdjacentEnemy: false };

          return (
            <div
              style={{
                bottom: hudSafeBottom,
                paddingLeft: hudSafeLeft,
                paddingRight: hudSafeRight,
              }}
              className="pointer-events-none absolute inset-x-0 z-30 box-border flex w-full max-w-full items-end justify-between gap-1.5"
            >
              {/* Bottom-Left Stack: Weapon & Potion Drop-Up DIRECTLY ABOVE Status Pill (never center-map!) */}
              <div
                className={cn(
                  "pointer-events-none flex min-w-0 shrink-0 flex-col items-start gap-1",
                  cssRotated ? "max-w-[39%]" : "max-w-[44%]",
                )}
              >
                {!isDm &&
                  encounter.status === "active" &&
                  (myActiveTurnCombatant || myOwnedCombatant) &&
                  (myActiveTurnCombatant ?? myOwnedCombatant)!.hp_current > 0 &&
                  activeQuickWeaponMeta &&
                  !targetingMode && (
                    <div
                      className={cn(
                        "pointer-events-auto relative flex items-center gap-1",
                        isPlayerWaitingTurn && "opacity-75",
                      )}
                    >
                      {/* Weapon Drop-Up Trigger & List (max 3 visible items + smooth hidden-scrollbar scroll!) */}
                      <div className="relative">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            setPotionDropupOpen(false);
                            setWeaponDropupOpen((v) => !v);
                          }}
                          title="Pilih senjata aktif untuk 1-Tap Serang musuh hijau"
                          className={cn(
                            "inline-flex h-6 max-w-[175px] items-center gap-1 rounded-full border px-2 text-[9.5px] font-semibold backdrop-blur-md shadow-lg transition-colors",
                            weaponDropupOpen
                              ? "border-gold-bright bg-gold text-abyss"
                              : "border-gold/55 bg-obsidian/88 text-gold-bright hover:border-gold-bright",
                          )}
                        >
                          <span className="min-w-0 truncate">
                            {activeQuickWeaponMeta.isRanged ? "🏹" : "🗡️"}{" "}
                            {formatCompactTokenName(
                              activeQuickWeaponMeta.weaponName,
                              12,
                            )}{" "}
                            ({activeQuickWeaponMeta.rangeSpec.maxSq} sq)
                          </span>
                          <span className="shrink-0 text-[8.5px]">▴</span>
                        </button>

                        {weaponDropupOpen && (
                          <div className="absolute bottom-full left-0 z-40 mb-1 w-[235px] max-w-[74vw] rounded-xl border border-gold/65 bg-obsidian/96 p-1 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-1 duration-150">
                            <div className="max-h-[96px] space-y-0.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                              {(showAllWeapons ||
                              activeQuickWeaponMeta.proficientWeapons.length === 0
                                ? activeQuickWeaponMeta.weapons
                                : activeQuickWeaponMeta.proficientWeapons
                              ).map((w) => {
                                const spec = getWeaponRangeSquares(w.name, w.ranged);
                                const active = activeQuickWeaponMeta.weaponId === w.id;
                                return (
                                  <button
                                    key={w.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedWeaponId(w.id);
                                      setWeaponDropupOpen(false);
                                    }}
                                    className={cn(
                                      "flex h-[28px] w-full items-center justify-between gap-1 rounded-lg px-2 text-left text-[10px] transition-colors",
                                      active
                                        ? "bg-gold text-abyss font-bold"
                                        : "text-parchment hover:bg-gold/15",
                                    )}
                                  >
                                    <span className="min-w-0 truncate">
                                      {w.ranged ? "🏹 " : "🗡️ "}
                                      {w.name}
                                      {!w.isProficient && " ⚠️"}
                                    </span>
                                    <span className="shrink-0 font-mono text-[9px] opacity-85">
                                      {w.damageDice} · {spec.maxSq} sq
                                    </span>
                                  </button>
                                );
                              })}
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedWeaponId("");
                                  setWeaponDropupOpen(false);
                                }}
                                className={cn(
                                  "flex h-[28px] w-full items-center justify-between gap-1 rounded-lg px-2 text-left text-[10px] transition-colors",
                                  activeQuickWeaponMeta.weaponId === ""
                                    ? "bg-gold text-abyss font-bold"
                                    : "text-parchment hover:bg-gold/15",
                                )}
                              >
                                <span className="min-w-0 truncate">
                                  👊 Tangan Kosong
                                </span>
                                <span className="shrink-0 font-mono text-[9px] opacity-85">
                                  {activeQuickWeaponMeta.pc?.unarmedAttack.damageDice ?? "1d4"} · 1 sq
                                </span>
                              </button>
                            </div>
                            {activeQuickWeaponMeta.nonProficientCount > 0 && (
                              <button
                                type="button"
                                onClick={() => setShowAllWeapons((v) => !v)}
                                className="mt-0.5 w-full rounded px-1.5 py-0.5 text-center text-[8.5px] text-ink-muted hover:text-gold-bright"
                              >
                                {showAllWeapons
                                  ? "Hanya senjata mahir"
                                  : `+ Lihat semua (+${activeQuickWeaponMeta.nonProficientCount})`}
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Quick Consumable (Potion) Drop-Up Trigger with 🟠 Bonus dot */}
                      {onUseConsumable &&
                        myActiveTurnCombatant &&
                        (controlledPc?.consumables.length ?? 0) > 0 && (
                          <div className="relative">
                            <button
                              type="button"
                              disabled={
                                isPending ||
                                myActiveTurnCombatant.bonus_action_used
                              }
                              onClick={() => {
                                setWeaponDropupOpen(false);
                                setPotionDropupOpen((v) => !v);
                              }}
                              title="Minum Potion / Consumable (🟠 Bonus Action)"
                              aria-label="Buka Potion"
                              className={cn(
                                "relative flex h-6 items-center gap-0.5 rounded-full border px-1.5 text-[10px] font-bold backdrop-blur-md shadow-lg transition-colors disabled:opacity-45",
                                potionDropupOpen
                                  ? "border-orange-300 bg-orange-500 text-abyss"
                                  : "border-orange-400/65 bg-obsidian/88 text-orange-200 hover:border-orange-300",
                              )}
                            >
                              <span>🧪</span>
                              <span
                                aria-hidden="true"
                                className="absolute -top-0.5 -right-0.5 size-2 rounded-full border border-abyss bg-orange-400"
                              />
                            </button>
                            {potionDropupOpen && controlledPc && (
                              <div className="absolute bottom-full left-0 z-40 mb-1 w-[205px] max-w-[66vw] rounded-xl border border-orange-400/65 bg-obsidian/96 p-1 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-1 duration-150">
                                <p className="px-1.5 pb-0.5 text-[8.5px] font-bold uppercase tracking-wider text-orange-200/85">
                                  🟠 Bonus Action · Potion
                                </p>
                                <div className="max-h-[96px] space-y-0.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                                  {controlledPc.consumables.map((item) => (
                                    <button
                                      key={item.id}
                                      type="button"
                                      disabled={isPending}
                                      onClick={() =>
                                        handlePotionItemClick(
                                          myActiveTurnCombatant,
                                          item.id,
                                          item.name,
                                        )
                                      }
                                      className="flex h-[28px] w-full items-center justify-between gap-1.5 rounded-lg px-2 text-left text-[10px] text-parchment hover:bg-orange-500/20"
                                    >
                                      <span className="min-w-0 truncate">
                                        🧪 {item.name}
                                      </span>
                                      <span className="shrink-0 font-mono text-[9px] text-orange-200">
                                        ×{item.quantity}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                    </div>
                  )}

                {/* Bottom-Left Compact Floating Pill: Active Turn + Remaining sq Movement + 🟢 Aksi: 1/Habis & 🟠 Bonus: 1/Habis */}
                <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-gold/45 bg-obsidian/84 px-2 py-0.5 text-[9.5px] backdrop-blur-md shadow-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {activeTurnCombatant ? (
                    <>
                      <Badge className="bg-gold text-abyss font-bold text-[9px] px-1.5 py-0 shrink-0">
                        {formatCompactTokenName(activeTurnCombatant.name, 9)}
                      </Badge>
                      <GlossaryTerm
                        term="movement"
                        className="font-mono text-[9.5px] font-semibold text-gold-bright shrink-0"
                      >
                        👣 {remSq}/{maxSq} sq
                      </GlossaryTerm>
                      <GlossaryTerm
                        term="action"
                        className={cn(
                          "rounded-full border px-1.5 py-0 text-[8.5px] font-bold shrink-0 transition-opacity whitespace-nowrap",
                          activeTurnCombatant.action_used
                            ? "border-border/60 bg-abyss/75 text-ink-muted opacity-70"
                            : "border-emerald-400/60 bg-emerald-500/20 text-emerald-200",
                        )}
                      >
                        {activeTurnCombatant.action_used
                          ? "Aksi: Habis"
                          : "🟢 Aksi: 1"}
                      </GlossaryTerm>
                      <GlossaryTerm
                        term="bonus_action"
                        className={cn(
                          "rounded-full border px-1.5 py-0 text-[8.5px] font-bold shrink-0 transition-opacity whitespace-nowrap",
                          activeTurnCombatant.bonus_action_used
                            ? "border-border/60 bg-abyss/75 text-ink-muted opacity-70"
                            : "border-orange-400/60 bg-orange-500/20 text-orange-200",
                        )}
                      >
                        {activeTurnCombatant.bonus_action_used
                          ? "Bonus: Habis"
                          : "🟠 Bonus: 1"}
                      </GlossaryTerm>
                    </>
                  ) : (
                    <span className="text-[10px] font-medium text-amber-200 whitespace-nowrap">
                      {encounter.status === "prep" ? (
                        <GlossaryTerm term="fase_formasi" className="text-amber-200">
                          🛡️ Fase Formasi
                        </GlossaryTerm>
                      ) : (
                        "Pertarungan Selesai"
                      )}
                    </span>
                  )}
                </div>
              </div>

              {/* Bottom-Right Stack: Reaction Pills (OA & Shield) + Concentration Check + Targeting Bar / End Turn + Swipeable Dock */}
              <div className="flex min-w-0 flex-1 flex-col items-end gap-1">
                {/* Floating 🟣 Reaction Pills (Opportunity Attack & Shield +5 AC) */}
                {(activeOpportunityReactor || shieldReactionCombatant) && (
                  <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1">
                    {activeOpportunityReactor && onExecuteOpportunityAttack && (
                      <div className="inline-flex items-center gap-1 rounded-full border border-purple-300/85 bg-gradient-to-r from-purple-950/95 via-fuchsia-950/95 to-purple-950/95 px-2 h-6 shadow-[0_0_16px_rgba(168,85,247,0.7)] animate-pulse">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            onExecuteOpportunityAttack(
                              activeOpportunityReactor.reactor,
                              activeOpportunityReactor.moverId,
                            )
                          }
                          className="text-[9.5px] font-bold text-purple-100 whitespace-nowrap"
                        >
                          🟣 Reaction: Opportunity Attack! ({formatCompactTokenName(activeOpportunityReactor.moverName, 10)})
                        </button>
                        {onDismissOpportunityAttack && (
                          <button
                            type="button"
                            onClick={onDismissOpportunityAttack}
                            aria-label="Abaikan Opportunity Attack"
                            className="rounded-full p-0.5 text-purple-200 hover:bg-purple-800/70"
                          >
                            <X className="size-2.5" />
                          </button>
                        )}
                      </div>
                    )}
                    {shieldReactionCombatant && onCastShieldReaction && (
                      <div className="inline-flex items-center gap-1 rounded-full border border-purple-300/80 bg-purple-950/92 px-2 h-6 shadow-[0_0_14px_rgba(168,85,247,0.65)] animate-pulse">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            onCastShieldReaction(shieldReactionCombatant)
                          }
                          className="text-[9.5px] font-bold text-purple-100 hover:text-white whitespace-nowrap"
                        >
                          🟣 Shield (+5 AC)
                        </button>
                        {onDismissShieldPrompt && (
                          <button
                            type="button"
                            onClick={onDismissShieldPrompt}
                            aria-label="Abaikan Shield"
                            className="rounded-full p-0.5 text-purple-200 hover:bg-purple-800/70"
                          >
                            <X className="size-2.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {/* 1-Click Automatic Concentration Check Pill (when concentrating PC/combatant takes damage) */}
                {activeConcentrationCheck && onRollConcentrationCheck && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      onRollConcentrationCheck(
                        activeConcentrationCheck.combatantId,
                        activeConcentrationCheck.dc,
                      )
                    }
                    className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-sky-300/80 bg-gradient-to-r from-sky-900/95 via-indigo-900/95 to-sky-900/95 px-2.5 h-6 text-[10px] font-bold text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.65)] hover:border-gold-bright animate-pulse shrink-0 whitespace-nowrap"
                  >
                    🎲 Cek Konsentrasi (DC {activeConcentrationCheck.dc})
                    {isDm ? ` · ${formatCompactTokenName(activeConcentrationCheck.combatantName, 10)}` : ""}
                  </button>
                )}

                {/* Compact Fullscreen Bottom Bar: Attack targeting stays clean in TOP BAR (zero bottom weapon clutter!); Spell targeting shows slim 1-row spell strip */}
                {targetingMode && targetingMeta && targetingMeta.kind === "spell" ? (
                  <div
                    className={cn(
                      "pointer-events-auto w-full rounded-xl border border-sky-400/60 bg-obsidian/92 px-2 py-1 backdrop-blur-md shadow-2xl space-y-1",
                      cssRotated
                        ? "max-w-[min(360px,100%)]"
                        : "max-w-[min(420px,100%)]",
                    )}
                  >
                    {targetingMeta.spell && targetingMeta.spellSummary && (
                      <div className="flex items-center justify-between gap-1.5 text-[9.5px]">
                        <span className="min-w-0 flex-1 truncate font-semibold text-sky-200">
                          ✨ {targetingMeta.spellSummary.castingLabel} · {targetingMeta.spellSummary.rangeLabel} · {targetingMeta.spellSummary.effectLabel}
                        </span>
                        <SpellDetailTooltip
                          spell={{
                            name: targetingMeta.spell.name,
                            level: targetingMeta.spell.level,
                            school: targetingMeta.spell.school,
                            castingTime: targetingMeta.spell.castingTime,
                            rangeText: targetingMeta.spell.rangeText,
                            duration: targetingMeta.spell.duration,
                            concentration: targetingMeta.spell.concentration,
                            ritual: targetingMeta.spell.ritual,
                            description: targetingMeta.spell.description,
                            higherLevel: targetingMeta.spell.higherLevel,
                          }}
                          className="no-underline shrink-0 inline-flex size-4 items-center justify-center rounded-full border border-sky-400/60 bg-sky-500/20 text-[9px] font-bold text-sky-100"
                        >
                          ?
                        </SpellDetailTooltip>
                      </div>
                    )}

                    {/* Swipeable Spell Pills */}
                    <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {(targetingMeta.pc?.spells ?? []).map((sp) => {
                        const elig = evaluateSpellCastEligibility({
                          castingTime: sp.castingTime,
                          spellName: sp.name,
                          spellLevel: sp.level,
                          actionUsed: targetingMeta.actor.action_used,
                          bonusActionUsed: targetingMeta.actor.bonus_action_used,
                          reactionUsed: targetingMeta.actor.reaction_used,
                          spellSlots: targetingMeta.pc?.spellSlots,
                          isDm,
                        });
                        const spec = getSpellRangeSquares(sp.rangeText);
                        const active = targetingMode.spellId === sp.spellId;
                        return (
                          <button
                            key={sp.spellId}
                            type="button"
                            disabled={!elig.allowed}
                            title={elig.reason}
                            onClick={() =>
                              setTargetingMode((prev) =>
                                prev ? { ...prev, spellId: sp.spellId, recommendation: null } : null,
                              )
                            }
                            className={cn(
                              "shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-semibold transition-colors whitespace-nowrap",
                              !elig.allowed
                                ? "border-border/50 bg-abyss/50 text-ink-muted opacity-45 cursor-not-allowed line-through"
                                : active
                                  ? "border-sky-300 bg-sky-400 text-abyss"
                                  : elig.economy === "bonus_action"
                                    ? "border-orange-400/60 bg-orange-500/15 text-orange-200 hover:bg-orange-500/25"
                                    : "border-sky-400/45 bg-abyss/90 text-sky-100 hover:border-sky-300",
                            )}
                          >
                            {elig.economy === "bonus_action" ? "🟠 " : "✨ "}
                            {sp.name} ({spec.maxSq === 0 ? "Self" : `${spec.maxSq} sq`})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : targetingMode && targetingMeta && targetingMode.recommendation ? (
                  <div className="pointer-events-auto flex items-center justify-between gap-1.5 rounded-full border border-amber-400/65 bg-obsidian/94 px-2.5 py-1 text-[9.5px] text-amber-100 shadow-xl">
                    <span className="min-w-0 truncate">
                      💡 {targetingMode.recommendation.message}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const rec = targetingMode.recommendation!;
                        if (rec.switchKind === "attack") {
                          setSelectedWeaponId(rec.switchId);
                        }
                        setTargetingMode((prev) =>
                          prev
                            ? {
                                ...prev,
                                kind: rec.switchKind,
                                weaponId: rec.switchKind === "attack" ? rec.switchId : "",
                                spellId: rec.switchKind === "spell" ? rec.switchId : "",
                                recommendation: null,
                              }
                            : null,
                        );
                      }}
                      className="shrink-0 rounded-full bg-gold px-2 py-0.5 text-[9px] font-bold text-abyss hover:bg-gold-bright whitespace-nowrap"
                    >
                      Ganti
                    </button>
                  </div>
                ) : targetingMode ? null : (
                  /* Above Right Dock: Mini Round ⭐ Class Feature Button (ONLY when unlocked!) + Akhiri Giliran */
                  (() => {
                    const controlledPc =
                      controlled?.character_id
                        ? partyCharMap.get(controlled.character_id) ?? null
                        : null;
                    const unlockedClassFeatures =
                      controlled && controlledPc && onActivateClassFeature
                        ? getActiveCombatClassFeatures(
                            controlledPc.class_slug,
                            controlledPc.level,
                          )
                        : [];
                    const showEndTurnPill =
                      !isDm && Boolean(myActiveTurnCombatant) && Boolean(onEndTurn);
                    if (!showEndTurnPill && unlockedClassFeatures.length === 0) {
                      return null;
                    }
                    return (
                      <div className="pointer-events-auto relative flex items-center justify-end gap-1.5">
                        {/* Compact Floating Class Feature Tray when ⭐ is tapped */}
                        {classTrayOpen &&
                          controlled &&
                          unlockedClassFeatures.length > 0 &&
                          onActivateClassFeature && (
                            <div className="absolute bottom-8 right-0 z-40 w-[250px] max-w-[85vw] rounded-xl border border-gold/60 bg-obsidian/96 p-2 shadow-2xl backdrop-blur-md space-y-1.5 animate-in fade-in slide-in-from-bottom-2 duration-150">
                              <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-1">
                                <span className="text-[10.5px] font-bold text-gold-bright truncate">
                                  ⭐ Fitur {controlledPc?.class_name ?? "Kelas"} (Lv{" "}
                                  {controlledPc?.level ?? 1})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setClassTrayOpen(false)}
                                  aria-label="Tutup tray fitur kelas"
                                  className="rounded p-0.5 text-ink-muted hover:text-parchment"
                                >
                                  <X className="size-3" />
                                </button>
                              </div>
                              <div className="space-y-1 max-h-40 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                                {unlockedClassFeatures.map((feat) => {
                                  const economyBlocked =
                                    !isDm &&
                                    ((feat.economy === "action" &&
                                      controlled.action_used) ||
                                      (feat.economy === "bonus_action" &&
                                        controlled.bonus_action_used));
                                  return (
                                    <button
                                      key={feat.id}
                                      type="button"
                                      disabled={isPending || economyBlocked}
                                      onClick={() => {
                                        setClassTrayOpen(false);
                                        onActivateClassFeature(controlled, feat.id);
                                      }}
                                      className={cn(
                                        "flex w-full items-start justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-colors",
                                        economyBlocked
                                          ? "border-border/50 bg-abyss/40 opacity-50 cursor-not-allowed"
                                          : "border-gold/35 bg-abyss/90 hover:border-gold-bright hover:bg-gold/15",
                                      )}
                                    >
                                      <div className="min-w-0 flex-1">
                                        <p className="text-[10.5px] font-semibold text-parchment truncate">
                                          {feat.icon} {feat.name}
                                        </p>
                                        <p className="text-[9.5px] text-ink-secondary line-clamp-1">
                                          {feat.shortEffect}
                                        </p>
                                      </div>
                                      <span
                                        className={cn(
                                          "shrink-0 rounded px-1 py-0.5 text-[8.5px] font-bold uppercase",
                                          feat.economy === "bonus_action"
                                            ? "bg-amber-500/20 text-amber-200 border border-amber-400/40"
                                            : feat.economy === "action"
                                              ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                                              : "bg-sky-500/20 text-sky-200 border border-sky-400/40",
                                        )}
                                      >
                                        {feat.economy === "bonus_action"
                                          ? "Bonus"
                                          : feat.economy === "action"
                                            ? "Aksi"
                                            : "Gratis"}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                        {/* Mini Round ⭐ Button — ONLY visible when >= 1 active class feature is unlocked; opens Self Action Popup! */}
                        {unlockedClassFeatures.length > 0 && controlled && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => {
                              setClassTrayOpen(false);
                              setUnifiedPopup({
                                role: "self",
                                actorId: controlled.id,
                                targetId: controlled.id,
                                initialStep: "menu",
                              });
                            }}
                            title={`Fitur Kelas (${unlockedClassFeatures.map((f) => f.name).join(", ")})`}
                            aria-label="Buka fitur khas kelas"
                            className="flex size-7 items-center justify-center rounded-full border border-gold-bright/75 bg-gradient-to-br from-[#2b210b]/95 to-obsidian/95 text-xs text-gold-bright shadow-lg backdrop-blur-md transition-all hover:bg-gold/25 active:scale-95"
                          >
                            ⭐
                          </button>
                        )}
                      </div>
                    );
                  })()
                )}

                {/* Clean Single-Row Compact Game Dock: 4 Basic Actions (🏃 🛡️ 🌀 🤝) + ✓ Akhiri (Tap token on map for Weapons/Spells!) */}
                <div
                  className={cn(
                    "pointer-events-auto flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-gold/45 bg-obsidian/82 px-1.5 py-0.5 backdrop-blur-md shadow-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden transition-opacity",
                    isPreviewDock && "opacity-75",
                  )}
                >
                  {controlled ? (
                    needsDeathSave && onRollDeathSave && !isPreviewDock ? (
                      <Button
                        type="button"
                        size="xs"
                        disabled={isPending}
                        onClick={() => onRollDeathSave(controlled)}
                        className="shrink-0 bg-crimson-rpg text-parchment font-bold hover:bg-crimson-rpg/90 h-6 px-2.5 text-[10px] ring-1 ring-crimson-soft/80 shadow-[0_0_14px_rgba(220,38,38,0.75)] animate-pulse whitespace-nowrap"
                      >
                        🎲 Lempar Death Save ({controlled.death_save_successes}✓/{controlled.death_save_failures}✗)
                      </Button>
                    ) : (
                      <>
                        {/* 4 Basic Actions: Icon-Only (🏃 🛡️ 🌀 🤝) — Always tappable to read explanation even in Read Mode! */}
                        {onBasicAction &&
                          COMBAT_BASIC_ACTIONS.map((act) => {
                            const mini = BASIC_ACTION_MINI_CONFIRM_COPY[act.type];
                            const disabledAction =
                              !isDm && !isPreviewDock && controlled.action_used;
                            return (
                              <button
                                key={act.type}
                                type="button"
                                disabled={isPending}
                                title={`${mini.emoji} ${mini.label} (🟢 Action) — ${mini.shortDesc}`}
                                aria-label={mini.label}
                                onClick={() => {
                                  if (disabledAction) {
                                    notifyMap(
                                      "Action sudah terpakai di giliran ini — kamu masih bisa memakai sisa gerak / Bonus Action, atau klik ✓ Akhiri.",
                                      "info",
                                    );
                                    return;
                                  }
                                  setClassTrayOpen(false);
                                  setBasicActionConfirm({
                                    comb: controlled,
                                    actionType: act.type,
                                    selectedHelpAllyId:
                                      act.type === "help"
                                        ? (helpCandidates.allies[0]?.id ?? null)
                                        : null,
                                  });
                                }}
                                className={cn(
                                  "relative flex size-6 shrink-0 items-center justify-center rounded-md border text-[12px] leading-none transition-colors active:scale-95",
                                  basicActionConfirm?.actionType === act.type
                                    ? "border-gold-bright bg-gold/25 text-gold-bright ring-1 ring-gold/60"
                                    : disabledAction
                                      ? "border-border/60 bg-abyss/50 text-ink-muted opacity-50"
                                      : isPreviewDock
                                        ? "border-border/70 bg-abyss/70 text-parchment/85 hover:border-gold/50"
                                        : "border-border/85 bg-abyss/85 text-parchment hover:border-gold/60 hover:bg-gold/15",
                                )}
                              >
                                {mini.emoji}
                                <span
                                  aria-hidden="true"
                                  className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-emerald-400 ring-1 ring-abyss"
                                />
                              </button>
                            );
                          })}
                        {!isDm && Boolean(myActiveTurnCombatant) && onEndTurn && (
                          <Button
                            type="button"
                            size="xs"
                            disabled={isPending}
                            onClick={() => {
                              setClassTrayOpen(false);
                              setBasicActionConfirm(null);
                              setUnifiedPopup(null);
                              onEndTurn();
                            }}
                            className="shrink-0 rounded-full border border-emerald-300/60 bg-emerald-rpg px-2.5 h-6 text-[10px] font-bold text-parchment shadow hover:bg-emerald-rpg/90 whitespace-nowrap"
                          >
                            ✓ Akhiri
                          </Button>
                        )}
                      </>
                    )
                  ) : encounter.status === "prep" ? (
                    isDm ? (
                      <div className="flex items-center gap-1.5 px-1">
                        {onToggleVisibility && (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              onToggleVisibility(!encounter.is_visible_to_players)
                            }
                            className="h-7 border-gold/50 bg-abyss px-2 text-[10.5px] font-semibold text-gold-bright whitespace-nowrap"
                          >
                            {encounter.is_visible_to_players
                              ? "🔒 Sembunyikan"
                              : "👁️ Buka Formasi"}
                          </Button>
                        )}
                        {onStartCombat && (() => {
                          const hasPartyOnMap = encounter.combatants.some(
                            (c) => c.kind === "pc",
                          );
                          return (
                            <Button
                              type="button"
                              size="xs"
                              disabled={isPending || !hasPartyOnMap}
                              title={
                                !hasPartyOnMap
                                  ? "Deploy Party dulu sebelum mulai"
                                  : "Mulai Pertarungan"
                              }
                              onClick={onStartCombat}
                              className="h-7 bg-emerald-rpg px-2.5 text-[10.5px] font-bold text-parchment hover:bg-emerald-rpg/90 disabled:opacity-50 whitespace-nowrap"
                            >
                              ⚔️ Mulai Pertarungan
                            </Button>
                          );
                        })()}
                      </div>
                    ) : (
                      <span className="px-2.5 py-1 text-[10.5px] font-semibold text-amber-200 whitespace-nowrap">
                        🛡️ Fase Formasi — Menunggu DM mengatur posisi
                      </span>
                    )
                  ) : encounter.status === "completed" ? (
                    <span className="px-2 py-1 text-[10.5px] text-ink-secondary whitespace-nowrap">
                      🏁 Pertarungan Selesai
                    </span>
                  ) : (
                    <span className="px-2 py-1 text-[10.5px] text-ink-secondary whitespace-nowrap">
                      👁️ Mode Preview
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

      {/* Centered ~260px Mini Confirmation Pop-up for 4 Basic Actions (🏃 🛡️ 🌀 🤝) — 0 Scroll! */}
      {expanded && basicActionConfirm && (() => {
        const info = BASIC_ACTION_MINI_CONFIRM_COPY[basicActionConfirm.actionType];
        const isHelp = basicActionConfirm.actionType === "help";
        const helpAllies = isHelp
          ? getHelpEligibleAllies(
              basicActionConfirm.comb,
              encounter.combatants,
              helpFreeMode || isDm,
            ).allies
          : [];
        return (
          <div
            onClick={() => setBasicActionConfirm(null)}
            className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[1px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[86%] w-[260px] max-w-[88%] flex-col overflow-hidden rounded-xl border border-gold/65 bg-obsidian/98 p-3 text-parchment shadow-2xl space-y-2.5 animate-in fade-in zoom-in-95 duration-150"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-xs font-bold text-gold-bright flex items-center gap-1.5">
                  <span className="text-sm">{info.emoji}</span>
                  {info.label}
                </p>
                <span className="rounded bg-abyss px-1.5 py-0.5 text-[9px] font-semibold text-ink-muted">
                  1 Action
                </span>
              </div>

              <p className="text-[11px] leading-snug text-ink-secondary">
                {info.shortDesc}
              </p>

              {isHelp && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-ink-muted">Target Sekutu:</span>
                    <button
                      type="button"
                      onClick={() => setHelpFreeMode((v) => !v)}
                      className="text-sky-300 hover:underline"
                    >
                      {helpFreeMode ? "Mode 1 sq" : "Semua Rekan"}
                    </button>
                  </div>
                  {helpAllies.length === 0 ? (
                    <p className="text-[10px] text-amber-200/90">
                      Tidak ada sekutu dalam 1 sq — ketuk &ldquo;Semua Rekan&rdquo; atau langsung Pakai.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {helpAllies.slice(0, 4).map((ally) => {
                        const selected =
                          basicActionConfirm.selectedHelpAllyId === ally.id;
                        return (
                          <button
                            key={ally.id}
                            type="button"
                            onClick={() =>
                              setBasicActionConfirm((prev) =>
                                prev
                                  ? { ...prev, selectedHelpAllyId: ally.id }
                                  : null,
                              )
                            }
                            className={cn(
                              "rounded border px-1.5 py-0.5 text-[10px] font-medium truncate max-w-[115px]",
                              selected
                                ? "border-gold bg-gold text-abyss font-bold"
                                : "border-border bg-abyss text-parchment hover:border-gold/50",
                            )}
                          >
                            {ally.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-1.5 pt-0.5">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setBasicActionConfirm(null)}
                  className="h-7 border-border bg-abyss px-2.5 text-[11px] text-parchment"
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="xs"
                  disabled={isPending || isPlayerReadOnly}
                  onClick={() => {
                    if (isPlayerReadOnly) return;
                    const pending = basicActionConfirm;
                    setBasicActionConfirm(null);
                    handleBasicActionTap(
                      pending.comb,
                      pending.actionType,
                      pending.selectedHelpAllyId,
                    );
                  }}
                  className={cn(
                    "h-7 px-3 text-[11px] font-bold",
                    isPlayerReadOnly
                      ? "bg-abyss border border-border text-amber-200/85 opacity-75 cursor-not-allowed"
                      : "bg-gold text-abyss hover:bg-gold-bright",
                  )}
                >
                  {isPlayerReadOnly ? playerLockLabel : "Pakai"}
                </Button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Centered ~260px Mini Attack Confirmation Pop-up (Target + Weapon + Clickable Damage + Proficiency + Disadvantage Warning!) */}
      {attackConfirm && (
        <div
          onClick={() => setAttackConfirm(null)}
          className={cn(
            "pointer-events-auto z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[1px]",
            expanded ? "absolute inset-0" : "fixed inset-0",
          )}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "flex w-[268px] flex-col overflow-hidden rounded-xl border border-gold/65 bg-obsidian/98 p-3 text-parchment shadow-2xl space-y-2 animate-in fade-in zoom-in-95 duration-150",
              expanded ? "max-h-[86%] max-w-[88%]" : "max-h-[82dvh] max-w-[92vw]",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-xs font-bold text-gold-bright truncate">
                {attackConfirm.isRanged ? "🏹" : "⚔️"} Serang {attackConfirm.target.name}
              </p>
              <span
                className={cn(
                  "shrink-0 rounded-full border px-1.5 py-0 text-[9px] font-bold",
                  attackConfirm.isProficient
                    ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200"
                    : "border-amber-400/70 bg-amber-500/20 text-amber-200",
                )}
              >
                {attackConfirm.isProficient ? "✓ Mahir" : "⚠️ Tidak Mahir"}
              </span>
            </div>

            <div className="rounded-md border border-border/80 bg-abyss/85 px-2.5 py-1.5 text-[11px] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">Senjata</span>
                <span className="font-semibold text-parchment truncate">
                  {attackConfirm.weaponName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">Damage</span>
                <button
                  type="button"
                  onClick={() =>
                    setAttackConfirm((prev) =>
                      prev ? { ...prev, showDamageHelp: !prev.showDamageHelp } : null,
                    )
                  }
                  title="Ketuk untuk penjelasan dadu damage"
                  className="font-mono font-bold text-gold-bright underline decoration-dotted underline-offset-2 hover:text-parchment"
                >
                  {attackConfirm.damageDice} ?
                </button>
              </div>
              {attackConfirm.showDamageHelp && (
                <p className="rounded border border-gold/30 bg-obsidian/90 px-2 py-1 text-[10px] leading-snug text-ink-secondary">
                  {explainDiceFormulaForBeginners(attackConfirm.damageDice)}
                </p>
              )}
            </div>

            {attackConfirm.disadvantageReasons.length > 0 && (
              <div className="rounded-md border border-amber-400/65 bg-amber-500/15 px-2 py-1 text-[10px] leading-snug text-amber-100">
                <span className="font-bold text-amber-300">⚠️ Disadvantage: </span>
                {attackConfirm.disadvantageReasons.join(" · ")}
              </div>
            )}

            <div className="flex items-center justify-end gap-1.5 pt-0.5">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setAttackConfirm(null)}
                className="h-7 border-border bg-abyss px-2.5 text-[11px] text-parchment"
              >
                Batal
              </Button>
              <Button
                type="button"
                size="xs"
                disabled={isPending}
                onClick={() => {
                  const req = attackConfirm;
                  setAttackConfirm(null);
                  onDirectAttackTarget?.({
                    attacker: req.attacker,
                    target: req.target,
                    inventoryItemId: req.inventoryItemId,
                    weaponName: req.weaponName,
                  });
                }}
                className="h-7 flex-1 bg-gold px-2.5 text-[11px] font-bold text-abyss hover:bg-gold-bright"
              >
                {!isDm && requireDmApproval ? "📨 Ajukan ke DM" : "🎲 Lempar Dadu"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Centered ~260px Potion Target Chooser Pop-up ("Minum Sendiri" vs "Berikan ke Teman 1 sq" termasuk K.O.!) */}
      {potionTargetConfirm && onUseConsumable && (
        <div
          onClick={() => setPotionTargetConfirm(null)}
          className={cn(
            "pointer-events-auto z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[1px]",
            expanded ? "absolute inset-0" : "fixed inset-0",
          )}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "flex w-[264px] flex-col overflow-hidden rounded-xl border border-orange-400/65 bg-obsidian/98 p-3 text-parchment shadow-2xl space-y-2 animate-in fade-in zoom-in-95 duration-150",
              expanded ? "max-h-[86%] max-w-[88%]" : "max-h-[82dvh] max-w-[92vw]",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-xs font-bold text-orange-200 truncate">
                🧪 {potionTargetConfirm.itemName}
              </p>
              <span className="rounded bg-orange-500/20 px-1.5 py-0.5 text-[9px] font-bold text-orange-200">
                🟠 Bonus
              </span>
            </div>
            <p className="text-[10.5px] text-ink-secondary leading-snug">
              Pilih penerima ramuan (dirimu atau rekan dalam jarak 1 sq):
            </p>
            <div className="space-y-1 max-h-36 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  const p = potionTargetConfirm;
                  setPotionTargetConfirm(null);
                  onUseConsumable(p.giver, p.itemId, p.giver.id);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-emerald-400/45 bg-abyss/90 px-2.5 py-1.5 text-left text-[11px] font-semibold text-parchment hover:border-gold hover:bg-gold/15"
              >
                <span className="truncate">🧪 Minum Sendiri ({potionTargetConfirm.giver.name})</span>
                <span className="shrink-0 font-mono text-[9.5px] text-emerald-300">
                  {potionTargetConfirm.giver.hp_current}/{potionTargetConfirm.giver.hp_max}
                </span>
              </button>
              {potionTargetConfirm.adjacentAllies.map((ally) => {
                const isKo = ally.hp_current <= 0;
                return (
                  <button
                    key={ally.id}
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      const p = potionTargetConfirm;
                      setPotionTargetConfirm(null);
                      onUseConsumable(p.giver, p.itemId, ally.id);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors",
                      isKo
                        ? "border-crimson-soft/75 bg-crimson-rpg/25 text-parchment hover:bg-crimson-rpg/40"
                        : "border-gold/40 bg-abyss/90 text-parchment hover:border-gold hover:bg-gold/15",
                    )}
                  >
                    <span className="truncate">
                      {isKo ? "💀 Bangunkan " : "🤝 Berikan ke "}
                      {ally.name}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 font-mono text-[9.5px]",
                        isKo ? "text-crimson-soft font-bold" : "text-gold-bright",
                      )}
                    >
                      {ally.hp_current}/{ally.hp_max}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end pt-0.5">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setPotionTargetConfirm(null)}
                className="h-6 border-border bg-abyss px-2.5 text-[10.5px] text-ink-secondary"
              >
                Batal
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Unified 2-Step Tap Target Modal (Enemy Weapons/Spells, Ally Heal/Potion, Self Class Features/Potion, DM Monster SRD Weapons) */}
      {unifiedPopup && (() => {
        const actor = visibleCombatants.find((c) => c.id === unifiedPopup.actorId);
        const target = visibleCombatants.find((c) => c.id === unifiedPopup.targetId);
        if (!actor || !target) return null;
        const actorPc = actor.character_id
          ? partyCharMap.get(actor.character_id) ?? null
          : null;
        const aPos = computeDefaultTokenPos(actor, visibleCombatants);
        const tPos = computeDefaultTokenPos(target, visibleCombatants);
        const distSq = chebyshevGridDistance(
          percentToGridCell(aPos.x, aPos.y),
          percentToGridCell(tPos.x, tPos.y),
        );
        const monsterRow =
          unifiedPopup.role === "dm_monster_vs_pc" && actor.monster_id
            ? monsterById.get(actor.monster_id) ?? null
            : null;
        const monsterWeapons =
          unifiedPopup.role === "dm_monster_vs_pc"
            ? resolveMonsterSrdWeapons({
                monsterName: actor.name,
                monsterSlug:
                  monsterRow?.slug ??
                  (actor.monster_id ? monsterSlugMap.get(actor.monster_id) : null),
                actionsJson: monsterRow?.actions,
                strMod: monsterRow ? abilityModifier(monsterRow.str) : 1,
                dexMod: monsterRow
                  ? abilityModifier(monsterRow.dex)
                  : actor.dex_tiebreaker,
                challengeRating: monsterRow?.challenge_rating ?? 0.5,
              })
            : [];
        const monsterSpells =
          unifiedPopup.role === "dm_monster_vs_pc"
            ? extractMonsterSpells(monsterRow?.actions)
            : [];
        return (
          <BattleMapTargetPopup
            key={`${unifiedPopup.role}:${actor.id}:${target.id}:${unifiedPopup.initialStep ?? "menu"}`}
            open
            expanded={expanded}
            role={unifiedPopup.role}
            actor={actor}
            actorPc={actorPc}
            target={target}
            distanceSq={distSq}
            isDm={isDm}
            isPending={isPending}
            isReadOnly={isPlayerReadOnly}
            lockReasonLabel={playerLockLabel}
            requireDmApproval={requireDmApproval}
            conditionOrigins={conditionOrigins}
            initialStep={unifiedPopup.initialStep}
            monsterWeapons={monsterWeapons}
            monsterSpells={monsterSpells}
            onClose={() => setUnifiedPopup(null)}
            onAttackWeapon={(opts) => {
              if (onDirectAttackTarget) {
                openMiniAttackConfirm(opts);
              } else {
                onQuickAttack?.(opts.attacker, opts.target.id);
              }
            }}
            onDmMonsterWeaponAttack={onDmMonsterWeaponAttack}
            onDmMonsterCastSpell={onDmMonsterCastSpell}
            onDmOpenCustomAttack={(atk, tgtId) => onQuickAttack?.(atk, tgtId)}
            onDmEditCombatant={onEditCombatant}
            onCastSpell={(opts) => {
              if (onDirectCastSpell) {
                onDirectCastSpell(opts);
              } else {
                onQuickSpell?.(opts.caster, opts.targetId);
              }
            }}
            onUseConsumable={onUseConsumable}
            onActivateClassFeature={onActivateClassFeature}
          />
        );
      })()}
    </div>
  );
}
