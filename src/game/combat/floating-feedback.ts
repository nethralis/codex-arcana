export type FloatingFeedbackTone =
  | "damage"
  | "crit"
  | "miss"
  | "heal"
  | "revive"
  | "downed"
  | "condition_purple"
  | "condition_yellow"
  | "condition_orange";

export type TokenShakeIntensity = "none" | "normal" | "heavy";

export type TokenFlashTone =
  | "none"
  | "red"
  | "green"
  | "gold"
  | "purple"
  | "yellow"
  | "orange";

export interface FloatingCombatFeedbackSpec {
  text: string;
  tone: FloatingFeedbackTone;
  dramatic: boolean;
  durationMs: number;
  shake: TokenShakeIntensity;
  flash: TokenFlashTone;
}

const PURPLE_CONDITIONS = new Set(["poisoned"]);
const YELLOW_CONDITIONS = new Set([
  "stunned",
  "paralyzed",
  "incapacitated",
  "blinded",
  "deafened",
  "petrified",
]);
const ORANGE_CONDITIONS = new Set([
  "frightened",
  "restrained",
  "grappled",
  "prone",
  "charmed",
  "exhaustion",
]);

/**
 * Classifies a newly-applied negative D&D condition into floating text + shake + color flash.
 * Benign turn actions (`Dashing`, `Dodging`, `Disengaging`, `Helped`, `Stabilized`) return null.
 */
export function classifyConditionVfx(
  conditionName: string,
): FloatingCombatFeedbackSpec | null {
  const raw = conditionName.trim();
  if (!raw) return null;
  const key = raw.toLowerCase();

  if (PURPLE_CONDITIONS.has(key)) {
    return {
      text: `☠️ ${raw.toUpperCase()}`,
      tone: "condition_purple",
      dramatic: false,
      durationMs: 1150,
      shake: "normal",
      flash: "purple",
    };
  }
  if (YELLOW_CONDITIONS.has(key)) {
    return {
      text: `⚡ ${raw.toUpperCase()}`,
      tone: "condition_yellow",
      dramatic: false,
      durationMs: 1150,
      shake: "normal",
      flash: "yellow",
    };
  }
  if (ORANGE_CONDITIONS.has(key)) {
    return {
      text: `⛓️ ${raw.toUpperCase()}`,
      tone: "condition_orange",
      dramatic: false,
      durationMs: 1150,
      shake: "normal",
      flash: "orange",
    };
  }
  return null;
}

export type FloatingCombatEventInput =
  | {
      kind: "attack";
      isHit: boolean;
      isCrit: boolean;
      damageTotal: number;
      prevHp?: number | null;
      targetHpAfter?: number | null;
      appliedCondition?: string | null;
    }
  | {
      kind: "hp_change";
      prevHp: number;
      nextHp: number;
    }
  | {
      kind: "condition";
      condition: string;
    };

/**
 * Pure classifier that turns a combat outcome into lightweight, GPU-only
 * Floating Combat Text & Token Shake/Flash specs (0% server load).
 */
export function classifyFloatingCombatFeedback(
  event: FloatingCombatEventInput,
): FloatingCombatFeedbackSpec[] {
  if (event.kind === "condition") {
    const condFx = classifyConditionVfx(event.condition);
    return condFx ? [condFx] : [];
  }

  if (event.kind === "attack") {
    if (!event.isHit) {
      return [
        {
          text: "MISS",
          tone: "miss",
          dramatic: false,
          durationMs: 1050,
          shake: "none",
          flash: "none",
        },
      ];
    }

    const specs: FloatingCombatFeedbackSpec[] = [];
    const dmg = Math.max(0, Math.round(event.damageTotal));
    if (event.isCrit) {
      specs.push({
        text: `💥 CRIT -${dmg}!`,
        tone: "crit",
        dramatic: true,
        durationMs: 1500,
        shake: "heavy",
        flash: "red",
      });
    } else {
      specs.push({
        text: `-${dmg}`,
        tone: "damage",
        dramatic: false,
        durationMs: 1100,
        shake: "normal",
        flash: "red",
      });
    }

    if (
      typeof event.targetHpAfter === "number" &&
      event.targetHpAfter <= 0 &&
      (event.prevHp === undefined || event.prevHp === null || event.prevHp > 0)
    ) {
      specs.push({
        text: "💀 TUMBANG!",
        tone: "downed",
        dramatic: true,
        durationMs: 1500,
        shake: "heavy",
        flash: "red",
      });
    }

    if (event.appliedCondition) {
      const condFx = classifyConditionVfx(event.appliedCondition);
      if (condFx) specs.push(condFx);
    }

    return specs;
  }

  // kind === "hp_change"
  const delta = Math.round(event.nextHp - event.prevHp);
  if (delta === 0) return [];

  if (delta > 0) {
    if (event.prevHp <= 0 && event.nextHp > 0) {
      return [
        {
          text: `✨ BANGUN! +${delta} HP`,
          tone: "revive",
          dramatic: false,
          durationMs: 1200,
          shake: "none",
          flash: "gold",
        },
      ];
    }
    return [
      {
        text: `+${delta} HP`,
        tone: "heal",
        dramatic: false,
        durationMs: 1100,
        shake: "none",
        flash: "green",
      },
    ];
  }

  const dmg = Math.abs(delta);
  const specs: FloatingCombatFeedbackSpec[] = [
    {
      text: `-${dmg}`,
      tone: "damage",
      dramatic: false,
      durationMs: 1100,
      shake: "normal",
      flash: "red",
    },
  ];
  if (event.prevHp > 0 && event.nextHp <= 0) {
    specs.push({
      text: "💀 TUMBANG!",
      tone: "downed",
      dramatic: true,
      durationMs: 1500,
      shake: "heavy",
      flash: "red",
    });
  }
  return specs;
}

/**
 * Maps Floating Combat VFX specs to phone Haptic Vibration patterns:
 * - Crit / K.O. (dramatic or heavy shake): `[100, 40, 140]`
 * - Normal Hit / Damage: `60`
 * - Heal / Revive / Condition: `35`
 * - Miss / none: `null`
 */
export function resolveCombatHapticPattern(
  specs: readonly FloatingCombatFeedbackSpec[],
): number | number[] | null {
  if (!specs || specs.length === 0) return null;

  const hasDramatic = specs.some(
    (s) =>
      s.dramatic ||
      s.shake === "heavy" ||
      s.tone === "crit" ||
      s.tone === "downed",
  );
  if (hasDramatic) return [100, 40, 140];

  const hasHit = specs.some((s) => s.tone === "damage");
  if (hasHit) return 60;

  const hasHealOrCondition = specs.some(
    (s) =>
      s.tone === "heal" ||
      s.tone === "revive" ||
      s.tone === "condition_purple" ||
      s.tone === "condition_yellow" ||
      s.tone === "condition_orange",
  );
  if (hasHealOrCondition) return 35;

  return null;
}

/** Safe wrapper around `navigator.vibrate?.(...)` — silently no-ops on iOS Safari / desktop. */
export function triggerCombatHaptic(
  specs: readonly FloatingCombatFeedbackSpec[],
): void {
  const pattern = resolveCombatHapticPattern(specs);
  if (pattern === null) return;
  try {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate === "function"
    ) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Unsupported or blocked before user gesture — safe no-op
  }
}
