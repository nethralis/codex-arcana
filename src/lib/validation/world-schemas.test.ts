import { describe, expect, it } from "vitest";
import {
  computeRelativeMapPercent,
  pinLocationSchema,
  resolveIsDmOnly,
  updateFactionSchema,
  updateLocationSchema,
  updateNpcSchema,
  updateQuestSchema,
} from "./world-schemas";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-4222-8222-222222222222";

describe("v1.12.0 — World Workspace Full CRUD Schemas & Atlas Pin Math", () => {
  it("validates Location, Faction, NPC, and Quest update schemas cleanly", () => {
    expect(
      updateLocationSchema.safeParse({
        locationId: VALID_UUID,
        campaignId: VALID_UUID_2,
        name: "Benteng Kabut Abu",
        locationType: "dungeon",
        summary: "Reruntuhan benteng di tebing barat",
        lore: "Catatan rahasia DM",
        isVisibleToPlayers: true,
      }).success,
    ).toBe(true);

    expect(
      updateLocationSchema.safeParse({
        locationId: VALID_UUID,
        campaignId: VALID_UUID_2,
        name: "   ",
        locationType: "city",
      }).success,
    ).toBe(false);

    expect(
      updateFactionSchema.safeParse({
        factionId: VALID_UUID,
        campaignId: VALID_UUID_2,
        name: "Ordo Lentera Perak",
        standing: "allied",
        goals: "Menjaga makam ksatria",
        description: "Penjaga sumpah kuno",
        isVisibleToPlayers: false,
      }).success,
    ).toBe(true);

    expect(
      updateNpcSchema.safeParse({
        npcId: VALID_UUID,
        campaignId: VALID_UUID_2,
        name: "Kapten Aldren",
        titleRole: "Komandan Penjaga",
        species: "Human",
        disposition: "ally",
        portraitUrl: "/portraits/aldren.jpg",
        dmSecrets: "Menyimpan kunci makam",
        isVisibleToPlayers: true,
      }).success,
    ).toBe(true);

    expect(
      updateQuestSchema.safeParse({
        questId: VALID_UUID,
        campaignId: VALID_UUID_2,
        title: "Menyingkap Makam Ksatria",
        status: "active",
        priority: "main",
        rewardSummary: "400 GP + Pedang +1",
        isVisibleToPlayers: true,
      }).success,
    ).toBe(true);
  });

  it("maps isVisibleToPlayers and isDmOnly consistently to DB is_dm_only", () => {
    expect(resolveIsDmOnly({ isVisibleToPlayers: true })).toBe(false);
    expect(resolveIsDmOnly({ isVisibleToPlayers: false })).toBe(true);
    expect(resolveIsDmOnly({ isDmOnly: true })).toBe(true);
    expect(resolveIsDmOnly({ isDmOnly: false })).toBe(false);
  });

  it("validates pin & unpin coordinates and computes clamped relative map percentages", () => {
    expect(
      pinLocationSchema.safeParse({
        locationId: VALID_UUID,
        mapX: 42.5,
        mapY: 67.25,
      }).success,
    ).toBe(true);

    expect(
      pinLocationSchema.safeParse({
        locationId: VALID_UUID,
        mapX: null,
        mapY: null,
      }).success,
    ).toBe(true);

    expect(
      pinLocationSchema.safeParse({
        locationId: VALID_UUID,
        mapX: 150,
        mapY: 50,
      }).success,
    ).toBe(false);

    const rect = { left: 100, top: 50, width: 800, height: 400 };
    expect(computeRelativeMapPercent(500, 250, rect)).toEqual({
      mapX: 50,
      mapY: 50,
    });
    expect(computeRelativeMapPercent(0, 1000, rect)).toEqual({
      mapX: 2,
      mapY: 98,
    });
  });
});
