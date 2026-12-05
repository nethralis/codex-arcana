import { describe, expect, it } from "vitest";
import {
  countCharacterAmmunition,
  EDIT_COMBATANT_CONDITIONS,
  getRequiredAmmunitionForWeapon,
  matchesAmmunitionItemName,
} from "@/game/combat/official-rules";

describe("v1.11.0 — Full Combatant Status Editor & Ranged Weapon Ammunition", () => {
  it("EDIT_COMBATANT_CONDITIONS includes all 18 combat/official conditions", () => {
    const required = [
      "Stunned",
      "Poisoned",
      "Prone",
      "Blinded",
      "Frightened",
      "Restrained",
      "Paralyzed",
      "Grappled",
      "Incapacitated",
      "Invisible",
      "Charmed",
      "Deafened",
      "Exhaustion",
      "Stabilized",
      "Dashing",
      "Dodging",
      "Disengaging",
      "Helped",
    ];
    for (const cond of required) {
      expect(EDIT_COMBATANT_CONDITIONS).toContain(cond);
    }
  });

  it("getRequiredAmmunitionForWeapon maps Shortbow/Longbow -> Arrows and Crossbows -> Crossbow Bolts", () => {
    expect(getRequiredAmmunitionForWeapon("Shortbow")?.kind).toBe("arrows");
    expect(getRequiredAmmunitionForWeapon("Longbow +1")?.kind).toBe("arrows");
    expect(getRequiredAmmunitionForWeapon("Light Crossbow")?.kind).toBe("bolts");
    expect(getRequiredAmmunitionForWeapon("Heavy Crossbow")?.kind).toBe("bolts");
    expect(getRequiredAmmunitionForWeapon("Longsword")).toBeNull();
    expect(getRequiredAmmunitionForWeapon("Dagger")).toBeNull();
  });

  it("countCharacterAmmunition totals Arrows and Crossbow Bolts cleanly across inventory stacks", () => {
    const inventory = [
      { name: "Crossbow Bolts", quantity: 14 },
      { name: "Bolts (Cadangan)", quantity: 5 },
      { name: "Arrows", quantity: 20 },
      { name: "Potion of Healing", quantity: 2 },
    ];

    expect(matchesAmmunitionItemName("Crossbow Bolts", "bolts")).toBe(true);
    expect(matchesAmmunitionItemName("Arrows", "arrows")).toBe(true);
    expect(matchesAmmunitionItemName("Arrows", "bolts")).toBe(false);

    expect(countCharacterAmmunition(inventory, "bolts")).toBe(19);
    expect(countCharacterAmmunition(inventory, "arrows")).toBe(20);
    expect(countCharacterAmmunition([{ name: "Crossbow Bolts", quantity: 0 }], "bolts")).toBe(0);
  });
});
