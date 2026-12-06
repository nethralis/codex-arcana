import type { PublicHandoutPin, StoryPinKind } from "@/game/adventures/pin-visibility";

export type HandoutTokenScale = "small" | "medium" | "large";

export interface HandoutPartyToken {
  id: string;
  name: string;
  x: number;
  y: number;
  portraitUrl?: string | null;
}

const PARTY_TOKEN_PREFIX = "__party_token__:";
const TOKEN_SCALE_META_ID = "__party_token_scale__";

const VALID_PIN_KINDS = new Set<StoryPinKind>([
  "location",
  "npc",
  "trap",
  "loot",
  "combat",
]);

function clampCoord(v: number): number {
  return Math.max(2, Math.min(98, Math.round(v * 10) / 10));
}

export function normalizeTokenScale(raw: unknown): HandoutTokenScale {
  if (raw === "small" || raw === "large") return raw;
  return "medium";
}

/**
 * Separates player-safe public pins from DM-placed party tokens & tokenScale
 * stored inside `campaign_handouts.pins` JSONB (zero DB migration required).
 */
export function splitHandoutPinsAndTokens(raw: unknown): {
  pins: PublicHandoutPin[];
  partyTokens: HandoutPartyToken[];
  tokenScale: HandoutTokenScale;
} {
  const pins: PublicHandoutPin[] = [];
  const partyTokens: HandoutPartyToken[] = [];
  let tokenScale: HandoutTokenScale = "medium";

  if (!Array.isArray(raw)) {
    return { pins, partyTokens, tokenScale };
  }

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id : "";
    const label = typeof obj.label === "string" ? obj.label : "";
    const x = typeof obj.x === "number" && Number.isFinite(obj.x) ? obj.x : null;
    const y = typeof obj.y === "number" && Number.isFinite(obj.y) ? obj.y : null;

    if (id === TOKEN_SCALE_META_ID) {
      tokenScale = normalizeTokenScale(obj.summary);
      continue;
    }

    if (!id || !label || x === null || y === null) continue;

    if (id.startsWith(PARTY_TOKEN_PREFIX)) {
      partyTokens.push({
        id: id.slice(PARTY_TOKEN_PREFIX.length),
        name: label.slice(0, 80),
        x: clampCoord(x),
        y: clampCoord(y),
        portraitUrl:
          typeof obj.portraitUrl === "string" && obj.portraitUrl.trim().length > 0
            ? obj.portraitUrl.trim()
            : null,
      });
      continue;
    }

    const rawKind = typeof obj.pinType === "string" ? obj.pinType : "location";
    const pinType: StoryPinKind = VALID_PIN_KINDS.has(rawKind as StoryPinKind)
      ? (rawKind as StoryPinKind)
      : "location";

    pins.push({
      id,
      x: clampCoord(x),
      y: clampCoord(y),
      label: label.slice(0, 120),
      pinType,
      portraitUrl:
        typeof obj.portraitUrl === "string" && obj.portraitUrl.trim().length > 0
          ? obj.portraitUrl.trim()
          : null,
      summary: typeof obj.summary === "string" ? obj.summary.slice(0, 280) : "",
    });
  }

  return { pins, partyTokens, tokenScale };
}

/**
 * Serializes public pins + DM party tokens + tokenScale back into `campaign_handouts.pins`.
 */
export function mergeHandoutPinsAndTokens(
  pins: PublicHandoutPin[],
  partyTokens: HandoutPartyToken[],
  tokenScale: HandoutTokenScale,
): Array<Record<string, unknown>> {
  const cleanPins = pins.map((p) => ({
    id: p.id,
    x: clampCoord(p.x),
    y: clampCoord(p.y),
    label: p.label.slice(0, 120),
    pinType: p.pinType,
    portraitUrl: p.portraitUrl ?? null,
    summary: (p.summary ?? "").slice(0, 280),
  }));

  const tokenEntries = partyTokens.slice(0, 16).map((t) => ({
    id: `${PARTY_TOKEN_PREFIX}${t.id}`,
    x: clampCoord(t.x),
    y: clampCoord(t.y),
    label: t.name.slice(0, 80),
    pinType: "location",
    portraitUrl: t.portraitUrl ?? null,
    summary: "",
  }));

  const scaleEntry = {
    id: TOKEN_SCALE_META_ID,
    x: 0,
    y: 0,
    label: "scale",
    pinType: "location",
    portraitUrl: null,
    summary: normalizeTokenScale(tokenScale),
  };

  return [...cleanPins, ...tokenEntries, scaleEntry];
}
