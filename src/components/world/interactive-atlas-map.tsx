"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Compass,
  Grid3X3,
  Loader2,
  Map as MapIcon,
  MapPin,
  Maximize2,
  MoreHorizontal,
  RotateCcw,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { WorldLocation } from "@/lib/data/world-data";
import { computeRelativeMapPercent } from "@/lib/validation/world-schemas";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ActionTooltip, InfoTip } from "@/components/ui/help-tooltip";
import { cn } from "@/lib/utils";

const MIN_ZOOM = 0.8;
const MAX_ZOOM = 4.0;

interface InteractiveAtlasMapProps {
  campaignName: string;
  campaignSetting: string | null;
  effectiveMapUrl: string;
  hasCustomMap: boolean;
  mapViewMode: "map" | "grid";
  onMapViewModeChange: (mode: "map" | "grid") => void;
  locations: WorldLocation[];
  selectedLocationId: string | null;
  onSelectLocation: (id: string) => void;
  pinningLocationId: string | null;
  pinningLocationName?: string | null;
  onCancelPinning?: () => void;
  onPlacePin: (locationId: string, mapX: number, mapY: number) => void;
  onMovePin?: (locationId: string, mapX: number, mapY: number) => void;
  isDm: boolean;
  isUploadingMap: boolean;
  onWorldMapUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  uploadLabel: string;
}

function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(z.toFixed(2))));
}

