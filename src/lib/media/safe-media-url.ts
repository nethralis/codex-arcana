const DEFAULT_SUPABASE_PUBLIC_ORIGIN = "https://db.codexarcana.online";
const STORAGE_PUBLIC_SEGMENT = "/storage/v1/object/public/";

function getConfiguredSupabaseOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return DEFAULT_SUPABASE_PUBLIC_ORIGIN;
  return raw.replace(/\/+$/, "");
}

/**
 * Resolves portrait, avatar, token, or storage URLs into a safe browser-loadable URL:
 * - Preserves local `/...` public paths, `data:image/...`, and `blob:...` URLs.
 * - Upgrades `http://db.codexarcana.online/...` to HTTPS.
 * - Rewrites stale localhost/127.0.0.1 Supabase storage URLs to the active Supabase host (`db.codexarcana.online`) when configured.
 * - Resolves bare Supabase storage paths (`storage/v1/object/public/...` or `<bucket>/<path>`) against the active Supabase origin.
 */
export function resolveSafeMediaUrl(url?: string | null): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Reject obvious garbage values
  if (trimmed === "null" || trimmed === "undefined" || trimmed === "[object Object]") {
    return null;
  }

  // Inline data/blob URLs or local public asset paths
  if (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("/")
  ) {
    // If someone stored `/storage/v1/object/public/...`, prepend the Supabase origin
    if (trimmed.startsWith(STORAGE_PUBLIC_SEGMENT)) {
      return `${getConfiguredSupabaseOrigin()}${trimmed}`;
    }
    return trimmed;
  }

  const configuredOrigin = getConfiguredSupabaseOrigin();

  // Full HTTP(S) URLs
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      // Upgrade Codex Arcana VPS storage to HTTPS so Safari/iOS never blocks mixed content
      if (parsed.hostname === "db.codexarcana.online" && parsed.protocol === "http:") {
        parsed.protocol = "https:";
        return parsed.toString();
      }
      // Rewrite stale local dev Supabase storage URLs when app runs against remote Supabase
      if (
        (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost") &&
        parsed.pathname.startsWith(STORAGE_PUBLIC_SEGMENT) &&
        !configuredOrigin.includes("127.0.0.1") &&
        !configuredOrigin.includes("localhost")
      ) {
        return `${configuredOrigin}${parsed.pathname}${parsed.search}`;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  }

  // Relative storage path without leading slash (e.g. `storage/v1/object/public/...`)
  if (trimmed.startsWith("storage/v1/object/public/")) {
    return `${configuredOrigin}/${trimmed}`;
  }

  // Relative bucket/object path (e.g. `campaign-assets/abc.png` or `portraits/hero.webp`)
  if (/^[a-z0-9_-]+\/.+/i.test(trimmed)) {
    return `${configuredOrigin}${STORAGE_PUBLIC_SEGMENT}${trimmed}`;
  }

  return null;
}

/**
 * Extracts clean 1-2 character initials for avatar fallbacks.
 */
export function getAvatarInitials(name?: string | null, fallback = "P"): string {
  const cleaned = (name ?? "").trim();
  if (!cleaned) return fallback;
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  return parts
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || fallback;
}
