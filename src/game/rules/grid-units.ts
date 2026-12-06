export const FEET_PER_SQUARE = 10;
export const BATTLE_MAP_GRID_COLS = 16;
export const BATTLE_MAP_GRID_ROWS = 9;

/** Converts D&D feet (e.g. 30 ft) to Battle Map squares (`1 sq = 10 ft`, e.g. 3 sq, 35 ft -> 4 sq). */
export function feetToSquares(feet: number): number {
  if (!Number.isFinite(feet) || feet <= 0) return 0;
  return Math.max(1, Math.round(feet / FEET_PER_SQUARE));
}

/** Converts Battle Map squares back to D&D feet (`1 sq = 10 ft`) for DB persistence. */
export function squaresToFeet(squares: number): number {
  if (!Number.isFinite(squares) || squares <= 0) return 0;
  return Math.round(squares) * FEET_PER_SQUARE;
}

/** Formats feet as compact square label, e.g. `30 -> "3 sq"`, `35 -> "4 sq"`. */
export function formatSquaresLabel(feet: number): string {
  return `${feetToSquares(feet)} sq`;
}

/**
 * Converts only distance units (`ft`, `feet`, `foot`, `kaki`, `5×5 ft`, `80/320 ft`)
 * inside prose descriptions (spells, features, items, traits) to `sq` (`1 sq = 10 ft`),
 * without altering standalone RPG terms like "Touch" or "Self".
 */
export function replaceFeetUnitsWithSquares(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(
      /(\d+)\s*[×x]\s*(\d+)\s*(?:-?\s*(?:feet|foot|ft\.?|kaki))/gi,
      (_m, a: string, b: string) =>
        `${feetToSquares(Number(a))}×${feetToSquares(Number(b))} sq`,
    )
    .replace(
      /(\d+)\s*\/\s*(\d+)\s*(?:-?\s*(?:feet|foot|ft\.?|kaki))/gi,
      (_m, a: string, b: string) =>
        `${feetToSquares(Number(a))}/${feetToSquares(Number(b))} sq`,
    )
    .replace(
      /(\d+)\s*(?:-?\s*(?:feet|foot|ft\.?|kaki))\b/gi,
      (_m, num: string) => `${feetToSquares(Number(num))} sq`,
    );
}

