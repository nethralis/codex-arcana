"use client";

import { useMemo, useRef, useState } from "react";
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
  onQuickAttack?: (comb: EncounterCombatantRow) => void;
}

const TOKEN_SIZE_CLASS: Record<string, string> = {
  small: "size-9 sm:size-10",
  medium: "size-11 sm:size-12",
  large: "size-14 sm:size-16",
  huge: "size-16 sm:size-20",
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
  return { x, y };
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
}: BattleMapPanelProps) {
  const [gridOverride, setGridOverride] = useState<boolean | null>(null);
  const showGrid = gridOverride ?? Boolean(encounter.show_grid);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [localPositions, setLocalPositions] = useState<
    Record<string, { x: number; y: number }>
  >({});

  const stageRef = useRef<HTMLDivElement | null>(null);
  const suppressStageClickRef = useRef<boolean>(false);
  const dragRef = useRef<{
    combatantId: string;
    startClientX: number;
    startClientY: number;
    moved: boolean;
    lastX: number;
    lastY: number;
  } | null>(null);

  const mapUrl =
    encounter.battle_map_url ||
    resolveDefaultBattleMapUrl(encounter.name, campaignWorldMapPath);

  const visibleCombatants = useMemo(
    () => encounter.combatants.filter((c) => isDm || !c.is_hidden),
    [encounter.combatants, isDm],
  );

  const activeTurnId =
    encounter.status === "active" && encounter.combatants.length > 0
      ? encounter.combatants[
          Math.min(encounter.active_turn_index, encounter.combatants.length - 1)
        ]?.id ?? null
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

    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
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
      onMoveToken(drag.combatantId, drag.lastX, drag.lastY);
    }
  }

  function handleToggleGrid() {
    const next = !showGrid;
    setGridOverride(next);
    if (isDm) {
      onUpdateMap({ showGrid: next });
    }
  }

  return (
    <div
      className={cn(
        "rounded-lg border border-gold/35 bg-abyss/90 shadow-xl overflow-hidden",
        expanded
          ? "fixed inset-3 sm:inset-6 z-50 flex flex-col bg-obsidian"
          : "relative isolate z-0",
      )}
    >
      {/* Top Battle Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-obsidian/95 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-display text-xs sm:text-sm font-semibold text-gold-bright">
            <Move className="size-3.5 text-gold" />
            Battle Map Taktis
          </span>
          <Badge
            variant="outline"
            className="border-gold/30 bg-abyss font-mono text-[10px] text-ink-secondary"
          >
            {visibleCombatants.length} Token
          </Badge>
          <span className="hidden md:inline text-[11px] text-ink-muted">
            {isDm
              ? "Seret bebas token di atas peta (posisi otomatis tersimpan live)"
              : "Seret token karaktermu sendiri di atas peta"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Optional Tactical Square Grid Toggle */}
          <ActionTooltip
            title={{ id: "Toggle Grid Kotak", en: "Toggle Square Grid" }}
            content={{
              id: "Tampilkan atau sembunyikan kisi kotak taktis (1 kotak ≈ 5 ft) di atas Battle Map. Pergerakan token tetap bebas & mulus.",
              en: "Show or hide a tactical square grid overlay (1 square ≈ 5 ft). Token movement remains smooth free-form.",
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
              <span>Grid Kotak</span>
            </Button>
          </ActionTooltip>

          {/* Zoom Controls */}
          <div className="hidden sm:inline-flex items-center rounded border border-border bg-abyss p-0.5">
            <ActionTooltip content={{ id: "Perkecil peta", en: "Zoom out map" }}>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.2).toFixed(2))))}
                disabled={zoom <= 1}
                className="rounded p-1 text-ink-secondary hover:text-parchment disabled:opacity-35"
                aria-label="Perkecil peta"
              >
                <ZoomOut className="size-3" />
              </button>
            </ActionTooltip>
            <span className="px-1.5 font-mono text-[10px] text-gold">
              {Math.round(zoom * 100)}%
            </span>
            <ActionTooltip content={{ id: "Perbesar peta", en: "Zoom in map" }}>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, Number((z + 0.2).toFixed(2))))}
                disabled={zoom >= 2}
                className="rounded p-1 text-ink-secondary hover:text-parchment disabled:opacity-35"
                aria-label="Perbesar peta"
              >
                <ZoomIn className="size-3" />
              </button>
            </ActionTooltip>
            {zoom > 1 && (
              <ActionTooltip content={{ id: "Reset zoom", en: "Reset zoom" }}>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="rounded p-1 text-ink-secondary hover:text-gold-bright"
                  aria-label="Reset zoom"
                >
                  <RotateCcw className="size-3" />
                </button>
              </ActionTooltip>
            )}
          </div>

          {isDm && (
            <>
              <ActionTooltip
                title={{ id: "Ganti Gambar Battle Map", en: "Change Battle Map Image" }}
                content={{
                  id: "Pilih peta/ilustrasi adegan dari galeri aset Codex Arcana atau upload peta PNG/JPG milikmu sendiri.",
                  en: "Choose a scene/map from the Codex Arcana asset gallery or upload your own PNG/JPG battle map.",
                }}
              >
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
                  <span className="hidden sm:inline">Ganti Peta</span>
                </Button>
              </ActionTooltip>

              <ActionTooltip
                title={{ id: "Tambah Monster / Peserta", en: "Add Monster / Combatant" }}
                content={{
                  id: "Tambahkan monster dari Bestiarium atau buat peserta kustom dengan token dari aset public/ langsung ke Battle Map.",
                  en: "Add monsters from the Bestiary or custom combatants with tokens from public/ assets onto the Battle Map.",
                }}
              >
                <Button
                  type="button"
                  size="xs"
                  onClick={onOpenAddCombatant}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright text-[11px]"
                >
                  <UserPlus className="size-3.5" />
                  <span className="hidden sm:inline">Tambah Monster</span>
                </Button>
              </ActionTooltip>
            </>
          )}

          <ActionTooltip
            content={{
              id: expanded ? "Kecilkan Battle Map" : "Perbesar Battle Map layar penuh",
              en: expanded ? "Exit expanded Battle Map" : "Expand Battle Map fullscreen",
            }}
          >
            <Button
              type="button"
              size="icon-xs"
              variant="outline"
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? "Kecilkan Battle Map" : "Perbesar Battle Map"}
              className="border-border bg-abyss text-ink-secondary hover:text-gold-bright"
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

      {/* Scrollable Zoom Viewport */}
      <div
        className={cn(
          "relative overflow-auto bg-abyss",
          expanded ? "flex-1 flex items-center justify-center p-2" : "w-full",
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

          {/* Optional Tactical Square Grid Overlay */}
          {showGrid && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(232,228,220,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(232,228,220,0.22) 1px, transparent 1px)",
                backgroundSize: "6.25% 11.111%",
              }}
            />
          )}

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
              TOKEN_SIZE_CLASS[effectiveSize] ?? TOKEN_SIZE_CLASS.medium;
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
                {/* Active Turn Gold Crown Indicator */}
                {isTurn && (
                  <span className="mb-0.5 inline-flex items-center gap-0.5 rounded-full bg-gold px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-abyss shadow-md">
                    <Crown className="size-2.5" /> Giliran
                  </span>
                )}

                {/* Circular Token Frame */}
                <div
                  className={cn(
                    "relative rounded-full border-2 overflow-hidden flex items-center justify-center bg-obsidian shadow-[0_4px_16px_rgba(0,0,0,0.8)]",
                    sizeClass,
                    isTurn
                      ? "border-gold-bright ring-4 ring-gold/75 shadow-[0_0_24px_rgba(198,167,107,0.95)]"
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
                    <Skull className="size-5 text-crimson-soft" />
                  )}

                  {isDead && (
                    <span className="absolute inset-0 flex items-center justify-center bg-abyss/60">
                      <Skull className="size-4 text-crimson-soft" />
                    </span>
                  )}

                  {comb.is_hidden && (
                    <span className="absolute top-0.5 right-0.5 rounded-full bg-abyss/90 p-0.5 text-gold">
                      <EyeOff className="size-2.5" />
                    </span>
                  )}
                </div>

                {/* Mini HP Bar right below token */}
                <div className="mt-1 h-1.5 w-11 sm:w-12 overflow-hidden rounded-full border border-abyss/90 bg-abyss/90 shadow">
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

                {/* Crisp Name Pill */}
                <span
                  className={cn(
                    "mt-0.5 max-w-[96px] truncate rounded px-1.5 py-0.2 text-[9.5px] font-semibold shadow backdrop-blur-xs",
                    isTurn
                      ? "bg-gold text-abyss"
                      : "bg-abyss/85 text-parchment border border-border/70",
                  )}
                >
                  {comb.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Token Quick Action Bar */}
      {selectedCombatant && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gold/30 bg-obsidian px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="font-display font-semibold text-gold-bright truncate">
              {selectedCombatant.name}
            </span>
            <Badge
              variant="outline"
              className="border-border bg-abyss font-mono text-[10px] text-parchment"
            >
              {!isDm && selectedCombatant.kind === "monster"
                ? formatEnemyHealthForPlayer(
                    selectedCombatant.hp_current,
                    selectedCombatant.hp_max,
                  ).label
                : `HP ${selectedCombatant.hp_current}/${selectedCombatant.hp_max}`}
            </Badge>
            <Badge
              variant="outline"
              className="border-gold/35 bg-abyss font-mono text-[10px] text-gold"
            >
              <Shield className="mr-1 size-2.5" /> AC {selectedCombatant.armor_class}
            </Badge>
            <span className="font-mono text-[10px] text-ink-muted">
              Init {selectedCombatant.initiative}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onQuickAttack &&
              selectedCombatant.id === activeTurnId &&
              (isDm ||
                (!selectedCombatant.action_used &&
                  selectedCombatant.character_id !== null &&
                  ownedCharSet.has(selectedCombatant.character_id))) && (
                <Button
                  type="button"
                  size="xs"
                  disabled={isPending}
                  onClick={() => onQuickAttack(selectedCombatant)}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  <Crosshair className="size-3" /> Serang
                </Button>
              )}

            {isDm && (
              <>
                <ActionTooltip
                  content={{
                    id: "Edit nama, HP, AC, Inisiatif, gambar token, dan ukuran peserta ini",
                    en: "Edit name, HP, AC, Initiative, token image, and size",
                  }}
                >
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => onEditCombatant(selectedCombatant)}
                    className="border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15"
                  >
                    <Pencil className="size-3" /> Edit
                  </Button>
                </ActionTooltip>

                <ActionTooltip
                  content={{
                    id: "Duplikat 1-klik (mis. Goblin #1 → Goblin #2) lengkap dengan token & stat",
                    en: "1-click clone combatant with token & stats",
                  }}
                >
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => onDuplicateCombatant(selectedCombatant)}
                    className="border-sky-400/40 bg-abyss text-sky-300 hover:bg-sky-500/15"
                  >
                    <CopyPlus className="size-3" /> Duplikat
                  </Button>
                </ActionTooltip>

                <ActionTooltip
                  content={{
                    id: "Hapus peserta ini dari Battle Map & encounter",
                    en: "Remove combatant from Battle Map & encounter",
                  }}
                >
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => onDeleteCombatant(selectedCombatant)}
                    className="border-crimson-rpg/45 bg-abyss text-crimson-soft hover:bg-crimson-rpg/15"
                  >
                    <Trash2 className="size-3" /> Hapus
                  </Button>
                </ActionTooltip>
              </>
            )}

            <button
              type="button"
              onClick={() => setSelectedTokenId(null)}
              aria-label="Tutup bar aksi token"
              className="ml-1 rounded p-1 text-ink-muted hover:bg-surface hover:text-parchment"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
