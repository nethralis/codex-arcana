"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CircleDot,
  Crosshair,
  Dices,
  Flame,
  FlaskConical,
  Handshake,
  Heart,
  Lock,
  Pencil,
  Ruler,
  Send,
  Settings,
  Shield,
  Skull,
  Sparkles,
  Star,
  Sword,
  Swords,
  Target,
  X,
  Zap,
} from "lucide-react";
import { RpgIcon } from "@/components/ui/rpg-icon";
import type { EncounterCombatantRow } from "@/types/database";
import type { PartyCombatCharacter } from "@/lib/data/combat-data";
import type { CombatConditionOrigin } from "@/game/combat/condition-meta";
import type { ClassCombatFeatureId } from "@/game/character/class-profiles";
import {
  evaluateCombatAttackEffects,
  type AttackEffectHintTone,
} from "@/game/combat/attack-effect-hints";
import {
  formatClassFeatureQuotaBadge,
  getActiveCombatClassFeatures,
  getDefaultWeaponProficienciesForClass,
  isWeaponProficientForClass,
} from "@/game/character/class-profiles";
import { getRangerFavoredEnemyFreeCasts } from "@/game/character/class-progression";
import {
  readClassFeatureUses,
  readFavoredEnemyUsed,
} from "@/game/combat/spell-duration";
import { formatEnemyHealthForPlayer } from "@/game/combat/engine";
import {
  classifyCombatSpell,
  evaluateSpellCastEligibility,
  formatSpellQuickSummary,
} from "@/game/combat/spell-mechanics";
import {
  getSpellRangeSquares,
  getWeaponRangeSquares,
} from "@/game/rules/grid-units";
import type { MonsterCombatWeaponOption } from "@/game/items/srd-equipment-catalog";
import type { MonsterSpellEntry } from "@/game/combat/monster-spells";
import { CombatConditionBadge } from "@/components/combat/combat-condition-badge";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { SpellDetailTooltip } from "@/components/spells/spell-detail-tooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type TargetPopupRole = "enemy" | "ally" | "self" | "dm_monster_vs_pc";

interface BattleMapTargetPopupProps {
  open: boolean;
  expanded: boolean;
  role: TargetPopupRole;
  actor: EncounterCombatantRow;
  actorPc: PartyCombatCharacter | null;
  target: EncounterCombatantRow;
  distanceSq: number;
  isDm: boolean;
  isPending: boolean;
  /** True when player is waiting for their turn OR 30s timer hit 0 */
  isReadOnly: boolean;
  lockReasonLabel: string;
  requireDmApproval: boolean;
  conditionOrigins?: Record<string, CombatConditionOrigin>;
  /** Initial step when opened (e.g. "menu" for enemy tap, "self" for ⭐ button) */
  initialStep?: "menu" | "weapons" | "spells";
  /** SRD weapons resolved for the active monster when `role === "dm_monster_vs_pc"` */
  monsterWeapons?: MonsterCombatWeaponOption[];
  /** Free all-level spells assigned to the active monster/boss (0 Spell Slot limit!) */
  monsterSpells?: MonsterSpellEntry[];
  onClose: () => void;
  onAttackWeapon?: (opts: {
    attacker: EncounterCombatantRow;
    target: EncounterCombatantRow;
    inventoryItemId: string | null;
    weaponName: string;
  }) => void;
  onDmMonsterWeaponAttack?: (opts: {
    attacker: EncounterCombatantRow;
    target: EncounterCombatantRow;
    weapon: MonsterCombatWeaponOption;
    mode?: "normal" | "advantage" | "disadvantage";
  }) => void;
  onDmMonsterCastSpell?: (opts: {
    caster: EncounterCombatantRow;
    target: EncounterCombatantRow;
    spell: MonsterSpellEntry;
  }) => void;
  onDmOpenCustomAttack?: (attacker: EncounterCombatantRow, targetId: string) => void;
  onDmEditCombatant?: (comb: EncounterCombatantRow) => void;
  onCastSpell?: (opts: {
    caster: EncounterCombatantRow;
    spellId: string;
    targetId: string;
  }) => void;
  onUseConsumable?: (
    giver: EncounterCombatantRow,
    inventoryItemId: string,
    targetCombatantId: string,
  ) => void;
  onActivateClassFeature?: (
    comb: EncounterCombatantRow,
    featureId: ClassCombatFeatureId,
  ) => void;
}

const CLASS_FEATURE_GLOSSARY_KEY: Record<string, string> = {
  fighter_second_wind: "second_wind",
  fighter_action_surge: "action_surge",
  barbarian_rage: "rage",
  barbarian_reckless_attack: "reckless_attack",
  rogue_cunning_dash: "cunning_action",
  rogue_cunning_disengage: "cunning_action",
  rogue_sneak_attack: "sneak_attack",
  monk_flurry_of_blows: "flurry_of_blows",
  monk_patient_defense: "patient_defense",
  paladin_lay_on_hands: "lay_on_hands",
  paladin_divine_smite: "divine_smite",
  bard_inspiration: "bardic_inspiration",
  wizard_arcane_recovery: "arcane_recovery",
  cleric_channel_divinity: "channel_divinity",
  druid_wild_shape: "wild_shape",
  sorcerer_innate_sorcery: "sorcery_points",
  warlock_magical_cunning: "pact_magic",
  ranger_hunters_mark: "favored_enemy",
};

