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

export interface GridCell {
  col: number;
  row: number;
}

/** Converts `(xPct, yPct)` on the fixed `16 × 9` Battle Map into discrete grid coordinates `(col, row)`. */
export function percentToGridCell(
  xPct: number,
  yPct: number,
  cols = BATTLE_MAP_GRID_COLS,
  rows = BATTLE_MAP_GRID_ROWS,
): GridCell {
  const snap = snapPercentToGridCenter(xPct, yPct, cols, rows);
  return { col: snap.col, row: snap.row };
}

/** Converts discrete `(col, row)` back to center percentage coordinates `(x, y)` on the `16 × 9` grid. */
export function gridCellToPercent(
  col: number,
  row: number,
  cols = BATTLE_MAP_GRID_COLS,
  rows = BATTLE_MAP_GRID_ROWS,
): { x: number; y: number } {
  const safeCol = Math.max(0, Math.min(cols - 1, Math.trunc(col)));
  const safeRow = Math.max(0, Math.min(rows - 1, Math.trunc(row)));
  return {
    x: Number((((safeCol + 0.5) / cols) * 100).toFixed(2)),
    y: Number((((safeRow + 0.5) / rows) * 100).toFixed(2)),
  };
}

/**
 * Official D&D 5e Chebyshev grid distance (`max(|dx|, |dy|)`):
 * Moving diagonally costs 1 square (`5 ft`) — matches Chess/Fire Emblem tactical movement!
 */
export function chebyshevGridDistance(a: GridCell, b: GridCell): number {
  return Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));
}

/**
 * Computes all valid cells on the fixed `16 × 9` grid within `maxSquares` Chebyshev distance
 * from `origin` (100% pure client-side calculation, 0% server load).
 */
export function computeReachableCells(
  origin: GridCell,
  maxSquares: number,
  cols = BATTLE_MAP_GRID_COLS,
  rows = BATTLE_MAP_GRID_ROWS,
  includeOrigin = false,
): GridCell[] {
  const limit = Math.max(0, Math.floor(maxSquares));
  if (limit === 0 && !includeOrigin) return [];
  const cells: GridCell[] = [];
  const minCol = Math.max(0, origin.col - limit);
  const maxCol = Math.min(cols - 1, origin.col + limit);
  const minRow = Math.max(0, origin.row - limit);
  const maxRow = Math.min(rows - 1, origin.row + limit);

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const dist = chebyshevGridDistance(origin, { col, row });
      if (dist <= limit && (includeOrigin || dist > 0)) {
        cells.push({ col, row });
      }
    }
  }
  return cells;
}

export interface TacticalRangeSpec {
  normalSq: number;
  maxSq: number;
  isMelee: boolean;
  label: string;
}

/**
 * Infers tactical attack range in squares (`1 sq = 5 ft`) for any weapon name/ranged flag:
 * - Melee swords/axes/daggers/unarmed: `1 sq` (Reach polearms: `2 sq`)
 * - Thrown / Shortbow / Crossbow / Longbow: `4–12 sq` up to `16–24 sq`
 */
export function getWeaponRangeSquares(
  weaponName: string,
  isRanged?: boolean | null,
): TacticalRangeSpec {
  const n = weaponName.toLowerCase();
  if (/(longbow|heavy crossbow)/i.test(n)) {
    return { normalSq: 16, maxSq: 24, isMelee: false, label: "16 sq" };
  }
  if (/(shortbow|light crossbow|hand crossbow|bow|crossbow|sling|busur|panah)/i.test(n)) {
    return { normalSq: 12, maxSq: 16, isMelee: false, label: "12 sq" };
  }
  if (/(javelin|lembing)/i.test(n)) {
    return { normalSq: 6, maxSq: 12, isMelee: false, label: "6 sq" };
  }
  if (/(glaive|halberd|pike|whip|lance)/i.test(n)) {
    return { normalSq: 2, maxSq: 2, isMelee: true, label: "2 sq (Reach)" };
  }
  if (isRanged) {
    return { normalSq: 12, maxSq: 16, isMelee: false, label: "12 sq" };
  }
  return { normalSq: 1, maxSq: 1, isMelee: true, label: "1 sq (Melee)" };
}

/** Extracts tactical range in squares (`1 sq = 5 ft`) from a spell's `rangeText` (e.g. "120 feet" -> 24 sq). */
export function getSpellRangeSquares(
  rangeText: string | null | undefined,
): TacticalRangeSpec {
  const raw = (rangeText ?? "").trim();
  if (/^self/i.test(raw)) {
    const inner = raw.match(/(\d+)\s*(?:-?\s*(?:feet|ft))/i);
    if (inner) {
      const sq = Math.max(1, feetToSquares(Number(inner[1])));
      return { normalSq: sq, maxSq: sq, isMelee: false, label: `${sq} sq` };
    }
    return { normalSq: 0, maxSq: 0, isMelee: true, label: "Diri sendiri" };
  }
  if (/^touch$/i.test(raw)) {
    return { normalSq: 1, maxSq: 1, isMelee: true, label: "1 sq (Sentuh)" };
  }
  const ftMatch = raw.match(/(\d+)\s*(?:-?\s*(?:feet|foot|ft))/i);
  if (ftMatch) {
    const sq = Math.max(1, feetToSquares(Number(ftMatch[1])));
    return { normalSq: sq, maxSq: sq, isMelee: sq <= 1, label: `${sq} sq` };
  }
  return { normalSq: 6, maxSq: 6, isMelee: false, label: "6 sq" };
}

export interface TargetDistanceBadge {
  distanceSq: number;
  inRange: boolean;
  tone: "green" | "yellow" | "red";
  label: string;
}

/** Builds the live enemy distance indicator badge (e.g. `🟢 Jarak: 1 sq (Melee)`, `🟡 Jarak: 5 sq`, `🔴 Terlalu jauh`). */
export function classifyTargetDistance(
  distanceSq: number,
  range: TacticalRangeSpec,
): TargetDistanceBadge {
  if (distanceSq <= range.normalSq) {
    if (range.isMelee || distanceSq <= 1) {
      return {
        distanceSq,
        inRange: true,
        tone: "green",
        label: `🟢 Jarak: ${distanceSq} sq (Melee)`,
      };
    }
    return {
      distanceSq,
      inRange: true,
      tone: distanceSq <= 6 ? "green" : "yellow",
      label: `${distanceSq <= 6 ? "🟢" : "🟡"} Jarak: ${distanceSq} sq`,
    };
  }
  if (distanceSq <= range.maxSq) {
    return {
      distanceSq,
      inRange: true,
      tone: "yellow",
      label: `🟡 Jarak: ${distanceSq} sq (Jauh)`,
    };
  }
  return {
    distanceSq,
    inRange: false,
    tone: "red",
    label: `🔴 Terlalu jauh (${distanceSq} sq > ${range.maxSq} sq)`,
  };
}
