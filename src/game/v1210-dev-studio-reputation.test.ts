import { describe, expect, it } from "vitest";
import {
  isDevAdminAccount,
  parseDevAdminEmailWhitelist,
} from "@/lib/auth/dev-admin";
import {
  clampReputationTier,
  computeReputationAdjustedPriceCp,
  formatFactionReputationBadge,
  getReputationTierMeta,
  resolveEffectiveShopFaction,
} from "@/game/world/faction-reputation";
import {
  buildBuiltinGlobalAssetSeedRows,
  buildBuiltinRacePortraitSeedRows,
  filterMissingSeedAssets,
  filterMissingSeedPortraits,
} from "@/lib/data/dev-studio-seeds";

describe("v1.21.0 Dev Studio dual security & Faction Reputation gameplay rules", () => {
  it("parses comma-separated DEV_ADMIN_EMAILS and enforces dual Dev Admin check", () => {
    const list = parseDevAdminEmailWhitelist(
      "  EnvRidho@gmail.com , dev2@codex.gg, invalid-entry ",
    );
    expect(list).toEqual(["envridho@gmail.com", "dev2@codex.gg"]);

    // Grants access via env whitelist failsafe even when DB column is false
    expect(
      isDevAdminAccount({
        email: "ENVRIDHO@GMAIL.COM",
        isDevColumn: false,
        envWhitelist: "envridho@gmail.com",
      }),
    ).toBe(true);

    // Grants access via profiles.is_dev = true even when env whitelist is empty
    expect(
      isDevAdminAccount({
        email: "someone@example.com",
        isDevColumn: true,
        envWhitelist: "",
      }),
    ).toBe(true);

    // Strictly rejects non-dev users
    expect(
      isDevAdminAccount({
        email: "player@example.com",
        isDevColumn: false,
        envWhitelist: "envridho@gmail.com",
      }),
    ).toBe(false);
  });

  it("computes exact shop price discounts/markups & Persuasion Adv/Dis for every Faction Reputation tier (-2..+2)", () => {
    expect(clampReputationTier(99)).toBe(2);
    expect(clampReputationTier(-99)).toBe(-2);

    // +2 Sekutu: -15% discount + Advantage Persuasion
    expect(computeReputationAdjustedPriceCp(1000, 2)).toBe(850);
    expect(getReputationTierMeta(2).persuasionMode).toBe("advantage");

    // +1 Ramah: -10% discount
    expect(computeReputationAdjustedPriceCp(1000, 1)).toBe(900);
    expect(getReputationTierMeta(1).persuasionMode).toBe("normal");

    // 0 Netral: normal price
    expect(computeReputationAdjustedPriceCp(1000, 0)).toBe(1000);

    // -1 Curiga: +15% markup
    expect(computeReputationAdjustedPriceCp(1000, -1)).toBe(1150);

    // -2 Musuhan: +30% markup + Disadvantage Persuasion
    expect(computeReputationAdjustedPriceCp(1000, -2)).toBe(1300);
    expect(getReputationTierMeta(-2).persuasionMode).toBe("disadvantage");
  });

  it("resolves effective shop faction and formats player-facing reputation badges cleanly", () => {
    const factions = [
      { id: "f1", name: "Dewan Kota", reputationTier: 0 as const, shopLocked: false },
      { id: "f2", name: "Serikat Pelaut", reputationTier: 1 as const, shopLocked: false },
      { id: "f3", name: "Geng Pelabuhan", reputationTier: -2 as const, shopLocked: true },
    ];

    const effective = resolveEffectiveShopFaction(factions);
    expect(effective?.id).toBe("f3");

    expect(formatFactionReputationBadge(factions[1]!, "id")).toBe(
      "🛡️ Serikat Pelaut: Ramah · Diskon -10%",
    );
    expect(formatFactionReputationBadge(factions[2]!, "id")).toBe(
      "⚔️ Geng Pelabuhan: Musuhan · Toko Dikunci",
    );
  });

  it("seeds all 60 built-in race portraits and all built-in gallery assets idempotently without duplicates", () => {
    const portraitSeeds = buildBuiltinRacePortraitSeedRows();
    expect(portraitSeeds.length).toBe(60);

    // Re-seeding when all exist (even with ?v= cache-buster) returns 0 missing
    const existingPortraits = portraitSeeds.map((p) => ({
      species_slug: p.species_slug,
      image_url: `${p.image_url}?v=1700000000000`,
    }));
    expect(filterMissingSeedPortraits(existingPortraits, portraitSeeds)).toHaveLength(0);

    // Deleting 2 portraits makes re-seed restore ONLY those 2
    expect(
      filterMissingSeedPortraits(existingPortraits.slice(2), portraitSeeds),
    ).toHaveLength(2);

    const assetSeeds = buildBuiltinGlobalAssetSeedRows();
    expect(assetSeeds.length).toBeGreaterThan(20);
    expect(assetSeeds.some((a) => a.category === "battle_map")).toBe(true);
    expect(assetSeeds.some((a) => a.category === "scene")).toBe(true);
    expect(assetSeeds.some((a) => a.category === "world_map")).toBe(true);
    expect(assetSeeds.some((a) => a.category === "token")).toBe(true);

    const existingAssets = assetSeeds.map((a) => ({
      category: a.category,
      image_url: `${a.image_url}?v=1700000000000`,
    }));
    expect(filterMissingSeedAssets(existingAssets, assetSeeds)).toHaveLength(0);
    expect(
      filterMissingSeedAssets(existingAssets.slice(3), assetSeeds),
    ).toHaveLength(3);
  });
});