function AtlasCanvas({
  campaignName,
  campaignSetting,
  effectiveMapUrl,
  hasCustomMap,
  mapViewMode,
  locations,
  selectedLocationId,
  onSelectLocation,
  pinningLocationId,
  pinningLocationName,
  onCancelPinning,
  onPlacePin,
  onMovePin,
  isDm,
  zoom,
  pan,
  onZoomChange,
  onPanChange,
  onResetView,
  fullscreen = false,
}: {
  campaignName: string;
  campaignSetting: string | null;
  effectiveMapUrl: string;
  hasCustomMap: boolean;
  mapViewMode: "map" | "grid";
  locations: WorldLocation[];
  selectedLocationId: string | null;
  onSelectLocation: (id: string) => void;
  pinningLocationId: string | null;
  pinningLocationName?: string | null;
  onCancelPinning?: () => void;
  onPlacePin: (locationId: string, mapX: number, mapY: number) => void;
  onMovePin?: (locationId: string, mapX: number, mapY: number) => void;
  isDm: boolean;
  zoom: number;
  pan: { x: number; y: number };
  onZoomChange: (nextZoom: number) => void;
  onPanChange: (nextPan: { x: number; y: number }) => void;
  onResetView: () => void;
  fullscreen?: boolean;
}) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const mapSurfaceRef = useRef<HTMLDivElement | null>(null);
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
  const pinDragRef = useRef<{
    locationId: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    moved: boolean;
    lastX: number;
    lastY: number;
  } | null>(null);
  const lastTapRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [draggingPinPos, setDraggingPinPos] = useState<{
    locationId: string;
    x: number;
    y: number;
  } | null>(null);

  const clampPan = useCallback(
    (nextX: number, nextY: number, currentZoom: number) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      const w = rect?.width ?? 640;
      const h = rect?.height ?? 400;
      // Allow generous panning proportional to zoom level so edges are reachable even at 4x
      const maxX = Math.max(80, ((currentZoom - 0.65) * w) / 1.8);
      const maxY = Math.max(60, ((currentZoom - 0.65) * h) / 1.8);
      return {
        x: Math.max(-maxX, Math.min(maxX, nextX)),
        y: Math.max(-maxY, Math.min(maxY, nextY)),
      };
    },
    [],
  );

  // Smooth PC Mouse-Wheel / Trackpad Zoom (non-passive so page does not scroll)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    function handleWheel(e: WheelEvent) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const nextZoom = clampZoom(zoom * factor);
      if (nextZoom === zoom) return;

      const rect = el!.getBoundingClientRect();
      const offsetX = e.clientX - (rect.left + rect.width / 2);
      const offsetY = e.clientY - (rect.top + rect.height / 2);
      const ratio = nextZoom / zoom;
      const rawPanX = offsetX - (offsetX - pan.x) * ratio;
      const rawPanY = offsetY - (offsetY - pan.y) * ratio;

      onZoomChange(nextZoom);
      onPanChange(
        nextZoom <= 1
          ? { x: 0, y: 0 }
          : clampPan(rawPanX, rawPanY, nextZoom),
      );
    }

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [zoom, pan.x, pan.y, clampPan, onZoomChange, onPanChange]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    // Allow clicking/dragging map pins or cancel buttons without hijacking viewport pan
    if (
      (e.target as HTMLElement).closest(
        "button[data-map-pin='true'], button[data-cancel-pin='true']",
      )
    ) {
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      // Begin two-finger pinch-to-zoom on mobile / touchscreen
      const pts = Array.from(pointersRef.current.values());
      const dx = pts[0]!.x - pts[1]!.x;
      const dy = pts[0]!.y - pts[1]!.y;
      pinchStartRef.current = {
        distance: Math.hypot(dx, dy) || 1,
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
      // Double-tap / double-click quick zoom toggle (when not pinning)
      const now = e.timeStamp;
      if (!pinningLocationId && now - lastTapRef.current < 280) {
        lastTapRef.current = 0;
        if (zoom > 1.25) {
          onResetView();
        } else {
          onZoomChange(2.0);
        }
        return;
      }
      lastTapRef.current = now;

      dragStartRef.current = {
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
        moved: false,
      };
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two-finger pinch zoom + simultaneous midpoint pan
    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dx = pts[0]!.x - pts[1]!.x;
      const dy = pts[0]!.y - pts[1]!.y;
      const dist = Math.hypot(dx, dy) || 1;
      const midX = (pts[0]!.x + pts[1]!.x) / 2;
      const midY = (pts[0]!.y + pts[1]!.y) / 2;

      const nextZoom = clampZoom(
        pinchStartRef.current.zoom * (dist / pinchStartRef.current.distance),
      );
      const nextPan = clampPan(
        pinchStartRef.current.pan.x + (midX - pinchStartRef.current.midX),
        pinchStartRef.current.pan.y + (midY - pinchStartRef.current.midY),
        nextZoom,
      );
      onZoomChange(nextZoom);
      onPanChange(nextPan);
      return;
    }

    // Single-finger / mouse pan
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const deltaX = e.clientX - drag.x;
    const deltaY = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(deltaX, deltaY) > 6) {
      drag.moved = true;
      setIsDragging(true);
    }

    if (drag.moved) {
      onPanChange(clampPan(drag.panX + deltaX, drag.panY + deltaY, zoom));
    }
  }

  function handlePointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragStartRef.current;
    const wasCleanTap = Boolean(
      drag &&
        drag.pointerId === e.pointerId &&
        !drag.moved &&
        e.type === "pointerup",
    );

    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (drag?.pointerId === e.pointerId) {
      dragStartRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      setIsDragging(false);
    }

    // Reliable click/tap-to-place pin (works even when viewportRef captures pointer!)
    if (wasCleanTap && isDm && pinningLocationId && mapSurfaceRef.current) {
      const rect = mapSurfaceRef.current.getBoundingClientRect();
      const { mapX, mapY } = computeRelativeMapPercent(
        e.clientX,
        e.clientY,
        rect,
      );
      onPlacePin(pinningLocationId, mapX, mapY);
    }
  }

  function handlePinPointerDown(
    e: React.PointerEvent<HTMLButtonElement>,
    loc: WorldLocation,
  ) {
    // When placing a pin for another location, let clicking on top of an existing pin place it cleanly too
    if (isDm && pinningLocationId && mapSurfaceRef.current) {
      e.stopPropagation();
      const rect = mapSurfaceRef.current.getBoundingClientRect();
      const { mapX, mapY } = computeRelativeMapPercent(
        e.clientX,
        e.clientY,
        rect,
      );
      onPlacePin(pinningLocationId, mapX, mapY);
      return;
    }

    e.stopPropagation();
    if (!isDm) {
      onSelectLocation(loc.id);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    pinDragRef.current = {
      locationId: loc.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
      lastX: loc.map_x ?? 50,
      lastY: loc.map_y ?? 50,
    };
  }

  function handlePinPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const pDrag = pinDragRef.current;
    if (!pDrag || pDrag.pointerId !== e.pointerId || !mapSurfaceRef.current) return;
    e.stopPropagation();
    const dist = Math.hypot(
      e.clientX - pDrag.startClientX,
      e.clientY - pDrag.startClientY,
    );
    if (!pDrag.moved && dist > 4) {
      pDrag.moved = true;
    }
    if (!pDrag.moved) return;
    const rect = mapSurfaceRef.current.getBoundingClientRect();
    const { mapX, mapY } = computeRelativeMapPercent(e.clientX, e.clientY, rect);
    pDrag.lastX = mapX;
    pDrag.lastY = mapY;
    setDraggingPinPos({ locationId: pDrag.locationId, x: mapX, y: mapY });
  }

  function handlePinPointerUp(
    e: React.PointerEvent<HTMLButtonElement>,
    loc: WorldLocation,
  ) {
    const pDrag = pinDragRef.current;
    if (!pDrag || pDrag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    pinDragRef.current = null;
    setDraggingPinPos(null);

    if (pDrag.moved) {
      onMovePin?.(loc.id, pDrag.lastX, pDrag.lastY);
    } else {
      onSelectLocation(loc.id);
    }
  }

  const pinScale = Math.max(0.42, Math.min(1.15, 1 / Math.pow(Math.max(0.8, zoom), 0.72)));

  return (
    <div
      ref={viewportRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className={cn(
        "relative w-full overflow-hidden rounded-md border bg-[radial-gradient(ellipse_at_center,#25221b_0%,#15171c_65%,#0c0e12_100%)] shadow-inner select-none touch-none",
        fullscreen ? "h-[68dvh] sm:h-[74dvh]" : "aspect-[4/3] sm:aspect-[16/10]",
        pinningLocationId
          ? "cursor-crosshair border-gold ring-2 ring-gold/40"
          : isDragging
            ? "cursor-grabbing border-gold/40"
            : "cursor-grab border-gold/30",
      )}
    >
      {/* Transformed Map Surface */}
      <div
        ref={mapSurfaceRef}
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          transformOrigin: "center center",
        }}
        className={cn(
          "relative size-full will-change-transform",
          !isDragging && "transition-transform duration-100 ease-out",
        )}
      >
        {mapViewMode === "map" ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={effectiveMapUrl}
            alt={`Peta Dunia ${campaignName}`}
            draggable={false}
            className="pointer-events-none size-full object-cover"
          />
        ) : (
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(198,167,107,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(198,167,107,0.35) 1px, transparent 1px)",
              backgroundSize: "10% 10%",
            }}
          />
        )}

        {/* Plotted Location Pins (inverse-scaled so pins stay crisp at 300–400% zoom; DM can drag to move!) */}
        {locations
          .filter((l) => l.map_x !== null && l.map_y !== null)
          .map((loc) => {
            const isSelected = selectedLocationId === loc.id;
            const isBeingDragged = draggingPinPos?.locationId === loc.id;
            const posX = isBeingDragged ? draggingPinPos.x : loc.map_x!;
            const posY = isBeingDragged ? draggingPinPos.y : loc.map_y!;
            return (
              <button
                key={loc.id}
                type="button"
                data-map-pin="true"
                onPointerDown={(e) => handlePinPointerDown(e, loc)}
                onPointerMove={handlePinPointerMove}
                onPointerUp={(e) => handlePinPointerUp(e, loc)}
                onPointerCancel={(e) => handlePinPointerUp(e, loc)}
                style={{
                  left: `${posX}%`,
                  top: `${posY}%`,
                  transform: `translate(-50%, -50%) scale(${pinScale})`,
                }}
                className={cn(
                  "group absolute focus:outline-none touch-none",
                  isDm && !pinningLocationId
                    ? isBeingDragged
                      ? "cursor-grabbing z-30"
                      : "cursor-grab hover:z-20"
                    : "cursor-pointer",
                )}
                title={
                  isDm
                    ? `${loc.name} — klik untuk detail atau seret untuk memindahkan pin`
                    : `${loc.name} — klik untuk lihat detail`
                }
              >
                <span
                  className={cn(
                    "mx-auto flex size-7 items-center justify-center rounded-full border-2 shadow-lg transition-transform group-hover:scale-110",
                    isBeingDragged
                      ? "border-gold-bright bg-gold text-abyss scale-125 ring-4 ring-gold/40"
                      : isSelected
                        ? "border-gold-bright bg-gold text-abyss scale-110"
                        : loc.is_dm_only
                          ? "border-amber-400 bg-obsidian text-amber-300"
                          : "border-gold/70 bg-obsidian text-gold-bright",
                  )}
                >
                  <MapPin className="size-3.5" />
                </span>
                <span className="mt-1 block max-w-[120px] truncate whitespace-nowrap rounded bg-abyss/90 px-1.5 py-0.5 text-[10px] font-medium text-parchment shadow">
                  {loc.name}
                </span>
              </button>
            );
          })}
      </div>

      {/* Top-Left HUD Badge */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 max-w-[70%] truncate rounded border border-gold/30 bg-abyss/85 px-2 py-0.5 text-[10px] tracking-wider text-gold uppercase backdrop-blur-xs">
        {campaignSetting || campaignName} ·{" "}
        {mapViewMode === "map"
          ? hasCustomMap
            ? "Peta Kustom"
            : "Peta Bawaan"
          : "Grid"}
      </div>

      {/* Pinning mode banner */}
      {pinningLocationId && (
        <div className="absolute top-2.5 right-2.5 flex items-center gap-2 rounded border border-gold bg-obsidian/92 px-2.5 py-1 text-[11px] font-semibold text-gold-bright shadow-lg backdrop-blur-xs">
          <span className="pointer-events-none inline-flex items-center gap-1">
            <MapPin className="size-3.5 shrink-0 text-gold" /> Klik titik di peta untuk pin{" "}
            {pinningLocationName ? `"${pinningLocationName}"` : "lokasi"}
          </span>
          {onCancelPinning && (
            <button
              type="button"
              data-cancel-pin="true"
              onClick={(e) => {
                e.stopPropagation();
                onCancelPinning();
              }}
              className="rounded border border-gold/40 bg-abyss px-1.5 py-0.5 text-[10px] text-parchment hover:bg-gold/20"
            >
              Batal
            </button>
          )}
        </div>
      )}

      {/* Subtle Bottom Gesture Hint */}
      <div className="pointer-events-none absolute bottom-2 left-2.5 hidden sm:block rounded bg-abyss/75 px-2 py-0.5 text-[10px] text-ink-muted backdrop-blur-xs">
        Scroll untuk zoom · Seret untuk geser · Klik 2× untuk perbesar
      </div>
      <div className="pointer-events-none absolute bottom-2 left-2.5 sm:hidden rounded bg-abyss/75 px-2 py-0.5 text-[10px] text-ink-muted backdrop-blur-xs">
        Cubit 2 jari: zoom · Geser 1 jari: pindah
      </div>

      {mapViewMode === "grid" && locations.every((l) => l.map_x === null) && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
          <Compass className="size-9 text-gold/40" />
          <p className="mt-2 text-xs text-ink-secondary">
            Belum ada pin peta.{" "}
            {isDm
              ? 'Unggah peta kustom, muat Paket Cerita, atau klik "Pasang Pin" pada lokasi untuk menandainya.'
              : "Minta DM-mu menandai lokasi campaign."}
          </p>
        </div>
      )}
    </div>
  );
}

