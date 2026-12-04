export type StoryPinKind = "location" | "npc" | "trap" | "loot" | "combat";

export interface PublicHandoutPin {
  id: string;
  /** Horizontal coordinate (0..100%) */
  x: number;
  /** Vertical coordinate (0..100%) */
  y: number;
  label: string;
  pinType: StoryPinKind;
  portraitUrl?: string | null;
  summary: string;
}

/**
 * Default pin visibility rule:
 * - NPC, Lokasi/Map, and Combat pins default to PUBLIC (visible to players).
 * - Trap, Loot, and any other secret pin types default to DM-ONLY (hidden from players).
 */
export function defaultPinVisibleToPlayers(pinType?: string | null): boolean {
  const normalized = (pinType ?? "location").toLowerCase();
  return (
    normalized === "npc" ||
    normalized === "location" ||
    normalized === "map" ||
    normalized === "combat"
  );
}

/**
 * Resolves effective visibility of a Scene or Map pin.
 * Explicit `visibleToPlayers` (or `!isDmOnly`) takes precedence over the type default.
 */
export function resolvePinVisibleToPlayers(pin: {
  pinType?: string | null;
  visibleToPlayers?: boolean;
  isDmOnly?: boolean;
}): boolean {
  if (typeof pin.visibleToPlayers === "boolean") {
    return pin.visibleToPlayers;
  }
  if (typeof pin.isDmOnly === "boolean") {
    return !pin.isDmOnly;
  }
  return defaultPinVisibleToPlayers(pin.pinType);
}

/**
 * Strips any mechanical DC / skill check / DM-only hints from a pin description
 * so player-visible handout pin cards remain 100% spoiler-free.
 */
export function sanitizePublicPinSummary(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/\bDC\s*\d+\b/gi, "")
    .replace(/\[\[[^\]]+\]\]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 260);
}
