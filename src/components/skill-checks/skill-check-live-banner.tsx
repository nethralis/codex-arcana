"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  Dices,
  Loader2,
  Lock,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { SkillCheckRequestView } from "@/lib/data/skill-checks-data";
import { formatCheckWithModifier } from "@/game/skills/check-engine";
import { resolveSkillCheckRequestAction } from "@/app/(app)/skill-checks/actions";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { fetchCampaignLiveDeduped } from "@/lib/realtime/campaign-live-client";
import { useDiceOverlayStore } from "@/stores/dice-overlay-store";
import { useSkillCheckPermissionStore } from "@/stores/skill-check-permission-store";
import { playRollRequestSound } from "@/lib/audio/handout-sfx";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import { getDismissedIds, markIdsDismissed } from "@/lib/ui/dismissed-ids";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { InfoTip } from "@/components/ui/help-tooltip";
import { cn } from "@/lib/utils";

interface SkillCheckLiveBannerProps {
  campaignId: string | null;
  currentUserId: string;
  isDm: boolean;
  requests: SkillCheckRequestView[];
}

function getStaleCheckCutoffMs(): number {
  return Date.now() - 15_000;
}

export function SkillCheckLiveBanner({
  campaignId,
  currentUserId,
  isDm,
  requests,
}: SkillCheckLiveBannerProps) {
  const [isPending, startTransition] = useTransition();
  const [rollingId, setRollingId] = useState<string | null>(null);
  const landscapeContainer = useLandscapePortalStore((s) => s.container);
  // Seed already-old completed checks (>15s ago) + session-dismissed IDs so stale or closed results NEVER re-pop!
  const [dismissedResultIds, setDismissedResultIds] = useState<string[]>(() => {
    const persisted = getDismissedIds("skill_check_results");
    const cutoff = getStaleCheckCutoffMs();
    const stale = requests
      .filter((r) => {
        if (r.status !== "completed" || r.roll_total === null) return false;
        const ts = Date.parse(r.resolved_at ?? r.created_at ?? "");
        return Number.isFinite(ts) && ts < cutoff;
      })
      .map((r) => r.id);
    return Array.from(new Set([...persisted, ...stale]));
  });
  const [dismissedPendingIds, setDismissedPendingIds] = useState<string[]>(() =>
    getDismissedIds("skill_check_pending_banner"),
  );

  const dismissCompletedIds = useCallback((ids: string[]) => {
    const merged = markIdsDismissed("skill_check_results", ids);
    setDismissedResultIds((prev) => Array.from(new Set([...prev, ...merged])));
  }, []);

  const dismissPendingBannerId = useCallback((id: string) => {
    const merged = markIdsDismissed("skill_check_pending_banner", [id]);
    setDismissedPendingIds((prev) => Array.from(new Set([...prev, ...merged])));
  }, []);

  // Live override fetched directly from `/api/campaign-live` on Realtime push (<500ms)
  const [liveOverride, setLiveOverride] = useState<{
    campaignId: string;
    requests: SkillCheckRequestView[];
    propSig: string;
  } | null>(null);

  const propSig = useMemo(
    () => requests.map((r) => `${r.id}:${r.status}:${r.roll_total ?? ""}`).join("|"),
    [requests],
  );

  const fetchSeqRef = useRef(0);

  const fetchLiveRequests = useCallback(async (force = false) => {
    if (!campaignId) return;
    const seq = ++fetchSeqRef.current;
    const json = await fetchCampaignLiveDeduped(campaignId, { force });
    if (seq !== fetchSeqRef.current || !json) return;
    if (Array.isArray(json.skillCheckRequests)) {
      setLiveOverride({
        campaignId,
        requests: json.skillCheckRequests,
        propSig,
      });
    }
  }, [campaignId, propSig]);

  // Use liveOverride when it matches current campaign & props haven't superseded it
  const effectiveRequests = useMemo(() => {
    if (
      liveOverride &&
      liveOverride.campaignId === campaignId &&
      liveOverride.propSig === propSig
    ) {
      return liveOverride.requests;
    }
    return requests;
  }, [liveOverride, campaignId, propSig, requests]);

  // Live Supabase Realtime subscription (uses deduplicated /api/campaign-live — no redundant router.refresh!)
  const realtimeStatus = useCampaignRealtime({
    campaignId,
    tables: ["skill_check_requests"],
    events: ["skill_check", "campaign"],
    debounceMs: 200,
    onUpdate: (_ev, source) => {
      void fetchLiveRequests(source === "soft_refresh");
    },
    refreshRouter: false,
  });

  const pendingForMe = useMemo(
    () =>
      effectiveRequests.filter(
        (r) => r.status === "pending" && r.target_user_id === currentUserId,
      ),
    [effectiveRequests, currentUserId],
  );

  const visiblePendingForMe = useMemo(
    () => pendingForMe.filter((r) => !dismissedPendingIds.includes(r.id)),
    [pendingForMe, dismissedPendingIds],
  );

  const prevPendingCountRef = useRef<number>(pendingForMe.length);
  useEffect(() => {
    if (pendingForMe.length > prevPendingCountRef.current) {
      playRollRequestSound();
    }
    prevPendingCountRef.current = pendingForMe.length;
    useSkillCheckPermissionStore
      .getState()
      .setPendingForCampaign(campaignId, pendingForMe.length);
  }, [campaignId, pendingForMe.length]);

  // Show the most recent completed check across the party (if not dismissed)
  const latestCompleted = useMemo(() => {
    const completed = effectiveRequests.filter(
      (r) =>
        r.status === "completed" &&
        r.roll_total !== null &&
        !dismissedResultIds.includes(r.id),
    );
    return completed[0] ?? null;
  }, [effectiveRequests, dismissedResultIds]);

  // Auto-dismiss floating skill check result toast after 4.5s (and mark all current completed IDs seen so old ones don't cycle back)
  const latestCompletedId = latestCompleted?.id ?? null;
  const allCompletedIdsKey = useMemo(
    () =>
      effectiveRequests
        .filter((r) => r.status === "completed" && r.roll_total !== null)
        .map((r) => r.id)
        .join(","),
    [effectiveRequests],
  );
  useEffect(() => {
    if (!latestCompletedId) return;
    const idsToDismiss = allCompletedIdsKey
      ? allCompletedIdsKey.split(",")
      : [latestCompletedId];
    const timer = setTimeout(() => {
      dismissCompletedIds(idsToDismiss);
    }, 4500);
    return () => clearTimeout(timer);
  }, [latestCompletedId, allCompletedIdsKey, dismissCompletedIds]);

  if (!campaignId) return null;
  if (visiblePendingForMe.length === 0 && !latestCompleted) return null;

  function handleRollNow(req: SkillCheckRequestView) {
    if (rollingId) return;
    setRollingId(req.id);

    startTransition(async () => {
      try {
        const res = await resolveSkillCheckRequestAction({
          requestId: req.id,
        });
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal melempar dadu cek skill.");
          return;
        }
        const d = res.data;

        // Trigger dramatic center-screen d20 roll overlay with exact server result & deterministic ID
        useDiceOverlayStore.getState().triggerRoll({
          id: `skill-check-${req.id}`,
          title: d.label,
          subtitle: d.characterName
            ? `${d.characterName}${
                req.roll_mode !== "normal"
                  ? ` · ${req.roll_mode === "advantage" ? "Advantage" : "Disadvantage"}`
                  : ""
              }`
            : undefined,
          naturalD20: d.naturalD20,
          mode:
            req.roll_mode === "advantage" || req.roll_mode === "disadvantage"
              ? req.roll_mode
              : "normal",
          modifier: d.modifier,
          total: d.rollTotal,
          breakdown: d.rollBreakdown,
          outcomeLabel:
            d.isSuccess === true
              ? "BERHASIL!"
              : d.isSuccess === false
                ? "GAGAL"
                : "LEMPARAN SELESAI",
          outcomeTone: d.isNat20
            ? "crit"
            : d.isNat1
              ? "fumble"
              : d.isSuccess === true
                ? "success"
                : d.isSuccess === false
                  ? "fail"
                  : "neutral",
          extraLine:
            !d.hideDc && d.dc !== null
              ? `Target DC ${d.dc}`
              : d.hideDc
                ? "DC Rahasia (DM)"
                : undefined,
        });

        if (d.isSuccess === true) {
          toast.success(
            `${d.label}: ${d.rollTotal} (${d.rollBreakdown}) — BERHASIL!`,
          );
        } else if (d.isSuccess === false) {
          toast.error(
            `${d.label}: ${d.rollTotal} (${d.rollBreakdown}) — GAGAL`,
          );
        } else {
          toast.success(`${d.label}: ${d.rollTotal} (${d.rollBreakdown})`);
        }
        void fetchLiveRequests();
      } finally {
        setRollingId(null);
      }
    });
  }

  return (
    <>
      {visiblePendingForMe.length > 0 && (
        <div
          data-isolated-notification="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto space-y-2.5 overflow-x-hidden border-b border-gold/25 bg-abyss/90 px-3 py-3 sm:px-6 lg:px-8"
        >
          {/* Golden Mobile-Friendly Pending Skill Check Prompts for Target Player */}
          {visiblePendingForMe.map((req) => {
            const isRollingThis = isPending && rollingId === req.id;

            return (
              <div
                key={req.id}
                role="alert"
                className="relative mx-auto w-full max-w-6xl max-w-full overflow-hidden rounded-md border-2 border-gold bg-gradient-to-r from-[#2c2211] via-[#1c1a15] to-[#12161d] p-3 pr-11 sm:p-4 sm:pr-12 shadow-[0_8px_30px_-12px_rgba(198,167,107,0.75)]"
              >
                <button
                  type="button"
                  aria-label="Sembunyikan banner cek skill"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissPendingBannerId(req.id);
                  }}
                  className="absolute top-1.5 right-1.5 z-20 flex size-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-full pointer-events-auto cursor-pointer touch-manipulation text-gold-bright/80 hover:bg-surface/80 hover:text-parchment active:scale-95 transition-colors"
                >
                  <X className="size-4" />
                </button>
                <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <Badge className="bg-gold text-abyss font-bold text-[10px] uppercase tracking-wider max-w-full">
                        <Sparkles className="mr-1 size-3 shrink-0" />
                        <span className="truncate">Izin Cek Skill dari DM</span>
                      </Badge>
                      {realtimeStatus === "live" && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-300">
                          <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          Live
                        </span>
                      )}
                      {req.roll_mode === "advantage" && (
                        <Badge className="bg-emerald-rpg/30 border border-emerald-400/60 text-emerald-200 text-[10px] uppercase">
                          Advantage (DM)
                        </Badge>
                      )}
                      {req.roll_mode === "disadvantage" && (
                        <Badge className="bg-crimson-rpg/30 border border-crimson-soft/60 text-red-200 text-[10px] uppercase">
                          Disadvantage (DM)
                        </Badge>
                      )}
                      {req.dc !== null ? (
                        <Badge
                          variant="outline"
                          className="border-gold/50 bg-gold/10 font-mono text-[10px] text-gold-bright"
                        >
                          DC {req.dc}
                        </Badge>
                      ) : req.hide_dc ? (
                        <Badge
                          variant="outline"
                          className="border-border bg-obsidian text-[10px] text-ink-muted"
                        >
                          <Lock className="mr-1 size-2.5" /> DC Rahasia
                        </Badge>
                      ) : null}
                    </div>

                    <p className="font-display text-base sm:text-lg font-bold text-gold-bright break-words">
                      {formatCheckWithModifier(req.label, req.computedModifier)}
                    </p>
                    <p className="text-xs text-ink-secondary break-words">
                      Diminta oleh{" "}
                      <span className="font-medium text-parchment">
                        {req.requesterName}
                      </span>
                      {req.characterName ? (
                        <>
                          {" "}
                          untuk{" "}
                          <span className="font-medium text-parchment">
                            {req.characterName}
                          </span>
                        </>
                      ) : null}
                      {" · "}1× lemparan terkunci otomatis setelah selesai.
                    </p>
                  </div>

                  <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:shrink-0">
                    <div className="shrink-0">
                      <InfoTip
                        title="Cek Skill dari DM"
                        content="DM meminta karaktermu melempar 1d20 + bonus karakter secara otomatis di server. Mode Normal / Advantage / Disadvantage ditentukan langsung oleh DM."
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleRollNow(req)}
                      className="min-w-0 flex-1 max-w-full overflow-hidden sm:flex-initial bg-gold text-abyss font-bold hover:bg-gold-bright shadow-md"
                    >
                      {isRollingThis ? (
                        <>
                          <Loader2 className="size-4 shrink-0 animate-spin" />
                          <span className="truncate">Mengocok Dadu…</span>
                        </>
                      ) : (
                        <>
                          <Dices className="size-4 shrink-0" />
                          <span className="truncate">Lempar Dadu Sekarang</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Auto-Dismiss (4.5s) Skill Check Result Toast — Portaled into Landscape Container when active */}
      {latestCompleted &&
        (() => {
          const resultToast = (
            <div
              role="status"
              aria-live="polite"
              data-isolated-notification="true"
              onPointerDown={(e) => e.stopPropagation()}
              className={cn(
                "pointer-events-auto overflow-hidden rounded-lg border-2 shadow-[0_14px_40px_rgba(0,0,0,0.85)] transition-all print:hidden",
                landscapeContainer
                  ? "absolute top-2 right-2 z-[76] w-auto max-w-[300px] px-2.5 py-2 pr-10 text-[11px] bg-[#0d1017]/95"
                  : "fixed top-14 right-3 sm:top-16 sm:right-4 z-[60] w-[calc(100vw-1.5rem)] max-w-sm px-3.5 py-2.5 pr-11 text-xs bg-[#0d1017]/95",
                latestCompleted.is_success === true
                  ? "border-emerald-rpg/75 bg-obsidian/95 text-parchment"
                  : latestCompleted.is_success === false
                    ? "border-crimson-soft/75 bg-obsidian/95 text-parchment"
                    : "border-gold/60 bg-obsidian/95 text-parchment",
              )}
            >
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                {latestCompleted.is_success === true ? (
                  <Badge className="bg-emerald-rpg text-parchment font-bold text-[10px] uppercase">
                    <CheckCircle2 className="mr-1 size-3" /> Berhasil
                  </Badge>
                ) : latestCompleted.is_success === false ? (
                  <Badge className="bg-crimson-rpg text-parchment font-bold text-[10px] uppercase">
                    <XCircle className="mr-1 size-3" /> Gagal
                  </Badge>
                ) : (
                  <Badge className="bg-gold/20 text-gold-bright border border-gold/40 text-[10px] uppercase">
                    <Dices className="mr-1 size-3" /> Hasil Cek
                  </Badge>
                )}

                <span className="font-semibold text-gold-bright truncate">
                  {latestCompleted.characterName ?? latestCompleted.targetPlayerName}
                </span>
                <span className="text-ink-secondary truncate">
                  — {latestCompleted.label}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-1.5 pr-6 font-mono text-[11px]">
                <span className="font-bold text-parchment">
                  {latestCompleted.roll_breakdown ?? latestCompleted.roll_total}
                </span>
                {(isDm || !latestCompleted.hide_dc) && latestCompleted.dc !== null && (
                  <span className="text-gold">(vs DC {latestCompleted.dc})</span>
                )}
              </div>

              <button
                type="button"
                aria-label="Tutup hasil cek skill"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  const idsToDismiss = allCompletedIdsKey
                    ? allCompletedIdsKey.split(",")
                    : [latestCompleted.id];
                  dismissCompletedIds(idsToDismiss);
                }}
                className="absolute top-1 right-1 z-20 flex size-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-full pointer-events-auto cursor-pointer touch-manipulation text-ink-muted hover:bg-surface hover:text-parchment active:scale-95 transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>
          );

          return landscapeContainer
            ? createPortal(resultToast, landscapeContainer)
            : resultToast;
        })()}
    </>
  );
}
