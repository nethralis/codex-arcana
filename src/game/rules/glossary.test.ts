import { describe, expect, it } from "vitest";
import { getConditionSummary, getGlossaryEntry } from "./glossary";
import {
  getCampaignBroadcastTopic,
  resolveBroadcastEventName,
} from "@/lib/realtime/campaign-broadcast";

describe("BG3-Style D&D Glossary & Condition Summaries", () => {
  it("documents core stats including Death Saves (10-20 / 3x / Nat 20)", () => {
    const ds = getGlossaryEntry("death_saves");
    expect(ds).not.toBeNull();
    expect(ds?.summary.id).toContain("10–20");
    expect(ds?.summary.id).toContain("3×");
    expect(ds?.rule?.id).toContain("Natural 20");

    expect(getGlossaryEntry("ac")).not.toBeNull();
    expect(getGlossaryEntry("cantrip")).not.toBeNull();
    expect(getGlossaryEntry("spell_slot")).not.toBeNull();
    expect(getGlossaryEntry("spell_save_dc")).not.toBeNull();
    expect(getGlossaryEntry("subclass")).not.toBeNull();
  });

  it("provides concise condition summaries for combat pop-ups", () => {
    expect(getConditionSummary("Poisoned", "id")).toContain("Disadvantage");
    expect(getConditionSummary("Prone", "id")).toContain("telungkup");
    expect(getConditionSummary("Frightened", "en")).toContain("Disadvantage");
    expect(getConditionSummary("UnknownCurse", "id")).toContain("UnknownCurse");
  });
});

describe("Broadcast-Only Realtime Contract", () => {
  it("uses single codex-broadcast:{campaignId} channel topic and canonical event names", () => {
    expect(getCampaignBroadcastTopic("camp-123")).toBe("codex-broadcast:camp-123");
    expect(resolveBroadcastEventName("combat", "hp_updated")).toBe("combat:patch");
    expect(resolveBroadcastEventName("handout", "presented")).toBe("handout:present");
    expect(resolveBroadcastEventName("handout", "dismissed")).toBe("handout:dismiss");
    expect(resolveBroadcastEventName("shop", "toggled")).toBe("shop:toggle");
    expect(resolveBroadcastEventName("skill_check", "created")).toBe("skill-check:created");
    expect(resolveBroadcastEventName("skill_check", "resolved")).toBe("skill-check:resolved");
    expect(resolveBroadcastEventName("rest", "long")).toBe("party:rest");
    expect(resolveBroadcastEventName("character", "item_granted")).toBe("item:granted");
  });
});
