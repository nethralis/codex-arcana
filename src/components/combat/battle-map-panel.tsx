"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CopyPlus,
  Crosshair,
  Crown,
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
  UserPlus,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EncounterWithCombatants,
  PartyCombatCharacter,
} from "@/lib/data/combat-data";
import type { EncounterCombatantRow } from "@/types/database";
import {
  resolveCombatantVisual,
  resolveDefaultBattleMapUrl,
} from "@/components/monsters/monster-sprites";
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
  computeReachableCells,
  feetToSquares,
  percentToGridCell,
  snapPercentToGridCenter,
  type TacticalRangeSpec,
} from "@/game/rules/grid-units";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { useBodyScrollLock } from "@/hooks/use-body-scroll-lock";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import { useCombatVfxStore } from "@/stores/combat-vfx-store";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { StoryAssetPicker } from "@/components/campaigns/story-asset-picker";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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
  onStartCombat?: () => void;
  onToggleVisibility?: (visible: boolean) => void;
  onRequestPartyInitiative?: () => void;
  onBasicAction?: (
    comb: EncounterCombatantRow,
    actionType: CombatBasicActionType,
    helpTargetCombatantId?: string | null,
  ) => void;
  onRollDeathSave?: (comb: EncounterCombatantRow) => void;
  onEndTurn?: () => void;
  onSoftRefresh?: () => void;
  canUndoTurn?: boolean;
  canRedoTurn?: boolean;
  onUndoTurn?: () => void;
  onRedoTurn?: () => void;
  /** Optional active weapon/spell range overlay from parent Attack/Spell dialog (0% server load) */
  activeRangeOverlay?: {
    originCombatantId: string;
    label: string;
    range: TacticalRangeSpec;
  } | null;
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
  onOpenAddCombatant,
  onQuickAttack,
  onQuickSpell,
  onStartCombat,
  onToggleVisibility,
  onRequestPartyInitiative,
  onBasicAction,
  onRollDeathSave,
  onEndTurn,
  onSoftRefresh,
  canUndoTurn,
  canRedoTurn,
  onUndoTurn,
  onRedoTurn,
  activeRangeOverlay = null,
}: BattleMapPanelProps) {
  // Grid 16×9 is always enabled automatically on Battle Map
  const showGrid = true;
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [cssRotated, setCssRotated] = useState(false);
  const [softRefreshing, setSoftRefreshing] = useState(false);
  const [helpPopoverOpen, setHelpPopoverOpen] = useState(false);
  const [helpFreeMode, setHelpFreeMode] = useState(false);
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
  const showInStageToast = useLandscapePortalStore((s) => s.showInStageToast);

  // Route ALL Radix Popovers/Dialogs & in-stage Toasts inside the CSS-rotated container while active!
  useEffect(() => {
    if (expanded && cssRotated && fullscreenRootRef.current) {
      setLandscapeContainer(fullscreenRootRef.current);
    } else {
      setLandscapeContainer(null);
    }
    return () => {
      setLandscapeContainer(null);
    };
  }, [expanded, cssRotated, setLandscapeContainer]);

  const textsByCombatant = useCombatVfxStore((s) => s.textsByCombatant);
  const tokenFxByCombatant = useCombatVfxStore((s) => s.tokenFxByCombatant);

  function notifyMap(message: string, tone: "info" | "success" | "error" = "info") {
    if (expanded && cssRotated) {
      showInStageToast(message, tone);
    } else if (tone === "error") {
      toast.error(message, { id: "battle-map-notice", duration: 4000 });
    } else if (tone === "success") {
      toast.success(message, { id: "battle-map-notice", duration: 4000 });
    } else {
      toast.info(message, { id: "battle-map-notice", duration: 4000 });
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

  // Unlock orientation cleanly on unmount if left locked
  useEffect(() => {
    return () => {
      try {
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
    // Auto-Landscape 16:9 on mobile portrait screens (with CSS 90deg fallback for iPhone/Safari)
    if (
      typeof window !== "undefined" &&
      (window.innerWidth < 768 || window.innerHeight > window.innerWidth)
    ) {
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
      setCssRotated(!lockedNative);
    }
  }

  async function handleExitFullscreen() {
    setExpanded(false);
    setIsLandscape(false);
    setCssRotated(false);
    setZoom(1);
    try {
      const orient = window.screen?.orientation as
        | (ScreenOrientation & {
            lock?: (o: string) => Promise<void>;
            unlock?: () => void;
          })
        | undefined;
      if (orient?.lock) {
        await orient.lock("portrait").catch(() => undefined);
      }
      orient?.unlock?.();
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

  // Reset per-turn token Undo/Redo stack automatically whenever turn or round changes
  const currentTurnHistoryKey = `${encounter.id}:${encounter.round_number}:${activeTurnId ?? "prep"}`;
  if (moveHistoryKey !== currentTurnHistoryKey) {
    setMoveHistoryKey(currentTurnHistoryKey);
    if (moveHistory.past.length > 0 || moveHistory.future.length > 0) {
      setMoveHistory({ past: [], future: [] });
    }
  }

  function handleSoftRefreshClick() {
    if (softRefreshing) return;
    setSoftRefreshing(true);
    onSoftRefresh?.();
    notifyMap("🔄 Data pertarungan disinkronkan!", "success");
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
    notifyMap("↶ Posisi token & sisa gerak dikembalikan", "info");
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
    notifyMap("↷ Posisi token diulangi", "info");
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

  // Compute Attack / Spell range cells on 16x9 grid (red translucent highlight, 0% server load)
  const attackRangeData = useMemo(() => {
    if (!activeRangeOverlay) return null;
    const originComb = visibleCombatants.find(
      (c) => c.id === activeRangeOverlay.originCombatantId,
    );
    if (!originComb) return null;
    const originPos = computeDefaultTokenPos(originComb, visibleCombatants);
    const originCell = percentToGridCell(originPos.x, originPos.y);
    const cells =
      activeRangeOverlay.range.maxSq > 0
        ? computeReachableCells(
            originCell,
            activeRangeOverlay.range.maxSq,
            BATTLE_MAP_GRID_COLS,
            BATTLE_MAP_GRID_ROWS,
          )
        : [];
    return {
      originComb,
      originCell,
      label: activeRangeOverlay.label,
      range: activeRangeOverlay.range,
      cells,
    };
  }, [activeRangeOverlay, visibleCombatants]);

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
    return getTokenMovePermission(comb).allowed;
  }

  function handlePointerDown(
    e: React.PointerEvent<HTMLDivElement>,
    comb: EncounterCombatantRow,
  ) {
    e.stopPropagation();
    suppressStageClickRef.current = true;
    const initial =
      localPositions[comb.id] ?? computeDefaultTokenPos(comb, visibleCombatants);
    setSelectedTokenId(comb.id);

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

  return (
    <div
      ref={fullscreenRootRef}
      className={cn(
        "rounded-lg border border-gold/35 bg-abyss/90 shadow-xl overflow-hidden",
        expanded
          ? cssRotated
            ? "fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 w-[100dvh] h-[100dvw] z-[45] flex flex-col rounded-none border-0 bg-obsidian overscroll-contain"
            : "fixed inset-0 z-[45] flex flex-col rounded-none border-0 bg-obsidian overscroll-contain"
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
            <>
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

              <Button
                type="button"
                size="xs"
                onClick={onOpenAddCombatant}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright text-[11px]"
              >
                <UserPlus className="size-3.5" />
                <span className="hidden md:inline">Tambah Monster</span>
              </Button>
            </>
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
                : "Geser tokenmu untuk atur posisi"}
            </p>
            <p className="text-[11px] text-ink-secondary">
              {isDm
                ? encounter.is_visible_to_players
                  ? "Formasi TERBUKA ke pemain — pemain dapat menggeser token awalnya sebelum Ronde 1."
                  : "Encounter masih TERSEMBUNYI dari pemain (Anti-Spoiler). Klik 'Buka Formasi ke Pemain' saat siap!"
                : "Geser token karaktermu ke kotak grid posisi awal sebelum DM memulai Ronde 1."}
            </p>
          </div>
          {isDm && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {onToggleVisibility && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={isPending}
                  onClick={() =>
                    onToggleVisibility(!encounter.is_visible_to_players)
                  }
                  className={cn(
                    "font-semibold",
                    encounter.is_visible_to_players
                      ? "border-sky-400/60 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25"
                      : "border-gold/60 bg-gold/15 text-gold-bright hover:bg-gold/25",
                  )}
                >
                  {encounter.is_visible_to_players
                    ? "🔒 Sembunyikan dari Pemain"
                    : "👁️ Buka Formasi ke Pemain"}
                </Button>
              )}
              {onRequestPartyInitiative && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={isPending}
                  onClick={onRequestPartyInitiative}
                  className="border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 font-semibold"
                >
                  🎲 Minta Roll Initiative
                </Button>
              )}
              {onStartCombat && (
                <Button
                  type="button"
                  size="xs"
                  disabled={isPending}
                  onClick={onStartCombat}
                  className="bg-emerald-rpg text-parchment font-bold hover:bg-emerald-rpg/90"
                >
                  ⚔️ Mulai Pertarungan
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Fullscreen v2: In-Stage Rotated Toast Banner (always horizontal/Landscape!) */}
      {expanded && inStageToast && (
        <div
          role="status"
          className={cn(
            "pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-[60] max-w-[85%] rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-2xl backdrop-blur-md transition-opacity duration-200",
            inStageToast.tone === "error"
              ? "border-crimson-soft bg-crimson-rpg/90 text-parchment"
              : inStageToast.tone === "success"
                ? "border-emerald-400 bg-emerald-950/90 text-emerald-100"
                : "border-gold/70 bg-obsidian/92 text-gold-bright",
          )}
        >
          {inStageToast.message}
        </div>
      )}

      {/* Fullscreen v2 Top-Left Floating Pill: Translucent Ronde + Turn-Order Mini-Portraits (scrollbar hidden + smooth right fade) */}
      {expanded && visibleCombatants.length > 0 && (
        <div className="pointer-events-auto absolute top-2.5 left-2.5 z-30 flex max-w-[68%] items-center gap-1.5 overflow-hidden rounded-full border border-gold/40 bg-obsidian/75 px-2.5 py-1 backdrop-blur-md shadow-lg">
          <Badge className="shrink-0 bg-gold/25 border border-gold/50 text-gold-bright font-mono text-[10px]">
            Ronde {encounter.round_number}
          </Badge>
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pr-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,black_88%,transparent)]">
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
                    "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium shrink-0 transition-all",
                    isCActive
                      ? "border-gold-bright bg-gold text-abyss font-bold shadow"
                      : isCSel
                        ? "border-gold/70 bg-gold/20 text-gold-bright"
                        : "border-border/70 bg-abyss/80 text-parchment/85 hover:text-parchment",
                    c.hp_current <= 0 && "opacity-45 line-through",
                  )}
                >
                  <span className="font-mono text-[9px] opacity-80">
                    {c.initiative}
                  </span>
                  <span className="max-w-[62px] truncate">
                    {cPc ? cPc.name : formatCompactTokenName(c.name, 9)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Fullscreen v2 Top-Right Floating Mini-Icons: Undo, Redo, 🏷️ Label, Unified RefreshCw, ✕ Exit */}
      {expanded && (
        <div className="pointer-events-auto absolute top-2.5 right-2.5 z-30 flex items-center gap-1.5">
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
                className="flex h-7 items-center justify-center rounded-full px-2 text-[10.5px] font-semibold text-gold-bright hover:bg-gold/20 disabled:opacity-35 whitespace-nowrap"
              >
                ↶ Undo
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
                className="flex h-7 items-center justify-center rounded-full px-2 text-[10.5px] font-semibold text-gold-bright hover:bg-gold/20 disabled:opacity-35 whitespace-nowrap"
              >
                ↷ Redo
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
              "flex size-8 items-center justify-center rounded-full border text-xs backdrop-blur-md shadow-lg transition-colors",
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
            className="flex size-8 items-center justify-center rounded-full border border-gold/55 bg-obsidian/95 text-gold-bright shadow-[0_6px_20px_rgba(0,0,0,0.7)] backdrop-blur-md transition-all hover:border-gold-bright hover:bg-gold hover:text-abyss active:scale-95 disabled:opacity-80"
          >
            <RefreshCw
              className={cn("size-3.5", softRefreshing && "animate-spin")}
            />
          </button>
          <button
            type="button"
            onClick={() => void handleExitFullscreen()}
            title="Keluar Layar Penuh"
            aria-label="Keluar Layar Penuh"
            className="flex size-8 items-center justify-center rounded-full border border-crimson-soft/70 bg-obsidian/80 text-parchment hover:bg-crimson-rpg backdrop-blur-md shadow-lg transition-colors"
          >
            <X className="size-4" />
          </button>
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
          expanded ? "flex-1 flex items-center justify-center p-0" : "w-full",
        )}
      >
        <div
          ref={stageRef}
          onClick={() => {
            if (suppressStageClickRef.current) return;
            setSelectedTokenId(null);
          }}
          style={{
            width: zoom > 1 ? `${zoom * 100}%` : "100%",
          }}
          className={cn(
            "relative aspect-[16/9] w-full select-none overflow-hidden bg-abyss",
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

          {/* Fixed 16×9 Chess / Fire Emblem Reachable Movement Grid Highlight (GPU-composited, 0% server load) */}
          {movementHighlightData &&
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
            const visual = resolveCombatantVisual({
              customTokenImage: comb.token_image,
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
                  setSelectedTokenId(comb.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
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
                {/* Live Automatic Distance Indicator Badge when a weapon/spell range is active */}
                {attackRangeData &&
                  comb.id !== attackRangeData.originComb.id &&
                  comb.hp_current > 0 &&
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
                    return (
                      <span
                        className={cn(
                          "mb-0.5 rounded-full border px-1.5 py-0 text-[8.5px] sm:text-[9.5px] font-bold whitespace-nowrap shadow-md backdrop-blur-xs",
                          badge.tone === "green"
                            ? "border-emerald-400/70 bg-emerald-950/90 text-emerald-200"
                            : badge.tone === "yellow"
                              ? "border-amber-400/70 bg-amber-950/90 text-amber-200"
                              : "border-crimson-soft/80 bg-crimson-rpg/90 text-red-100",
                        )}
                      >
                        {badge.label}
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
                    return (
                  <div
                    key={tokenFx ? `fx-${tokenFx.seq}` : "fx-idle"}
                    className={cn(
                      "relative rounded-full border-2 overflow-hidden flex items-center justify-center bg-obsidian shadow-[0_4px_16px_rgba(0,0,0,0.8)]",
                      sizeClass,
                      shakeClass,
                      isTurn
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
                      isDead && "grayscale opacity-65",
                    )}
                  >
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
                !isDm && selectedCombatant.kind === "monster";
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

                  {/* Active Conditions (if any) */}
                  {(selectedCombatant.conditions ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {(selectedCombatant.conditions ?? []).map((cond) => (
                        <Badge
                          key={cond}
                          className="border border-crimson-soft/60 bg-crimson-rpg/25 px-1 py-0 text-[9px] text-parchment"
                        >
                          {cond}
                        </Badge>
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
                            const hasSpells = Boolean(myPc && myPc.spells.length > 0);
                            return (
                              <>
                                <div className="grid grid-cols-2 gap-1">
                                  <Button
                                    type="button"
                                    size="xs"
                                    disabled={isPending || actionUsed}
                                    onClick={() => {
                                      onQuickAttack?.(
                                        myActiveTurnCombatant,
                                        selectedCombatant.id,
                                      );
                                      setSelectedTokenId(null);
                                    }}
                                    className="bg-crimson-rpg text-parchment font-bold hover:bg-crimson-rpg/90 text-[10.5px] h-7 disabled:opacity-45"
                                  >
                                    ⚔️ Serang
                                  </Button>
                                  <Button
                                    type="button"
                                    size="xs"
                                    disabled={isPending || actionUsed || !hasSpells}
                                    onClick={() => {
                                      onQuickSpell?.(
                                        myActiveTurnCombatant,
                                        selectedCombatant.id,
                                      );
                                      setSelectedTokenId(null);
                                    }}
                                    className="border border-sky-400/60 bg-sky-500/25 text-sky-100 font-bold hover:bg-sky-500/40 text-[10.5px] h-7 disabled:opacity-45"
                                  >
                                    ✨ Mantra
                                  </Button>
                                </div>
                                {actionUsed && (
                                  <p className="text-center text-[10px] font-medium text-amber-300/90">
                                    Action giliran ini sudah terpakai
                                  </p>
                                )}
                              </>
                            );
                          })()}
                        </>
                      ) : (
                        <p className="text-center text-[10px] text-ink-muted">
                          Tombol Serang &amp; Mantra aktif saat giliranmu.
                        </p>
                      )}
                    </div>
                  ) : isMyOwnActiveToken && myActiveTurnCombatant ? (
                    <div className="pt-0.5 border-t border-border/60">
                      <Button
                        type="button"
                        size="xs"
                        disabled={isPending}
                        onClick={() => {
                          onQuickAttack?.(myActiveTurnCombatant);
                          setSelectedTokenId(null);
                        }}
                        className="w-full bg-gold text-abyss font-bold hover:bg-gold-bright text-[11px] h-7"
                      >
                        ⚔️ Serang Musuh
                      </Button>
                    </div>
                  ) : null}
                </div>
              );
            })()}
        </div>
      </div>

      {/* Fullscreen v2 Non-Overlapping Bottom HUD: Left Active-Turn Pill + Right Floating Akhiri Giliran Pill & Swipeable Dock */}
      {expanded &&
        (() => {
          const controlled = isDm ? activeTurnCombatant : myActiveTurnCombatant;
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
            controlled!.death_save_successes < 3 &&
            controlled!.death_save_failures < 3;
          const helpCandidates = controlled
            ? getHelpEligibleAllies(
                controlled,
                visibleCombatants,
                helpFreeMode || isDm,
              )
            : { allies: [], hasAdjacentEnemy: false };

          return (
            <div className="pointer-events-none absolute inset-x-2.5 bottom-2 z-30 flex items-end justify-between gap-2">
              {/* Bottom-Left Floating Pill: Active Turn + Remaining sq Movement + 🟢 Aksi & 🟡 Bonus */}
              <div className="pointer-events-auto flex min-w-0 max-w-[44%] shrink-0 items-center gap-1.5 overflow-x-auto rounded-full border border-gold/45 bg-obsidian/80 px-2.5 py-1 text-xs backdrop-blur-md shadow-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {activeTurnCombatant ? (
                  <>
                    <Badge className="bg-gold text-abyss font-bold text-[10px] shrink-0">
                      {formatCompactTokenName(activeTurnCombatant.name, 12)}
                    </Badge>
                    <GlossaryTerm
                      term="sq"
                      className="font-mono text-[10.5px] font-semibold text-gold-bright shrink-0"
                    >
                      {remSq}/{maxSq} sq
                    </GlossaryTerm>
                    <GlossaryTerm
                      term="action"
                      className={cn(
                        "rounded-full border px-1.5 py-0 text-[9.5px] font-semibold shrink-0 transition-opacity",
                        activeTurnCombatant.action_used
                          ? "border-border/60 bg-abyss/70 text-ink-muted line-through opacity-60"
                          : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
                      )}
                    >
                      🟢 Aksi
                    </GlossaryTerm>
                    <GlossaryTerm
                      term="bonus_action"
                      className={cn(
                        "rounded-full border px-1.5 py-0 text-[9.5px] font-semibold shrink-0 transition-opacity",
                        activeTurnCombatant.bonus_action_used
                          ? "border-border/60 bg-abyss/70 text-ink-muted line-through opacity-60"
                          : "border-amber-400/50 bg-amber-500/15 text-amber-200",
                      )}
                    >
                      🟡 Bonus
                    </GlossaryTerm>
                  </>
                ) : (
                  <span className="text-[11px] font-medium text-amber-200 whitespace-nowrap">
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

              {/* Bottom-Right Stack: Separate Floating "✅ Akhiri Giliran" Pill ABOVE Single-Row Swipeable Action Dock */}
              <div className="flex min-w-0 flex-1 flex-col items-end gap-1.5">
                {/* Separate Emerald Pill for Active Player Only (right-aligned above dock) */}
                {!isDm && myActiveTurnCombatant && onEndTurn && (
                  <Button
                    type="button"
                    size="xs"
                    disabled={isPending}
                    onClick={onEndTurn}
                    className="pointer-events-auto rounded-full border border-emerald-300/60 bg-emerald-rpg px-3 h-7 text-[11px] font-bold text-parchment shadow-lg hover:bg-emerald-rpg/90 shrink-0"
                  >
                    ✅ Akhiri Giliran
                  </Button>
                )}

                {/* Single-Row Horizontally Swipeable Game Dock (scrollbar hidden, never overlaps Left Pill!) */}
                <div className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-gold/45 bg-obsidian/80 px-2 py-1 backdrop-blur-md shadow-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {controlled ? (
                    needsDeathSave && onRollDeathSave ? (
                      <Button
                        type="button"
                        size="xs"
                        disabled={isPending}
                        onClick={() => onRollDeathSave(controlled)}
                        className="shrink-0 bg-crimson-rpg text-parchment font-bold hover:bg-crimson-rpg/90 h-7 text-[11px]"
                      >
                        💀 Death Save (1d20)
                      </Button>
                    ) : (
                      <>
                        {onQuickAttack && (
                          <Button
                            type="button"
                            size="xs"
                            disabled={isPending}
                            onClick={() => {
                              if (!isDm && controlled.action_used) {
                                notifyMap(
                                  "Action sudah terpakai di giliran ini — kamu masih bisa memakai sisa gerak / Bonus Action, atau klik Akhiri Giliran.",
                                  "info",
                                );
                                return;
                              }
                              onQuickAttack(controlled);
                            }}
                            className={cn(
                              "shrink-0 h-7 px-2 text-[10.5px] font-bold whitespace-nowrap",
                              !isDm && controlled.action_used
                                ? "border border-border bg-abyss/70 text-ink-muted opacity-65"
                                : "bg-gold text-abyss hover:bg-gold-bright",
                            )}
                          >
                            ⚔️ Serang
                          </Button>
                        )}
                        {onQuickSpell && controlled.character_id && (
                          <Button
                            type="button"
                            size="xs"
                            disabled={isPending}
                            onClick={() => onQuickSpell(controlled)}
                            className="shrink-0 border border-sky-400/60 bg-sky-500/20 text-sky-100 hover:bg-sky-500/35 font-semibold h-7 px-2 text-[10.5px] whitespace-nowrap"
                          >
                            ✨ Mantra
                          </Button>
                        )}
                        {onBasicAction &&
                          COMBAT_BASIC_ACTIONS.map((act) => {
                            if (act.type === "help") {
                              return (
                                <Popover
                                  key={act.type}
                                  open={helpPopoverOpen}
                                  onOpenChange={(nextOpen) => {
                                    if (
                                      nextOpen &&
                                      !isDm &&
                                      controlled.action_used
                                    ) {
                                      notifyMap(
                                        "Action sudah terpakai di giliran ini — kamu masih bisa memakai sisa gerak / Bonus Action, atau klik Akhiri Giliran.",
                                        "info",
                                      );
                                      return;
                                    }
                                    setHelpPopoverOpen(nextOpen);
                                  }}
                                >
                                  <div className="inline-flex shrink-0 items-center rounded border border-border/80 bg-abyss/85 overflow-hidden">
                                    <PopoverTrigger asChild>
                                      <button
                                        type="button"
                                        disabled={isPending}
                                        className={cn(
                                          "inline-flex items-center gap-0.5 h-7 px-1.5 text-[10px] font-medium transition-colors whitespace-nowrap",
                                          !isDm && controlled.action_used
                                            ? "text-ink-muted opacity-60"
                                            : "text-parchment hover:bg-gold/15 hover:text-gold-bright",
                                        )}
                                      >
                                        <span>{act.emoji}</span>
                                        <span>{act.labelId}</span>
                                      </button>
                                    </PopoverTrigger>
                                    <GlossaryTerm
                                      term={act.glossaryKey}
                                      className="no-underline inline-flex h-7 items-center border-l border-border/60 px-1 text-[9px] text-ink-muted hover:text-gold-bright"
                                    >
                                      ?
                                    </GlossaryTerm>
                                  </div>
                                  <PopoverContent
                                    align="end"
                                    side="top"
                                    className="w-64 sm:w-72 border-gold/50 bg-obsidian text-parchment p-2.5 space-y-2 text-xs"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="font-display font-bold text-gold-bright text-xs min-w-0">
                                        🤝 Pilih Rekan yang Dibantu
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setHelpFreeMode((v) => !v)
                                        }
                                        className="shrink-0 text-[10px] text-sky-300 hover:underline whitespace-nowrap"
                                      >
                                        {helpFreeMode
                                          ? "Mode 1 sq"
                                          : "Semua Rekan"}
                                      </button>
                                    </div>
                                    {helpCandidates.allies.length === 0 ? (
                                      <div className="space-y-1.5">
                                        <p className="text-[11px] text-ink-secondary">
                                          Belum ada rekan/musuh dalam jarak 1 sq darimu.
                                        </p>
                                        <Button
                                          type="button"
                                          size="xs"
                                          variant="outline"
                                          onClick={() => setHelpFreeMode(true)}
                                          className="w-full border-gold/40 text-gold-bright"
                                        >
                                          Tampilkan Semua Rekan Hidup
                                        </Button>
                                      </div>
                                    ) : (
                                      <div className="space-y-1">
                                        {helpCandidates.allies.map((ally) => (
                                          <button
                                            key={ally.id}
                                            type="button"
                                            onClick={() => {
                                              setHelpPopoverOpen(false);
                                              handleBasicActionTap(
                                                controlled,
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
                                className="inline-flex shrink-0 items-center rounded border border-border/80 bg-abyss/85 overflow-hidden"
                              >
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() =>
                                    handleBasicActionTap(controlled, act.type)
                                  }
                                  className={cn(
                                    "inline-flex items-center gap-0.5 h-7 px-1.5 text-[10px] font-medium transition-colors whitespace-nowrap",
                                    !isDm && controlled.action_used
                                      ? "text-ink-muted opacity-60"
                                      : "text-parchment hover:bg-gold/15 hover:text-gold-bright",
                                  )}
                                >
                                  <span>{act.emoji}</span>
                                  <span>{act.labelId}</span>
                                </button>
                                <GlossaryTerm
                                  term={act.glossaryKey}
                                  className="no-underline inline-flex h-7 items-center border-l border-border/60 px-1 text-[9px] text-ink-muted hover:text-gold-bright"
                                >
                                  ?
                                </GlossaryTerm>
                              </div>
                            );
                          })}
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
                        {onStartCombat && (
                          <Button
                            type="button"
                            size="xs"
                            disabled={isPending}
                            onClick={onStartCombat}
                            className="h-7 bg-emerald-rpg px-2.5 text-[10.5px] font-bold text-parchment hover:bg-emerald-rpg/90 whitespace-nowrap"
                          >
                            ⚔️ Mulai Pertarungan
                          </Button>
                        )}
                      </div>
                    ) : (
                      <span className="px-2.5 py-1 text-[10.5px] font-semibold text-amber-200 whitespace-nowrap">
                        🛡️ Fase Formasi — Geser tokenmu untuk atur posisi
                      </span>
                    )
                  ) : encounter.status === "completed" ? (
                    <span className="px-2 py-1 text-[10.5px] text-ink-secondary whitespace-nowrap">
                      🏁 Pertarungan Selesai
                    </span>
                  ) : (
                    <span className="px-2 py-1 text-[10.5px] text-ink-secondary whitespace-nowrap">
                      ⏳ Tunggu giliranmu…
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
