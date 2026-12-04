import { formatTerms, parseDice } from "./parser";
import { secureRandom } from "./rng";
import type {
  DiceTermNode,
  DiceTermResult,
  DieResult,
  KeepRule,
  ParsedExpression,
  RandomSource,
  RollMode,
  RollOptions,
  RollResult,
  TermNode,
  TermResult,
} from "./types";

/** Determines which dice are kept for a term. Ties are broken by roll order. */
export function applyKeepRule(values: number[], keep?: KeepRule): boolean[] {
  if (!keep) return values.map(() => true);
  const order = values
    .map((value, index) => ({ value, index }))
    .sort((a, b) => a.value - b.value || a.index - b.index);
  const kept = values.map(() => false);
  const n = values.length;
  let selected: { index: number }[];
  switch (keep.type) {
    case "keep-highest":
      selected = order.slice(n - keep.count);
      break;
    case "keep-lowest":
      selected = order.slice(0, keep.count);
      break;
    case "drop-highest":
      selected = order.slice(0, n - keep.count);
      break;
    case "drop-lowest":
      selected = order.slice(keep.count);
      break;
  }
  for (const { index } of selected) kept[index] = true;
  return kept;
}

/**
 * Rewrites the expression for advantage/disadvantage: the first single,
 * unmodified d20 term becomes 2d20kh1 / 2d20kl1. Returns the effective mode
 * (normal if the expression had no eligible d20).
 */
export function applyRollMode(
  terms: TermNode[],
  mode: RollMode,
): { terms: TermNode[]; mode: RollMode } {
  if (mode === "normal") return { terms, mode };
  const targetIndex = terms.findIndex(
    (term) => term.kind === "dice" && term.sides === 20 && term.count === 1 && !term.keep,
  );
  if (targetIndex === -1) return { terms, mode: "normal" };
  const rewritten = terms.map((term, index) => {
    if (index !== targetIndex || term.kind !== "dice") return term;
    const next: DiceTermNode = {
      ...term,
      count: 2,
      keep: { type: mode === "advantage" ? "keep-highest" : "keep-lowest", count: 1 },
    };
    return next;
  });
  return { terms: rewritten, mode };
}

function rollTerm(term: DiceTermNode, random: RandomSource): DiceTermResult {
  const values = Array.from({ length: term.count }, () => random(term.sides));
  const keptFlags = applyKeepRule(values, term.keep);
  const dice: DieResult[] = values.map((value, index) => ({
    value,
    sides: term.sides,
    kept: keptFlags[index]!,
  }));
  const subtotal = dice.reduce((sum, die) => (die.kept ? sum + die.value : sum), 0);
  return { ...term, dice, subtotal };
}

export function formatBreakdown(terms: TermResult[], total: number): string {
  const parts = terms.map((term, index) => {
    const body =
      term.kind === "constant"
        ? String(term.value)
        : `[${term.dice.map((die) => (die.kept ? String(die.value) : `(${die.value})`)).join(", ")}]`;
    if (index === 0) return term.sign === -1 ? `-${body}` : body;
    return `${term.sign === -1 ? "-" : "+"} ${body}`;
  });
  return `${parts.join(" ")} = ${total}`;
}

/** Finds the natural d20 that decides the roll, if exactly one d20 is kept. */
export function findNaturalD20(terms: TermResult[]): number | null {
  const kept = terms.flatMap((term) =>
    term.kind === "dice" && term.sides === 20 && term.sign === 1
      ? term.dice.filter((die) => die.kept)
      : [],
  );
  return kept.length === 1 ? kept[0]!.value : null;
}

export function evaluate(
  expression: ParsedExpression,
  options: RollOptions & { input?: string } = {},
  random: RandomSource = secureRandom,
): RollResult {
  const { terms: effectiveTerms, mode } = applyRollMode(expression.terms, options.mode ?? "normal");
  const results: TermResult[] = effectiveTerms.map((term) =>
    term.kind === "dice" ? rollTerm(term, random) : { ...term },
  );
  const total = results.reduce(
    (sum, term) => sum + term.sign * (term.kind === "dice" ? term.subtotal : term.value),
    0,
  );
  const naturalD20 = findNaturalD20(results);
  const critRange = Math.min(Math.max(options.critRange ?? 20, 2), 20);

  return {
    input: (options.input ?? expression.notation).trim(),
    notation: formatTerms(effectiveTerms),
    mode,
    label: options.label,
    terms: results,
    total,
    naturalD20,
    isCriticalHit: naturalD20 !== null && naturalD20 >= critRange,
    isCriticalFail: naturalD20 === 1,
    breakdown: formatBreakdown(results, total),
    rolledAt: new Date().toISOString(),
  };
}

/** Parses and rolls a dice expression. Throws DiceParseError on invalid input. */
export function roll(
  input: string,
  options: RollOptions = {},
  random: RandomSource = secureRandom,
): RollResult {
  return evaluate(parseDice(input), { ...options, input }, random);
}

/** Theoretical min / max of an expression (keep rules respected). */
export function expressionRange(expression: ParsedExpression): { min: number; max: number } {
  let min = 0;
  let max = 0;
  for (const term of expression.terms) {
    if (term.kind === "constant") {
      min += term.sign * term.value;
      max += term.sign * term.value;
      continue;
    }
    const keptCount = !term.keep
      ? term.count
      : term.keep.type.startsWith("keep")
        ? term.keep.count
        : term.count - term.keep.count;
    const lo = keptCount;
    const hi = keptCount * term.sides;
    if (term.sign === 1) {
      min += lo;
      max += hi;
    } else {
      min -= hi;
      max -= lo;
    }
  }
  return { min, max };
}
