import { describe, expect, it } from "vitest";
import {
  hasNewAppVersion,
  normalizeSystemAnnouncementPayload,
  SYSTEM_ANNOUNCEMENT_EVENT,
  SYSTEM_BROADCAST_TOPIC,
} from "@/lib/realtime/system-broadcast";

describe("v1.22.0 — System Update Detection & Global Announcements", () => {
  it("detects new deploy when semantic version changes", () => {
    expect(
      hasNewAppVersion(
        { version: "1.21.0.2", buildId: "sha-aaa" },
        { version: "1.22.0", buildId: "sha-aaa" },
      ),
    ).toBe(true);
  });

  it("detects new deploy when buildId changes even on same semantic version", () => {
    expect(
      hasNewAppVersion(
        { version: "1.22.0", buildId: "deploy-1001" },
        { version: "1.22.0", buildId: "deploy-1002" },
      ),
    ).toBe(true);
  });

  it("returns false when version and buildId are unchanged", () => {
    expect(
      hasNewAppVersion(
        { version: "1.22.0", buildId: "deploy-1001" },
        { version: "1.22.0", buildId: "deploy-1001" },
      ),
    ).toBe(false);
  });

  it("normalizes live Dev Studio announcement payloads safely", () => {
    expect(SYSTEM_BROADCAST_TOPIC).toBe("codex-global-system");
    expect(SYSTEM_ANNOUNCEMENT_EVENT).toBe("system_announcement");

    const parsed = normalizeSystemAnnouncementPayload({
      id: "ann-1",
      message: "  ⚠️ Codex Arcana akan update dalam 1 menit — simpan aksimu!  ",
      tone: "warning",
      createdAt: 1700000000000,
    });
    expect(parsed).toEqual({
      id: "ann-1",
      message: "⚠️ Codex Arcana akan update dalam 1 menit — simpan aksimu!",
      tone: "warning",
      clear: false,
      createdAt: 1700000000000,
    });

    const cleared = normalizeSystemAnnouncementPayload({
      id: "clear-1",
      clear: true,
    });
    expect(cleared?.clear).toBe(true);

    expect(normalizeSystemAnnouncementPayload({ message: "   " })).toBeNull();
    expect(normalizeSystemAnnouncementPayload(null)).toBeNull();
  });
});
