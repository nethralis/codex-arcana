import { describe, expect, it } from "vitest";
import { runValidatedDmTool } from "./tools";

describe("tool-gated DM assistant", () => {
  it("routes dice requests to deterministic CSPRNG roller", () => {
    const res = runValidatedDmTool("roll 2d6+3", 42);
    expect(res.tool).toBe("roll_dice");
    if (res.tool === "roll_dice") {
      expect(res.payload.total).toBeGreaterThanOrEqual(5);
      expect(res.payload.total).toBeLessThanOrEqual(15);
    }
  });

  it("calculates balanced SRD encounter budgets deterministically", () => {
    const res = runValidatedDmTool("Build a hard encounter for 4 players level 5", 10);
    expect(res.tool).toBe("encounter_builder");
    if (res.tool === "encounter_builder") {
      expect(res.payload.partySize).toBe(4);
      expect(res.payload.partyLevel).toBe(5);
      expect(res.payload.totalXp).toBeGreaterThan(0);
      expect(res.payload.suggestedMonsters.length).toBeGreaterThan(0);
    }
  });

  it("drafts structured quests with objectives", () => {
    const res = runValidatedDmTool("Generate a new quest hook", 1);
    expect(res.tool).toBe("draft_quest");
    if (res.tool === "draft_quest") {
      expect(res.payload.title.length).toBeGreaterThan(3);
      expect(res.payload.objectives.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("drafts NPCs with isolated DM secrets", () => {
    const res = runValidatedDmTool("Create a mysterious tavern NPC", 2);
    expect(res.tool).toBe("draft_npc");
    if (res.tool === "draft_npc") {
      expect(res.payload.name).toContain(" ");
      expect(res.payload.dmSecrets.length).toBeGreaterThan(5);
    }
  });

  it("returns verified SRD rules lookups", () => {
    const res = runValidatedDmTool("How does concentration work?", 0);
    expect(res.tool).toBe("rules_lookup");
    if (res.tool === "rules_lookup") {
      expect(res.payload.ruleText).toContain("DC = max(10");
    }
  });
});
