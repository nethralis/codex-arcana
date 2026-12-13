"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Flag,
  Gem,
  Image as ImageIcon,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Swords,
  Trash2,
  UserRound,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  ActiveCampaignHandout,
  HandoutPartyToken,
  HandoutTokenScale,
  PublicHandoutPin,
} from "@/lib/data/handouts-data";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import {
  fetchCampaignLiveDeduped,
  type CampaignLivePartyMember,
} from "@/lib/realtime/campaign-live-client";
import { usePlayerHubStore } from "@/stores/player-hub-store";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import { playHandoutChime } from "@/lib/audio/handout-sfx";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SafePortraitImage } from "@/components/ui/safe-portrait-image";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface LiveHandoutOverlayProps {
  campaignId: string | null;
  isDm: boolean;
  activeHandout: ActiveCampaignHandout | null;
  activeHandouts?: ActiveCampaignHandout[];
}

const KIND_LABELS: Record<
  ActiveCampaignHandout["kind"],
  { label: string; icon: typeof ImageIcon }
> = {
  scene: { label: "Ilustrasi Lokasi", icon: ImageIcon },
  portrait: { label: "Potret Tokoh / Makhluk", icon: UserRound },
  map: { label: "Peta Wilayah", icon: MapIcon },
  item: { label: "Item & Artefak", icon: Gem },
};

const PUBLIC_PIN_META: Record<
  PublicHandoutPin["pinType"],
  { label: string; icon: typeof MapPin; ringClass: string }
> = {
  location: {
    label: "Lokasi",
    icon: MapPin,
    ringClass: "border-gold-bright bg-obsidian/95 text-gold-bright",
  },
  npc: {
    label: "Tokoh / NPC",
    icon: UserRound,
    ringClass: "border-sky-400 bg-obsidian/95 text-sky-300",
  },
  combat: {
    label: "Ancaman / Musuh",
    icon: Swords,
    ringClass: "border-crimson-soft bg-obsidian/95 text-red-300",
  },
  trap: {
    label: "Peringatan",
    icon: AlertTriangle,
    ringClass: "border-amber-400 bg-obsidian/95 text-amber-300",
  },
  loot: {
    label: "Temuan",
    icon: Gem,
    ringClass: "border-emerald-400 bg-obsidian/95 text-emerald-300",
  },
};

const TOKEN_SCALE_CLASSES: Record<HandoutTokenScale, { ring: string; text: string }> = {
  small: { ring: "size-6 text-[9px]", text: "text-[8.5px]" },
  medium: { ring: "size-8 text-[11px]", text: "text-[9.5px]" },
  large: { ring: "size-11 text-xs", text: "text-[10.5px]" },
};

const MIN_HANDOUT_ZOOM = 1;
const MAX_HANDOUT_ZOOM = 3;

function clampZoom(z: number): number {
  return Math.max(MIN_HANDOUT_ZOOM, Math.min(MAX_HANDOUT_ZOOM, Math.round(z * 100) / 100));
}

export interface HandoutInteractiveViewerProps {
  handout: ActiveCampaignHandout;
  selectedPinId: string | null;
  onSelectPin: (pinId: string | null) => void;
  /** True ONLY for DM editing inside DM Action Hub — players are strictly read-only on tokens */
  canEditPartyTokens?: boolean;
  partyMembers?: CampaignLivePartyMember[];
  onSavePartyTokens?: (
    tokens: HandoutPartyToken[],
    tokenScale: HandoutTokenScale,
  ) => void;
  isSavingTokens?: boolean;
}

/**
 * Interactive Handout viewer supporting:
 * - Pinch-to-Zoom (2 fingers) + `+ / - / Reset` buttons + Pan when zoomed (for players & DM)
 * - Player-safe clickable Public Pins
 * - Party Position Tokens over Map / Scene Handouts:
 *   - DM: add party tokens, drag & drop reposition, choose size (`Kecil` | `Sedang` | `Besar`)
 *   - Players: strictly read-only, live synced via Broadcast
 */
