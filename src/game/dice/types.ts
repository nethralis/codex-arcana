/**
 * Dice engine types.
 *
 * The dice engine is framework-free and deterministic given a RandomSource.
 * UI, server actions and (future) AI tools must all go through this module —
 * no other code is allowed to generate mechanical random results.
 */

export type DieSides = number;

export type KeepRule =
  | { type: "keep-highest"; count: number }
  | { type: "keep-lowest"; count: number }
  | { type: "drop-highest"; count: number }
  | { type: "drop-lowest"; count: number };

export interface DiceTermNode {
  kind: "dice";
  sign: 1 | -1;
  count: number;
  sides: DieSides;
  keep?: KeepRule;
}

export interface ConstantTermNode {
  kind: "constant";
  sign: 1 | -1;
  value: number;
}

export type TermNode = DiceTermNode | ConstantTermNode;

export interface ParsedExpression {
  /** Normalised notation, e.g. "2d20kh1+5". */
  notation: string;
  terms: TermNode[];
}

export interface DieResult {
  value: number;
  sides: DieSides;
  kept: boolean;
}

export interface DiceTermResult {
  kind: "dice";
  sign: 1 | -1;
  count: number;
  sides: DieSides;
  keep?: KeepRule;
  dice: DieResult[];
  /** Sum of kept dice, before sign is applied. */
  subtotal: number;
}

export interface ConstantTermResult {
  kind: "constant";
  sign: 1 | -1;
  value: number;
}

export type TermResult = DiceTermResult | ConstantTermResult;

export type RollMode = "normal" | "advantage" | "disadvantage";

export interface RollOptions {
  mode?: RollMode;
  /** Minimum natural d20 value that counts as a critical hit (default 20). */
  critRange?: number;
  /** Free-form label, e.g. "Longsword attack". */
  label?: string;
}

export interface RollResult {
  /** Expression as entered by the user (trimmed). */
  input: string;
  /** Expression actually rolled (after advantage/disadvantage rewrite). */
  notation: string;
  mode: RollMode;
  label?: string;
  terms: TermResult[];
  total: number;
  /** Natural value of the deciding d20, if the roll has exactly one kept d20. */
  naturalD20: number | null;
  isCriticalHit: boolean;
  isCriticalFail: boolean;
  /** Human readable breakdown, e.g. "[14, ~~7~~] + 5 = 19". */
  breakdown: string;
  rolledAt: string;
}

/** Returns an integer in [1, sides]. */
export type RandomSource = (sides: number) => number;
