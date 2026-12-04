import { describe, expect, it } from "vitest";
import {
  createCampaignSchema,
  joinCampaignSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  rollDiceActionSchema,
} from "./schemas";

describe("validation schemas", () => {
  it("normalizes login email", () => {
    const parsed = loginSchema.parse({ email: "  DM@Example.COM ", password: "password123" });
    expect(parsed.email).toBe("dm@example.com");
  });

  it("rejects mismatched registration passwords", () => {
    const res = registerSchema.safeParse({
      displayName: "Elminster",
      email: "sage@shadowdale.realm",
      password: "longpassword1",
      confirmPassword: "longpassword2",
      preferredRulesetId: "dnd5e-2024",
    });
    expect(res.success).toBe(false);
  });

  it("cleans and validates 8-character campaign invite codes", () => {
    const ok = joinCampaignSchema.safeParse({ inviteCode: "abcd-2345" });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.inviteCode).toBe("ABCD2345");

    // 0, 1, I, O are excluded from invite codes to avoid ambiguity
    expect(joinCampaignSchema.safeParse({ inviteCode: "ABCD10IO" }).success).toBe(false);
  });

  it("validates campaign creation inputs", () => {
    expect(
      createCampaignSchema.safeParse({
        name: "Curse of the Obsidian Spire",
        setting: "Greyhawk",
        rulesetId: "dnd5e-2024",
        difficulty: "hard",
      }).success,
    ).toBe(true);
  });

  it("validates profile handles", () => {
    expect(
      profileUpdateSchema.safeParse({
        displayName: "Mordenkainen",
        username: "archmage_8",
        bio: "Keeper of the Balance.",
        preferredRulesetId: "dnd5e-2024",
      }).success,
    ).toBe(true);
    expect(
      profileUpdateSchema.safeParse({
        displayName: "Mordenkainen",
        username: "Invalid Handle!",
        bio: "",
        preferredRulesetId: "dnd5e-2024",
      }).success,
    ).toBe(false);
  });

  it("validates dice roll payloads with the dice parser", () => {
    expect(
      rollDiceActionSchema.safeParse({
        expression: "2d20kh1+5",
        mode: "normal",
        visibility: "public",
      }).success,
    ).toBe(true);

    expect(
      rollDiceActionSchema.safeParse({
        expression: "not-a-roll",
        mode: "normal",
        visibility: "private",
      }).success,
    ).toBe(false);
  });
});
