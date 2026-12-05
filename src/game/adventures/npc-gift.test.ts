import { describe, expect, it } from "vitest";
import { buildNpcGiftPresets, formatNpcGiftPopupMessage } from "./npc-gift";

describe("NPC Item Gift helpers", () => {
  it("extracts contextual presets from scene inline items & trigger text", () => {
    const presets = buildNpcGiftPresets(
      {
        id: "trig-garan",
        phrase: { id: "Penjaga Gerbang Garan", en: "Gatekeeper Garan" },
        category: "npc",
        contextHint: { id: "Penjaga desa", en: "Village guard" },
        actions: [
          {
            id: "act-1",
            label: { id: "Minta bantuan", en: "Ask for help" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion", en: "Persuasion" },
            dc: 12,
            onSuccess: {
              id: "Garan menyerahkan Obor Minyak dan Kunci Gudang tua.",
              en: "Garan hands over an Oil Torch and the old Warehouse Key.",
            },
            onFailure: { id: "Garan ragu.", en: "Garan hesitates." },
          },
        ],
      },
      [
        {
          id: "inline-1",
          name: { id: "Lencana Perak", en: "Silver Badge" },
          visibleDescription: { id: "Lencana penjaga", en: "Guard badge" },
          rarity: "uncommon",
        },
      ],
      "id",
    );

    const names = presets.map((p) => p.name);
    expect(names).toContain("Lencana Perak");
    expect(names).toContain("Obor Minyak");
    expect(names).toContain("Kunci Gudang");
    expect(names).toContain("Potion of Healing");
  });

  it("formats live player gift popup message clearly in Bahasa Indonesia", () => {
    expect(
      formatNpcGiftPopupMessage({
        quantity: 1,
        itemName: "Obor Minyak",
        giverName: "Penjaga Gerbang Garan",
      }),
    ).toBe(
      "Kamu menerima 1× Obor Minyak dari Penjaga Gerbang Garan — masuk ke Inventory!",
    );
  });
});
