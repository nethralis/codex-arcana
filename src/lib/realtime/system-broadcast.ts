export const SYSTEM_BROADCAST_TOPIC = "codex-global-system";
export const SYSTEM_ANNOUNCEMENT_EVENT = "system_announcement";

export type SystemAnnouncementTone = "warning" | "update" | "info";

export interface SystemAnnouncementPayload {
  id: string;
  message: string;
  tone: SystemAnnouncementTone;
  clear?: boolean;
  createdAt: number;
}

export interface AppVersionSnapshot {
  version: string;
  buildId: string;
}

/**
 * Pure comparator to decide whether the deployed server build is newer/different
 * than the client bundle currently open in the user's browser.
 */
export function hasNewAppVersion(
  initial: AppVersionSnapshot,
  latest: AppVersionSnapshot,
): boolean {
  const initVer = initial.version.trim();
  const nextVer = latest.version.trim();
  if (initVer && nextVer && initVer !== nextVer) {
    return true;
  }
  const initBuild = initial.buildId.trim();
  const nextBuild = latest.buildId.trim();
  if (initBuild && nextBuild && initBuild !== nextBuild) {
    return true;
  }
  return false;
}

/**
 * Validates and normalizes an incoming Supabase Broadcast payload for global announcements.
 */
export function normalizeSystemAnnouncementPayload(
  raw: unknown,
): SystemAnnouncementPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const clear = obj.clear === true;
  const rawMessage = typeof obj.message === "string" ? obj.message.trim() : "";
  if (!clear && !rawMessage) return null;

  const tone: SystemAnnouncementTone =
    obj.tone === "update" || obj.tone === "info" || obj.tone === "warning"
      ? obj.tone
      : "warning";

  return {
    id:
      typeof obj.id === "string" && obj.id.trim().length > 0
        ? obj.id.trim()
        : `sys-${Date.now()}`,
    message: rawMessage.slice(0, 320),
    tone,
    clear,
    createdAt:
      typeof obj.createdAt === "number" && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : Date.now(),
  };
}

/**
 * Server-side zero-latency broadcast to every online user via Supabase Realtime REST API.
 * Uses 0% Postgres CPU/WAL (Broadcast-Only).
 */
export async function broadcastSystemAnnouncementServer(
  payload: SystemAnnouncementPayload,
): Promise<{ ok: boolean; error?: string }> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apiKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !apiKey) {
    return { ok: false, error: "Konfigurasi Supabase Realtime tidak tersedia." };
  }

  const endpoint = `${supabaseUrl.replace(/\/$/, "")}/realtime/v1/api/broadcast`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            topic: SYSTEM_BROADCAST_TOPIC,
            event: SYSTEM_ANNOUNCEMENT_EVENT,
            payload,
          },
        ],
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        ok: false,
        error: `Gagal mengirim broadcast (HTTP ${res.status}).`,
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal menghubungi server Supabase Realtime.",
    };
  }
}
