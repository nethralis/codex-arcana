import { describe, expect, it } from "vitest";
import { assertNonEmptySrdRows } from "./srd-cache-guard";

describe("assertNonEmptySrdRows (anti-poison SRD cache guard)", () => {
  it("throws when Supabase returns an error so unstable_cache never caches failures", () => {
    expect(() =>
      assertNonEmptySrdRows("species", [{ id: "1" }], { message: "timeout" }),
    ).toThrow(/timeout/);
  });

  it("throws when data is null or an empty array so empty sets are never cached", () => {
    expect(() => assertNonEmptySrdRows("classes", null, null)).toThrow(/Empty/);
    expect(() => assertNonEmptySrdRows("classes", [], null)).toThrow(/Empty/);
  });

  it("returns rows untouched when non-empty and error-free", () => {
    const rows = [{ slug: "fighter" }, { slug: "wizard" }];
    expect(assertNonEmptySrdRows("classes", rows, null)).toEqual(rows);
  });
});
