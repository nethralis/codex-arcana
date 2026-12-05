"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ExternalLink,
  Eye,
  Gem,
  Lock,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minus,
  Pencil,
  RotateCcw,
  Sparkles,
  Swords,
  Trash2,
  UserRound,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { MapPinType } from "@/game/adventures/custom-story";
import {
  defaultPinVisibleToPlayers,
  resolvePinVisibleToPlayers,
} from "@/game/adventures/pin-visibility";
import { StoryAssetPicker } from "@/components/campaigns/story-asset-picker";
import {
  TargetedHandoutButton,
  type HandoutTargetPlayer,
} from "@/components/campaigns/story-target-pickers";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { cn } from "@/lib/utils";

export interface MiniMapPin {
  id: string;
  name: string;
  summary: string;
  mapX: number;
  mapY: number;
  isDmOnly: boolean;
  pinType?: MapPinType;
  triggerId?: string;
}

export const MAP_PIN_TYPE_META: Record<
  MapPinType,
  { id: string; en: string; icon: typeof MapPin; badgeClass: string }
> = {
  location: {
    id: "Lokasi",
    en: "Location",
    icon: MapPin,
    badgeClass: "border-gold/80 bg-obsidian text-gold-bright",
  },
  npc: {
    id: "NPC",
    en: "NPC",
    icon: UserRound,
    badgeClass: "border-sky-400 bg-obsidian text-sky-300",
  },
  trap: {
    id: "Jebakan",
    en: "Trap",
    icon: AlertTriangle,
    badgeClass: "border-amber-400 bg-obsidian text-amber-300",
  },
  loot: {
    id: "Loot / Harta",
    en: "Loot",
    icon: Gem,
    badgeClass: "border-emerald-400 bg-obsidian text-emerald-300",
  },
  combat: {
    id: "Combat / Musuh",
    en: "Combat",
    icon: Swords,
    badgeClass: "border-crimson-soft bg-obsidian text-red-300",
  },
};

interface FloatingMiniMapProps {
  title: string;
  sceneLocationName?: string;
  imageUrl: string;
  pins: MiniMapPin[];
  locale: "id" | "en";
  userId?: string;
  editMode?: boolean;
  availableTriggers?: { id: string; label: string }[];
  onOpenTrigger?: (triggerId: string) => void;
  onChangeMapUrl?: (nextUrl: string) => void;
  onAddPin?: (x: number, y: number) => string;
  onUpdatePin?: (pinId: string, patch: Partial<MiniMapPin>) => void;
  onDeletePin?: (pinId: string) => void;
  players?: HandoutTargetPlayer[];
  onProjectMap?: (targetUserIds: string[] | null) => void;
  isProjectingMap?: boolean;
  /** Optional extra floating buttons stacked right-aligned above 🗺️ Peta (e.g., ✏️ Mode Edit in Panduan Cerita). */
  floatingActions?: React.ReactNode;
}

type MiniMapMode = "default" | "maximized" | "minimized";

const MIN_ZOOM = 1.0;
const MAX_ZOOM = 2.5;

function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(z.toFixed(2))));
}