/**
 * Converts any D&D range / speed / weapon distance text containing `ft` / `feet` or `Touch`
 * into clean Battle Map square units (`1 sq = 10 ft`):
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

  // Handle 2D area like "5×5 ft" or "5x5 feet"
  out = out.replace(
    /(\d+)\s*[×x]\s*(\d+)\s*(?:-?\s*(?:feet|foot|ft\.?|kaki))/gi,
    (_m, a: string, b: string) =>
      `${feetToSquares(Number(a))}×${feetToSquares(Number(b))} sq`,
  );

  // Handle weapon slash ranges like "80/320 ft" or "20/60 feet"
  out = out.replace(
    /(\d+)\s*\/\s*(\d+)\s*(?:-?\s*(?:feet|foot|ft\.?|kaki))/gi,
    (_m, a: string, b: string) =>
      `${feetToSquares(Number(a))}/${feetToSquares(Number(b))} sq`,
  );

  // Handle standard distances like "120 feet", "30 ft.", "15-ft", "30 kaki"
  out = out.replace(
    /(\d+)\s*(?:-?\s*(?:feet|foot|ft\.?|kaki))\b/gi,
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

/** Builds a helpful dotted-underline tooltip explaining the `sq` -> `ft` equivalence (`1 sq = 10 ft`). */
export function formatRangeFeetTooltip(
  rawFeetText: string,
  locale: "id" | "en" = "id",
): string {
  const sqText = convertFeetTextToSquares(rawFeetText, locale);
  const cleanRaw = rawFeetText.trim();
  if (/^touch$/i.test(cleanRaw)) {
    return locale === "en"
      ? "Touch (1 sq = melee reach) · 1 sq = 10 ft"
      : "Sentuh (1 sq = jangkauan melee) · 1 sq = 10 ft";
  }
  return locale === "en"
    ? `${sqText} = ${cleanRaw} · 1 sq = 10 ft`
    : `${sqText} = ${cleanRaw} · 1 sq = 10 ft`;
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
 * Infers tactical attack range in squares (`1 sq = 10 ft`) for any weapon name/ranged flag:
 * - Melee swords/axes/daggers/unarmed: `1 sq` (Reach polearms: `2 sq`)
 * - Javelin / Sling / Hand Crossbow (30 ft): `3 sq`
 * - Shortbow / Light Crossbow (80 ft): `8 sq`
 * - Heavy Crossbow (100 ft): `10 sq`
 * - Longbow (150 ft): `15 sq`
 */
export function getWeaponRangeSquares(
  weaponName: string,
  isRanged?: boolean | null,
): TacticalRangeSpec {
  const n = weaponName.toLowerCase();
  if (/(longbow)/i.test(n)) {
    return { normalSq: 15, maxSq: 16, isMelee: false, label: "15 sq" };
  }
  if (/(heavy crossbow)/i.test(n)) {
    return { normalSq: 10, maxSq: 16, isMelee: false, label: "10 sq" };
  }
  if (/(hand crossbow|sling)/i.test(n)) {
    return { normalSq: 3, maxSq: 12, isMelee: false, label: "3 sq" };
  }
  if (/(shortbow|light crossbow|bow|crossbow|busur|panah)/i.test(n)) {
    return { normalSq: 8, maxSq: 16, isMelee: false, label: "8 sq" };
  }
  if (/(javelin|lembing)/i.test(n)) {
    return { normalSq: 3, maxSq: 12, isMelee: false, label: "3 sq" };
  }
  if (/(glaive|halberd|pike|whip|lance)/i.test(n)) {
    return { normalSq: 2, maxSq: 2, isMelee: true, label: "2 sq (Reach)" };
  }
  if (isRanged) {
    return { normalSq: 8, maxSq: 16, isMelee: false, label: "8 sq" };
  }
  return { normalSq: 1, maxSq: 1, isMelee: true, label: "1 sq (Melee)" };
}

/** Extracts tactical range in squares (`1 sq = 10 ft`) from a spell's `rangeText` (e.g. "120 feet" -> 12 sq). */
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
  return { normalSq: 3, maxSq: 3, isMelee: false, label: "3 sq" };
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

export type DmRequestRangeStatus =
  | "in_range"
  | "long_range"
  | "out_of_range"
  | "unknown";

export interface WeaponDmInspection {
  damageDice: string;
  damageType: string;
  rangeSummary: string;
  properties: string;
  normalSq: number;
  thrownNormalSq?: number;
  maxSq: number;
  isMelee: boolean;
  isThrown: boolean;
}

/**
 * Resolves full D&D 5e weapon stats (`Damage`, `Type`, `sq & ft Range`, `Properties`)
 * for the DM dotted-underline tooltip & automatic 16×9 distance badge inside `👑 Aksi DM`.
 */
export function inspectWeaponForDmRequest(params: {
  weaponName: string;
  damageDice?: string | null;
  damageType?: string | null;
  isRanged?: boolean | null;
  isFinesse?: boolean | null;
}): WeaponDmInspection {
  const n = params.weaponName.toLowerCase();
  const dice = params.damageDice?.trim() || "";
  const type = params.damageType?.trim() || "";

  if (/handaxe|kapak\s*tangan/i.test(n)) {
    return {
      damageDice: dice || "1d6",
      damageType: type || "slashing",
      rangeSummary: "Melee 1 sq · Thrown 2/6 sq",
      properties: "Light, Thrown (lempar > 2 sq = Disadvantage)",
      normalSq: 1,
      thrownNormalSq: 2,
      maxSq: 6,
      isMelee: true,
      isThrown: true,
    };
  }
  if (/dagger|belati/i.test(n)) {
    return {
      damageDice: dice || "1d4",
      damageType: type || "piercing",
      rangeSummary: "Melee 1 sq · Thrown 2/6 sq",
      properties: "Finesse, Light, Thrown",
      normalSq: 1,
      thrownNormalSq: 2,
      maxSq: 6,
      isMelee: true,
      isThrown: true,
    };
  }
  if (/javelin|lembing/i.test(n)) {
    return {
      damageDice: dice || "1d6",
      damageType: type || "piercing",
      rangeSummary: "Melee 1 sq · Thrown 3/12 sq",
      properties: "Thrown (lempar > 3 sq = Disadvantage)",
      normalSq: 1,
      thrownNormalSq: 3,
      maxSq: 12,
      isMelee: true,
      isThrown: true,
    };
  }
  if (/spear|tombak/i.test(n)) {
    return {
      damageDice: dice || "1d6",
      damageType: type || "piercing",
      rangeSummary: "Melee 1 sq · Thrown 2/6 sq",
      properties: "Thrown, Versatile (1d8)",
      normalSq: 1,
      thrownNormalSq: 2,
      maxSq: 6,
      isMelee: true,
      isThrown: true,
    };
  }
  if (/light\s*hammer/i.test(n)) {
    return {
      damageDice: dice || "1d4",
      damageType: type || "bludgeoning",
      rangeSummary: "Melee 1 sq · Thrown 2/6 sq",
      properties: "Light, Thrown",
      normalSq: 1,
      thrownNormalSq: 2,
      maxSq: 6,
      isMelee: true,
      isThrown: true,
    };
  }
  if (/\bdart\b/i.test(n)) {
    return {
      damageDice: dice || "1d4",
      damageType: type || "piercing",
      rangeSummary: "Ranged 2/6 sq",
      properties: "Finesse, Thrown",
      normalSq: 2,
      maxSq: 6,
      isMelee: false,
      isThrown: true,
    };
  }
  if (/light\s*crossbow/i.test(n)) {
    return {
      damageDice: dice || "1d8",
      damageType: type || "piercing",
      rangeSummary: "Ranged 8/32 sq",
      properties: "Ammunition (Bolts), Loading, Two-Handed",
      normalSq: 8,
      maxSq: 32,
      isMelee: false,
      isThrown: false,
    };
  }
  if (/heavy\s*crossbow/i.test(n)) {
    return {
      damageDice: dice || "1d10",
      damageType: type || "piercing",
      rangeSummary: "Ranged 10/40 sq",
      properties: "Ammunition (Bolts), Heavy, Loading, Two-Handed",
      normalSq: 10,
      maxSq: 40,
      isMelee: false,
      isThrown: false,
    };
  }
  if (/hand\s*crossbow/i.test(n)) {
    return {
      damageDice: dice || "1d6",
      damageType: type || "piercing",
      rangeSummary: "Ranged 3/12 sq",
      properties: "Ammunition (Bolts), Light, Loading",
      normalSq: 3,
      maxSq: 12,
      isMelee: false,
      isThrown: false,
    };
  }
  if (/longbow/i.test(n)) {
    return {
      damageDice: dice || "1d8",
      damageType: type || "piercing",
      rangeSummary: "Ranged 15/60 sq",
      properties: "Ammunition (Arrows), Heavy, Two-Handed",
      normalSq: 15,
      maxSq: 60,
      isMelee: false,
      isThrown: false,
    };
  }
  if (/shortbow|\bbow\b|busur/i.test(n)) {
    return {
      damageDice: dice || "1d6",
      damageType: type || "piercing",
      rangeSummary: "Ranged 8/32 sq",
      properties: "Ammunition (Arrows), Two-Handed",
      normalSq: 8,
      maxSq: 32,
      isMelee: false,
      isThrown: false,
    };
  }
  if (/sling/i.test(n)) {
    return {
      damageDice: dice || "1d4",
      damageType: type || "bludgeoning",
      rangeSummary: "Ranged 3/12 sq",
      properties: "Ammunition",
      normalSq: 3,
      maxSq: 12,
      isMelee: false,
      isThrown: false,
    };
  }
  if (/glaive|halberd|pike|whip|lance/i.test(n)) {
    return {
      damageDice: dice || "1d10",
      damageType: type || "slashing",
      rangeSummary: "Reach 2 sq",
      properties: "Reach, Melee",
      normalSq: 2,
      maxSq: 2,
      isMelee: true,
      isThrown: false,
    };
  }
  if (params.isRanged) {
    return {
      damageDice: dice || "1d6",
      damageType: type || "piercing",
      rangeSummary: "Ranged 8/16 sq",
      properties: "Ranged",
      normalSq: 8,
      maxSq: 16,
      isMelee: false,
      isThrown: false,
    };
  }

  const propParts: string[] = ["Melee"];
  if (params.isFinesse || /rapier|shortsword|scimitar/i.test(n)) {
    propParts.push("Finesse");
  }
  if (/longsword|battleaxe|warhammer|quarterstaff/i.test(n)) {
    propParts.push("Versatile");
  }
  if (/greatsword|greataxe|maul/i.test(n)) {
    propParts.push("Heavy, Two-Handed");
  }
  return {
    damageDice: dice || (/unarmed|tangan kosong/i.test(n) ? "1d4" : "1d8"),
    damageType:
      type ||
      (/mace|club|staff|hammer|maul|unarmed|tangan kosong/i.test(n)
        ? "bludgeoning"
        : /rapier|shortsword|pike|lance/i.test(n)
          ? "piercing"
          : "slashing"),
    rangeSummary: "Melee 1 sq",
    properties: propParts.join(", "),
    normalSq: 1,
    maxSq: 1,
    isMelee: true,
    isThrown: false,
  };
}

/**
 * Classifies 16×9 Chebyshev distance (`max(|dx|, |dy|)`) for DM request approval rows:
 * - 🟢 Masuk Jangkauan (`in_range`)
 * - 🟡 Thrown / Jarak Jauh (Dis) (`long_range`)
 * - 🔴 Di Luar Jangkauan (`out_of_range`)
 */
export function evaluateDmRequestRangeBadge(
  distanceSq: number | null,
  spec: Pick<WeaponDmInspection, "normalSq" | "thrownNormalSq" | "maxSq" | "isThrown">,
): { status: DmRequestRangeStatus; label: string } {
  if (distanceSq === null || !Number.isFinite(distanceSq)) {
    return { status: "unknown", label: "Jarak belum di peta" };
  }
  if (distanceSq <= spec.normalSq) {
    return {
      status: "in_range",
      label: `🟢 Masuk Jangkauan (${distanceSq} sq)`,
    };
  }
  if (spec.thrownNormalSq && distanceSq <= spec.thrownNormalSq) {
    return {
      status: "long_range",
      label: `🟡 Thrown (${distanceSq} sq)`,
    };
  }
  if (distanceSq <= spec.maxSq) {
    return {
      status: "long_range",
      label: spec.isThrown
        ? `🟡 Thrown / Jarak Jauh (Dis) (${distanceSq} sq)`
        : `🟡 Jarak Jauh (Dis) (${distanceSq} sq)`,
    };
  }
  return {
    status: "out_of_range",
    label: `🔴 Di Luar Jangkauan (${distanceSq} sq > ${spec.maxSq} sq)`,
  };
}

export interface TargetOptionRangeEval {
  distanceSq: number | null;
  disabled: boolean;
  isLongRangeDisadvantage: boolean;
  suffixLabel: string;
}

/**
 * Evaluates a target's distance on the 16×9 Battle Map (`1 sq = 10 ft`) for Target Select dropdowns:
 * - Players (`!isDm`): targets beyond `maxSq` are disabled (`opacity-40 cursor-not-allowed`).
 * - Thrown weapons (Handaxe/Dagger): `1–thrownNormalSq` = Normal, `(thrownNormalSq+1)–maxSq` = `Lempar · Disadvantage`, `> maxSq` = disabled.
 * - DM (`isDm`): never disabled (DM stays God), shows informative distance suffix.
 */
export function evaluateTargetOptionRange(params: {
  attackerX: number | null | undefined;
  attackerY: number | null | undefined;
  targetX: number | null | undefined;
  targetY: number | null | undefined;
  isDm: boolean;
  spec: Pick<WeaponDmInspection, "normalSq" | "thrownNormalSq" | "maxSq" | "isThrown">;
}): TargetOptionRangeEval {
  const { attackerX, attackerY, targetX, targetY, isDm, spec } = params;
  if (
    attackerX === null ||
    attackerX === undefined ||
    attackerY === null ||
    attackerY === undefined ||
    targetX === null ||
    targetX === undefined ||
    targetY === null ||
    targetY === undefined
  ) {
    return {
      distanceSq: null,
      disabled: false,
      isLongRangeDisadvantage: false,
      suffixLabel: "",
    };
  }

  const distanceSq = chebyshevGridDistance(
    percentToGridCell(Number(attackerX), Number(attackerY)),
    percentToGridCell(Number(targetX), Number(targetY)),
  );

  if (spec.isThrown && spec.thrownNormalSq) {
    if (distanceSq <= spec.thrownNormalSq) {
      return {
        distanceSq,
        disabled: false,
        isLongRangeDisadvantage: false,
        suffixLabel:
          distanceSq <= 1 ? ` · ${distanceSq} sq (Melee)` : ` · ${distanceSq} sq (Lempar)`,
      };
    }
    if (distanceSq <= spec.maxSq) {
      return {
        distanceSq,
        disabled: false,
        isLongRangeDisadvantage: true,
        suffixLabel: ` · ${distanceSq} sq (Lempar · Disadvantage)`,
      };
    }
    return {
      distanceSq,
      disabled: !isDm,
      isLongRangeDisadvantage: false,
      suffixLabel: ` · ${distanceSq} sq (Di luar jangkauan ${spec.maxSq} sq)`,
    };
  }

  if (distanceSq <= spec.normalSq) {
    return {
      distanceSq,
      disabled: false,
      isLongRangeDisadvantage: false,
      suffixLabel: ` · ${distanceSq} sq`,
    };
  }
  if (distanceSq <= spec.maxSq) {
    return {
      distanceSq,
      disabled: false,
      isLongRangeDisadvantage: true,
      suffixLabel: ` · ${distanceSq} sq (Jarak Jauh · Disadvantage)`,
    };
  }
  return {
    distanceSq,
    disabled: !isDm,
    isLongRangeDisadvantage: false,
    suffixLabel: ` · ${distanceSq} sq (Di luar jangkauan ${spec.maxSq} sq)`,
  };
}

export interface KingStepCell {
  col: number;
  row: number;
  centerX: number;
  centerY: number;
  triggersOpportunityAttack: boolean;
}

/**
 * Checks whether moving from `originCell` to `targetCell` leaves any living enemy's
 * 1 sq (5-10ft) melee reach without Disengage — triggering Opportunity Attack!
 */
export function willMoveTriggerOpportunityAttack(params: {
  originCell: { col: number; row: number };
  targetCell: { col: number; row: number };
  enemyCells: Array<{ col: number; row: number }>;
  isDisengaged: boolean;
}): boolean {
  if (params.isDisengaged) return false;
  for (const enemy of params.enemyCells) {
    const startDist = chebyshevGridDistance(params.originCell, enemy);
    const endDist = chebyshevGridDistance(params.targetCell, enemy);
    if (startDist <= 1 && endDist > 1) {
      return true;
    }
  }
  return false;
}

/**
 * Chess King 1-step Tap-to-Move reachable squares (`ring 1`, strictly 8 surrounding cells).
 * - Blocks stepping onto cells occupied by living enemies.
 * - Flags any cell that leaves an adjacent enemy's reach without Disengage with `triggersOpportunityAttack: true` (⚠️).
 */
export function computeKingStepCells(params: {
  originCell: { col: number; row: number };
  enemyCells: Array<{ col: number; row: number }>;
  isDisengaged: boolean;
  cols?: number;
  rows?: number;
}): KingStepCell[] {
  const cols = params.cols ?? BATTLE_MAP_GRID_COLS;
  const rows = params.rows ?? BATTLE_MAP_GRID_ROWS;
  const blockedEnemyKeys = new Set(
    params.enemyCells.map((e) => `${e.col}:${e.row}`),
  );

  const cells: KingStepCell[] = [];
  for (let dRow = -1; dRow <= 1; dRow += 1) {
    for (let dCol = -1; dCol <= 1; dCol += 1) {
      if (dRow === 0 && dCol === 0) continue;
      const col = params.originCell.col + dCol;
      const row = params.originCell.row + dRow;
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
      if (blockedEnemyKeys.has(`${col}:${row}`)) continue;

      const centerX = ((col + 0.5) / cols) * 100;
      const centerY = ((row + 0.5) / rows) * 100;
      const triggersOpportunityAttack = willMoveTriggerOpportunityAttack({
        originCell: params.originCell,
        targetCell: { col, row },
        enemyCells: params.enemyCells,
        isDisengaged: params.isDisengaged,
      });

      cells.push({
        col,
        row,
        centerX: Math.round(centerX * 100) / 100,
        centerY: Math.round(centerY * 100) / 100,
        triggersOpportunityAttack,
      });
    }
  }

  return cells;
}