export function HandoutInteractiveViewer({
  handout,
  selectedPinId,
  onSelectPin,
  canEditPartyTokens = false,
  partyMembers = [],
  onSavePartyTokens,
  isSavingTokens = false,
}: HandoutInteractiveViewerProps) {
  const pins = handout.pins ?? [];
  const selectedPin = pins.find((p) => p.id === selectedPinId) ?? null;

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [draggingTokenId, setDraggingTokenId] = useState<string | null>(null);
  const [localTokens, setLocalTokens] = useState<HandoutPartyToken[] | null>(null);
  const [localScale, setLocalScale] = useState<HandoutTokenScale | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgBoxRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);
  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const tokenDragRef = useRef<{
    tokenId: string;
    pointerId: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);

  // Sync local token preview when handout prop updates from server/broadcast
  const handoutTokenSig = `${handout.id}:${JSON.stringify(handout.partyTokens ?? [])}:${handout.tokenScale ?? "medium"}`;
  const [syncedSig, setSyncedSig] = useState(handoutTokenSig);
  if (handoutTokenSig !== syncedSig) {
    setSyncedSig(handoutTokenSig);
    setLocalTokens(null);
    setLocalScale(null);
  }

  const effectiveTokens = localTokens ?? handout.partyTokens ?? [];
  const effectiveScale: HandoutTokenScale =
    localScale ?? handout.tokenScale ?? "medium";
  const tokenMeta = TOKEN_SCALE_CLASSES[effectiveScale];
  const supportsPartyTokens = handout.kind === "map" || handout.kind === "scene";
  const inLandscapePortal = Boolean(useLandscapePortalStore((s) => s.container));

  const clampPan = useCallback((x: number, y: number, z: number) => {
    if (z <= 1) return { x: 0, y: 0 };
    const rect = stageRef.current?.getBoundingClientRect();
    const maxX = ((rect?.width ?? 480) * (z - 1)) / 2;
    const maxY = ((rect?.height ?? 320) * (z - 1)) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }, []);

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  function stepZoom(delta: number) {
    const next = clampZoom(zoom + delta);
    setZoom(next);
    setPan((p) => clampPan(p.x, p.y, next));
  }

  function handleStagePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("[data-handout-token='true'], [data-handout-pin='true']")) {
      return;
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) || 1;
      pinchRef.current = { dist, zoom };
      panDragRef.current = null;
      return;
    }

    if (zoom > 1 && pointersRef.current.size === 1) {
      e.currentTarget.setPointerCapture(e.pointerId);
      panDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: pan.x,
        originY: pan.y,
      };
    }
  }

  function handleStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointersRef.current.size === 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) || 1;
      const nextZoom = clampZoom(
        pinchRef.current.zoom * (dist / pinchRef.current.dist),
      );
      setZoom(nextZoom);
      setPan((p) => clampPan(p.x, p.y, nextZoom));
      return;
    }

    if (panDragRef.current && panDragRef.current.pointerId === e.pointerId) {
      const dx = e.clientX - panDragRef.current.startX;
      const dy = e.clientY - panDragRef.current.startY;
      setPan(
        clampPan(
          panDragRef.current.originX + dx,
          panDragRef.current.originY + dy,
          zoom,
        ),
      );
    }
  }

  function handleStagePointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    if (panDragRef.current?.pointerId === e.pointerId) {
      panDragRef.current = null;
    }
  }

  // DM-Only Token Drag & Drop handlers
  function handleTokenPointerDown(
    e: React.PointerEvent<HTMLDivElement>,
    token: HandoutPartyToken,
  ) {
    if (!canEditPartyTokens) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingTokenId(token.id);
    tokenDragRef.current = {
      tokenId: token.id,
      pointerId: e.pointerId,
      lastX: token.x,
      lastY: token.y,
      moved: false,
    };
  }

  function handleTokenPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = tokenDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !imgBoxRef.current) return;
    e.stopPropagation();
    const rect = imgBoxRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const nextX = Math.max(2, Math.min(98, Math.round(rawX * 10) / 10));
    const nextY = Math.max(2, Math.min(98, Math.round(rawY * 10) / 10));
    drag.lastX = nextX;
    drag.lastY = nextY;
    drag.moved = true;

    setLocalTokens(
      effectiveTokens.map((t) =>
        t.id === drag.tokenId ? { ...t, x: nextX, y: nextY } : t,
      ),
    );
  }

  function handleTokenPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const drag = tokenDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    tokenDragRef.current = null;
    setDraggingTokenId(null);

    if (drag.moved && onSavePartyTokens) {
      const updated = effectiveTokens.map((t) =>
        t.id === drag.tokenId ? { ...t, x: drag.lastX, y: drag.lastY } : t,
      );
      setLocalTokens(updated);
      onSavePartyTokens(updated, effectiveScale);
    }
  }

  function handleDeployPartyTokens() {
    if (!canEditPartyTokens || !onSavePartyTokens) return;
    const withoutBanner = effectiveTokens.filter(
      (t) => t.id !== "party-banner",
    );
    const existingById = new Map(withoutBanner.map((t) => [t.id, t]));

    if (partyMembers.length === 0) {
      const fallback: HandoutPartyToken[] = [
        {
          id: "party-banner",
          name: "Party",
          x: 50,
          y: 50,
          portraitUrl: null,
        },
      ];
      setLocalTokens(fallback);
      onSavePartyTokens(fallback, effectiveScale);
      return;
    }

    const next: HandoutPartyToken[] = partyMembers.map((m, idx) => {
      const tokenId = m.characterId ?? m.userId;
      const existing = existingById.get(tokenId);
      if (existing) {
        return {
          ...existing,
          name: m.characterName ?? m.displayName,
          portraitUrl: m.portraitUrl ?? existing.portraitUrl ?? null,
        };
      }
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const totalInRow = Math.min(4, partyMembers.length - row * 4);
      const startX = 50 - ((totalInRow - 1) * 10) / 2;
      return {
        id: tokenId,
        name: m.characterName ?? m.displayName,
        x: Math.max(12, Math.min(88, Math.round((startX + col * 10) * 10) / 10)),
        y: Math.max(16, Math.min(84, 46 + row * 12)),
        portraitUrl: m.portraitUrl ?? null,
      };
    });

    setLocalTokens(next);
    onSavePartyTokens(next, effectiveScale);
  }

  function handleDeploySinglePartyToken() {
    if (!canEditPartyTokens || !onSavePartyTokens) return;
    const existingBanner = effectiveTokens.find((t) => t.id === "party-banner");
    const firstExisting = effectiveTokens[0];
    const singleToken: HandoutPartyToken = {
      id: "party-banner",
      name: "Party",
      x: existingBanner?.x ?? firstExisting?.x ?? 50,
      y: existingBanner?.y ?? firstExisting?.y ?? 50,
      portraitUrl: null,
    };
    const next = [singleToken];
    setLocalTokens(next);
    onSavePartyTokens(next, effectiveScale);
  }

  function handleRemoveToken(tokenId: string) {
    if (!canEditPartyTokens || !onSavePartyTokens) return;
    const next = effectiveTokens.filter((t) => t.id !== tokenId);
    setLocalTokens(next);
    onSavePartyTokens(next, effectiveScale);
  }

  function handleChangeTokenScale(scale: HandoutTokenScale) {
    if (!canEditPartyTokens || !onSavePartyTokens) return;
    setLocalScale(scale);
    onSavePartyTokens(effectiveTokens, scale);
  }

  return (
    <div className="space-y-2.5">
      {/* Zoom + DM-Only Party Token Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/80 bg-abyss/85 px-2.5 py-1.5 text-xs">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon-xs"
            variant="outline"
            disabled={zoom <= MIN_HANDOUT_ZOOM}
            onClick={() => stepZoom(-0.35)}
            aria-label="Perkecil handout"
            className="border-border bg-obsidian text-parchment"
          >
            <ZoomOut className="size-3.5" />
          </Button>
          <span className="w-11 text-center font-mono text-[11px] font-semibold text-gold-bright">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            type="button"
            size="icon-xs"
            variant="outline"
            disabled={zoom >= MAX_HANDOUT_ZOOM}
            onClick={() => stepZoom(0.35)}
            aria-label="Perbesar handout"
            className="border-border bg-obsidian text-parchment"
          >
            <ZoomIn className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
            onClick={resetView}
            className="h-6 px-2 text-[11px] text-ink-muted hover:text-parchment"
          >
            <RotateCcw className="size-3" /> Reset
          </Button>
        </div>

        {canEditPartyTokens && supportsPartyTokens && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={isSavingTokens}
              onClick={handleDeployPartyTokens}
              title="Munculkan seluruh avatar pemain party di atas Map Handout"
              className="h-6 border-emerald-400/55 bg-obsidian px-2 text-[10.5px] font-semibold text-emerald-200 hover:bg-emerald-500/15"
            >
              <Users className="size-3 shrink-0" /> Deploy Party
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={isSavingTokens}
              onClick={handleDeploySinglePartyToken}
              title="Munculkan 1 pion bendera gabungan untuk mewakili seluruh party di Peta Dunia"
              className="h-6 border-gold/55 bg-obsidian px-2 text-[10.5px] font-semibold text-gold-bright hover:bg-gold/15"
            >
              <Flag className="size-3 shrink-0" /> Token Party
            </Button>
            <div className="inline-flex items-center rounded border border-border bg-obsidian p-0.5 text-[10px]">
              {(
                [
                  ["small", "Kecil"],
                  ["medium", "Sedang"],
                  ["large", "Besar"],
                ] as const
              ).map(([sc, lbl]) => (
                <button
                  key={sc}
                  type="button"
                  disabled={isSavingTokens}
                  onClick={() => handleChangeTokenScale(sc)}
                  className={cn(
                    "rounded-xs px-1.5 py-0.5 font-medium transition-colors",
                    effectiveScale === sc
                      ? "bg-gold text-abyss font-bold"
                      : "text-ink-muted hover:text-parchment",
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Zoomable & Pannable Stage with Public Pins + Live Party Tokens */}
      <div
        ref={stageRef}
        onClick={() => onSelectPin(null)}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerEnd}
        onPointerCancel={handleStagePointerEnd}
        className={cn(
          "relative overflow-hidden rounded-md border border-gold/35 bg-abyss select-none",
          zoom > 1
            ? "touch-none cursor-grab active:cursor-grabbing"
            : "touch-pan-y cursor-default",
        )}
      >
        <div
          ref={imgBoxRef}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: "center center",
          }}
          className={cn(
            "relative mx-auto w-fit max-w-full transition-transform duration-75 ease-out",
            handout.kind === "portrait" && "max-w-md",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={handout.image_url}
            alt={handout.title}
            draggable={false}
            className={cn(
              "pointer-events-none block max-w-full object-contain",
              inLandscapePortal
                ? "max-h-[48dvw]"
                : handout.kind === "portrait"
                  ? "max-h-[54dvh]"
                  : "max-h-[58dvh]",
            )}
          />

          {/* Strictly Player-Safe Public Interactive Pins */}
          {pins.map((pin) => {
            const pMeta = PUBLIC_PIN_META[pin.pinType] ?? PUBLIC_PIN_META.location;
            const PinIcon = pMeta.icon;
            const isSelected = selectedPin?.id === pin.id;

            return (
              <button
                key={pin.id}
                type="button"
                data-handout-pin="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPin(isSelected ? null : pin.id);
                }}
                style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                title={pin.label}
                className={cn(
                  "group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none transition-transform",
                  isSelected ? "z-30 scale-110" : "z-20 hover:scale-105",
                )}
              >
                <span className="relative flex size-7 items-center justify-center">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-gold/40" />
                  <span
                    className={cn(
                      "relative flex size-6 items-center justify-center rounded-full border-2 shadow-lg",
                      isSelected
                        ? "border-gold-bright bg-gold text-abyss ring-2 ring-gold/60"
                        : pMeta.ringClass,
                    )}
                  >
                    <PinIcon className="size-3" />
                  </span>
                </span>
                <span
                  className={cn(
                    "mt-0.5 hidden sm:inline-block max-w-[130px] truncate whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold shadow backdrop-blur-xs",
                    isSelected
                      ? "border-gold-bright bg-gold text-abyss"
                      : "border-gold/45 bg-abyss/90 text-gold-bright",
                  )}
                >
                  {pin.label}
                </span>
              </button>
            );
          })}

          {/* Live Party Position Tokens (DM Draggable / Player Read-Only) */}
          {supportsPartyTokens &&
            effectiveTokens.map((token) => {
              const isDragging = draggingTokenId === token.id;
              const isUnifiedBanner = token.id === "party-banner";
              return (
                <div
                  key={token.id}
                  data-handout-token="true"
                  onPointerDown={(e) => handleTokenPointerDown(e, token)}
                  onPointerMove={handleTokenPointerMove}
                  onPointerUp={handleTokenPointerUp}
                  onPointerCancel={handleTokenPointerUp}
                  style={{ left: `${token.x}%`, top: `${token.y}%` }}
                  title={
                    canEditPartyTokens
                      ? `${token.name} — seret untuk geser posisi party`
                      : `Posisi ${token.name}`
                  }
                  className={cn(
                    "group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center",
                    !isDragging && "transition-[left,top] duration-300 ease-out",
                    canEditPartyTokens
                      ? "z-30 touch-none cursor-grab active:cursor-grabbing"
                      : "z-25 pointer-events-none",
                    isDragging && "z-40 scale-110",
                  )}
                >
                  <div
                    className={cn(
                      "relative flex items-center justify-center rounded-full border-2 font-display font-bold overflow-hidden",
                      isUnifiedBanner
                        ? "border-gold-bright bg-gradient-to-br from-crimson-rpg via-[#7c1d1d] to-obsidian text-gold-bright shadow-[0_0_16px_rgba(212,175,55,0.75)]"
                        : "border-emerald-300 bg-obsidian text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.65)]",
                      tokenMeta.ring,
                      isDragging && "ring-2 ring-gold-bright",
                    )}
                  >
                    {isUnifiedBanner ? (
                      <Flag className="size-3.5 sm:size-4 shrink-0 text-gold-bright" />
                    ) : (
                      <SafePortraitImage
                        src={token.portraitUrl}
                        alt={token.name}
                        draggable={false}
                        className="size-full object-cover"
                        fallback={
                          <span>{token.name.slice(0, 2).toUpperCase()}</span>
                        }
                      />
                    )}
                  </div>
                  <span
                    className={cn(
                      "mt-0.5 max-w-[96px] truncate whitespace-nowrap rounded bg-abyss/90 px-1 py-0 font-semibold border shadow",
                      isUnifiedBanner
                        ? "border-gold/70 text-gold-bright"
                        : "border-emerald-400/50 text-emerald-200",
                      tokenMeta.text,
                    )}
                  >
                    {isUnifiedBanner ? (
                      <span className="inline-flex items-center gap-0.5">
                        <Flag className="size-2.5 shrink-0" /> Party
                      </span>
                    ) : (
                      token.name
                    )}
                  </span>
                  {canEditPartyTokens && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveToken(token.id);
                      }}
                      aria-label={`Hapus token ${token.name}`}
                      className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-crimson-rpg text-white opacity-90 hover:opacity-100 shadow"
                    >
                      <Trash2 className="size-2.5" />
                    </button>
                  )}
                </div>
              );
            })}
        </div>
      </div>

      {/* Hint line */}
      <p className="text-center text-[10.5px] text-ink-muted">
        {canEditPartyTokens && supportsPartyTokens
          ? "DM: Seret token hijau untuk memperbarui posisi party secara live ke layar pemain. Cubit / klik + untuk zoom."
          : "Cubit 2 jari atau pakai tombol + / − untuk memperbesar detail gambar, lalu geser saat di-zoom."}
      </p>

      {/* Clean, Spoiler-Free Public Pin Info Card */}
      {selectedPin && (
        <div className="relative flex items-start gap-3 rounded-md border border-gold/45 bg-abyss/95 p-3 text-left shadow-lg">
          {selectedPin.portraitUrl && (
            <SafePortraitImage
              src={selectedPin.portraitUrl}
              alt={selectedPin.label}
              className="size-16 sm:size-20 shrink-0 rounded-md border border-gold/50 object-cover shadow"
              fallback={null}
            />
          )}
          <div className="min-w-0 flex-1 space-y-1 pr-6">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className="border-gold/40 bg-gold/10 text-[10px] text-gold-bright uppercase"
              >
                {(PUBLIC_PIN_META[selectedPin.pinType] ?? PUBLIC_PIN_META.location).label}
              </Badge>
              <span className="font-display text-sm sm:text-base font-bold text-gold-bright">
                {selectedPin.label}
              </span>
            </div>
            <p className="text-xs text-parchment/90 leading-relaxed">
              {selectedPin.summary ||
                "Titik penting yang terlihat oleh party di area ini."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectPin(null)}
            aria-label="Tutup detail pin"
            className="absolute top-2 right-2 rounded p-1 text-ink-muted hover:bg-surface hover:text-parchment"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Real-time Multi-Handout projector synced via Supabase Realtime (`campaign_handouts`).
 * - Supports multiple simultaneously active Handouts with clean switcher tabs.
 * - Players can Pinch-to-Zoom + Pan and view live DM-placed Party Tokens (read-only).
 */
export function LiveHandoutOverlay({
  campaignId,
  isDm,
  activeHandout,
  activeHandouts,
}: LiveHandoutOverlayProps) {
  const [minimizedAllKey, setMinimizedAllKey] = useState<string | null>(null);
  const [selectedHandoutId, setSelectedHandoutId] = useState<string | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  const handoutOpenRequestSeq = usePlayerHubStore(
    (s) => s.handoutOpenRequestSeq,
  );
  const lastHandledSeqRef = useRef(handoutOpenRequestSeq);

  useEffect(() => {
    if (handoutOpenRequestSeq !== lastHandledSeqRef.current) {
      lastHandledSeqRef.current = handoutOpenRequestSeq;
      queueMicrotask(() => {
        setMinimizedAllKey(null);
      });
    }
  }, [handoutOpenRequestSeq]);

  const initialList = useMemo<ActiveCampaignHandout[]>(() => {
    if (Array.isArray(activeHandouts) && activeHandouts.length > 0) {
      return activeHandouts.filter((h) => h.is_active);
    }
    return activeHandout && activeHandout.is_active ? [activeHandout] : [];
  }, [activeHandout, activeHandouts]);

  const propSig = initialList
    .map(
      (h) =>
        `${h.id}:${h.pins.length}:${h.partyTokens?.length ?? 0}:${h.tokenScale ?? "m"}`,
    )
    .join("|");

  const [liveOverride, setLiveOverride] = useState<{
    campaignId: string;
    handouts: ActiveCampaignHandout[];
    propSig: string;
  } | null>(null);

  const fetchSeqRef = useRef(0);

  const fetchLiveHandouts = useCallback(
    async (force = false, playChimeIfNew = false) => {
      if (!campaignId) return;
      const seq = ++fetchSeqRef.current;
      const json = await fetchCampaignLiveDeduped(campaignId, { force });
      if (seq !== fetchSeqRef.current || !json) return;
      const nextList = Array.isArray(json.activeHandouts)
        ? json.activeHandouts.filter((h) => h.is_active)
        : json.activeHandout && json.activeHandout.is_active
          ? [json.activeHandout]
          : [];
      if (nextList.length > 0 && playChimeIfNew && !isDm) {
        playHandoutChime();
      }
      setLiveOverride({
        campaignId,
        handouts: nextList,
        propSig,
      });
    },
    [campaignId, propSig, isDm],
  );

  // Sync full multi-handout list once on mount when initial prop only carried 1 item
  useEffect(() => {
    if (!campaignId || isDm) return;
    if (initialList.length > 0 && !activeHandouts) {
      const timer = window.setTimeout(() => {
        void fetchLiveHandouts(false, false);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [campaignId, isDm, initialList.length, activeHandouts, fetchLiveHandouts]);

  const effectiveHandouts = useMemo(() => {
    if (
      liveOverride &&
      liveOverride.campaignId === campaignId &&
      liveOverride.propSig === propSig
    ) {
      return liveOverride.handouts;
    }
    return initialList;
  }, [liveOverride, campaignId, propSig, initialList]);

  useCampaignRealtime({
    campaignId,
    tables: ["campaign_handouts"],
    events: ["handout", "campaign"],
    debounceMs: 120,
    onUpdate: (eventType, source, meta) => {
      if (eventType === "handout" && meta) {
        // 1. Live Party Token movement/scale update (<50ms, 0 HTTP calls!)
        if (
          typeof meta.handoutId === "string" &&
          Array.isArray(meta.partyTokens)
        ) {
          const targetId = meta.handoutId;
          const nextTokens = meta.partyTokens as HandoutPartyToken[];
          const nextScale = (meta.tokenScale as HandoutTokenScale) ?? "medium";
          setLiveOverride((prev) => {
            const base =
              prev && prev.campaignId === campaignId ? prev.handouts : initialList;
            return {
              campaignId: campaignId!,
              propSig,
              handouts: base.map((h) =>
                h.id === targetId
                  ? { ...h, partyTokens: nextTokens, tokenScale: nextScale }
                  : h,
              ),
            };
          });
          return;
        }

        // 2. Handout dismissed (single or all)
        if (meta.dismissed === true) {
          const dismissedId =
            typeof meta.handoutId === "string" ? meta.handoutId : null;
          setSelectedPinId(null);
          setLiveOverride((prev) => {
            const base =
              prev && prev.campaignId === campaignId ? prev.handouts : initialList;
            const remaining = dismissedId
              ? base.filter((h) => h.id !== dismissedId)
              : [];
            return {
              campaignId: campaignId!,
              handouts: remaining,
              propSig,
            };
          });
          return;
        }

        // 3. New public Handout added (keep existing active handouts in multi-handout list!)
        if (meta.handout && typeof meta.handout === "object") {
          const h = meta.handout as ActiveCampaignHandout;
          const normalized: ActiveCampaignHandout = {
            ...h,
            pins: Array.isArray(h.pins) ? h.pins : [],
            partyTokens: Array.isArray(h.partyTokens) ? h.partyTokens : [],
            tokenScale: h.tokenScale ?? "medium",
          };
          setMinimizedAllKey(null);
          setSelectedPinId(null);
          setSelectedHandoutId(normalized.id);
          setLiveOverride((prev) => {
            const base =
              prev && prev.campaignId === campaignId ? prev.handouts : initialList;
            const dedup = [normalized, ...base.filter((x) => x.id !== normalized.id)].slice(
              0,
              8,
            );
            return {
              campaignId: campaignId!,
              handouts: dedup,
              propSig,
            };
          });
          if (!isDm) {
            playHandoutChime();
          }
          return;
        }

        // 4. Private handout or fallback
        void fetchLiveHandouts(true, true);
        return;
      }
      void fetchLiveHandouts(source === "soft_refresh");
    },
    refreshRouter: false,
  });

  if (!campaignId || effectiveHandouts.length === 0) {
    return null;
  }

  // DM controls active handouts inside floating `👑 Aksi DM` Control Center
  if (isDm) {
    return null;
  }

  const currentHandout =
    effectiveHandouts.find((h) => h.id === selectedHandoutId) ??
    effectiveHandouts[0]!;
  const latestKey = effectiveHandouts[0]!.id;
  const isLocallyMinimized = minimizedAllKey === latestKey;

  const meta = KIND_LABELS[currentHandout.kind] ?? KIND_LABELS.scene;
  const KindIcon = meta.icon;

  return (
    <Dialog
      open={!isLocallyMinimized}
      onOpenChange={(open) => {
        if (!open) {
          setSelectedPinId(null);
          setMinimizedAllKey(latestKey);
        }
      }}
    >
      <DialogContent
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className="!flex !flex-col !overflow-hidden w-[94vw] max-w-3xl h-[84dvh] max-h-[84dvh] border-gold/50 bg-obsidian !p-0 !gap-0 text-parchment shadow-2xl"
      >
        <div className="shrink-0 border-b border-gold/25 px-3.5 pt-3 pb-2.5 sm:px-5 sm:pt-4 space-y-2">
          {/* Multi-Handout Switcher Tabs when >1 Handout is active */}
          {effectiveHandouts.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pr-7 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {effectiveHandouts.map((h, idx) => {
                const isTabActive = h.id === currentHandout.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setSelectedHandoutId(h.id);
                      setSelectedPinId(null);
                    }}
                    className={cn(
                      "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors max-w-[180px] truncate",
                      isTabActive
                        ? "border-gold-bright bg-gold text-abyss shadow"
                        : "border-border bg-abyss text-ink-secondary hover:border-gold/50 hover:text-parchment",
                    )}
                  >
                    {idx + 1}. {h.title}
                  </button>
                );
              })}
            </div>
          )}

          <DialogHeader className="text-left pr-6 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-gold/20 text-gold-bright border border-gold/45 text-[10px] uppercase tracking-wider">
                <KindIcon className="mr-1 size-3" /> Handout DM · {meta.label}
              </Badge>
              {effectiveHandouts.length > 1 && (
                <Badge
                  variant="outline"
                  className="border-emerald-400/50 bg-emerald-500/15 text-[10px] text-emerald-200"
                >
                  {effectiveHandouts.length} Handout Aktif
                </Badge>
              )}
            </div>
            <DialogTitle className="font-display text-lg sm:text-xl text-gold-bright truncate">
              {currentHandout.title}
            </DialogTitle>
            {currentHandout.subtitle && (
              <DialogDescription className="text-xs text-ink-secondary line-clamp-2">
                {currentHandout.subtitle}
              </DialogDescription>
            )}
          </DialogHeader>
        </div>

        <div
          onTouchMove={(e) => e.stopPropagation()}
          style={{ WebkitOverflowScrolling: "touch" }}
          className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y px-3.5 py-3 sm:px-5"
        >
          <HandoutInteractiveViewer
            key={currentHandout.id}
            handout={currentHandout}
            selectedPinId={selectedPinId}
            onSelectPin={setSelectedPinId}
            canEditPartyTokens={false}
          />
        </div>

        <div className="shrink-0 flex items-center justify-between gap-2 border-t border-gold/20 bg-obsidian/95 px-3.5 py-2 sm:px-5">
          <span className="min-w-0 truncate text-[10.5px] text-ink-muted">
            Bisa dibuka kembali kapan saja di Pusat Aksi Pemain (pojok kanan bawah).
          </span>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => {
              setSelectedPinId(null);
              setMinimizedAllKey(latestKey);
            }}
            className="shrink-0 border-border bg-abyss text-ink-secondary hover:text-parchment"
          >
            <X className="size-3.5" /> Tutup
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
