import { describe, expect, it } from "vitest";
import {
  DiceParseError,
  applyKeepRule,
  buildNotation,
  expressionRange,
  isValidDiceNotation,
  parseDice,
  roll,
  secureRandom,
  seededRandom,
  sequenceRandom,
} from "./index";

describe("parseDice", () => {
  it.each([
    ["1d20", "1d20"],
    ["d20", "1d20"],
    ["2d6+3", "2d6+3"],
    ["1d20+5", "1d20+5"],
    ["4d8+2", "4d8+2"],
    ["1d20-1", "1d20-1"],
    ["2d20kh1", "2d20kh1"],
    ["2d20kl1", "2d20kl1"],
    ["2d20k1", "2d20kh1"],
    ["4d6dl1", "4d6dl1"],
    ["4d6d1", "4d6dl1"],
    ["d%", "1d100"],
    [" 1D8 + 1d6 + 3 ", "1d8+1d6+3"],
    ["-1d4+2", "-1d4+2"],
  ])("normalises %s to %s", (input, expected) => {
    expect(parseDice(input).notation).toBe(expected);
  });

  it("produces structured terms", () => {
    expect(parseDice("2d20kh1+5").terms).toEqual([
      { kind: "dice", sign: 1, count: 2, sides: 20, keep: { type: "keep-highest", count: 1 } },
      { kind: "constant", sign: 1, value: 5 },
    ]);
  });

  it.each(["", "   ", "abc", "1d", "d", "2d6+", "+", "1d20++2", "5", "0d6", "1d1", "1d20*2", "3d6kh4", "3d6dl3", "101d6", "1d1001"])(
    "rejects invalid expression %j",
    (input) => {
      expect(() => parseDice(input)).toThrow(DiceParseError);
      expect(isValidDiceNotation(input)).toBe(false);
    },
  );

  it("rejects overly long input", () => {
    expect(() => parseDice("1d6+".repeat(60) + "1")).toThrow(DiceParseError);
  });
});

describe("applyKeepRule", () => {
  it("keeps highest", () => expect(applyKeepRule([3, 17], { type: "keep-highest", count: 1 })).toEqual([false, true]));
  it("keeps lowest", () => expect(applyKeepRule([3, 17], { type: "keep-lowest", count: 1 })).toEqual([true, false]));
  it("drops lowest of 4d6", () =>
    expect(applyKeepRule([4, 1, 6, 3], { type: "drop-lowest", count: 1 })).toEqual([true, false, true, true]));
  it("drops highest", () =>
    expect(applyKeepRule([4, 1, 6, 3], { type: "drop-highest", count: 1 })).toEqual([true, true, false, true]));
  it("breaks ties deterministically by roll order", () =>
    expect(applyKeepRule([5, 5], { type: "keep-highest", count: 1 })).toEqual([false, true]));
});

