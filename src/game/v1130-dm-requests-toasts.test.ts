import { describe, expect, it } from "vitest";
import {
  evaluateDmRequestRangeBadge,
  inspectWeaponForDmRequest,
} from "@/game/rules/grid-units";

describe("v1.13.0 — DM Request Weapon Inspection & 16×9 Grid Distance Badges", () => {
  it("inspectWeaponForDmRequest provides detailed damage, range (sq & ft), and properties for Handaxe & Light Crossbow", () => {
    const handaxe = inspectWeaponForDmRequest({ weaponName: "Handaxe" });
    expect(handaxe.damageDice).toBe("1d6");
    expect(handaxe.damageType).toBe("slashing");
    expect(handaxe.rangeSummary).toContain("Melee 1 sq");
    expect(handaxe.rangeSummary).toContain("Thrown 2/6 sq");
    expect(handaxe.isThrown).toBe(true);

    const crossbow = inspectWeaponForDmRequest({
      weaponName: "Light Crossbow",
      damageDice: "1d8+3",
    });
    expect(crossbow.damageDice).toBe("1d8+3");
    expect(crossbow.rangeSummary).toContain("8/32 sq");
    expect(crossbow.rangeSummary).toContain("80/320 ft");
    expect(crossbow.normalSq).toBe(8);
  });

  it("evaluateDmRequestRangeBadge returns green / yellow / red statuses accurately", () => {
    const handaxe = inspectWeaponForDmRequest({ weaponName: "Handaxe" });
    expect(evaluateDmRequestRangeBadge(1, handaxe)).toEqual({
      status: "in_range",
      label: "🟢 Masuk Jangkauan (1 sq)",
    });
    expect(evaluateDmRequestRangeBadge(2, handaxe).status).toBe("long_range");
    expect(evaluateDmRequestRangeBadge(4, handaxe)).toEqual({
      status: "long_range",
      label: "🟡 Thrown / Jarak Jauh (Dis) (4 sq)",
    });
    expect(evaluateDmRequestRangeBadge(8, handaxe).status).toBe("out_of_range");
    expect(evaluateDmRequestRangeBadge(8, handaxe).label).toContain("🔴 Di Luar Jangkauan");

    const crossbow = inspectWeaponForDmRequest({ weaponName: "Light Crossbow" });
    expect(evaluateDmRequestRangeBadge(6, crossbow).status).toBe("in_range");
    expect(evaluateDmRequestRangeBadge(12, crossbow).status).toBe("long_range");
    expect(evaluateDmRequestRangeBadge(12, crossbow).label).toContain("Jarak Jauh (Dis)");
  });
});
