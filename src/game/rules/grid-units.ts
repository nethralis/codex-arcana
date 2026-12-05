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
