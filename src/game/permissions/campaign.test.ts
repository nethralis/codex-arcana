import { describe, expect, it } from "vitest";
import {
  canDeleteCampaign,
  canDemoteOrRemoveMember,
  canEditCampaign,
  canEditCharacter,
  canManageEncounters,
  canViewActivity,
  canViewDmSecret,
  canViewRoll,
  isCampaignMember,
  isDungeonMaster,
  type CampaignActorContext,
} from "./campaign";

const dmCtx: CampaignActorContext = {
  userId: "user-dm",
  campaignOwnerId: "user-dm",
  role: "dm",
};

const coDmCtx: CampaignActorContext = {
  userId: "user-codm",
  campaignOwnerId: "user-dm",
  role: "dm",
};

const playerCtx: CampaignActorContext = {
  userId: "user-player",
  campaignOwnerId: "user-dm",
  role: "player",
};

const outsiderCtx: CampaignActorContext = {
  userId: "user-outsider",
  campaignOwnerId: "user-dm",
  role: null,
};

const anonCtx: CampaignActorContext = {
  userId: null,
  campaignOwnerId: "user-dm",
  role: null,
};

describe("campaign permission checks", () => {
  it("distinguishes DM, player, outsider, and anonymous callers", () => {
    expect(isCampaignMember(dmCtx)).toBe(true);
    expect(isCampaignMember(playerCtx)).toBe(true);
    expect(isCampaignMember(outsiderCtx)).toBe(false);
    expect(isCampaignMember(anonCtx)).toBe(false);

    expect(isDungeonMaster(dmCtx)).toBe(true);
    expect(isDungeonMaster(playerCtx)).toBe(false);
  });

  it("restricts DM secrets, encounters, and campaign edits strictly to DMs", () => {
    expect(canViewDmSecret(dmCtx)).toBe(true);
    expect(canViewDmSecret(playerCtx)).toBe(false);
    expect(canViewDmSecret(outsiderCtx)).toBe(false);

    expect(canEditCampaign(dmCtx)).toBe(true);
    expect(canEditCampaign(coDmCtx)).toBe(true);
    expect(canEditCampaign(playerCtx)).toBe(false);

    expect(canManageEncounters(dmCtx)).toBe(true);
    expect(canManageEncounters(playerCtx)).toBe(false);
  });

  it("allows only the campaign owner to delete a campaign", () => {
    expect(canDeleteCampaign(dmCtx)).toBe(true);
    expect(canDeleteCampaign(coDmCtx)).toBe(false);
    expect(canDeleteCampaign(playerCtx)).toBe(false);
  });

  it("filters activity feed items by visibility", () => {
    expect(canViewActivity(playerCtx, "party")).toBe(true);
    expect(canViewActivity(playerCtx, "dm")).toBe(false);
    expect(canViewActivity(dmCtx, "dm")).toBe(true);
    expect(canViewActivity(outsiderCtx, "party")).toBe(false);
  });

  it("enforces roll visibility between players, DMs, and outsiders", () => {
    expect(canViewRoll(playerCtx, "user-player", "private")).toBe(true);
    expect(canViewRoll(dmCtx, "user-player", "private")).toBe(false);
    expect(canViewRoll(dmCtx, "user-player", "dm")).toBe(true);
    expect(canViewRoll(playerCtx, "user-other", "dm")).toBe(false);
    expect(canViewRoll(playerCtx, "user-other", "public")).toBe(true);
    expect(canViewRoll(outsiderCtx, "user-other", "public")).toBe(false);
  });

  it("allows only character owners to edit character sheets", () => {
    expect(canEditCharacter("user-1", "user-1")).toBe(true);
    expect(canEditCharacter("user-2", "user-1")).toBe(false);
    expect(canEditCharacter(null, "user-1")).toBe(false);
  });

  it("prevents removing or demoting the sole Dungeon Master", () => {
    expect(canDemoteOrRemoveMember(dmCtx, "user-dm", "dm", 1).allowed).toBe(false);
    expect(canDemoteOrRemoveMember(dmCtx, "user-dm", "dm", 2).allowed).toBe(true);
    expect(canDemoteOrRemoveMember(playerCtx, "user-other", "player", 1).allowed).toBe(false);
    expect(canDemoteOrRemoveMember(playerCtx, "user-player", "player", 1).allowed).toBe(true);
  });
});
