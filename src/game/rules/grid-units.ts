export const FEET_PER_SQUARE = 5;
export const BATTLE_MAP_GRID_COLS = 16;
export const BATTLE_MAP_GRID_ROWS = 9;

/** Converts D&D feet (e.g. 30 ft) to Battle Map squares (`1 sq = 5 ft`, e.g. 6 sq). */
export function feetToSquares(feet: number): number {
  if (!Number.isFinite(feet) || feet <= 0) return 0;
  return Math.round(feet / FEET_PER_SQUARE);
}

/** Converts Battle Map squares back to D&D feet (`1 sq = 5 ft`) for DB persistence. */
export function squaresToFeet(squares: number): number {
  if (!Number.isFinite(squares) || squares <= 0) return 0;
  return Math.round(squares) * FEET_PER_SQUARE;
}

/** Formats feet as compact square label, e.g. `30 -> "6 sq"`, `35 -> "7 sq"`. */
export function formatSquaresLabel(feet: number): string {
  return `${feetToSquares(feet)} sq`;
}

/**
 * Converts any D&D range / speed / weapon distance text containing `ft` / `feet` or `Touch`
 * into clean Battle Map square units (`1 sq = 5 ft`):
 * - `"120 feet"` -> `"24 sq"`
 * - `"60 ft"` -> `"12 sq"`
 * - `"Touch"` -> `"Sentuh (1 sq)"`
 * - `"Self (15-ft cube)"` -> `"Diri sendiri (kubus 3 sq)"`
 * - `"80/320 ft"` -> `"16/64 sq"`
 */
export function convertFeetTextToSquares(
  raw: string,
  locale: "id" | "en" = "id",
): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  if (/^touch$/i.test(trimmed)) {
    return locale === "en" ? "Touch (1 sq)" : "Sentuh (1 sq)";
  }
  if (/^self$/i.test(trimmed)) {
    return locale === "en" ? "Self" : "Diri sendiri";
  }

  let out = trimmed;

  // Handle weapon slash ranges like "80/320 ft" or "20/60 feet"
  out = out.replace(
    /(\d+)\s*\/\s*(\d+)\s*(?:-?\s*(?:feet|ft\.?))/gi,
    (_m, a: string, b: string) =>
      `${feetToSquares(Number(a))}/${feetToSquares(Number(b))} sq`,
  );

  // Handle standard distances like "120 feet", "30 ft.", "15-ft"
  out = out.replace(
    /(\d+)\s*(?:-?\s*(?:feet|foot|ft\.?))\b/gi,
    (_m, num: string) => `${feetToSquares(Number(num))} sq`,
  );

  if (locale === "id") {
    out = out
      .replace(/\bSelf\b/gi, "Diri sendiri")
      .replace(/\bTouch\b/gi, "Sentuh (1 sq)")
      .replace(/\bcube\b/gi, "kubus")
      .replace(/\bcone\b/gi, "kerucut")
      .replace(/\bemanation\b/gi, "pancaran")
      .replace(/\bsphere\b/gi, "bola")
      .replace(/\bline\b/gi, "garis")
      .replace(/\bradius\b/gi, "radius")
      .replace(/\baura\b/gi, "aura");
  }

  return out;
}

/** Builds a helpful dotted-underline tooltip explaining the `sq` -> `ft` equivalence. */
export function formatRangeFeetTooltip(
  rawFeetText: string,
  locale: "id" | "en" = "id",
): string {
  const sqText = convertFeetTextToSquares(rawFeetText, locale);
  const cleanRaw = rawFeetText.trim();
  if (/^touch$/i.test(cleanRaw)) {
    return locale === "en"
      ? "Touch (1 sq = 5 ft reach) · 1 sq = 5 ft"
      : "Sentuh (1 sq = jangkauan 5 ft) · 1 sq = 5 ft";
  }
  return locale === "en"
    ? `${sqText} = ${cleanRaw} · 1 sq = 5 ft`
    : `${sqText} = ${cleanRaw} · 1 sq = 5 ft`;
}

/**
 * Snaps percentage coordinates `(0..100, 0..100)` on the 16×9 Battle Map
 * squarely to the center of the nearest grid cell so tokens never float between lines.
 */
export function snapPercentToGridCenter(
  xPct: number,
  yPct: number,
  cols = BATTLE_MAP_GRID_COLS,
  rows = BATTLE_MAP_GRID_ROWS,
): { x: number; y: number; col: number; row: number } {
  const safeX = Number.isFinite(xPct) ? Math.max(0, Math.min(99.99, xPct)) : 50;
  const safeY = Number.isFinite(yPct) ? Math.max(0, Math.min(99.99, yPct)) : 50;
  const col = Math.max(0, Math.min(cols - 1, Math.floor((safeX / 100) * cols)));
  const row = Math.max(0, Math.min(rows - 1, Math.floor((safeY / 100) * rows)));
  const x = Number((((col + 0.5) / cols) * 100).toFixed(2));
  const y = Number((((row + 0.5) / rows) * 100).toFixed(2));
  return { x, y, col, row };
}
