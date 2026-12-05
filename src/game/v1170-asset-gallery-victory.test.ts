import { describe, expect, it } from "vitest";
import {
  getCatalogAssetsForTab,
  groupAssetsByBiomeAlphabetical,
  resolveDefaultGalleryTabForKind,
  SCENERY_LOCATION_ASSETS,
  TOP_DOWN_BATTLE_MAPS,
} from "@/game/adventures/asset-catalog";
import { useBossVictoryStore } from "@/stores/boss-victory-store";

describe("v1.17.0 Asset Gallery (Top-Down vs Scenery) & Boss Victory Damage Breakdown", () => {
  it("separates Top-Down Battle Maps from Scenery illustrations and defaults Combat picker to battle_map", () => {
    expect(resolveDefaultGalleryTabForKind("battle_map")).toBe("battle_map");
    expect(resolveDefaultGalleryTabForKind("scene")).toBe("scene");
    expect(resolveDefaultGalleryTabForKind("map")).toBe("world_map");
    expect(resolveDefaultGalleryTabForKind("monster")).toBe("token");

    const topDownUrls = new Set(TOP_DOWN_BATTLE_MAPS.map((a) => a.url));
    const sceneryUrls = new Set(SCENERY_LOCATION_ASSETS.map((a) => a.url));
    for (const url of topDownUrls) {
      expect(url.startsWith("/battle-maps/")).toBe(true);
      expect(sceneryUrls.has(url)).toBe(false);
    }
  });

  it("groups assets by Biome alphabetically and sorts items A-Z inside each biome", () => {
    const grouped = groupAssetsByBiomeAlphabetical(
      getCatalogAssetsForTab("scene"),
    );
    const biomeNames = grouped.map((g) => g.biome);
    expect(biomeNames).toEqual([...biomeNames].sort((a, b) => a.localeCompare(b, "id")));

    for (const group of grouped) {
      const labels = group.items.map((it) => it.label);
      expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, "id")));
    }
  });

  it("accumulates per-weapon and per-spell damage breakdown for Boss Victory accordion", () => {
    const store = useBossVictoryStore.getState();
    store.clearEncounterStats("enc-v1170");

    const meta = {
      characterId: "char-1",
      userId: "user-1",
      characterName: "Qeifry",
      className: "Warlock",
    };

    store.recordCombatStatDelta("enc-v1170", meta, {
      damageDealt: 11,
      hits: 1,
      criticalHits: 0,
      sourceName: "Eldritch Blast",
      sourceKind: "spell",
    });
    store.recordCombatStatDelta("enc-v1170", meta, {
      damageDealt: 18,
      hits: 1,
      criticalHits: 1,
      sourceName: "Eldritch Blast",
      sourceKind: "spell",
    });
    store.recordCombatStatDelta("enc-v1170", meta, {
      damageDealt: 7,
      hits: 1,
      criticalHits: 0,
      sourceName: "Dagger",
      sourceKind: "weapon",
    });

    const stats = useBossVictoryStore.getState().statsByEncounter["enc-v1170"]?.["char-1"];
    expect(stats?.damageDealt).toBe(36);
    expect(stats?.hits).toBe(3);
    expect(stats?.criticalHits).toBe(1);
    expect(stats?.damageBreakdown).toEqual([
      {
        sourceName: "Eldritch Blast",
        sourceKind: "spell",
        damage: 29,
        hits: 2,
        crits: 1,
      },
      {
        sourceName: "Dagger",
        sourceKind: "weapon",
        damage: 7,
        hits: 1,
        crits: 0,
      },
    ]);
  });
});