function renderActionEconomyBadge(
  economy: "action" | "bonus_action" | "reaction" | "free" | "other",
) {
  if (economy === "bonus_action") {
    return (
      <span className="inline-flex items-center gap-0.5 shrink-0 rounded border border-orange-400/50 bg-orange-500/15 px-1 py-0 text-[8.5px] font-bold text-orange-200">
        <Zap className="size-2.5 shrink-0" /> Bonus
      </span>
    );
  }
  if (economy === "reaction") {
    return (
      <span className="inline-flex items-center gap-0.5 shrink-0 rounded border border-purple-400/50 bg-purple-500/15 px-1 py-0 text-[8.5px] font-bold text-purple-200">
        <Shield className="size-2.5 shrink-0" /> Reaction
      </span>
    );
  }
  if (economy === "free") {
    return (
      <span className="inline-flex items-center gap-0.5 shrink-0 rounded border border-sky-400/50 bg-sky-500/15 px-1 py-0 text-[8.5px] font-bold text-sky-200">
        <Sparkles className="size-2.5 shrink-0" /> Gratis
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 shrink-0 rounded border border-emerald-400/50 bg-emerald-500/15 px-1 py-0 text-[8.5px] font-bold text-emerald-200">
      <CircleDot className="size-2.5 shrink-0" /> 1 Aksi
    </span>
  );
}

function getEffectHintPillClass(tone: AttackEffectHintTone): string {
  switch (tone) {
    case "advantage":
      return "border-emerald-400/55 bg-emerald-500/15 text-emerald-200";
    case "disadvantage":
      return "border-amber-400/60 bg-amber-500/15 text-amber-200";
    case "bonus":
      return "border-sky-400/55 bg-sky-500/15 text-sky-200";
    case "warning":
      return "border-crimson-soft/60 bg-crimson-rpg/20 text-red-200";
    default:
      return "border-gold/45 bg-gold/10 text-gold-bright";
  }
}

/**
 * Unified 2-Step Tap Target Pop-up for Battle Map.
 * - Enemy tap: Step 1 (info + ⚔️ Senjata | ✨ Spell) -> Step 2 scrollable list (in-range top, out-of-range dimmed below with exact sq info).
 * - Ally tap: Heal/Buff spells ONLY + 🧪 Berikan Potion (1 sq).
 * - Self tap (or ⭐): Class Features (with GlossaryTerm) + Self Buffs/Heals + 🧪 Minum Potion.
 * - DM Monster turn tap on PC: Monster SRD weapons (Longbow 6 sq, Shortsword 1 sq, etc.) + 1-tap attack!
 * - Smooth vertical scroll on Android & iOS Safari (`min-h-0 overflow-y-auto overscroll-contain touch-pan-y`, `-webkit-overflow-scrolling: touch`).
 */
export function BattleMapTargetPopup({
  open,
  expanded,
  role,
  actor,
  actorPc,
  target,
  distanceSq,
  isDm,
  isPending,
  isReadOnly,
  lockReasonLabel,
  requireDmApproval,
  conditionOrigins,
  initialStep = "menu",
  monsterWeapons = [],
  monsterSpells = [],
  onClose,
  onAttackWeapon,
  onDmMonsterWeaponAttack,
  onDmMonsterCastSpell,
  onDmOpenCustomAttack,
  onDmEditCombatant,
  onCastSpell,
  onUseConsumable,
  onActivateClassFeature,
}: BattleMapTargetPopupProps) {
  const [step, setStep] = useState<"menu" | "weapons" | "spells">(initialStep);
  const scopeKey = `${open ? "1" : "0"}:${actor.id}:${target.id}:${role}`;
  const [submittedScopeKey, setSubmittedScopeKey] = useState<string | null>(null);
  const submittingAction = submittedScopeKey === scopeKey;
  const openedAtRef = useRef<number>(0);
  const submitLockRef = useRef<boolean>(false);

  // Guard ~140ms after opening so the tap-release click from a token NEVER closes the backdrop immediately!
  useEffect(() => {
    if (open) {
      openedAtRef.current = Date.now();
      submitLockRef.current = false;
    }
  }, [open, actor.id, target.id, role]);

  function runSingleSubmit(fn: () => void) {
    if (submitLockRef.current || isPending) return;
    submitLockRef.current = true;
    setSubmittedScopeKey(scopeKey);
    fn();
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const dmAttackEffects =
    role === "dm_monster_vs_pc"
      ? evaluateCombatAttackEffects({
          attacker: actor,
          target,
          distanceSq,
        })
      : { hints: [], recommendedRollMode: "normal" as const };
  const [dmRollModeOverride, setDmRollModeOverride] = useState<
    "normal" | "advantage" | "disadvantage" | null
  >(null);
  const effectiveDmRollMode =
    dmRollModeOverride ?? dmAttackEffects.recommendedRollMode;

  if (!open) return null;

  const targetHpPct = Math.max(
    0,
    Math.min(100, Math.round((target.hp_current / Math.max(1, target.hp_max)) * 100)),
  );
  const enemyHealth = formatEnemyHealthForPlayer(target.hp_current, target.hp_max);
  const targetIsDead = target.hp_current <= 0;

  // Compute Ranger Favored Enemy free Hunter's Mark remaining casts
  const feQuota = getRangerFavoredEnemyFreeCasts(
    actorPc?.class_slug,
    actorPc?.level ?? 1,
  );
  const feUsed = readFavoredEnemyUsed(actor.notes);
  const feRemaining = Math.max(0, feQuota - feUsed);

  // Build Player Weapon entries (in-range sorted first, out-of-range dimmed below!)
  const classProfs = getDefaultWeaponProficienciesForClass(actorPc?.class_slug);
  const weaponRows = (() => {
    if (!actorPc) return [];
    const list = actorPc.weapons.map((w) => {
      const rangeSpec = getWeaponRangeSquares(w.name, w.ranged);
      const inRange = distanceSq <= rangeSpec.maxSq;
      const isProficient = isWeaponProficientForClass(
        { name: w.name, category: "weapon" },
        classProfs,
        actorPc.class_slug,
      );
      return {
        id: w.id,
        name: w.name,
        damageDice: w.damageDice,
        isRanged: w.ranged,
        maxSq: rangeSpec.maxSq,
        inRange,
        isProficient,
      };
    });
    // Include Unarmed Strike fallback
    list.push({
      id: "",
      name: actorPc.unarmedAttack.weaponName || "Tangan Kosong",
      damageDice: actorPc.unarmedAttack.damageDice || "1d4",
      isRanged: false,
      maxSq: 1,
      inRange: distanceSq <= 1,
      isProficient: true,
    });
    return list.sort((a, b) => {
      if (a.inRange !== b.inRange) return a.inRange ? -1 : 1;
      if (a.isProficient !== b.isProficient) return a.isProficient ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  })();

  // Build filtered Spell rows depending on target role:
  // - enemy -> ONLY offensive / debuff spells (attack, save, targetKind === "enemy" like Hunter's Mark / Hex / Bane)
  // - ally  -> ONLY heal / ally buff spells
  // - self  -> ONLY heal / self / utility buff spells
  const spellRows = (() => {
    if (!actorPc) return [];
    const list = actorPc.spells
      .map((sp) => {
        const profile = classifyCombatSpell({
          name: sp.name,
          slug: sp.slug,
          level: sp.level,
          rangeText: sp.rangeText,
          description: sp.description,
          casterLevel: actorPc.level,
        });
        const isOffensiveOrDebuff =
          profile.category === "attack" ||
          profile.category === "save" ||
          profile.targetKind === "enemy";
        const isHealOrBuff =
          profile.category === "heal" ||
          (profile.category === "utility" && profile.targetKind !== "enemy");

        if (role === "enemy" && !isOffensiveOrDebuff) return null;
        if (role === "ally" && (!isHealOrBuff || profile.targetKind === "self")) {
          return null;
        }
        if (role === "self" && !isHealOrBuff) return null;

        const rangeSpec = getSpellRangeSquares(sp.rangeText);
        const maxSq =
          rangeSpec.maxSq === 0
            ? role === "self"
              ? 0
              : 1
            : rangeSpec.maxSq;
        const inRange = role === "self" ? true : distanceSq <= maxSq;
        const isHuntersMark = /hunter'?s\s*mark/i.test(sp.name);
        const isFreeFavoredEnemy = isHuntersMark && feRemaining > 0;
        const elig = evaluateSpellCastEligibility({
          castingTime: sp.castingTime,
          spellName: sp.name,
          spellLevel: sp.level,
          actionUsed: actor.action_used,
          bonusActionUsed: actor.bonus_action_used,
          reactionUsed: actor.reaction_used,
          spellSlots: actorPc.spellSlots,
          isDm,
          isFreeCast: isFreeFavoredEnemy,
        });
        const summary = formatSpellQuickSummary(sp, {
          casterLevel: actorPc.level,
          rangeSqLabel: maxSq === 0 ? "Self" : `${maxSq} sq`,
        });

        return {
          spell: sp,
          profile,
          summary,
          maxSq,
          inRange,
          elig,
          isFreeFavoredEnemy,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return list.sort((a, b) => {
      if (a.inRange !== b.inRange) return a.inRange ? -1 : 1;
      if (a.elig.allowed !== b.elig.allowed) return a.elig.allowed ? -1 : 1;
      return a.spell.level - b.spell.level || a.spell.name.localeCompare(b.spell.name);
    });
  })();

  const classFeatures =
    role === "self" && actorPc
      ? getActiveCombatClassFeatures(actorPc.class_slug, actorPc.level)
      : [];
  const consumables = actorPc?.consumables ?? [];
  const sortedMonsterWeapons = [...monsterWeapons].sort((a, b) => {
    const aIn = distanceSq <= a.rangeSq;
    const bIn = distanceSq <= b.rangeSq;
    if (aIn !== bIn) return aIn ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  // Build concise remaining Spell Slot entries for Self popup header (e.g. `Lv1 (2/2) · Lv2 (1/2)`)
  const selfSpellSlotSummary =
    role === "self" && actorPc
      ? Object.entries(actorPc.spellSlots ?? {})
          .map(([lvl, slot]) => {
            const max = slot?.max ?? 0;
            const used = slot?.used ?? 0;
            return {
              level: Number(lvl),
              current: Math.max(0, max - used),
              max,
            };
          })
          .filter((s) => Number.isFinite(s.level) && s.level > 0 && s.max > 0)
          .sort((a, b) => a.level - b.level)
      : [];

  const popupOverlay = (
    <div
      onClick={() => {
        if (Date.now() - openedAtRef.current < 140) return;
        onClose();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      className={cn(
        "battle-map-no-select select-none pointer-events-auto touch-manipulation z-[75] flex items-center justify-center bg-black/65 p-2.5",
        expanded ? "absolute inset-0" : "fixed inset-0",
      )}
    >
      <div
        role="dialog"
        aria-label={`Aksi target ${target.name}`}
        onClick={(e) => e.stopPropagation()}
        style={{ transform: "translateZ(0)" }}
        className={cn(
          "flex w-[310px] flex-col overflow-hidden rounded-xl border border-gold/65 bg-[#0d1017]/95 text-parchment shadow-[0_18px_50px_rgba(0,0,0,0.92)]",
          expanded
            ? "max-h-[86%] max-w-[88%]"
            : "max-h-[82dvh] max-w-[92vw]",
        )}
      >
        {/* Sticky Compact Header */}
        <div className="shrink-0 border-b border-border/70 bg-abyss/80 px-3 py-2 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex items-center gap-1.5">
              {role === "enemy" && step !== "menu" && (
                <button
                  type="button"
                  onClick={() => setStep("menu")}
                  aria-label="Kembali"
                  className="flex size-8 min-h-[32px] min-w-[32px] items-center justify-center rounded-md text-gold-bright hover:bg-gold/15 shrink-0 touch-manipulation"
                >
                  <ArrowLeft className="size-4" />
                </button>
              )}
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-gold-bright truncate">
                  {role === "self" ? (
                    <>
                      <Star className="size-3.5 shrink-0 text-gold" />
                      <span className="truncate">{actor.name} (Diri Sendiri)</span>
                    </>
                  ) : role === "ally" ? (
                    <>
                      <Handshake className="size-3.5 shrink-0 text-emerald-300" />
                      <span className="truncate">{target.name} (Sekutu)</span>
                    </>
                  ) : role === "dm_monster_vs_pc" ? (
                    <>
                      <Flame className="size-3.5 shrink-0 text-crimson-soft" />
                      <span className="truncate">
                        {actor.name} → {target.name}
                      </span>
                    </>
                  ) : (
                    <>
                      <Target className="size-3.5 shrink-0 text-crimson-soft" />
                      <span className="truncate">{target.name}</span>
                    </>
                  )}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1 font-mono text-[9.5px]">
                  <Badge
                    variant="outline"
                    className="border-gold/35 bg-obsidian px-1 py-0 text-[9px] text-gold"
                  >
                    <Shield className="mr-0.5 size-2.5" /> AC {target.armor_class}
                  </Badge>
                  {role !== "self" && (
                    <Badge
                      variant="outline"
                      className="inline-flex items-center gap-0.5 border-sky-400/40 bg-sky-500/10 px-1 py-0 text-[9px] text-sky-200"
                    >
                      <Ruler className="size-2.5 shrink-0" /> {distanceSq} sq
                    </Badge>
                  )}
                  {role === "enemy" ? (
                    <span className="text-amber-200 font-semibold">
                      {enemyHealth.label}
                    </span>
                  ) : (
                    <span className="text-emerald-300 font-semibold">
                      HP {target.hp_current}/{target.hp_max}
                      {target.hp_temp > 0 ? ` (+${target.hp_temp})` : ""}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label="Tutup pop-up target"
              className="relative z-20 flex size-8 min-h-[32px] min-w-[32px] items-center justify-center rounded-full pointer-events-auto cursor-pointer touch-manipulation text-ink-muted hover:bg-surface hover:text-parchment active:scale-95 shrink-0"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Slim HP Bar */}
          <div className="h-1.5 w-full overflow-hidden rounded-full border border-border bg-obsidian">
            <div
              className={cn(
                "h-full transition-all",
                role === "enemy"
                  ? targetHpPct > 50
                    ? "bg-amber-400"
                    : targetHpPct > 25
                      ? "bg-orange-500"
                      : "bg-crimson-rpg"
                  : targetHpPct > 35
                    ? "bg-emerald-400"
                    : "bg-crimson-soft",
              )}
              style={{ width: `${targetHpPct}%` }}
            />
          </div>

          {/* Remaining Spell Slot Badge in Self Pop-up Header */}
          {role === "self" && selfSpellSlotSummary.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              <span className="inline-flex flex-wrap items-center gap-1 rounded-full border border-sky-400/45 bg-sky-500/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200">
                <Sparkles className="size-3 shrink-0 text-sky-300" /> Slot:{" "}
                {selfSpellSlotSummary
                  .map((s) => `Lv${s.level} (${s.current}/${s.max})`)
                  .join(" · ")}
              </span>
            </div>
          )}

          {/* Clickable Status Conditions */}
          {(target.conditions ?? []).length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {(target.conditions ?? []).map((cond) => (
                <CombatConditionBadge
                  key={cond}
                  condition={cond}
                  combatantNotes={target.notes}
                  compact
                  origin={
                    conditionOrigins?.[
                      `${target.id}:${cond.trim().toLowerCase()}`
                    ]
                  }
                />
              ))}
            </div>
          )}

          {isReadOnly && (
            <p className="rounded border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-center text-[10px] font-semibold text-amber-200">
              {lockReasonLabel}
            </p>
          )}
        </div>

        {/* Smooth Scrollable Body (60fps GPU-accelerated Android + iOS Safari!) */}
        <div
          style={{
            WebkitOverflowScrolling: "touch",
            transform: "translateZ(0)",
          }}
          className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y p-2.5 pb-4 space-y-2"
        >
          {/* ═══ ENEMY STEP 1: Clean 2-Button Choice (⚔️ Senjata | ✨ Spell) ═══ */}
          {role === "enemy" && step === "menu" && (
            <div className="space-y-2">
              {targetIsDead ? (
                <p className="py-3 text-center text-xs text-ink-muted">
                  Musuh ini sudah tumbang (0 HP).
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStep("weapons")}
                      className="flex flex-col items-center justify-center gap-1 rounded-xl border border-gold/55 bg-gradient-to-b from-gold/20 to-abyss px-3 py-3 text-center transition-all hover:border-gold-bright hover:from-gold/30 active:scale-95"
                    >
                      <Swords className="size-5 text-gold-bright" />
                      <span className="font-display text-xs font-bold text-gold-bright">
                        Senjata
                      </span>
                      <span className="text-[9.5px] text-ink-secondary">
                        {weaponRows.filter((w) => w.inRange).length} masuk jarak
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStep("spells")}
                      className="flex flex-col items-center justify-center gap-1 rounded-xl border border-sky-400/55 bg-gradient-to-b from-sky-500/20 to-abyss px-3 py-3 text-center transition-all hover:border-sky-300 hover:from-sky-500/30 active:scale-95"
                    >
                      <Sparkles className="size-5 text-sky-300" />
                      <span className="font-display text-xs font-bold text-sky-200">
                        Spell
                      </span>
                      <span className="text-[9.5px] text-ink-secondary">
                        {spellRows.length > 0
                          ? `${spellRows.filter((s) => s.inRange).length} masuk jarak`
                          : "Tidak ada spell"}
                      </span>
                    </button>
                  </div>
                  <p className="text-center text-[10px] text-ink-muted">
                    Pilih kategori di atas untuk melihat daftar aksi &amp; cek jarak (sq).
                  </p>
                </>
              )}
            </div>
          )}

          {/* ═══ ENEMY STEP 2A: Scrollable Weapons List (In-Range Top, Dimmed Out-of-Range Below) ═══ */}
          {role === "enemy" && step === "weapons" && (
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gold-bright">
                <Swords className="size-3.5 shrink-0 text-gold" />
                Pilih Senjata (Jarak target: {distanceSq} sq)
              </p>
              {weaponRows.map((w) => {
                const blockedByAction = !isDm && actor.action_used;
                const canFire =
                  w.inRange && !isReadOnly && !blockedByAction && !targetIsDead;
                return (
                  <div
                    key={w.id || "unarmed"}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors",
                      w.inRange
                        ? "border-gold/45 bg-abyss/90"
                        : "border-border/50 bg-abyss/40 opacity-55",
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="inline-flex items-center gap-1 text-[11px] font-bold text-parchment truncate">
                        {w.isRanged ? (
                          <Crosshair className="size-3.5 shrink-0 text-sky-300" />
                        ) : (
                          <Sword className="size-3.5 shrink-0 text-gold" />
                        )}
                        <span className="truncate">{w.name}</span>
                        {!w.isProficient && (
                          <AlertTriangle className="size-3 shrink-0 text-amber-300" />
                        )}
                      </p>
                      <p className="font-mono text-[9.5px] text-ink-secondary">
                        {w.damageDice} · {w.maxSq} sq
                      </p>
                      {!w.inRange && (
                        <p className="text-[9.5px] font-semibold text-crimson-soft">
                          Kurang {Math.max(1, distanceSq - w.maxSq)} sq
                        </p>
                      )}
                    </div>
                    {w.inRange ? (
                      <Button
                        type="button"
                        size="xs"
                        disabled={isPending || submittingAction || !canFire}
                        onClick={() =>
                          runSingleSubmit(() => {
                            onClose();
                            onAttackWeapon?.({
                              attacker: actor,
                              target,
                              inventoryItemId: w.id || null,
                              weaponName: w.name,
                            });
                          })
                        }
                        className={cn(
                          "h-7 shrink-0 px-2.5 text-[10.5px] font-bold",
                          canFire
                            ? "bg-gold text-abyss hover:bg-gold-bright"
                            : "bg-abyss border border-border text-ink-muted opacity-70",
                        )}
                      >
                        {isReadOnly ? (
                          <Lock className="size-3.5 shrink-0" />
                        ) : blockedByAction ? (
                          "Aksi Habis"
                        ) : !isDm && requireDmApproval ? (
                          <>
                            <Send className="size-3 shrink-0" /> Ajukan
                          </>
                        ) : (
                          <>
                            <Dices className="size-3.5 shrink-0" /> Lempar
                          </>
                        )}
                      </Button>
                    ) : (
                      <span className="shrink-0 rounded border border-border/60 bg-obsidian px-1.5 py-0.5 text-[9px] text-ink-muted">
                        Di luar jarak
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ═══ ENEMY STEP 2B: Scrollable Offensive / Debuff Spells ONLY ═══ */}
          {role === "enemy" && step === "spells" && (
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                <Sparkles className="size-3.5 shrink-0" /> Spell Ofensif &amp; Debuff (Jarak target: {distanceSq} sq)
              </p>
              {spellRows.length === 0 ? (
                <p className="rounded border border-dashed border-border py-4 text-center text-[11px] text-ink-muted">
                  Karaktermu tidak memiliki Spell ofensif/debuff.
                </p>
              ) : (
                spellRows.map(({ spell, summary, maxSq, inRange, elig, isFreeFavoredEnemy }) => {
                  const canCast =
                    inRange && elig.allowed && !isReadOnly && !targetIsDead;
                  return (
                    <div
                      key={spell.spellId}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors",
                        inRange && elig.allowed
                          ? "border-sky-400/50 bg-abyss/90"
                          : "border-border/50 bg-abyss/40 opacity-55",
                      )}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <SpellDetailTooltip
                            spell={spell}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-parchment hover:text-gold-bright"
                          >
                            {elig.economy === "bonus_action" ? (
                              <Zap className="size-3 shrink-0 text-amber-300" />
                            ) : (
                              <Sparkles className="size-3 shrink-0 text-sky-300" />
                            )}
                            {spell.name}
                          </SpellDetailTooltip>
                          <span className="rounded bg-obsidian px-1 py-0 font-mono text-[9px] text-gold">
                            {spell.level === 0 ? "Cantrip" : `Lv ${spell.level}`}
                          </span>
                        </div>
                        <p className="text-[9.5px] text-ink-secondary">
                          {summary.effectLabel} · {maxSq} sq
                        </p>
                        {isFreeFavoredEnemy && (
                          <p className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-emerald-300">
                            <Target className="size-3 shrink-0" /> Gratis Favored Enemy (sisa {feRemaining}/{feQuota}× · 0 Slot)
                          </p>
                        )}
                        {!inRange ? (
                          <p className="text-[9.5px] font-semibold text-crimson-soft">
                            Kurang {Math.max(1, distanceSq - maxSq)} sq
                          </p>
                        ) : !elig.allowed && elig.reason ? (
                          <p className="text-[9.5px] text-amber-300">
                            {elig.reason}
                          </p>
                        ) : null}
                      </div>
                      {inRange ? (
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending || submittingAction || !canCast}
                          onClick={() =>
                            runSingleSubmit(() => {
                              onClose();
                              onCastSpell?.({
                                caster: actor,
                                spellId: spell.spellId,
                                targetId: target.id,
                              });
                            })
                          }
                          className={cn(
                            "h-7 shrink-0 px-2.5 text-[10.5px] font-bold",
                            canCast
                              ? "bg-sky-400 text-abyss hover:bg-sky-300"
                              : "bg-abyss border border-border text-ink-muted opacity-70",
                          )}
                        >
                          {isReadOnly ? (
                            <Lock className="size-3.5 shrink-0" />
                          ) : !elig.allowed ? (
                            "Terkunci"
                          ) : !isDm && requireDmApproval ? (
                            <>
                              <Send className="size-3 shrink-0" /> Ajukan
                            </>
                          ) : (
                            <>
                              <Sparkles className="size-3 shrink-0" /> Rapal
                            </>
                          )}
                        </Button>
                      ) : (
                        <span className="shrink-0 rounded border border-border/60 bg-obsidian px-1.5 py-0.5 text-[9px] text-ink-muted">
                          Di luar jarak
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ═══ ALLY TAP: Heal / Buff Spells ONLY + 🧪 Berikan Potion (1 sq) ═══ */}
          {role === "ally" && (
            <div className="space-y-2.5">
              {/* Heal & Buff Spells */}
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  <Heart className="size-3.5 shrink-0" /> Spell Heal &amp; Buff Sekutu
                </p>
                {spellRows.length === 0 ? (
                  <p className="rounded border border-dashed border-border py-2.5 text-center text-[10.5px] text-ink-muted">
                    Tidak ada Spell Heal/Buff yang bisa diarahkan ke rekan.
                  </p>
                ) : (
                  spellRows.map(({ spell, summary, maxSq, inRange, elig }) => {
                    const canCast = inRange && elig.allowed && !isReadOnly;
                    return (
                      <div
                        key={spell.spellId}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5",
                          inRange && elig.allowed
                            ? "border-emerald-400/45 bg-abyss/90"
                            : "border-border/50 bg-abyss/40 opacity-55",
                        )}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <SpellDetailTooltip
                            spell={spell}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-parchment hover:text-gold-bright"
                          >
                            {elig.economy === "bonus_action" ? (
                              <Zap className="size-3 shrink-0 text-amber-300" />
                            ) : (
                              <Heart className="size-3 shrink-0 text-emerald-300" />
                            )}
                            {spell.name}
                          </SpellDetailTooltip>
                          <p className="text-[9.5px] text-ink-secondary">
                            {summary.effectLabel} · {maxSq} sq
                          </p>
                          {!inRange && (
                            <p className="text-[9.5px] font-semibold text-crimson-soft">
                              Kurang {Math.max(1, distanceSq - maxSq)} sq
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending || submittingAction || !canCast}
                          onClick={() =>
                            runSingleSubmit(() => {
                              onClose();
                              onCastSpell?.({
                                caster: actor,
                                spellId: spell.spellId,
                                targetId: target.id,
                              });
                            })
                          }
                          className="h-7 shrink-0 bg-emerald-rpg px-2.5 text-[10.5px] font-bold text-parchment hover:bg-emerald-rpg/90 disabled:opacity-45"
                        >
                          {isReadOnly ? (
                            <Lock className="size-3.5 shrink-0" />
                          ) : (
                            <>
                              <Sparkles className="size-3 shrink-0" /> Rapal
                            </>
                          )}
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Give Potion to Ally (1 sq, including K.O.!) */}
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-orange-300">
                  <FlaskConical className="size-3.5 shrink-0" /> Berikan Potion (Bonus Action · 1 sq)
                </p>
                {consumables.length === 0 ? (
                  <p className="rounded border border-dashed border-border py-2 text-center text-[10.5px] text-ink-muted">
                    Tidak ada Potion di tasmu.
                  </p>
                ) : (
                  consumables.map((item) => {
                    const inPotionRange = distanceSq <= 1;
                    const bonusSpent = !isDm && actor.bonus_action_used;
                    const canGive = inPotionRange && !bonusSpent && !isReadOnly;
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5",
                          inPotionRange
                            ? "border-orange-400/50 bg-abyss/90"
                            : "border-border/50 bg-abyss/40 opacity-55",
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="inline-flex items-center gap-1 text-[11px] font-bold text-parchment truncate">
                            <FlaskConical className="size-3.5 shrink-0 text-orange-300" />
                            <span className="truncate">
                              {item.name} (×{item.quantity})
                            </span>
                          </p>
                          {!inPotionRange ? (
                            <p className="text-[9.5px] font-semibold text-crimson-soft">
                              Kurang {Math.max(1, distanceSq - 1)} sq
                            </p>
                          ) : target.hp_current <= 0 ? (
                            <p className="inline-flex items-center gap-1 text-[9.5px] text-emerald-300">
                              <Skull className="size-3 shrink-0" /> Langsung membangunkan {target.name}!
                            </p>
                          ) : null}
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending || !canGive}
                          onClick={() => {
                            onClose();
                            onUseConsumable?.(actor, item.id, target.id);
                          }}
                          className="h-7 shrink-0 bg-orange-500 px-2.5 text-[10.5px] font-bold text-abyss hover:bg-orange-400 disabled:opacity-45"
                        >
                          {isReadOnly ? (
                            <Lock className="size-3.5 shrink-0" />
                          ) : bonusSpent ? (
                            "Bonus Habis"
                          ) : (
                            "Berikan"
                          )}
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ═══ SELF TAP (or ⭐): Class Features + Self Buffs + 🧪 Minum Potion ═══ */}
          {role === "self" && (
            <div className="space-y-2.5">
              {/* Class Features with GlossaryTerm */}
              {classFeatures.length > 0 && (
                <div className="space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gold-bright">
                    <Star className="size-3.5 shrink-0 text-gold" /> Fitur Khas {actorPc?.class_name ?? "Kelas"} (Lv {actorPc?.level ?? 1})
                  </p>
                  {classFeatures.map((feat) => {
                    const cfUses = readClassFeatureUses(actor.notes);
                    const quotaKey =
                      feat.id === "monk_flurry_of_blows" ||
                      feat.id === "monk_patient_defense"
                        ? "monk_focus_points"
                        : feat.id;
                    const usedCount =
                      feat.id === "ranger_hunters_mark"
                        ? readFavoredEnemyUsed(actor.notes)
                        : (cfUses[quotaKey] ?? 0);
                    const quota = formatClassFeatureQuotaBadge(
                      feat,
                      actorPc?.level ?? 1,
                      usedCount,
                    );
                    const isRangerMarkSelfNotice = feat.id === "ranger_hunters_mark";
                    const smiteNoSlots =
                      !isDm &&
                      feat.id === "paladin_divine_smite" &&
                      !Object.values(actorPc?.spellSlots ?? {}).some(
                        (p) => p && p.max - (p.used ?? 0) > 0,
                      );
                    const economyBlocked =
                      !isDm &&
                      ((feat.economy === "action" && actor.action_used) ||
                        (feat.economy === "bonus_action" &&
                          actor.bonus_action_used));
                    const quotaExhausted = !isDm && quota.exhausted;
                    const canActivate =
                      !isRangerMarkSelfNotice &&
                      !isReadOnly &&
                      !economyBlocked &&
                      !quotaExhausted &&
                      !smiteNoSlots;
                    const glossKey = CLASS_FEATURE_GLOSSARY_KEY[feat.id] ?? "action";
                    return (
                      <div
                        key={feat.id}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2",
                          canActivate
                            ? "border-gold/45 bg-abyss/90"
                            : "border-border/50 bg-abyss/45 opacity-60",
                        )}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1 text-[11px] font-bold text-parchment">
                            <RpgIcon name={feat.icon} className="size-3.5 text-gold" />
                            <GlossaryTerm term={glossKey} costBadge={quota.label}>
                              {feat.name}
                            </GlossaryTerm>
                            {renderActionEconomyBadge(feat.economy)}
                            <span
                              className={cn(
                                "rounded border px-1.5 py-0.5 text-[8.5px] font-semibold",
                                quota.exhausted
                                  ? "border-border/60 bg-surface/60 text-ink-muted"
                                  : "border-gold/35 bg-gold/10 text-gold-bright",
                              )}
                            >
                              {quota.label}
                            </span>
                          </div>
                          <p className="text-[9.5px] text-ink-secondary leading-snug">
                            {feat.shortEffect}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending || !canActivate}
                          onClick={() => {
                            onClose();
                            onActivateClassFeature?.(actor, feat.id);
                          }}
                          className={cn(
                            "h-7 shrink-0 px-2.5 text-[10.5px] font-bold disabled:opacity-60",
                            quotaExhausted
                              ? "bg-surface text-ink-muted border border-border/60 hover:bg-surface"
                              : "bg-gold text-abyss hover:bg-gold-bright",
                          )}
                        >
                          {isRangerMarkSelfNotice ? (
                            "Tap Musuh"
                          ) : isReadOnly ? (
                            <Lock className="size-3.5 shrink-0" />
                          ) : smiteNoSlots ? (
                            "0 Slot"
                          ) : quotaExhausted ? (
                            quota.label
                          ) : economyBlocked ? (
                            "Terpakai"
                          ) : (
                            "Pakai"
                          )}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Self Buff / Heal Spells */}
              {spellRows.length > 0 && (
                <div className="space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    <Sparkles className="size-3.5 shrink-0" /> Buff &amp; Heal Diri
                  </p>
                  {spellRows.map(({ spell, summary, elig }) => {
                    // Reaction spells (e.g. Shield, Absorb Elements) can be cast off-turn even when isReadOnly!
                    const canCast =
                      elig.allowed && (!isReadOnly || elig.economy === "reaction");
                    return (
                      <div
                        key={spell.spellId}
                        className="flex items-center justify-between gap-2 rounded-lg border border-sky-400/40 bg-abyss/90 px-2.5 py-1.5"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <SpellDetailTooltip
                              spell={spell}
                              className="text-[11px] font-bold text-parchment"
                            >
                              {spell.name}
                            </SpellDetailTooltip>
                            {renderActionEconomyBadge(elig.economy)}
                            <span className="rounded bg-obsidian px-1 py-0 font-mono text-[8.5px] text-gold">
                              {spell.level === 0 ? "Cantrip" : `Lv ${spell.level}`}
                            </span>
                          </div>
                          <p className="text-[9.5px] text-ink-secondary">
                            {summary.effectLabel}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending || !canCast}
                          onClick={() => {
                            onClose();
                            onCastSpell?.({
                              caster: actor,
                              spellId: spell.spellId,
                              targetId: actor.id,
                            });
                          }}
                          className="h-7 shrink-0 bg-sky-400 px-2.5 text-[10.5px] font-bold text-abyss hover:bg-sky-300 disabled:opacity-45"
                        >
                          {isReadOnly && elig.economy !== "reaction" ? (
                            <Lock className="size-3.5 shrink-0" />
                          ) : (
                            <>
                              <Sparkles className="size-3 shrink-0" /> Rapal
                            </>
                          )}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Drink Potion Self */}
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-orange-300">
                  <FlaskConical className="size-3.5 shrink-0" /> Minum Potion (Bonus Action)
                </p>
                {consumables.length === 0 ? (
                  <p className="rounded border border-dashed border-border py-2 text-center text-[10.5px] text-ink-muted">
                    Tidak ada Potion di tasmu.
                  </p>
                ) : (
                  consumables.map((item) => {
                    const bonusSpent = !isDm && actor.bonus_action_used;
                    const canDrink = !bonusSpent && !isReadOnly;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-orange-400/45 bg-abyss/90 px-2.5 py-1.5"
                      >
                        <div className="min-w-0 flex-1 flex flex-wrap items-center gap-1">
                          <p className="inline-flex items-center gap-1 text-[11px] font-bold text-parchment truncate">
                            <FlaskConical className="size-3.5 shrink-0 text-orange-300" />
                            <span className="truncate">
                              {item.name} (×{item.quantity})
                            </span>
                          </p>
                          {renderActionEconomyBadge("bonus_action")}
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending || !canDrink}
                          onClick={() => {
                            onClose();
                            onUseConsumable?.(actor, item.id, actor.id);
                          }}
                          className="h-7 shrink-0 bg-orange-500 px-2.5 text-[10.5px] font-bold text-abyss hover:bg-orange-400 disabled:opacity-45"
                        >
                          {isReadOnly ? (
                            <Lock className="size-3.5 shrink-0" />
                          ) : bonusSpent ? (
                            "Bonus Habis"
                          ) : (
                            "Minum"
                          )}
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ═══ DM MONSTER TURN TAP ON PC / SELF: SRD Weapons + Free All-Level Monster Spells! ═══ */}
          {role === "dm_monster_vs_pc" && (
            <div className="space-y-2.5">
              {/* Active Buff / Debuff Warning Badges for DM attacking PC */}
              {dmAttackEffects.hints.length > 0 && (
                <div className="rounded-lg border border-amber-400/45 bg-amber-500/10 p-2 space-y-1">
                  <p className="inline-flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider text-amber-200">
                    <AlertTriangle className="size-3 shrink-0" /> Efek Aktif Penyerang &amp; Target
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {dmAttackEffects.hints.map((h) => (
                      <span
                        key={h.id}
                        className={cn(
                          "inline-flex items-center rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold leading-tight",
                          getEffectHintPillClass(h.tone),
                        )}
                      >
                        {h.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {target.id !== actor.id && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-crimson-soft truncate">
                      <Flame className="size-3.5 shrink-0" />
                      <span className="truncate">
                        Senjata SRD {actor.name} ({distanceSq} sq)
                      </span>
                    </p>
                    <div className="inline-flex shrink-0 items-center gap-0.5 rounded border border-border bg-abyss p-0.5">
                      {(
                        [
                          ["normal", "Norm"],
                          ["advantage", "Adv"],
                          ["disadvantage", "Dis"],
                        ] as const
                      ).map(([m, lbl]) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setDmRollModeOverride(m)}
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[9px] font-bold transition-colors",
                            effectiveDmRollMode === m
                              ? m === "advantage"
                                ? "bg-emerald-rpg text-parchment"
                                : m === "disadvantage"
                                  ? "bg-amber-600 text-parchment"
                                  : "bg-gold text-abyss"
                              : "text-ink-muted hover:text-parchment",
                          )}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  {sortedMonsterWeapons.map((w) => {
                    const inRange = distanceSq <= w.rangeSq;
                    const hitSign = w.attackBonus >= 0 ? `+${w.attackBonus}` : `${w.attackBonus}`;
                    return (
                      <div
                        key={w.id}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2",
                          inRange
                            ? "border-crimson-soft/55 bg-abyss/90"
                            : "border-border/50 bg-abyss/45 opacity-60",
                        )}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="inline-flex items-center gap-1 text-[11px] font-bold text-parchment truncate">
                            {w.isRanged ? (
                              <Crosshair className="size-3.5 shrink-0 text-sky-300" />
                            ) : (
                              <Sword className="size-3.5 shrink-0 text-crimson-soft" />
                            )}
                            <span className="truncate">{w.name}</span>
                          </p>
                          <p className="font-mono text-[9.5px] text-ink-secondary">
                            Hit {hitSign} · {w.damageDice} {w.damageType} · {w.rangeSq} sq
                          </p>
                          {!inRange && (
                            <p className="text-[9.5px] text-amber-300">
                              Kurang {Math.max(1, distanceSq - w.rangeSq)} sq
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending}
                          onClick={() => {
                            onClose();
                            onDmMonsterWeaponAttack?.({
                              attacker: actor,
                              target,
                              weapon: w,
                              mode: effectiveDmRollMode,
                            });
                          }}
                          className="h-7 shrink-0 bg-crimson-rpg px-2.5 text-[10.5px] font-bold text-parchment hover:bg-crimson-rpg/90"
                        >
                          <Dices className="size-3.5 shrink-0" /> Serang
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}

              {monsterSpells.length > 0 && (
                <div className="space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    <Sparkles className="size-3.5 shrink-0" /> Spell Monster / Boss (Bebas Semua Level · 0 Slot)
                  </p>
                  {monsterSpells.map((sp) => {
                    const spRange = getSpellRangeSquares(sp.rangeText);
                    const maxSq = spRange.maxSq === 0 ? 1 : spRange.maxSq;
                    const inRange = target.id === actor.id || distanceSq <= maxSq;
                    return (
                      <div
                        key={sp.spellId}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2",
                          inRange
                            ? "border-sky-400/55 bg-abyss/90"
                            : "border-border/50 bg-abyss/45 opacity-65",
                        )}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-parchment truncate">
                              <Sparkles className="size-3 shrink-0 text-sky-300" />
                              <span className="truncate">{sp.name}</span>
                            </span>
                            <span className="rounded bg-obsidian px-1 py-0 font-mono text-[9px] text-sky-300">
                              {sp.level === 0 ? "Cantrip" : `Lv ${sp.level}`}
                            </span>
                          </div>
                          <p className="font-mono text-[9.5px] text-ink-secondary truncate">
                            {sp.school} · {spRange.label}
                            {sp.concentration ? " · Konsentrasi" : ""}
                          </p>
                          {!inRange && (
                            <p className="text-[9.5px] text-amber-300">
                              Kurang {Math.max(1, distanceSq - maxSq)} sq
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending}
                          onClick={() => {
                            onClose();
                            onDmMonsterCastSpell?.({
                              caster: actor,
                              target,
                              spell: sp,
                            });
                          }}
                          className="h-7 shrink-0 bg-sky-500 px-2.5 text-[10.5px] font-bold text-abyss hover:bg-sky-400"
                        >
                          <Sparkles className="size-3 shrink-0" /> Rapal
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between gap-1.5 border-t border-border/60 pt-2">
                {onDmOpenCustomAttack && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      onClose();
                      onDmOpenCustomAttack(actor, target.id);
                    }}
                    className="h-7 flex-1 border-gold/40 bg-abyss text-[10.5px] text-gold-bright"
                  >
                    <Settings className="size-3.5 shrink-0" /> Serang Custom
                  </Button>
                )}
                {onDmEditCombatant && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      onClose();
                      onDmEditCombatant(target);
                    }}
                    className="h-7 border-border bg-abyss text-[10.5px] text-parchment"
                  >
                    <Pencil className="size-3.5 shrink-0" /> Edit Token
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (!expanded && typeof document !== "undefined") {
    return createPortal(popupOverlay, document.body);
  }
  return popupOverlay;
}
