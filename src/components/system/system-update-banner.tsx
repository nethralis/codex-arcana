"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Megaphone, RefreshCw, Sparkles, X } from "lucide-react";
import { APP_VERSION } from "@/lib/version";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  hasNewAppVersion,
  normalizeSystemAnnouncementPayload,
  SYSTEM_ANNOUNCEMENT_EVENT,
  SYSTEM_BROADCAST_TOPIC,
  type AppVersionSnapshot,
  type SystemAnnouncementPayload,
} from "@/lib/realtime/system-broadcast";
import { cn } from "@/lib/utils";

const VERSION_POLL_INTERVAL_MS = 180_000; // 3 minutes (0% DB load)
const MIN_CHECK_GAP_MS = 20_000; // debounce focus/visibilitychange checks

export function SystemUpdateBanner() {
  const initialSnapshotRef = useRef<AppVersionSnapshot | null>(null);
  const lastCheckAtRef = useRef<number>(0);

  const [updateAvailable, setUpdateAvailable] = useState<{
    version: string;
    buildId: string;
  } | null>(null);
  const [dismissedBuildId, setDismissedBuildId] = useState<string | null>(null);

  const [announcement, setAnnouncement] =
    useState<SystemAnnouncementPayload | null>(null);
  const [dismissedAnnouncementId, setDismissedAnnouncementId] = useState<
    string | null
  >(null);

  const checkServerVersion = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastCheckAtRef.current < MIN_CHECK_GAP_MS) {
      return;
    }
    lastCheckAtRef.current = now;

    try {
      const res = await fetch("/api/version", {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        version?: unknown;
        buildId?: unknown;
      };
      const serverVersion =
        typeof data.version === "string" ? data.version.trim() : "";
      const serverBuildId =
        typeof data.buildId === "string" ? data.buildId.trim() : serverVersion;
      if (!serverVersion && !serverBuildId) return;

      const latest: AppVersionSnapshot = {
        version: serverVersion || APP_VERSION,
        buildId: serverBuildId || serverVersion || APP_VERSION,
      };

      if (!initialSnapshotRef.current) {
        // Record initial server buildId, while still comparing against bundled APP_VERSION
        // in case the user opened a cached shell right after a deploy.
        initialSnapshotRef.current = {
          version: APP_VERSION,
          buildId: latest.buildId,
        };
      }

      if (hasNewAppVersion(initialSnapshotRef.current, latest)) {
        setUpdateAvailable(latest);
      }
    } catch {
      // Silently ignore transient offline / network hiccups
    }
  }, []);

  // 1. Periodic + visibilitychange/focus check for new Vercel deployments
  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void checkServerVersion(true);
    }, 1500);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkServerVersion(false);
      }
    }, VERSION_POLL_INTERVAL_MS);

    function handleVisibilityOrFocus() {
      if (document.visibilityState === "visible") {
        void checkServerVersion(false);
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, [checkServerVersion]);

  // 2. Live Broadcast subscription for Dev Studio Update / Maintenance announcements
  useEffect(() => {
    let channel: ReturnType<
      ReturnType<typeof createBrowserSupabaseClient>["channel"]
    > | null = null;
    let supabase: ReturnType<typeof createBrowserSupabaseClient> | null = null;

    try {
      supabase = createBrowserSupabaseClient();
      channel = supabase
        .channel(SYSTEM_BROADCAST_TOPIC)
        .on("broadcast", { event: SYSTEM_ANNOUNCEMENT_EVENT }, (msg) => {
          const parsed = normalizeSystemAnnouncementPayload(msg?.payload);
          if (!parsed) return;
          if (parsed.clear) {
            setAnnouncement(null);
            setDismissedAnnouncementId(null);
            return;
          }
          setAnnouncement(parsed);
          setDismissedAnnouncementId(null);
        })
        .subscribe();
    } catch {
      // Non-fatal if realtime client cannot initialize
    }

    return () => {
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, []);

  const showUpdateBanner =
    updateAvailable !== null && dismissedBuildId !== updateAvailable.buildId;
  const showAnnouncementBanner =
    announcement !== null &&
    !announcement.clear &&
    dismissedAnnouncementId !== announcement.id;

  if (!showUpdateBanner && !showAnnouncementBanner) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      style={{ top: "max(0.5rem, env(safe-area-inset-top))" }}
      className="pointer-events-none fixed inset-x-0 z-[120] flex flex-col items-center gap-1.5 px-3"
    >
      {/* Live Dev Studio Maintenance / Update Announcement */}
      {showAnnouncementBanner && announcement && (
        <div
          className={cn(
            "pointer-events-auto flex w-full max-w-2xl items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-xs shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-200",
            announcement.tone === "warning"
              ? "border-amber-400/60 bg-[#231907]/95 text-amber-100"
              : announcement.tone === "update"
                ? "border-gold/60 bg-[#1d170b]/95 text-parchment"
                : "border-sky-400/55 bg-[#0c1a26]/95 text-sky-100",
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            {announcement.tone === "warning" ? (
              <AlertTriangle className="size-4 shrink-0 text-amber-400" />
            ) : announcement.tone === "update" ? (
              <Sparkles className="size-4 shrink-0 text-gold-bright" />
            ) : (
              <Megaphone className="size-4 shrink-0 text-sky-300" />
            )}
            <p className="min-w-0 break-words font-medium leading-snug">
              {announcement.message}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {announcement.tone === "update" && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1 rounded-md border border-gold/70 bg-gold px-2.5 py-1 text-[11px] font-semibold text-abyss transition-colors hover:bg-gold-bright"
              >
                <RefreshCw className="size-3" />
                Muat Ulang
              </button>
            )}
            <button
              type="button"
              aria-label="Tutup pengumuman"
              onClick={() => setDismissedAnnouncementId(announcement.id)}
              className="rounded p-1 text-current/75 transition-colors hover:bg-white/10 hover:text-current"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Automatic New Deploy / Version Available Banner */}
      {showUpdateBanner && updateAvailable && (
        <div className="pointer-events-auto flex w-full max-w-xl items-center justify-between gap-2.5 rounded-full border border-gold/65 bg-obsidian/95 px-3.5 py-1.5 text-xs text-parchment shadow-[0_8px_32px_rgba(0,0,0,0.75)] backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex min-w-0 items-center gap-2">
            <Sparkles className="size-3.5 shrink-0 text-gold-bright" />
            <span className="truncate font-medium">
              ✨ Versi baru Codex Arcana tersedia
              {updateAvailable.version &&
              updateAvailable.version !== APP_VERSION
                ? ` (v${updateAvailable.version})`
                : ""}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-1 text-[11px] font-semibold text-abyss transition-colors hover:bg-gold-bright"
            >
              <RefreshCw className="size-3" />
              Muat Ulang
            </button>
            <button
              type="button"
              aria-label="Tutup notifikasi update"
              onClick={() => setDismissedBuildId(updateAvailable.buildId)}
              className="rounded-full p-1 text-ink-muted transition-colors hover:bg-white/10 hover:text-parchment"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