describe("roll", () => {
  it("sums dice and modifiers", () => {
    const result = roll("2d6+3", {}, sequenceRandom([4, 5]));
    expect(result.total).toBe(12);
    expect(result.breakdown).toBe("[4, 5] + 3 = 12");
  });

  it("handles negative modifiers", () => {
    expect(roll("1d20-1", {}, sequenceRandom([10])).total).toBe(9);
  });

  it("handles negative dice terms", () => {
    expect(roll("1d6-1d4", {}, sequenceRandom([6, 4])).total).toBe(2);
  });

  it("applies keep-highest", () => {
    const result = roll("2d20kh1", {}, sequenceRandom([7, 14]));
    expect(result.total).toBe(14);
    expect(result.breakdown).toBe("[(7), 14] = 14");
  });

  it("applies keep-lowest", () => {
    expect(roll("2d20kl1+2", {}, sequenceRandom([7, 14])).total).toBe(9);
  });

  it("applies drop-lowest for ability score generation", () => {
    expect(roll("4d6dl1", {}, sequenceRandom([6, 1, 4, 5])).total).toBe(15);
  });

  describe("advantage and disadvantage", () => {
    it("advantage rewrites 1d20 to 2d20kh1", () => {
      const result = roll("1d20+5", { mode: "advantage" }, sequenceRandom([3, 18]));
      expect(result.notation).toBe("2d20kh1+5");
      expect(result.mode).toBe("advantage");
      expect(result.total).toBe(23);
      expect(result.naturalD20).toBe(18);
    });

    it("disadvantage rewrites 1d20 to 2d20kl1", () => {
      const result = roll("1d20+5", { mode: "disadvantage" }, sequenceRandom([3, 18]));
      expect(result.notation).toBe("2d20kl1+5");
      expect(result.total).toBe(8);
    });

    it("falls back to normal when there is no single d20", () => {
      const result = roll("2d6", { mode: "advantage" }, sequenceRandom([1, 2]));
      expect(result.mode).toBe("normal");
      expect(result.notation).toBe("2d6");
    });

    it("keeps the input expression for display", () => {
      expect(roll("1d20", { mode: "advantage" }, sequenceRandom([1, 2])).input).toBe("1d20");
    });
  });

  describe("critical detection", () => {
    it("detects a natural 20", () => {
      const result = roll("1d20+3", {}, sequenceRandom([20]));
      expect(result.isCriticalHit).toBe(true);
      expect(result.isCriticalFail).toBe(false);
    });

    it("detects a natural 1", () => {
      const result = roll("1d20+3", {}, sequenceRandom([1]));
      expect(result.isCriticalFail).toBe(true);
      expect(result.isCriticalHit).toBe(false);
    });

    it("uses the kept die under advantage", () => {
      expect(roll("1d20", { mode: "advantage" }, sequenceRandom([1, 20])).isCriticalHit).toBe(true);
      expect(roll("1d20", { mode: "disadvantage" }, sequenceRandom([1, 20])).isCriticalFail).toBe(true);
    });

    it("respects an expanded crit range", () => {
      expect(roll("1d20", { critRange: 19 }, sequenceRandom([19])).isCriticalHit).toBe(true);
      expect(roll("1d20", {}, sequenceRandom([19])).isCriticalHit).toBe(false);
    });

    it("does not flag crits on non-d20 rolls", () => {
      const result = roll("1d6", {}, sequenceRandom([6]));
      expect(result.naturalD20).toBeNull();
      expect(result.isCriticalHit).toBe(false);
    });

    it("does not flag crits when several d20s are kept", () => {
      expect(roll("2d20", {}, sequenceRandom([20, 20])).naturalD20).toBeNull();
    });
  });

  it("stays within theoretical range across many seeded rolls", () => {
    const random = seededRandom(42);
    const parsed = parseDice("3d8kh2-1d4+2");
    const { min, max } = expressionRange(parsed);
    expect(min).toBe(2 - 4 + 2);
    expect(max).toBe(16 - 1 + 2);
    for (let i = 0; i < 2000; i++) {
      const { total } = roll("3d8kh2-1d4+2", {}, random);
      expect(total).toBeGreaterThanOrEqual(min);
      expect(total).toBeLessThanOrEqual(max);
    }
  });
});

describe("random sources", () => {
  it("secureRandom covers every face of a d20 without leaving range", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const value = secureRandom(20);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(20);
      seen.add(value);
    }
    expect(seen.size).toBe(20);
  });

  it("secureRandom is roughly uniform on a d6", () => {
    const counts = new Array(6).fill(0);
    const n = 60_000;
    for (let i = 0; i < n; i++) counts[secureRandom(6) - 1]++;
    for (const count of counts) expect(Math.abs(count - n / 6)).toBeLessThan(n / 6 * 0.06);
  });

  it("seededRandom is deterministic", () => {
    const a = seededRandom(7);
    const b = seededRandom(7);
    expect(Array.from({ length: 10 }, () => a(20))).toEqual(Array.from({ length: 10 }, () => b(20)));
  });

  it("rejects invalid die sizes", () => {
    expect(() => secureRandom(0)).toThrow(RangeError);
  });
});

describe("buildNotation", () => {
  it("builds notation from controls", () => {
    expect(buildNotation(2, 6, 3)).toBe("2d6+3");
    expect(buildNotation(1, 20, -1)).toBe("1d20-1");
    expect(buildNotation(4, 8)).toBe("4d8");
  });
});