export function FloatingMiniMap({
  title,
  sceneLocationName,
  imageUrl,
  pins,
  locale,
  userId,
  editMode = false,
  availableTriggers = [],
  onOpenTrigger,
  onChangeMapUrl,
  onAddPin,
  onUpdatePin,
  onDeletePin,
  players = [],
  onProjectMap,
  isProjectingMap = false,
  floatingActions,
}: FloatingMiniMapProps) {
  // Start collapsed as a clean 🗺️ Peta floating button aligned with 🔄 Refresh & 👑 Aksi DM
  const [mode, setMode] = useState<MiniMapMode>("minimized");
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [draggingPinId, setDraggingPinId] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const innerCanvasRef = useRef<HTMLDivElement | null>(null);
  const defaultCardRef = useRef<HTMLDivElement | null>(null);
  const pinDragRef = useRef<{
    pinId: string;
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
    surface: "default" | "maximized";
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    distance: number;
    zoom: number;
    pan: { x: number; y: number };
    midX: number;
    midY: number;
  } | null>(null);
  const dragStartRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);

  const matchedScenePin = sceneLocationName
    ? pins.find(
        (p) =>
          p.name.toLowerCase().includes(sceneLocationName.toLowerCase().slice(0, 10)) ||
          sceneLocationName.toLowerCase().includes(p.name.toLowerCase().slice(0, 10)),
      )
    : undefined;

  const activePin =
    pins.find((p) => p.id === selectedPinId) ??
    matchedScenePin ??
    pins[0] ??
    null;

  const clampPan = useCallback(
    (nextX: number, nextY: number, currentZoom: number) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      const w = rect?.width ?? 680;
      const h = rect?.height ?? 420;
      const maxX = Math.max(40, ((currentZoom - 1) * w) / 1.7);
      const maxY = Math.max(30, ((currentZoom - 1) * h) / 1.7);
      return {
        x: Math.max(-maxX, Math.min(maxX, nextX)),
        y: Math.max(-maxY, Math.min(maxY, nextY)),
      };
    },
    [],
  );

  const resetZoomPan = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (mode !== "maximized") return;
    const el = viewportRef.current;
    if (!el) return;

    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      const nextZoom = clampZoom(zoom + delta);
      if (nextZoom === zoom) return;

      if (nextZoom <= 1) {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      } else {
        setZoom(nextZoom);
        setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
      }
    }

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [mode, zoom, clampPan]);

  function handlePinPointerDown(
    e: React.PointerEvent<HTMLButtonElement>,
    pin: MiniMapPin,
    surface: "default" | "maximized",
  ) {
    if (!editMode || !onUpdatePin) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    pinDragRef.current = {
      pinId: pin.id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      surface,
    };
  }

  function handlePinPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const drag = pinDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !onUpdatePin) return;
    e.stopPropagation();

    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (dist >= 5 && !drag.moved) {
      drag.moved = true;
      setDraggingPinId(drag.pinId);
    }
    if (!drag.moved) return;

    const container =
      drag.surface === "maximized"
        ? innerCanvasRef.current
        : defaultCardRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const clampedX = Math.max(2, Math.min(98, Math.round(rawX * 10) / 10));
    const clampedY = Math.max(2, Math.min(98, Math.round(rawY * 10) / 10));
    onUpdatePin(drag.pinId, { mapX: clampedX, mapY: clampedY });
  }

  function handlePinPointerUp(
    e: React.PointerEvent<HTMLButtonElement>,
    pin: MiniMapPin,
  ) {
    const drag = pinDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    pinDragRef.current = null;
    setDraggingPinId(null);

    suppressNextClickRef.current = true;
    setTimeout(() => {
      suppressNextClickRef.current = false;
    }, 0);

    setSelectedPinId(pin.id);

    // Distance < 5px -> normal click (open Drawer Editor); >= 5px -> drag only
    if (!drag.moved && pin.triggerId && onOpenTrigger) {
      if (drag.surface === "maximized") {
        setMode("default");
      }
      onOpenTrigger(pin.triggerId);
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button[data-minimap-pin='true']")) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) || 1;
      pinchStartRef.current = {
        distance: dist,
        zoom,
        pan: { ...pan },
        midX: (pts[0]!.x + pts[1]!.x) / 2,
        midY: (pts[0]!.y + pts[1]!.y) / 2,
      };
      dragStartRef.current = null;
      setIsDragging(true);
      return;
    }

    if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
        moved: false,
      };
      if (zoom > 1) setIsDragging(true);
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) || 1;
      const midX = (pts[0]!.x + pts[1]!.x) / 2;
      const midY = (pts[0]!.y + pts[1]!.y) / 2;
      const nextZoom = clampZoom(
        pinchStartRef.current.zoom * (dist / pinchStartRef.current.distance),
      );
      setZoom(nextZoom);
      setPan(
        nextZoom <= 1
          ? { x: 0, y: 0 }
          : clampPan(
              pinchStartRef.current.pan.x + (midX - pinchStartRef.current.midX),
              pinchStartRef.current.pan.y + (midY - pinchStartRef.current.midY),
              nextZoom,
            ),
      );
      return;
    }

    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) {
      drag.moved = true;
    }
    if (zoom > 1) {
      setPan(clampPan(drag.panX + dx, drag.panY + dy, zoom));
    }
  }

  function handlePointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragStartRef.current;
    const wasCleanClick =
      drag && drag.pointerId === e.pointerId && !drag.moved && !pinchStartRef.current;

    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (dragStartRef.current?.pointerId === e.pointerId) {
      dragStartRef.current = null;
    }
    if (pointersRef.current.size === 0) setIsDragging(false);

    // Click-to-Place Pin in Edit Mode (accurate across any screen size and zoom level!)
    if (wasCleanClick && editMode && onAddPin && innerCanvasRef.current) {
      const rect = innerCanvasRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const relX = ((e.clientX - rect.left) / rect.width) * 100;
        const relY = ((e.clientY - rect.top) / rect.height) * 100;
        const clampedX = Math.max(4, Math.min(96, Math.round(relX * 10) / 10));
        const clampedY = Math.max(4, Math.min(96, Math.round(relY * 10) / 10));
        const createdId = onAddPin(clampedX, clampedY);
        if (createdId) setSelectedPinId(createdId);
      }
    }
  }

  const pinScale = Math.max(0.5, Math.min(1, 1 / Math.pow(zoom, 0.65)));

  return (
    <>
      {/* Bottom-Right Floating Container — cleanly right-aligned directly above [🔄 Refresh] + [👑 Aksi DM] */}
      <div className="fixed bottom-[calc(7.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex flex-col items-end gap-2 print:hidden">
        {floatingActions}
        {mode === "minimized" ? (
          <ActionTooltip
            side="left"
            title={locale === "en" ? "Show Mini-Map" : "Tampilkan Peta"}
            content={
              locale === "en"
                ? "Expand the floating atlas card to inspect or place interactive pins."
                : "Buka peta lokasi untuk melihat atau memasang pin interaktif."
            }
          >
            <Button
              type="button"
              size="sm"
              onClick={() => setMode("default")}
              className="h-9 rounded-full border border-gold/60 bg-obsidian/95 px-3.5 text-gold-bright shadow-[0_8px_28px_-6px_rgba(0,0,0,0.85)] backdrop-blur-md hover:bg-gold hover:text-abyss font-semibold"
            >
              <MapIcon className="size-3.5" />
              <span className="text-xs">🗺️ {locale === "en" ? "Map" : "Peta"}</span>
            </Button>
          </ActionTooltip>
        ) : mode === "default" ? (
          <div
            className={cn(
              "w-[224px] overflow-hidden rounded-lg border bg-obsidian/95 shadow-[0_14px_38px_-8px_rgba(0,0,0,0.9)] backdrop-blur-md",
              editMode ? "border-amber-400/75" : "border-gold/50",
            )}
          >
            <div className="flex items-center justify-between gap-1 border-b border-border/80 px-2 py-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-gold-bright truncate">
                <MapIcon className="size-3 shrink-0 text-gold" />
                <span className="truncate">{sceneLocationName || title}</span>
              </span>
              <div className="flex items-center gap-0.5 shrink-0">
                {onProjectMap && (
                  <TargetedHandoutButton
                    players={players}
                    isPending={isProjectingMap}
                    onProject={onProjectMap}
                    label="Tampilkan Peta ke Pemain"
                    iconOnly
                  />
                )}
                <ActionTooltip
                  side="top"
                  content={
                    editMode
                      ? "Perbesar untuk Upload Map & Klik-Pasang Pin"
                      : locale === "en"
                        ? "Maximize & Zoom"
                        : "Perbesar & Zoom (⤢)"
                  }
                >
                  <button
                    type="button"
                    onClick={() => setMode("maximized")}
                    aria-label="Perbesar mini-peta"
                    className="rounded p-1 text-ink-secondary hover:bg-surface hover:text-gold-bright"
                  >
                    <Maximize2 className="size-3" />
                  </button>
                </ActionTooltip>
                <ActionTooltip
                  side="top"
                  content={locale === "en" ? "Minimize" : "Lipat jadi tombol (–)"}
                >
                  <button
                    type="button"
                    onClick={() => setMode("minimized")}
                    aria-label="Lipat mini-peta"
                    className="rounded p-1 text-ink-secondary hover:bg-surface hover:text-parchment"
                  >
                    <Minus className="size-3" />
                  </button>
                </ActionTooltip>
              </div>
            </div>

            <div
              ref={defaultCardRef}
              onClick={() => {
                if (suppressNextClickRef.current) return;
                setMode("maximized");
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setMode("maximized");
                }
              }}
              className="relative h-[138px] w-full cursor-pointer overflow-hidden bg-abyss group"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt={`Mini-Peta ${title}`}
                draggable={false}
                className="pointer-events-none size-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              {pins.map((pin) => {
                const isHighlighted = activePin?.id === pin.id;
                const isPinDragging = draggingPinId === pin.id;
                const pMeta = MAP_PIN_TYPE_META[pin.pinType ?? "location"];
                const PinIcon = pMeta.icon;
                if (editMode && onUpdatePin) {
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      data-minimap-pin="true"
                      title={`Seret untuk geser ${pin.name}, klik untuk edit Drawer`}
                      onPointerDown={(e) => handlePinPointerDown(e, pin, "default")}
                      onPointerMove={handlePinPointerMove}
                      onPointerUp={(e) => handlePinPointerUp(e, pin)}
                      onPointerCancel={(e) => handlePinPointerUp(e, pin)}
                      onClick={(e) => e.stopPropagation()}
                      style={{ left: `${pin.mapX}%`, top: `${pin.mapY}%` }}
                      className={cn(
                        "absolute -translate-x-1/2 -translate-y-1/2 touch-none cursor-grab active:cursor-grabbing focus:outline-none",
                        isPinDragging ? "z-20 scale-125" : "z-10",
                      )}
                    >
                      <span
                        className={cn(
                          "flex items-center justify-center rounded-full border shadow",
                          isHighlighted || isPinDragging
                            ? "size-5 border-gold-bright bg-gold text-abyss ring-2 ring-gold/60"
                            : cn("size-4", pMeta.badgeClass),
                        )}
                      >
                        <PinIcon className={isHighlighted || isPinDragging ? "size-3" : "size-2.5"} />
                      </span>
                    </button>
                  );
                }
                return (
                  <span
                    key={pin.id}
                    style={{ left: `${pin.mapX}%`, top: `${pin.mapY}%` }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                  >
                    <span
                      className={cn(
                        "flex items-center justify-center rounded-full border shadow",
                        isHighlighted
                          ? "size-5 border-gold-bright bg-gold text-abyss ring-2 ring-gold/50"
                          : cn("size-4", pMeta.badgeClass),
                      )}
                    >
                      <PinIcon className={isHighlighted ? "size-3" : "size-2.5"} />
                    </span>
                  </span>
                );
              })}

              <div className="pointer-events-none absolute bottom-1.5 right-1.5 rounded bg-abyss/85 px-1.5 py-0.5 text-[9px] font-medium text-gold-bright opacity-90">
                {editMode
                  ? "Seret pin · Klik perbesar"
                  : locale === "en"
                    ? "Click to zoom"
                    : "Klik perbesar"}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Maximized Overlay Modal (Zoom + Pan + Custom Map Upload + Click-to-Place Pins) */}
      <Dialog
        open={mode === "maximized"}
        onOpenChange={(open) => {
          if (!open) setMode("default");
        }}
      >
        <DialogContent className="max-w-[95vw] sm:max-w-4xl max-h-[92dvh] overflow-y-auto border-gold/45 bg-obsidian p-3.5 sm:p-5 text-parchment">
          <DialogHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pr-8 space-y-0">
            <div className="min-w-0">
              <DialogTitle className="font-display text-base sm:text-lg text-gold-bright truncate">
                {title}
                {sceneLocationName ? ` · ${sceneLocationName}` : ""}
              </DialogTitle>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <Button
                type="button"
                size="icon-xs"
                variant="outline"
                disabled={zoom <= MIN_ZOOM}
                onClick={() => {
                  const next = clampZoom(zoom - 0.25);
                  setZoom(next);
                  if (next <= 1) setPan({ x: 0, y: 0 });
                  else setPan((p) => clampPan(p.x, p.y, next));
                }}
                aria-label="Perkecil"
                className="border-border bg-abyss"
              >
                <ZoomOut className="size-3.5" />
              </Button>
              <span className="w-11 text-center font-mono text-xs font-semibold text-gold">
                {Math.round(zoom * 100)}%
              </span>
              <Button
                type="button"
                size="icon-xs"
                variant="outline"
                disabled={zoom >= MAX_ZOOM}
                onClick={() => {
                  const next = clampZoom(zoom + 0.25);
                  setZoom(next);
                  setPan((p) => clampPan(p.x, p.y, next));
                }}
                aria-label="Perbesar"
                className="border-border bg-abyss"
              >
                <ZoomIn className="size-3.5" />
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={resetZoomPan}
                disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
                className="text-xs text-ink-muted hover:text-parchment"
              >
                <RotateCcw className="size-3" /> Reset
              </Button>
              {onProjectMap && (
                <TargetedHandoutButton
                  players={players}
                  isPending={isProjectingMap}
                  onProject={onProjectMap}
                  label={
                    locale === "en" ? "Show Players" : "Tampilkan ke Pemain"
                  }
                  className="bg-gold text-abyss border-gold hover:bg-gold-bright"
                />
              )}
              <Button
                asChild
                size="xs"
                variant="outline"
                className="border-gold/35 bg-abyss text-gold-bright hover:bg-gold/15"
              >
                <Link href="/world">
                  Atlas <ExternalLink className="size-3" />
                </Link>
              </Button>
            </div>
          </DialogHeader>

          {/* Edit Mode Bar: Upload Custom Map + Click-to-Place Helper */}
          {editMode && onChangeMapUrl && (
            <div className="flex flex-col gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[11px] font-medium text-amber-200">
                <Pencil className="mr-1 inline size-3" />
                Mode Edit Peta Aktif — klik titik mana saja di peta untuk menaruh Pin Interaktif baru!
              </span>
              <StoryAssetPicker
                kind="map"
                value={imageUrl}
                onChange={onChangeMapUrl}
                userId={userId}
                compact
              />
            </div>
          )}

          {/* Interactive Zoom, Pan & Click-to-Place Canvas */}
          <div
            ref={viewportRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            className={cn(
              "relative h-[48dvh] sm:h-[56dvh] w-full overflow-hidden rounded-md border border-gold/35 bg-abyss select-none touch-none",
              editMode
                ? "cursor-crosshair"
                : zoom > 1
                  ? isDragging
                    ? "cursor-grabbing"
                    : "cursor-grab"
                  : "cursor-default",
            )}
          >
            <div
              ref={innerCanvasRef}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transformOrigin: "center center",
              }}
              className={cn(
                "relative size-full will-change-transform",
                !isDragging && "transition-transform duration-100 ease-out",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt={`Peta ${title}`}
                draggable={false}
                className="pointer-events-none size-full object-cover"
              />

              {pins.map((pin) => {
                const isSelected = activePin?.id === pin.id;
                const isPinDragging = draggingPinId === pin.id;
                const pMeta = MAP_PIN_TYPE_META[pin.pinType ?? "location"];
                const PinIcon = pMeta.icon;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    data-minimap-pin="true"
                    onPointerDown={(e) => handlePinPointerDown(e, pin, "maximized")}
                    onPointerMove={handlePinPointerMove}
                    onPointerUp={(e) => handlePinPointerUp(e, pin)}
                    onPointerCancel={(e) => handlePinPointerUp(e, pin)}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (suppressNextClickRef.current || editMode) return;
                      setSelectedPinId(pin.id);
                      if (pin.triggerId && onOpenTrigger) {
                        setMode("default");
                        onOpenTrigger(pin.triggerId);
                      }
                    }}
                    style={{
                      left: `${pin.mapX}%`,
                      top: `${pin.mapY}%`,
                      transform: `translate(-50%, -50%) scale(${pinScale})`,
                    }}
                    className={cn(
                      "group absolute focus:outline-none",
                      editMode && "touch-none cursor-grab active:cursor-grabbing",
                      isPinDragging ? "z-30" : "z-10",
                    )}
                  >
                    <span
                      className={cn(
                        "relative mx-auto flex size-7 items-center justify-center rounded-full border-2 shadow-lg transition-transform group-hover:scale-110",
                        isSelected || isPinDragging
                          ? "border-gold-bright bg-gold text-abyss scale-115 ring-2 ring-gold/60"
                          : pMeta.badgeClass,
                      )}
                    >
                      <PinIcon className="size-3.5" />
                      {!resolvePinVisibleToPlayers(pin) && (
                        <span
                          title="Khusus DM (tersembunyi dari pemain)"
                          className="absolute -top-1.5 -right-1.5 flex size-3.5 items-center justify-center rounded-full border border-amber-400/80 bg-abyss text-amber-300"
                        >
                          <Lock className="size-2" />
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block max-w-[140px] truncate whitespace-nowrap rounded bg-abyss/90 px-1.5 py-0.5 text-[10px] font-medium text-parchment shadow">
                      {pin.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pointer-events-none absolute bottom-2 left-2.5 rounded bg-abyss/80 px-2 py-0.5 text-[10px] text-ink-muted backdrop-blur-xs">
              {editMode
                ? "Seret pin untuk geser · Klik peta untuk pasang pin baru · Scroll/cubit zoom"
                : locale === "en"
                  ? "Scroll or pinch to zoom (100%–250%) · Click a pin to open its interaction"
                  : "Scroll / cubit untuk zoom (100%–250%) · Klik pin untuk membuka interaksi"}
            </div>
          </div>

          {/* Active Pin Footer: Editor in Edit Mode OR Quick Action in Play Mode */}
          {activePin && (
            <div className="rounded-md border border-border bg-abyss/85 p-3 text-xs space-y-2.5">
              {editMode && onUpdatePin ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-gold-bright">
                      Edit Pin Terpilih ({Math.round(activePin.mapX)}%,{" "}
                      {Math.round(activePin.mapY)}%)
                    </span>
                    <div className="flex items-center gap-2">
                      {activePin.triggerId && onOpenTrigger && (
                        <Button
                          type="button"
                          size="xs"
                          onClick={() => {
                            setMode("default");
                            onOpenTrigger(activePin.triggerId!);
                          }}
                          className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                        >
                          <Sparkles className="size-3" /> Edit Interaksi Drawer
                        </Button>
                      )}
                      {onDeletePin && (
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() => {
                            onDeletePin(activePin.id);
                            setSelectedPinId(null);
                          }}
                          className="text-crimson-soft hover:bg-crimson-rpg/20"
                        >
                          <Trash2 className="size-3" /> Hapus Pin
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <Input
                      value={activePin.name}
                      onChange={(e) =>
                        onUpdatePin(activePin.id, { name: e.target.value })
                      }
                      placeholder="Label Pin"
                      className="h-8 bg-obsidian border-border text-xs"
                    />
                    <FantasySelect
                      size="sm"
                      value={activePin.pinType ?? "location"}
                      onValueChange={(v) => {
                        const nextType = v as MapPinType;
                        onUpdatePin(activePin.id, {
                          pinType: nextType,
                          isDmOnly: !defaultPinVisibleToPlayers(nextType),
                        });
                      }}
                      options={[
                        { value: "location", label: "📍 Lokasi" },
                        { value: "npc", label: "👤 NPC" },
                        { value: "trap", label: "⚠️ Jebakan" },
                        { value: "loot", label: "💎 Loot / Harta" },
                        { value: "combat", label: "⚔️ Combat / Musuh" },
                      ]}
                    />
                    <FantasySelect
                      size="sm"
                      value={activePin.triggerId ?? "__none__"}
                      onValueChange={(v) =>
                        onUpdatePin(activePin.id, {
                          triggerId: v === "__none__" ? undefined : v,
                        })
                      }
                      options={[
                        { value: "__none__", label: "Tanpa Drawer Interaksi" },
                        ...availableTriggers.map((tr) => ({
                          value: tr.id,
                          label: `Drawer: ${tr.label}`,
                        })),
                      ]}
                    />
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <Input
                      value={activePin.summary}
                      onChange={(e) =>
                        onUpdatePin(activePin.id, { summary: e.target.value })
                      }
                      placeholder="Catatan singkat lokasi/pin..."
                      className="h-8 flex-1 bg-obsidian border-border text-xs"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const currentlyPublic = resolvePinVisibleToPlayers(activePin);
                          onUpdatePin(activePin.id, { isDmOnly: currentlyPublic });
                        }}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                          resolvePinVisibleToPlayers(activePin)
                            ? "border-emerald-rpg/60 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-rpg/30"
                            : "border-amber-500/60 bg-amber-950/40 text-amber-200 hover:bg-amber-900/40",
                        )}
                      >
                        {resolvePinVisibleToPlayers(activePin) ? (
                          <>
                            <Eye className="size-3.5" /> Terlihat Pemain
                          </>
                        ) : (
                          <>
                            <Lock className="size-3.5" /> Khusus DM
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-gold-bright">{activePin.name}</p>
                    {activePin.summary && (
                      <p className="text-ink-secondary">{activePin.summary}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {activePin.triggerId && onOpenTrigger && (
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => {
                          setMode("default");
                          onOpenTrigger(activePin.triggerId!);
                        }}
                        className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                      >
                        <Sparkles className="size-3" /> Buka Interaksi
                      </Button>
                    )}
                    <span className="font-mono text-[10px] text-ink-muted">
                      ({Math.round(activePin.mapX)}%, {Math.round(activePin.mapY)}%)
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
