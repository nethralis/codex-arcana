"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Gem,
  Image as ImageIcon,
  Map as MapIcon,
  MapPin,
  Swords,
  UserRound,
  X,
} from "lucide-react";
import type {
  ActiveCampaignHandout,
  PublicHandoutPin,
} from "@/lib/data/handouts-data";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { fetchCampaignLiveDeduped } from "@/lib/realtime/campaign-live-client";
import { usePlayerHubStore } from "@/stores/player-hub-store";
import { playHandoutChime } from "@/lib/audio/handout-sfx";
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

interface LiveHandoutOverlayProps {
  campaignId: string | null;
  isDm: boolean;
  activeHandout: ActiveCampaignHandout | null;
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

function HandoutImageWithPins({
  handout,
  selectedPinId,
  onSelectPin,
}: {
  handout: ActiveCampaignHandout;
  selectedPinId: string | null;
  onSelectPin: (pinId: string | null) => void;
}) {
  const pins = handout.pins ?? [];
  const selectedPin = pins.find((p) => p.id === selectedPinId) ?? null;

  return (
    <div className="space-y-2.5">
      <div
        onClick={() => onSelectPin(null)}
        className="relative overflow-hidden rounded-md border border-gold/35 bg-abyss"
      >
        <div
          className={cn(
            "relative mx-auto w-fit max-w-full",
            handout.kind === "portrait" && "max-w-md",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={handout.image_url}
            alt={handout.title}
            className={cn(
              "block max-w-full object-contain",
              handout.kind === "portrait" ? "max-h-[56dvh]" : "max-h-[60dvh]",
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
        </div>
      </div>

      {/* Hint when public pins are present */}
      {pins.length > 0 && !selectedPin && (
        <p className="text-center text-[11px] text-ink-muted">
          Ketuk {pins.length} pin berkilau di gambar untuk melihat detail lokasi atau tokoh.
        </p>
      )}

      {/* Clean, Spoiler-Free Public Pin Info Card */}
      {selectedPin && (
        <div className="relative flex items-start gap-3 rounded-md border border-gold/45 bg-abyss/95 p-3 text-left shadow-lg">
          {selectedPin.portraitUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={selectedPin.portraitUrl}
              alt={selectedPin.label}
              className="size-16 sm:size-20 shrink-0 rounded-md border border-gold/50 object-cover shadow"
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
 * Real-time Live Handout projector synced via Supabase Realtime (`campaign_handouts`).
 * - Players automatically receive a clean, spoiler-free center-screen modal when DM presents an image
 *   (including strictly sanitized Public Pins when DM enabled them).
 * - Tap outside backdrop or × to dismiss cleanly; can be reopened anytime from the Floating Action Hub.
 * - DM gets a crisp live indicator bar with 1-click "Tarik Kembali" to dismiss on all screens.
 */
export function LiveHandoutOverlay({
  campaignId,
  isDm,
  activeHandout,
}: LiveHandoutOverlayProps) {
  const [minimizedHandoutId, setMinimizedHandoutId] = useState<string | null>(
    null,
  );
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  // Listen to explicit reopen requests from the Player Floating Action Hub
  const handoutOpenRequestSeq = usePlayerHubStore(
    (s) => s.handoutOpenRequestSeq,
  );
  const lastHandledSeqRef = useRef(handoutOpenRequestSeq);

  useEffect(() => {
    if (handoutOpenRequestSeq !== lastHandledSeqRef.current) {
      lastHandledSeqRef.current = handoutOpenRequestSeq;
      queueMicrotask(() => {
        setMinimizedHandoutId(null);
      });
    }
  }, [handoutOpenRequestSeq]);

  // Instant live handout override fetched via `/api/campaign-live` (<500ms)
  const [liveOverride, setLiveOverride] = useState<{
    campaignId: string;
    handout: ActiveCampaignHandout | null;
    propSig: string;
  } | null>(null);

  const propSig = `${activeHandout?.id ?? "none"}:${activeHandout?.is_active ? "1" : "0"}:${activeHandout?.pins?.length ?? 0}`;
  const fetchSeqRef = useRef(0);

  const fetchLiveHandout = useCallback(
    async (force = false, playChimeIfNew = false) => {
      if (!campaignId) return;
      const seq = ++fetchSeqRef.current;
      const json = await fetchCampaignLiveDeduped(campaignId, { force });
      if (seq !== fetchSeqRef.current || !json) return;
      const nextHandout = json.activeHandout ?? null;
      if (nextHandout && nextHandout.is_active) {
        setMinimizedHandoutId(null);
        setSelectedPinId(null);
        if (playChimeIfNew && !isDm) {
          playHandoutChime();
        }
      }
      setLiveOverride({
        campaignId,
        handout: nextHandout,
        propSig,
      });
    },
    [campaignId, propSig, isDm],
  );

  const currentHandout = useMemo(() => {
    if (
      liveOverride &&
      liveOverride.campaignId === campaignId &&
      liveOverride.propSig === propSig
    ) {
      return liveOverride.handout;
    }
    return activeHandout;
  }, [liveOverride, campaignId, propSig, activeHandout]);

  useCampaignRealtime({
    campaignId,
    tables: ["campaign_handouts"],
    events: ["handout", "campaign"],
    debounceMs: 120,
    onUpdate: (eventType, source, meta) => {
      if (eventType === "handout" && meta) {
        // 0ms direct payload apply for public Handout presentation or dismissal (0 HTTP calls!)
        if (meta.dismissed === true) {
          setSelectedPinId(null);
          setLiveOverride({ campaignId: campaignId!, handout: null, propSig });
          return;
        }
        if (meta.handout && typeof meta.handout === "object") {
          const h = meta.handout as ActiveCampaignHandout;
          setMinimizedHandoutId(null);
          setSelectedPinId(null);
          setLiveOverride({
            campaignId: campaignId!,
            handout: {
              ...h,
              pins: Array.isArray(h.pins) ? h.pins : [],
            },
            propSig,
          });
          if (!isDm) {
            playHandoutChime();
          }
          return;
        }
        // Private handout or fallback -> bypass cache & play chime if visible to this player
        void fetchLiveHandout(true, true);
        return;
      }
      void fetchLiveHandout(source === "soft_refresh");
    },
    refreshRouter: false,
  });

  if (!campaignId || !currentHandout || !currentHandout.is_active) {
    return null;
  }

  // ── DM VIEW: Moved into floating `👑 Aksi DM` Control Center (zero top-bar clutter!) ──
  if (isDm) {
    return null;
  }

  const meta = KIND_LABELS[currentHandout.kind] ?? KIND_LABELS.scene;
  const KindIcon = meta.icon;

  // ── PLAYER VIEW: Clean Center-Screen Handout Modal (Tap Backdrop to Dismiss) ──
  const isLocallyMinimized = minimizedHandoutId === currentHandout.id;

  return (
    <Dialog
      open={!isLocallyMinimized}
      onOpenChange={(open) => {
        if (!open) {
          setSelectedPinId(null);
          setMinimizedHandoutId(currentHandout.id);
        }
      }}
    >
      <DialogContent className="max-w-[95vw] sm:max-w-3xl max-h-[92dvh] overflow-y-auto border-gold/50 bg-obsidian p-3.5 sm:p-5 text-parchment shadow-2xl">
        <DialogHeader className="text-left pr-6 space-y-1">
          <div className="flex items-center gap-2">
            <Badge className="bg-gold/20 text-gold-bright border border-gold/45 text-[10px] uppercase tracking-wider">
              <KindIcon className="mr-1 size-3" /> Handout DM · {meta.label}
            </Badge>
          </div>
          <DialogTitle className="font-display text-xl sm:text-2xl text-gold-bright">
            {currentHandout.title}
          </DialogTitle>
          {currentHandout.subtitle && (
            <DialogDescription className="text-xs sm:text-sm text-ink-secondary">
              {currentHandout.subtitle}
            </DialogDescription>
          )}
        </DialogHeader>

        <HandoutImageWithPins
          handout={currentHandout}
          selectedPinId={selectedPinId}
          onSelectPin={setSelectedPinId}
        />

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-ink-muted">
            Bisa dibuka kembali kapan saja di Pusat Aksi Pemain (pojok kanan bawah).
          </span>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => {
              setSelectedPinId(null);
              setMinimizedHandoutId(currentHandout.id);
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
