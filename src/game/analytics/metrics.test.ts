import { describe, expect, it } from "vitest";
import {
  computeDiceAnalytics,
  computePartyHealthSeries,
  computeQuestAnalytics,
} from "./metrics";

describe("campaign analytics metrics", () => {
  it("computes dice totals, crit rate, and histogram buckets accurately", () => {
    const res = computeDiceAnalytics([
      { total: 20, formula: "1d20", is_critical: true, is_fumble: false, created_at: "2026-01-01" },
      { total: 1, formula: "1d20", is_critical: false, is_fumble: true, created_at: "2026-01-02" },
      { total: 14, formula: "1d20+3", is_critical: false, is_fumble: false, created_at: "2026-01-03" },
      { total: 25, formula: "2d12+4", is_critical: false, is_fumble: false, created_at: "2026-01-04" },
    ]);

    expect(res.totalRolls).toBe(4);
    expect(res.critCount).toBe(1);
    expect(res.fumbleCount).toBe(1);
    expect(res.averageTotal).toBe(15);
    expect(res.critRatePct).toBe(25);
    expect(res.buckets.find((b) => b.range === "1-5")?.count).toBe(1);
    expect(res.buckets.find((b) => b.range === "11-15")?.count).toBe(1);
    expect(res.buckets.find((b) => b.range === "16-20")?.count).toBe(1);
    expect(res.buckets.find((b) => b.range === "21+")?.count).toBe(1);
  });

  it("handles empty dice history safely", () => {
    const res = computeDiceAnalytics([]);
    expect(res.totalRolls).toBe(0);
    expect(res.averageTotal).toBe(0);
    expect(res.critRatePct).toBe(0);
  });

  it("computes quest completion rate and status breakdown", () => {
    const res = computeQuestAnalytics([
      { status: "completed" },
      { status: "completed" },
      { status: "active" },
      { status: "failed" },
    ]);
    expect(res.total).toBe(4);
    expect(res.completionRatePct).toBe(50);
    expect(res.active).toBe(1);
    expect(res.failed).toBe(1);
  });

  it("clamps party health series percentages cleanly", () => {
    const series = computePartyHealthSeries([
      {
        name: "Alden of the Silver Keep",
        level: 4,
        class_name: "Paladin",
        hit_points_current: 24,
        hit_points_max: 32,
        armor_class: 18,
      },
    ]);
    expect(series[0]?.hpPct).toBe(75);
    expect(series[0]?.name.endsWith("…")).toBe(true);
  });
});
