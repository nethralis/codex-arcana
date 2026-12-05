"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CopyPlus,
  Crosshair,
  Crown,
  EyeOff,
  Grid3X3,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Move,
  Pencil,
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
  BATTLE_MAP_GRID_COLS,
  BATTLE_MAP_GRID_ROWS,
  snapPercentToGridCenter,
} from "@/game/rules/grid-units";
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
  onMoveToken: (combatantId: string, x: number, y: number) => void;
  onUpdateMap: (patch: { battleMapUrl?: string | null; showGrid?: boolean }) => void;
  onEditCombatant: (comb: EncounterCombatantRow) => void;
  onDuplicateCombatant: (comb: EncounterCombatantRow) => void;
  onDeleteCombatant: (comb: EncounterCombatantRow) => void;
  onOpenAddCombatant: () => void;
  onQuickAttack?: (
    attacker: EncounterCombatantRow,
    preselectedTargetId?: string,
  ) => void;
  onStartCombat?: () => void;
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
  onStartCombat,
}: BattleMapPanelProps) {
  const [gridOverride, setGridOverride] = useState<boolean | null>(null);
  const showGrid = gridOverride ?? (encounter.show_grid ?? true);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [cssRotated, setCssRotated] = useState(false);
  const [tokenScale, setTokenScale] = useState<TokenScaleMode>("normal");
  const [zoom, setZoom] = useState(1);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [localPositions, setLocalPositions] = useState<
    Record<string, { x: number; y: number }>
  >({});

  const stageRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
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

  const activeTurnCombatant =
    encounter.status === "active" && encounter.combatants.length > 0
      ? encounter.combatants[
          Math.min(encounter.active_turn_index, encounter.combatants.length - 1)
        ] ?? null
      : null;
  const activeTurnId = activeTurnCombatant?.id ?? null;

  const myActiveTurnCombatant =
    !isDm &&
    activeTurnCombatant &&
    activeTurnCombatant.character_id !== null &&
    ownedCharSet.has(activeTurnCombatant.character_id)
      ? activeTurnCombatant
      : null;

  const selectedCombatant =
    visibleCombatants.find((c) => c.id === selectedTokenId) ?? null;

  function canDragToken(comb: EncounterCombatantRow): boolean {
    if (isDm) return true;
    return comb.character_id !== null && ownedCharSet.has(comb.character_id);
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

    if (!canDragToken(comb)) {
      window.setTimeout(() => {
        suppressStageClickRef.current = false;
      }, 120);
      return;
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
      // Mandatory Snap-to-Grid: always lock token squarely into the center of the nearest grid cell
      const snapped = snapPercentToGridCenter(drag.lastX, drag.lastY);
      setLocalPositions((prev) => ({
        ...prev,
        [drag.combatantId]: { x: snapped.x, y: snapped.y },
      }));
      onMoveToken(drag.combatantId, snapped.x, snapped.y);
    }
  }

  function handleToggleGrid() {
    const next = !showGrid;
    setGridOverride(next);
    if (isDm) {
      onUpdateMap({ showGrid: next });
    }
  }

  function handleViewportPointerDown(e: React.PointerEvent<HTMLDivElement>) {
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
      className={cn(
        "rounded-lg border border-gold/35 bg-abyss/90 shadow-xl overflow-hidden",
        expanded
          ? cssRotated
            ? "fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 w-[100dvh] h-[100dvw] z-[45] flex flex-col rounded-none border-0 bg-obsidian"
            : "fixed inset-0 sm:inset-4 z-[45] flex flex-col bg-obsidian sm:rounded-lg"
          : "relative isolate z-0",
      )}
    >
      {/* Top Battle Map Toolbar */}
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

        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
          {/* Optional Tactical Square Grid Toggle */}
          <ActionTooltip
            title={{ id: "Toggle Grid Kotak", en: "Toggle Square Grid" }}
            content={{
              id: "Tampilkan atau sembunyikan kisi kotak taktis (1 kotak ≈ 5 ft) di atas Battle Map.",
              en: "Show or hide a tactical square grid overlay (1 square ≈ 5 ft).",
            }}
          >
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={handleToggleGrid}
              className={cn(
                "text-[11px]",
                showGrid
                  ? "border-gold bg-gold/20 text-gold-bright font-semibold"
                  : "border-border bg-abyss text-ink-secondary hover:text-parchment",
              )}
            >
              <Grid3X3 className="size-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </Button>
          </ActionTooltip>

          {/* Zoom Controls (100%–250% — works on Mobile & Desktop!) */}
          <div className="inline-flex items-center rounded border border-border bg-abyss p-0.5">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))
              }
              disabled={zoom <= 1}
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
                setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))
              }
              disabled={zoom >= 2.5}
              className="rounded p-1 text-ink-secondary hover:text-parchment disabled:opacity-35"
              aria-label="Perbesar peta"
            >
              <ZoomIn className="size-3" />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="rounded p-1 text-ink-secondary hover:text-gold-bright"
                aria-label="Reset zoom"
              >
                <RotateCcw className="size-3" />
              </button>
            )}
          </div>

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
                else setExpanded(true);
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

      {/* Fase Atur Formasi Banner (Prep Phase before Round 1 starts) */}
      {encounter.status === "prep" && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/45 bg-gradient-to-r from-[#2c210e] via-obsidian to-[#141a24] px-3 py-2 text-xs">
          <div className="min-w-0 space-y-0.5">
            <p className="font-display font-bold text-amber-300 flex items-center gap-1.5">
              🛡️ Fase Atur Formasi (Snap-to-Grid Aktif)
            </p>
            <p className="text-[11px] text-ink-secondary">
              {isDm
                ? "Geser seluruh token karakter & monster ke kotak grid awal yang diinginkan, lalu tekan Mulai Pertarungan untuk masuk Ronde 1."
                : "Geser token karaktermu ke kotak grid posisi awal sebelum DM memulai Ronde 1."}
            </p>
          </div>
          {isDm && onStartCombat && (
            <Button
              type="button"
              size="xs"
              disabled={isPending}
              onClick={onStartCombat}
              className="bg-emerald-rpg text-parchment font-bold hover:bg-emerald-rpg/90 shrink-0"
            >
              ⚔️ Mulai Pertarungan
            </Button>
          )}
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
          expanded ? "flex-1 flex items-center justify-center p-1 sm:p-2" : "w-full",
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
                {/* Active Turn Indicator: compact crown icon corner on mobile (<640px), full pill on sm+ */}
                {isTurn && (
                  <span className="mb-0.5 hidden sm:inline-flex items-center gap-0.5 rounded-full bg-gold px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-abyss shadow-md">
                    <Crown className="size-2.5" /> Giliran
                  </span>
                )}

                {/* Circular Token Frame */}
                <div className="relative">
                  {isTurn && (
                    <span
                      aria-label="Giliran aktif"
                      className="sm:hidden absolute -top-1.5 -right-1.5 z-20 flex size-4 items-center justify-center rounded-full border border-abyss bg-gold text-abyss shadow-md"
                    >
                      <Crown className="size-2.5" />
                    </span>
                  )}
                  <div
                    className={cn(
                      "relative rounded-full border-2 overflow-hidden flex items-center justify-center bg-obsidian shadow-[0_4px_16px_rgba(0,0,0,0.8)]",
                      sizeClass,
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
                  {pc ? (
                    pc.portrait_path ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={pc.portrait_path}
                        alt={comb.name}
                        draggable={false}
                        className="size-full object-cover"
                      />
                    ) : (
                      <CharacterAvatar
                        config={pc.appearance_config}
                        portraitUrl={pc.portrait_path}
                        speciesSlug={pc.species_slug}
                        classSlug={pc.class_slug}
                        name={pc.name}
                        size="sm"
                        className="size-full rounded-full border-0"
                      />
                    )
                  ) : visual.src ? (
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
                  ) : (
                    <Skull className="size-4 sm:size-5 text-crimson-soft" />
                  )}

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

                {/* Compact Name Label Below Every Token (Mobile, Desktop, Fullscreen & Landscape) */}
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
              const canPlayerAttackEnemy =
                isEnemyForPlayer &&
                Boolean(onQuickAttack) &&
                Boolean(myActiveTurnCombatant) &&
                !myActiveTurnCombatant?.action_used &&
                selectedCombatant.hp_current > 0;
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
                    <div className="pt-0.5 border-t border-border/60">
                      {canPlayerAttackEnemy && myActiveTurnCombatant ? (
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending}
                          onClick={() => {
                            onQuickAttack?.(
                              myActiveTurnCombatant,
                              selectedCombatant.id,
                            );
                            setSelectedTokenId(null);
                          }}
                          className="w-full bg-crimson-rpg text-parchment font-bold hover:bg-crimson-rpg/90 text-[11px] h-7"
                        >
                          ⚔️ Serang {formatCompactTokenName(selectedCombatant.name, 14)}
                        </Button>
                      ) : selectedCombatant.hp_current <= 0 ? (
                        <p className="text-center text-[10px] text-ink-muted">
                          Musuh sudah tumbang.
                        </p>
                      ) : myActiveTurnCombatant?.action_used ? (
                        <p className="text-center text-[10px] text-ink-muted">
                          Action giliranmu sudah terpakai.
                        </p>
                      ) : (
                        <p className="text-center text-[10px] text-ink-muted">
                          Tombol Serang aktif saat giliranmu.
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
    </div>
  );
}
