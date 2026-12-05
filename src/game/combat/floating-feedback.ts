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
