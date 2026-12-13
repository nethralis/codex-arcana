import { describe, expect, it } from "vitest";
import {
  DM_DAMAGE_APPROVAL_OVERRIDE_MS,
  evaluateDmDamageApprovalLock,
  type PendingDamageRoll,
} from "./combat/duel-rules";
import { useCombatAttackApprovalStore } from "@/stores/combat-attack-approval-store";
import {
  ISOLATED_NOTIFICATION_SELECTOR,
  isIsolatedNotificationTarget,
} from "@/lib/ui/notification-isolation";

function makeSamplePending(overrides: Partial<PendingDamageRoll> = {}): PendingDamageRoll {
  return {
    pendingId: "dmg-test-1",
    campaignId: "camp-1",
    encounterId: "enc-1",
    requesterUserId: "user-1",
    attackerId: "comb-1",
    attackerCharId: "char-1",
    attackerName: "Yolan",
    targetId: "mob-1",
    targetName: "Goblin",
    sourceKind: "weapon",
    sourceName: "Longbow",
    hitNaturalD20: 16,
    hitBonus: 5,
    hitTotal: 21,
    targetAc: 15,
    isCrit: false,
    recommendedDamageDice: "1d8+3",
    damageType: "piercing",
    bonusTags: [],
    bonusDamageParts: [],
    approved: false,
    approvedDamageDice: "1d8+3",
    damageMultiplier: 1,
    isMelee: false,
    isReaction: false,
    createdAt: 1_000_000,
    attackResultDismissed: false,
    exp: 1_300_000,
    ...overrides,
  };
}

describe("v1.33.0 — DM Damage Lock + 15s Override & Notification Isolation", () => {
  it("locks DM damage approval until player dismisses Attack Roll, with 15s safety override", () => {
    const req = makeSamplePending({ createdAt: 1_000_000, attackResultDismissed: false });

    // Right after HIT -> locked, cannot override yet (15s remaining)
    const atStart = evaluateDmDamageApprovalLock(req, 1_000_000);
    expect(atStart.isLocked).toBe(true);
    expect(atStart.canOverride).toBe(false);
    expect(atStart.secondsUntilOverride).toBe(15);

    // After 10s -> still locked, 5s remaining
    const at10s = evaluateDmDamageApprovalLock(req, 1_010_000);
    expect(at10s.isLocked).toBe(true);
    expect(at10s.canOverride).toBe(false);
    expect(at10s.secondsUntilOverride).toBe(5);

    // After 15s -> still locked by default, but safety override button becomes available!
    const at15s = evaluateDmDamageApprovalLock(
      req,
      1_000_000 + DM_DAMAGE_APPROVAL_OVERRIDE_MS,
    );
    expect(at15s.isLocked).toBe(true);
    expect(at15s.canOverride).toBe(true);
    expect(at15s.secondsUntilOverride).toBe(0);

    // Once player dismisses Attack Roll modal -> immediately unlocked!
    const unlocked = evaluateDmDamageApprovalLock(
      { ...req, attackResultDismissed: true },
      1_001_000,
    );
    expect(unlocked.isLocked).toBe(false);
    expect(unlocked.canOverride).toBe(false);
    expect(unlocked.secondsUntilOverride).toBe(0);
  });

  it("unlocks pending damage approval in store immediately when markPendingDamageAttackDismissed fires", () => {
    const store = useCombatAttackApprovalStore.getState();
    store.clearEncounterRequests("enc-1");
    store.addPendingDamageApproval(makeSamplePending({ pendingId: "dmg-live-99" }));

    const before = useCombatAttackApprovalStore
      .getState()
      .pendingDamageApprovals.find((d) => d.pendingId === "dmg-live-99");
    expect(before?.attackResultDismissed).toBe(false);

    useCombatAttackApprovalStore
      .getState()
      .markPendingDamageAttackDismissed("dmg-live-99");

    const after = useCombatAttackApprovalStore
      .getState()
      .pendingDamageApprovals.find((d) => d.pendingId === "dmg-live-99");
    expect(after?.attackResultDismissed).toBe(true);
  });

  it("identifies isolated notification/toast targets without catching ordinary elements", () => {
    const fakeToastEl = {
      closest: (sel: string) =>
        sel === ISOLATED_NOTIFICATION_SELECTOR ? {} : null,
    } as unknown as EventTarget;
    const fakePlainEl = {
      closest: () => null,
    } as unknown as EventTarget;

    expect(isIsolatedNotificationTarget(fakeToastEl)).toBe(true);
    expect(isIsolatedNotificationTarget(fakePlainEl)).toBe(false);
    expect(isIsolatedNotificationTarget(null)).toBe(false);
  });
});
