import { describe, expect, it } from "vitest";
import {
  appendBlankSessionToStory,
  appendImportedSessionToStory,
  buildStoryFromAdventurePack,
  createBlankCustomStory,
  extractCampaignSessionSummary,
  normalizeStorySessions,
  parseSessionImportJson,
  parseStoredCampaignStory,
  switchStoryToSession,
  toggleStorySessionStatus,
} from "@/game/adventures/custom-story";
import { ADVENTURE_PACKS } from "@/game/adventures/packs";
import {
  resolveEncounterSessionNumber,
  stripEncounterSystemTags,
  writeEncounterSystemMeta,
} from "@/game/combat/duel-rules";

describe("v1.30.0 — Multi-Session / Episode Campaign", () => {
  it("auto-upgrades legacy single-session story into Session 1 with 0 data loss", () => {
    const legacy = createBlankCustomStory("Kisah Lama", "Desa Batu Kelabu");
    delete legacy.sessions;
    delete legacy.activeSessionNumber;

    const parsed = parseStoredCampaignStory(legacy);
    expect(parsed).not.toBeNull();
    expect(parsed?.activeSessionNumber).toBe(1);
    expect(parsed?.sessions).toHaveLength(1);
    expect(parsed?.sessions?.[0]?.sessionNumber).toBe(1);
    expect(parsed?.sessions?.[0]?.scenes[0]?.id).toBe(legacy.scenes[0]?.id);
    expect(parsed?.sessions?.[0]?.status).toBe("active");
  });

  it("appends blank Session 2, preserves Session 1 & campaign shop, and switches cleanly", () => {
    const s1 = normalizeStorySessions(
      buildStoryFromAdventurePack(ADVENTURE_PACKS[0]!),
    );
    const s1SceneCount = s1.scenes.length;
    const s1ShopId = s1.shop.id;

    // Mark Session 1 completed, then add blank Session 2
    const archived = toggleStorySessionStatus(s1, 1, "completed");
    const withS2 = appendBlankSessionToStory(archived, {
      title: "Sesi 2: Misteri Menara Utara",
      subtitle: "Party menelusuri reruntuhan menara baru.",
    });

    expect(withS2.activeSessionNumber).toBe(2);
    expect(withS2.sessions).toHaveLength(2);
    expect(withS2.sessions?.[0]?.status).toBe("completed");
    expect(withS2.sessions?.[0]?.scenes).toHaveLength(s1SceneCount);
    expect(withS2.title.id).toBe("Sesi 2: Misteri Menara Utara");
    expect(withS2.scenes).toHaveLength(1);
    expect(withS2.shop.id).toBe(s1ShopId);

    // Switch back to Session 1 and verify all original scenes return untouched
    const backToS1 = switchStoryToSession(withS2, 1);
    expect(backToS1.activeSessionNumber).toBe(1);
    expect(backToS1.scenes).toHaveLength(s1SceneCount);

    // Summary helper used by Combat Tracker reflects active session & both episodes
    const summary = extractCampaignSessionSummary(withS2);
    expect(summary.activeSessionNumber).toBe(2);
    expect(summary.sessions.map((s) => [s.sessionNumber, s.status])).toEqual([
      [1, "completed"],
      [2, "active"],
    ]);
  });

  it("imports JSON template or Adventure Pack as Session 2 without colliding with Session 1 IDs", () => {
    const s1 = normalizeStorySessions(
      buildStoryFromAdventurePack(ADVENTURE_PACKS[0]!),
    );
    const pack2 = buildStoryFromAdventurePack(ADVENTURE_PACKS[1]!);

    const exportJson = JSON.stringify({
      format: "codex-arcana-campaign-v1",
      campaign: { name: "Episode Tanjung Kabut" },
      story: pack2,
    });
    const parsedJson = parseSessionImportJson(exportJson);
    expect(parsedJson.ok).toBe(true);
    if (!parsedJson.ok) return;

    const merged = appendImportedSessionToStory(s1, {
      sourceStory: parsedJson.story,
      titleOverride: "Sesi 2 · Tanjung Kabut",
    });

    expect(merged.activeSessionNumber).toBe(2);
    expect(merged.sessions).toHaveLength(2);
    expect(merged.title.id).toBe("Sesi 2 · Tanjung Kabut");
    expect(merged.scenes.length).toBe(pack2.scenes.length);
    // Namespaced scene IDs prevent collision with Session 1
    expect(merged.scenes[0]?.id.startsWith("s2-")).toBe(true);
    expect(merged.sessions?.[0]?.scenes.length).toBe(s1.scenes.length);
  });

  it("resolves encounter session_number from column or [SES:N] fallback and strips system tag", () => {
    expect(resolveEncounterSessionNumber({ session_number: 3, description: null })).toBe(3);
    expect(resolveEncounterSessionNumber({ description: null })).toBe(1);

    const fallbackDesc = writeEncounterSystemMeta("Goblin ambush", {
      sessionNumberFallback: 2,
    });
    expect(fallbackDesc).toContain("[SES:2]");
    expect(
      resolveEncounterSessionNumber({ description: fallbackDesc }),
    ).toBe(2);
    expect(stripEncounterSystemTags(fallbackDesc)).toBe("Goblin ambush");
  });
});