export function InteractiveAtlasMap(props: InteractiveAtlasMapProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleSliderChange = (value: number) => {
    const next = clampZoom(value);
    setZoom(next);
    if (next <= 1) {
      setPan({ x: 0, y: 0 });
    }
  };

  return (
    <div className="space-y-2">
      {/* Hidden shared file input so both desktop button & mobile dropdown work */}
      {props.isDm && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={props.onWorldMapUpload}
          className="hidden"
        />
      )}

      {/* Responsive Map Toolbar */}
      <div className="rounded-md border border-border bg-obsidian/90 px-2.5 py-2 space-y-2 text-xs">
        {/* Row 1: Mode Toggle + Zoom Controls + Fullscreen / DM Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Mode Toggle: Peta | Grid */}
          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded border border-border bg-abyss p-0.5 text-[11px]">
              <ActionTooltip
                title="Mode Peta Gambar"
                content="Tampilkan gambar peta dunia campaign tanpa menghapus data pin lokasi."
              >
                <button
                  type="button"
                  onClick={() => props.onMapViewModeChange("map")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-xs px-2.5 py-1 font-medium transition-colors",
                    props.mapViewMode === "map"
                      ? "bg-gold text-abyss font-semibold"
                      : "text-ink-secondary hover:text-parchment",
                  )}
                >
                  <MapIcon className="size-3" /> Peta
                </button>
              </ActionTooltip>
              <ActionTooltip
                title="Mode Grid Kartografi"
                content="Beralih ke tampilan kotak-kotak polos sementara untuk fokus pada posisi pin (peta tidak terhapus)."
              >
                <button
                  type="button"
                  onClick={() => props.onMapViewModeChange("grid")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-xs px-2.5 py-1 font-medium transition-colors",
                    props.mapViewMode === "grid"
                      ? "bg-gold text-abyss font-semibold"
                      : "text-ink-secondary hover:text-parchment",
                  )}
                >
                  <Grid3X3 className="size-3" /> Grid
                </button>
              </ActionTooltip>
            </div>

            <InfoTip
              title="Cara Pakai Peta Interaktif"
              content={
                <ul className="list-disc pl-3.5 space-y-1">
                  <li>
                    <strong className="text-parchment">Di HP:</strong> Cubit 2 jari untuk zoom manual, geser 1 jari untuk berpindah area, atau tarik slider zoom.
                  </li>
                  <li>
                    <strong className="text-parchment">Di PC:</strong> Putar scroll mouse untuk zoom, klik &amp; tahan untuk menggeser peta.
                  </li>
                  <li>
                    <strong className="text-parchment">Ketuk 2×:</strong> Cepat perbesar 200% atau kembali ke 100%.
                  </li>
                </ul>
              }
            />
          </div>

          {/* Right controls: Fullscreen + Upload (desktop) / Menu (mobile) */}
          <div className="flex items-center gap-1.5">
            <ActionTooltip
              title="Layar Penuh"
              content="Buka peta dalam jendela besar agar lebih leluasa zoom dan membaca detail wilayah."
            >
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setFullscreenOpen(true)}
                className="border-border bg-abyss text-parchment hover:border-gold/50 hover:text-gold-bright"
              >
                <Maximize2 className="size-3" />
                <span className="hidden sm:inline">Perbesar</span>
              </Button>
            </ActionTooltip>

            {props.isDm && (
              <>
                {/* Desktop Upload Button */}
                <ActionTooltip
                  title="Unggah / Ganti Gambar Peta"
                  content="DM dapat mengunggah peta kustom (PNG/JPG/WEBP maks 10 MB) untuk campaign ini."
                >
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={props.isUploadingMap}
                    onClick={() => fileInputRef.current?.click()}
                    className="hidden sm:inline-flex border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15"
                  >
                    {props.isUploadingMap ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <Upload className="size-3" />
                    )}
                    {props.uploadLabel}
                  </Button>
                </ActionTooltip>

                {/* Mobile compact DM dropdown so toolbar never overflows */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="outline"
                      aria-label="Opsi Peta DM"
                      className="sm:hidden border-gold/40 bg-abyss text-gold-bright"
                    >
                      <MoreHorizontal className="size-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="w-48 border-border bg-popover text-parchment"
                  >
                    <DropdownMenuItem
                      disabled={props.isUploadingMap}
                      onClick={() => fileInputRef.current?.click()}
                      className="gap-2 cursor-pointer text-gold-bright"
                    >
                      <Upload className="size-3.5" /> {props.uploadLabel}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={resetView}
                      className="gap-2 cursor-pointer"
                    >
                      <RotateCcw className="size-3.5" /> Reset Zoom &amp; Posisi
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
          </div>
        </div>

        {/* Row 2: Manual Zoom Slider + Step Buttons (80% - 400%) */}
        <div className="flex items-center gap-2 border-t border-border/60 pt-2">
          <ActionTooltip content="Perkecil tampilan peta (-25%)">
            <Button
              type="button"
              size="icon-xs"
              variant="outline"
              onClick={() => handleSliderChange(zoom - 0.25)}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Perkecil peta"
              className="shrink-0 border-border bg-abyss"
            >
              <ZoomOut className="size-3.5" />
            </Button>
          </ActionTooltip>

          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.05}
            value={zoom}
            aria-label="Tingkat Zoom Peta"
            onChange={(e) => handleSliderChange(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-surface accent-gold"
          />

          <ActionTooltip content="Perbesar tampilan peta (+25%)">
            <Button
              type="button"
              size="icon-xs"
              variant="outline"
              onClick={() => handleSliderChange(zoom + 0.25)}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Perbesar peta"
              className="shrink-0 border-border bg-abyss"
            >
              <ZoomIn className="size-3.5" />
            </Button>
          </ActionTooltip>

          <span className="w-11 shrink-0 text-right font-mono text-[11px] font-semibold text-gold">
            {Math.round(zoom * 100)}%
          </span>

          {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
            <ActionTooltip content="Kembalikan zoom ke 100% dan posisi peta ke tengah">
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={resetView}
                className="shrink-0 px-1.5 text-[11px] text-ink-muted hover:text-parchment"
              >
                <RotateCcw className="size-3" />
                <span className="hidden sm:inline">Reset</span>
              </Button>
            </ActionTooltip>
          )}
        </div>
      </div>

      {/* Inline Map Viewport */}
      <AtlasCanvas
        campaignName={props.campaignName}
        campaignSetting={props.campaignSetting}
        effectiveMapUrl={props.effectiveMapUrl}
        hasCustomMap={props.hasCustomMap}
        mapViewMode={props.mapViewMode}
        locations={props.locations}
        selectedLocationId={props.selectedLocationId}
        onSelectLocation={props.onSelectLocation}
        pinningLocationId={props.pinningLocationId}
        pinningLocationName={props.pinningLocationName}
        onCancelPinning={props.onCancelPinning}
        onPlacePin={props.onPlacePin}
        onMovePin={props.onMovePin}
        isDm={props.isDm}
        zoom={zoom}
        pan={pan}
        onZoomChange={setZoom}
        onPanChange={setPan}
        onResetView={resetView}
      />

      {/* Fullscreen Interactive Map Dialog */}
      <Dialog open={fullscreenOpen} onOpenChange={setFullscreenOpen}>
        <DialogContent className="max-w-[96vw] sm:max-w-5xl border-gold/40 bg-obsidian p-3 sm:p-4 text-parchment">
          <DialogHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pr-8">
            <DialogTitle className="font-display text-sm sm:text-base text-gold-bright truncate">
              Atlas Layar Penuh · {props.campaignSetting || props.campaignName}
            </DialogTitle>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                size="icon-xs"
                variant="outline"
                onClick={() => handleSliderChange(zoom - 0.3)}
                disabled={zoom <= MIN_ZOOM}
                className="border-border bg-abyss"
              >
                <ZoomOut className="size-3.5" />
              </Button>
              <span className="w-10 text-center font-mono text-xs text-gold">
                {Math.round(zoom * 100)}%
              </span>
              <Button
                type="button"
                size="icon-xs"
                variant="outline"
                onClick={() => handleSliderChange(zoom + 0.3)}
                disabled={zoom >= MAX_ZOOM}
                className="border-border bg-abyss"
              >
                <ZoomIn className="size-3.5" />
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={resetView}
                className="text-xs text-ink-muted hover:text-parchment"
              >
                <RotateCcw className="size-3" /> Reset
              </Button>
            </div>
          </DialogHeader>

          <AtlasCanvas
            campaignName={props.campaignName}
            campaignSetting={props.campaignSetting}
            effectiveMapUrl={props.effectiveMapUrl}
            hasCustomMap={props.hasCustomMap}
            mapViewMode={props.mapViewMode}
            locations={props.locations}
            selectedLocationId={props.selectedLocationId}
            onSelectLocation={props.onSelectLocation}
            pinningLocationId={props.pinningLocationId}
            pinningLocationName={props.pinningLocationName}
            onCancelPinning={props.onCancelPinning}
            onPlacePin={props.onPlacePin}
            onMovePin={props.onMovePin}
            isDm={props.isDm}
            zoom={zoom}
            pan={pan}
            onZoomChange={setZoom}
            onPanChange={setPan}
            onResetView={resetView}
            fullscreen
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
