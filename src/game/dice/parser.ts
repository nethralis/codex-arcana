import type { DiceTermNode, KeepRule, ParsedExpression, TermNode } from "./types";

export const DICE_LIMITS = {
  maxDicePerTerm: 100,
  maxSides: 1000,
  maxTerms: 20,
  maxConstant: 10_000,
  maxInputLength: 200,
} as const;

export const STANDARD_DICE = [4, 6, 8, 10, 12, 20, 100] as const;
export type StandardDie = (typeof STANDARD_DICE)[number];

export class DiceParseError extends Error {
  constructor(
    message: string,
    public readonly position?: number,
  ) {
    super(message);
    this.name = "DiceParseError";
  }
}

const TERM_PATTERN = /^(\d*)d(\d+|%)((?:kh|kl|k|dh|dl|d)\d*)?$/;
const CONSTANT_PATTERN = /^\d+$/;

function parseKeep(raw: string | undefined, count: number): KeepRule | undefined {
  if (!raw) return undefined;
  const match = /^(kh|kl|k|dh|dl|d)(\d*)$/.exec(raw);
  if (!match) throw new DiceParseError(`Invalid keep/drop modifier "${raw}"`);
  const op = match[1]!;
  const n = match[2] ? Number(match[2]) : 1;
  if (!Number.isInteger(n) || n < 1) throw new DiceParseError(`Keep/drop count must be at least 1`);
  const isKeep = op.startsWith("k");
  if (isKeep && n > count) {
    throw new DiceParseError(`Cannot keep ${n} dice when only ${count} are rolled`);
  }
  if (!isKeep && n >= count) {
    throw new DiceParseError(`Cannot drop ${n} dice when only ${count} are rolled`);
  }
  switch (op) {
    case "k":
    case "kh":
      return { type: "keep-highest", count: n };
    case "kl":
      return { type: "keep-lowest", count: n };
    case "dh":
      return { type: "drop-highest", count: n };
    default:
      return { type: "drop-lowest", count: n };
  }
}

function parseTerm(token: string, sign: 1 | -1): TermNode {
  if (CONSTANT_PATTERN.test(token)) {
    const value = Number(token);
    if (value > DICE_LIMITS.maxConstant) {
      throw new DiceParseError(`Modifier ${value} exceeds the maximum of ${DICE_LIMITS.maxConstant}`);
    }
    return { kind: "constant", sign, value };
  }

  const match = TERM_PATTERN.exec(token);
  if (!match) throw new DiceParseError(`Unrecognised term "${token}"`);

  const count = match[1] ? Number(match[1]) : 1;
  const sides = match[2] === "%" ? 100 : Number(match[2]);

  if (count < 1) throw new DiceParseError("Dice count must be at least 1");
  if (count > DICE_LIMITS.maxDicePerTerm) {
    throw new DiceParseError(`Cannot roll more than ${DICE_LIMITS.maxDicePerTerm} dice in one term`);
  }
  if (sides < 2) throw new DiceParseError("A die must have at least 2 sides");
  if (sides > DICE_LIMITS.maxSides) {
    throw new DiceParseError(`Dice cannot have more than ${DICE_LIMITS.maxSides} sides`);
  }

  const node: DiceTermNode = { kind: "dice", sign, count, sides };
  const keep = parseKeep(match[3], count);
  if (keep) node.keep = keep;
  return node;
}

export function formatKeep(keep: KeepRule): string {
  switch (keep.type) {
    case "keep-highest":
      return `kh${keep.count}`;
    case "keep-lowest":
      return `kl${keep.count}`;
    case "drop-highest":
      return `dh${keep.count}`;
    case "drop-lowest":
      return `dl${keep.count}`;
  }
}

export function formatTerms(terms: TermNode[]): string {
  return terms
    .map((term, index) => {
      const body =
        term.kind === "constant"
          ? String(term.value)
          : `${term.count}d${term.sides}${term.keep ? formatKeep(term.keep) : ""}`;
      if (index === 0) return term.sign === -1 ? `-${body}` : body;
      return `${term.sign === -1 ? "-" : "+"}${body}`;
    })
    .join("");
}

/**
 * Parses standard dice notation.
 *
 * Supported: `1d20`, `d20`, `2d6+3`, `1d20-1`, `4d6dl1`, `2d20kh1`, `2d20kl1`,
 * `d%`, multiple terms (`1d8+1d6+3`) and bare constants.
 */
export function parseDice(input: string): ParsedExpression {
  if (typeof input !== "string") throw new DiceParseError("Expression must be a string");
  if (input.length > DICE_LIMITS.maxInputLength) {
    throw new DiceParseError("Expression is too long");
  }
  const compact = input.replace(/\s+/g, "").toLowerCase();
  if (compact.length === 0) throw new DiceParseError("Expression is empty");
  if (!/^[0-9d%khl+-]+$/.test(compact)) {
    throw new DiceParseError("Expression contains invalid characters");
  }

  const terms: TermNode[] = [];
  let index = 0;
  let sign: 1 | -1 = 1;

  if (compact[0] === "+" || compact[0] === "-") {
    sign = compact[0] === "-" ? -1 : 1;
    index = 1;
  }

  while (index <= compact.length) {
    let end = index;
    while (end < compact.length && compact[end] !== "+" && compact[end] !== "-") end++;
    const token = compact.slice(index, end);
    if (token.length === 0) throw new DiceParseError("Missing term", index);
    terms.push(parseTerm(token, sign));
    if (terms.length > DICE_LIMITS.maxTerms) {
      throw new DiceParseError(`Expressions are limited to ${DICE_LIMITS.maxTerms} terms`);
    }
    if (end >= compact.length) break;
    sign = compact[end] === "-" ? -1 : 1;
    index = end + 1;
    if (index >= compact.length) throw new DiceParseError("Expression ends with an operator", end);
  }

  if (!terms.some((term) => term.kind === "dice")) {
    throw new DiceParseError("Expression must contain at least one die");
  }

  return { notation: formatTerms(terms), terms };
}

export function isValidDiceNotation(input: string): boolean {
  try {
    parseDice(input);
    return true;
  } catch {
    return false;
  }
}

/** Builds notation from simple roller controls, e.g. (2, 6, 3) => "2d6+3". */
export function buildNotation(count: number, sides: number, modifier = 0): string {
  const base = `${count}d${sides}`;
  if (modifier === 0) return base;
  return modifier > 0 ? `${base}+${modifier}` : `${base}${modifier}`;
}
