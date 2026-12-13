"use client";

import { codexConfirm } from "@/stores/confirm-dialog-store";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Backpack,
  BarChart3,
  BookOpen,
  Check,
  ChevronDown,
  Dices,
  Download,
  Eye,
  Heart,
  Loader2,
  Lock,
  Moon,
  PawPrint,
  Pencil,
  Printer,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Star,
  Swords,
  Target,
  Trash2,
  TrendingUp,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import type { FullCharacterSheetData } from "@/lib/data/character-data";
import {
  adjustCharacterHpAction,
  deleteCharacterAction,
  levelUpCharacterAction,
  longRestCharacterAction,
  setCharacterSkillProficiencyAction,
  setCharacterTempHpAction,
  updateCharacterAbilitiesAction,
  updateCharacterProgressionAction,
  updateConditionsAndDeathSavesAction,
} from "../actions";
import {
  ABILITIES,
  ABILITY_NAMES,
  getRuleset,
  isRulesetId,
} from "@/game/rulesets";
import {
  SKILL_SORT_OPTIONS,
  sortSkillItems,
  type SkillSortMode,
} from "@/game/skills/skill-sort";
import { formatSquaresLabel } from "@/game/rules/grid-units";
import {
  abilityModifier,
  formatModifier,
  proficiencyBonus,
  xpForNextLevel,
} from "@/game/rules/core";
import {
  DND_CONDITIONS,
  applyHpDelta,
  buildEquippedArmorInputs,
  calculateArmorClass,
  calculateMaxHp,
  calculatePerLevelHpBonus,
  calculateWeaponAttack,
  computeLevelUpPreview,
  initiativeModifier,
  passivePerception,
  savingThrowModifier,
  skillModifier,
  type AbilityScores,
  type SkillProficiencyLevel,
  type SpellcasterProgression,
} from "@/game/character/calculations";
import {
  getDefaultWeaponProficienciesForClass,
  isWeaponProficientForClass,
} from "@/game/character/class-profiles";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { scheduleGlobalRouterRefresh } from "@/lib/realtime/refresh-scheduler";
import { useUiStore } from "@/stores/ui-store";
import { useSkillCheckPermissionStore } from "@/stores/skill-check-permission-store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import {
  getNewlyUnlockedSkillsAtLevel,
} from "@/game/character/class-profiles";
import {
  getClassProgressionTimeline,
  getRangerFavoredEnemyFreeCasts,
} from "@/game/character/class-progression";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { FactionReputationBadges } from "@/components/world/faction-reputation-badges";
import type { CampaignFactionReputationSummary } from "@/game/world/faction-reputation";
import { downloadCharacterCardPng } from "@/components/characters/character-card-exporter";
import { InventoryTab } from "./inventory-tab";
import { SpellbookTab } from "./spellbook-tab";
import { FeaturesNotesTab } from "./features-notes-tab";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function CharacterSheetClient({
  sheet,
  factionReputations = [],
}: {
  sheet: FullCharacterSheetData;
  factionReputations?: CampaignFactionReputationSummary[];
}) {
  const router = useRouter();
  const openDiceDrawer = useUiStore((s) => s.openDiceDrawer);
  const pendingSkillCheckCount = useSkillCheckPermissionStore(
    (s) => s.pendingCountForMe,
  );
  const syncedSkillCampaignId = useSkillCheckPermissionStore(
    (s) => s.syncedCampaignId,
  );
  const [isPending, startTransition] = useTransition();

  const {
    character,
    isOwner,
    isCampaignDm,
    abilities,
    skills,
    features,
    inventory,
    spells,
  } = sheet;

  // 0ms Optimistic & Realtime Broadcast HP override (zero full-page refresh on HP clicks!)
  const [hpOverride, setHpOverride] = useState<{
    propSig: string;
    current: number;
    max: number;
    temp: number;
  } | null>(null);
  const hpPropSig = `${character.hit_points_current}:${character.hit_points_max}:${character.hit_points_temp}`;
  const liveHpCurrent =
    hpOverride && hpOverride.propSig === hpPropSig
      ? hpOverride.current
      : character.hit_points_current;
  const liveHpMax =
    hpOverride && hpOverride.propSig === hpPropSig
      ? hpOverride.max
      : character.hit_points_max;
  const liveHpTemp =
    hpOverride && hpOverride.propSig === hpPropSig
      ? hpOverride.temp
      : character.hit_points_temp;

  // 0ms Optimistic overrides for Inventory (AC + Attacks), Abilities, Skills, Conditions & Death Saves
  const invPropSig = inventory
    .map((i) => `${i.id}:${i.equipped ? 1 : 0}:${i.quantity}`)
    .join("|");
  const [invOverride, setInvOverride] = useState<{
    propSig: string;
    items: typeof inventory;
  } | null>(null);
  const liveInventory = useMemo(
    () =>
      invOverride && invOverride.propSig === invPropSig
        ? invOverride.items
        : inventory,
    [invOverride, invPropSig, inventory],
  );

  const abilPropSig = `${abilities.str}:${abilities.dex}:${abilities.con}:${abilities.int}:${abilities.wis}:${abilities.cha}`;
  const [abilOverride, setAbilOverride] = useState<{
    propSig: string;
    scores: AbilityScores;
  } | null>(null);
  const liveAbilities = useMemo(
    () =>
      abilOverride && abilOverride.propSig === abilPropSig
        ? { ...abilities, ...abilOverride.scores }
        : abilities,
    [abilOverride, abilPropSig, abilities],
  );

  const skillPropSig = skills
    .map((s) => `${s.skill_key}:${s.proficiency}`)
    .sort()
    .join("|");
  const [skillOverride, setSkillOverride] = useState<{
    propSig: string;
    map: Map<string, SkillProficiencyLevel>;
  } | null>(null);
  const [skillSort, setSkillSort] = useState<SkillSortMode>("highest");

  const condPropSig = `${character.active_conditions.join(",")}|${character.death_save_successes}:${character.death_save_failures}`;
  const [condOverride, setCondOverride] = useState<{
    propSig: string;
    conditions: string[];
    deathSuccesses: number;
    deathFailures: number;
  } | null>(null);
  const liveConditions =
    condOverride && condOverride.propSig === condPropSig
      ? condOverride.conditions
      : character.active_conditions;
  const liveDeathSuccesses =
    condOverride && condOverride.propSig === condPropSig
      ? condOverride.deathSuccesses
      : character.death_save_successes;
  const liveDeathFailures =
    condOverride && condOverride.propSig === condPropSig
      ? condOverride.deathFailures
      : character.death_save_failures;

  // Live 2-way Realtime sync: apply HP payload directly at 0ms, debounce structural refreshes
  useCampaignRealtime({
    campaignId: character.campaign_id,
    tables: ["characters"],
    events: ["character", "rest", "combat", "campaign"],
    debounceMs: 120,
    refreshRouter: false,
    onUpdate: (eventType, source, meta) => {
      if (
        eventType === "character" &&
        meta &&
        meta.characterId === character.id &&
        (typeof meta.hpCurrent === "number" || typeof meta.hpTemp === "number")
      ) {
        setHpOverride({
          propSig: hpPropSig,
          current:
            typeof meta.hpCurrent === "number" ? meta.hpCurrent : liveHpCurrent,
          max: typeof meta.hpMax === "number" ? meta.hpMax : liveHpMax,
          temp: typeof meta.hpTemp === "number" ? meta.hpTemp : liveHpTemp,
        });
        // Only skip structural refresh for pure HP-only updates (never skip when inventory or conditions also changed!)
        const isPureHpOnly =
          (source === "hp_synced" || source === "pc_damaged" || source === "hp_updated") &&
          !Array.isArray(meta.activeConditions);
        if (isPureHpOnly) {
          return;
        }
      }
      if (source === "pg:characters") {
        scheduleGlobalRouterRefresh(() => router.refresh(), 3000);
        return;
      }
      scheduleGlobalRouterRefresh(() => router.refresh());
    },
  });

  const [levelUpOpen, setLevelUpOpen] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<"all" | "combat" | "item">("all");

  const rulesetId = isRulesetId(character.ruleset_id)
    ? character.ruleset_id
    : "dnd5e-2024";
  const ruleset = getRuleset(rulesetId);

  // Interactive controls state
  const [hpInput, setHpInput] = useState<string>("5");
  const [tempHpInput, setTempHpInput] = useState<string>(
    String(character.hit_points_temp),
  );
  const [editLevelOpen, setEditLevelOpen] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [lvlVal, setLvlVal] = useState(character.level);
  const [xpVal, setXpVal] = useState(character.experience_points);
  const [hdUsedVal, setHdUsedVal] = useState(character.hit_dice_used);

  const [editAbilitiesOpen, setEditAbilitiesOpen] = useState(false);
  const [draftAbilities, setDraftAbilities] = useState<AbilityScores>({
    str: abilities.str,
    dex: abilities.dex,
    con: abilities.con,
    int: abilities.int,
    wis: abilities.wis,
    cha: abilities.cha,
  });

  const skillMap = useMemo(() => {
    if (skillOverride && skillOverride.propSig === skillPropSig) {
      return skillOverride.map;
    }
    return new Map(
      skills.map((s) => [s.skill_key, s.proficiency as SkillProficiencyLevel]),
    );
  }, [skillOverride, skillPropSig, skills]);

  const percProf = (skillMap.get("perception") ?? "none") as SkillProficiencyLevel;
  const passPerc = passivePerception(liveAbilities.wis, character.level, percProf);
  const initMod = initiativeModifier(liveAbilities.dex);
  const profBonus = proficiencyBonus(character.level);
  const nextXp = xpForNextLevel(character.level, rulesetId);

  // Authoritative live AC computed from equipped armor, shield, magic AC items & class unarmored defense
  const liveArmorClass = useMemo(
    () =>
      calculateArmorClass(
        liveAbilities,
        buildEquippedArmorInputs(liveInventory),
        character.class_slug,
      ),
    [liveAbilities, liveInventory, character.class_slug],
  );

  const normalizedSavingThrowProfs = useMemo(
    () =>
      new Set(
        (character.saving_throw_proficiencies ?? []).map((s) => s.toLowerCase()),
      ),
    [character.saving_throw_proficiencies],
  );

  const levelUpPreview = useMemo(
    () =>
      computeLevelUpPreview({
        level: character.level,
        experiencePoints: character.experience_points,
        hitDie: character.hit_die,
        hitPointsCurrent: liveHpCurrent,
        hitPointsMax: liveHpMax,
        conScore: liveAbilities.con,
        spellcasterProgression:
          character.spellcaster_progression as SpellcasterProgression,
        currentSpellSlots: character.spell_slots,
        rulesetId,
        speciesSlug: character.species_slug,
        subclassSlug: character.subclass_slug,
      }),
    [
      character.level,
      character.experience_points,
      character.hit_die,
      liveHpCurrent,
      liveHpMax,
      liveAbilities.con,
      character.spellcaster_progression,
      character.spell_slots,
      character.species_slug,
      character.subclass_slug,
      rulesetId,
    ],
  );

  const canTriggerLevelUp = Boolean(
    levelUpPreview &&
      ((isOwner && levelUpPreview.canLevelUpByXp) || isCampaignDm),
  );

  function handleConfirmLevelUp() {
    if (!levelUpPreview) return;
    startTransition(async () => {
      const res = await levelUpCharacterAction({
        characterId: character.id,
        milestone: !levelUpPreview.canLevelUpByXp && isCampaignDm,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menaikkan level karakter.");
        return;
      }
      setLevelUpOpen(false);
      toast.success(
        `🎉 Selamat! ${res.data.characterName} naik ke Level ${res.data.newLevel} (+${res.data.hpGain} HP Max → ${res.data.newMaxHp} HP)!`,
        { duration: 5000 },
      );
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  const hpPct = Math.max(
    0,
    Math.min(100, Math.round((liveHpCurrent / Math.max(1, liveHpMax)) * 100)),
  );

  // Compute Attacks from equipped weapons + unarmed strike
  const computedAttacks = useMemo(() => {
    const equippedWeapons = liveInventory
      .filter((item) => item.equipped && item.damage_dice)
      .map((item) =>
        calculateWeaponAttack(
          {
            name: item.name,
            damageDice: item.damage_dice!,
            damageType: item.damage_type ?? "slashing",
            finesse: item.weapon_finesse,
            ranged: item.weapon_ranged,
            magicBonus: item.magic_bonus,
            proficient: isWeaponProficientForClass(
              { name: item.name, category: "weapon" },
              getDefaultWeaponProficienciesForClass(character.class_slug),
              character.class_slug,
            ),
          },
          liveAbilities,
          character.level,
        ),
      );

    const unarmed = calculateWeaponAttack(
      {
        name: "Unarmed Strike",
        damageDice: character.class_slug === "monk" ? "1d6" : "1",
        damageType: "bludgeoning",
        finesse: character.class_slug === "monk",
      },
      liveAbilities,
      character.level,
    );

    return [...equippedWeapons, unarmed];
  }, [liveInventory, liveAbilities, character.level, character.class_slug]);

  // Lock Skill/Ability checks in active campaign sessions until DM grants permission!
  // Attacks & Spells stay freely usable during Combat; DMs and non-campaign characters stay unlocked.
  const isSkillCheckLocked =
    Boolean(character.campaign_id) &&
    !isCampaignDm &&
    !(
      syncedSkillCampaignId === character.campaign_id &&
      pendingSkillCheckCount > 0
    );

  const companionFeature = useMemo(
    () =>
      features.find((f) =>
        /(companion|familiar|animal|beast|pendamping|hewan|steel defender|homunculus|drake|steed|mount)/i.test(
          f.name,
        ),
      ) ?? null,
    [features],
  );

  function rollCheck(mod: number, bypassSkillLock = false) {
    if (!bypassSkillLock && isSkillCheckLocked) {
      toast.info("Menunggu izin Cek Skill dari DM terlebih dahulu.");
      return;
    }
    openDiceDrawer(mod >= 0 ? `1d20+${mod}` : `1d20${mod}`);
  }

  function handleHpDelta(sign: 1 | -1) {
    const amount = Math.max(1, Number(hpInput) || 0) * sign;
    const prev = { current: liveHpCurrent, max: liveHpMax, temp: liveHpTemp };
    const optimistic = applyHpDelta(prev, amount);
    // 0ms Optimistic HP update (no full-page router.refresh() needed!)
    setHpOverride({
      propSig: hpPropSig,
      current: optimistic.current,
      max: liveHpMax,
      temp: optimistic.temp,
    });
    startTransition(async () => {
      const res = await adjustCharacterHpAction(character.id, amount);
      if (!res.ok) {
        toast.error(res.error ?? "Failed to update HP");
        setHpOverride({
          propSig: hpPropSig,
          current: prev.current,
          max: prev.max,
          temp: prev.temp,
        });
      }
    });
  }

  function handleSaveTempHp() {
    const nextTemp = Math.min(Math.max(Math.trunc(Number(tempHpInput) || 0), 0), 500);
    const prevTemp = liveHpTemp;
    setHpOverride({
      propSig: hpPropSig,
      current: liveHpCurrent,
      max: liveHpMax,
      temp: nextTemp,
    });
    startTransition(async () => {
      const res = await setCharacterTempHpAction(character.id, nextTemp);
      if (res.ok) {
        toast.success("Temporary HP updated");
      } else {
        toast.error(res.error ?? "Failed to update Temporary HP");
        setHpOverride({
          propSig: hpPropSig,
          current: liveHpCurrent,
          max: liveHpMax,
          temp: prevTemp,
        });
      }
    });
  }

  function handleLongRest() {
    setHpOverride({
      propSig: hpPropSig,
      current: liveHpMax,
      max: liveHpMax,
      temp: 0,
    });
    startTransition(async () => {
      const res = await longRestCharacterAction(character.id);
      if (res.ok) {
        toast.success("Long Rest complete — HP and Spell Slots restored");
        scheduleGlobalRouterRefresh(() => router.refresh());
      } else {
        toast.error(res.error ?? "Long Rest failed");
        scheduleGlobalRouterRefresh(() => router.refresh());
      }
    });
  }

  function cycleSkillProficiency(skillKey: string) {
    if (!isOwner) return;
    const current = (skillMap.get(skillKey) ?? "none") as SkillProficiencyLevel;
    const next: SkillProficiencyLevel =
      current === "none"
        ? "proficient"
        : current === "proficient"
          ? "expertise"
          : "none";
    const nextMap = new Map(skillMap);
    if (next === "none") nextMap.delete(skillKey);
    else nextMap.set(skillKey, next);
    setSkillOverride({ propSig: skillPropSig, map: nextMap });
    startTransition(async () => {
      const res = await setCharacterSkillProficiencyAction(
        character.id,
        skillKey,
        next,
      );
      if (!res.ok) {
        toast.error(res.error ?? "Could not update skill");
        setSkillOverride(null);
      }
    });
  }

  function toggleCondition(cond: string) {
    if (!isOwner) return;
    const next = liveConditions.includes(cond)
      ? liveConditions.filter((c) => c !== cond)
      : [...liveConditions, cond];
    setCondOverride({
      propSig: condPropSig,
      conditions: next,
      deathSuccesses: liveDeathSuccesses,
      deathFailures: liveDeathFailures,
    });
    startTransition(async () => {
      const res = await updateConditionsAndDeathSavesAction(character.id, {
        conditions: next,
        deathSaveSuccesses: liveDeathSuccesses,
        deathSaveFailures: liveDeathFailures,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Failed to update condition");
        setCondOverride(null);
      }
    });
  }

  function updateDeathSave(kind: "success" | "failure", count: number) {
    if (!isOwner) return;
    const nextSucc = kind === "success" ? count : liveDeathSuccesses;
    const nextFail = kind === "failure" ? count : liveDeathFailures;
    setCondOverride({
      propSig: condPropSig,
      conditions: liveConditions,
      deathSuccesses: nextSucc,
      deathFailures: nextFail,
    });
    startTransition(async () => {
      const res = await updateConditionsAndDeathSavesAction(character.id, {
        conditions: liveConditions,
        deathSaveSuccesses: nextSucc,
        deathSaveFailures: nextFail,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Failed to update death saves");
        setCondOverride(null);
      }
    });
  }

  function handleSaveProgression(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateCharacterProgressionAction(character.id, {
        level: Number(lvlVal),
        experiencePoints: Number(xpVal),
        hitDiceUsed: Number(hdUsedVal),
      });
      if (res.ok) {
        toast.success("Level & XP updated");
        setEditLevelOpen(false);
        scheduleGlobalRouterRefresh(() => router.refresh());
      } else {
        toast.error(res.error ?? "Update failed");
      }
    });
  }

  function handleSaveAbilities(e: React.FormEvent) {
    e.preventDefault();
    const perLevelBonus = calculatePerLevelHpBonus(
      character.species_slug,
      character.subclass_slug,
      character.level,
    );
    const nextMaxHp = calculateMaxHp(
      character.hit_die,
      character.level,
      draftAbilities.con,
      perLevelBonus,
    );
    const hpDiff = nextMaxHp - liveHpMax;
    const nextCurrentHp =
      liveHpCurrent <= 0
        ? 0
        : Math.max(1, Math.min(nextMaxHp, liveHpCurrent + hpDiff));

    setAbilOverride({ propSig: abilPropSig, scores: { ...draftAbilities } });
    setHpOverride({
      propSig: hpPropSig,
      current: nextCurrentHp,
      max: nextMaxHp,
      temp: liveHpTemp,
    });

    startTransition(async () => {
      const res = await updateCharacterAbilitiesAction(
        character.id,
        draftAbilities,
      );
      if (res.ok) {
        toast.success("Ability scores, AC & HP Max updated");
        setEditAbilitiesOpen(false);
      } else {
        toast.error(res.error ?? "Update failed");
        setAbilOverride(null);
        setHpOverride(null);
      }
    });
  }

  async function handleDeleteCharacter() {
    const ok = await codexConfirm({
      title: `Hapus Permanen ${character.name}?`,
      message: "Seluruh statistik, inventaris, dan spell karakter ini akan dihapus permanen.",
      confirmLabel: "Hapus Karakter",
      variant: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteCharacterAction(character.id);
      if (res.ok) {
        toast.success("Karakter dihapus");
        router.push("/characters");
      } else {
        toast.error(res.error ?? "Gagal menghapus karakter");
      }
    });
  }

  async function handleDownloadPngCard() {
    setIsExportingPng(true);
    try {
      await downloadCharacterCardPng({
        name: character.name,
        level: character.level,
        speciesName: character.species_name,
        speciesSlug: character.species_slug,
        className: character.class_name,
        classSlug: character.class_slug,
        subclassName: character.subclass_name,
        backgroundName: character.background_name,
        alignment: character.alignment,
        genderPresentation: character.gender_presentation,
        portraitPath: character.portrait_path,
        appearanceConfig: character.appearance_config,
        armorClass: liveArmorClass,
        hpCurrent: liveHpCurrent,
        hpMax: liveHpMax,
        speed: character.speed,
        abilities: liveAbilities,
        proficientSkills: ruleset.skills
          .filter((sk) => (skillMap.get(sk.key) ?? "none") !== "none")
          .map((sk) => {
            const prof = (skillMap.get(sk.key) ?? "none") as SkillProficiencyLevel;
            const mod = skillModifier(
              liveAbilities[sk.ability],
              character.level,
              prof,
            );
            return `${sk.name} (${formatModifier(mod)})`;
          }),
        languages: character.languages,
        equipmentNames: liveInventory.map((i) =>
          i.quantity > 1 ? `${i.name} ×${i.quantity}` : i.name,
        ),
        spellNames: spells.map((sp) => sp.spell.name),
      });
      toast.success("Kartu karakter PNG berhasil diunduh!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengunduh kartu PNG.",
      );
    } finally {
      setIsExportingPng(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Shimmering Level Up Banner (XP threshold met OR DM Milestone Level Up) */}
      {canTriggerLevelUp && levelUpPreview && (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 px-4 py-3 shadow-lg",
            levelUpPreview.canLevelUpByXp
              ? "border-gold-bright bg-gradient-to-r from-[#2e230e] via-[#1f1b13] to-[#11221a] shadow-[0_8px_30px_-10px_rgba(245,197,66,0.65)]"
              : "border-gold/45 bg-gradient-to-r from-[#1f1a12] via-obsidian to-[#121620]",
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-gold-bright/70 bg-gold/20 text-gold-bright">
              <Sparkles className="size-4 animate-pulse" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-bold text-gold-bright">
                {levelUpPreview.canLevelUpByXp
                  ? `XP Tercapai! Siap Naik ke Level ${levelUpPreview.nextLevel}`
                  : `Milestone Level Up (Khusus DM) → Level ${levelUpPreview.nextLevel}`}
              </p>
              <p className="text-xs text-ink-secondary">
                {levelUpPreview.canLevelUpByXp
                  ? `${character.experience_points} / ${levelUpPreview.nextLevelXp} XP · Klik untuk menaikkan HP Max (+${levelUpPreview.hpGain} HP), Proficiency, & Spell Slots otomatis.`
                  : `DM dapat memberikan kenaikan level Milestone langsung ke Level ${levelUpPreview.nextLevel} (+${levelUpPreview.hpGain} HP Max).`}
              </p>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={() => setLevelUpOpen(true)}
            className="bg-gold text-abyss font-bold hover:bg-gold-bright shadow-md shrink-0"
          >
            <Sparkles className="size-4" /> Naik Level ke Lv. {levelUpPreview.nextLevel}
          </Button>
        </div>
      )}

      {/* Top Breadcrumb + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/characters"
          className="inline-flex items-center gap-1.5 rounded-md border border-border/90 bg-surface/85 px-3 py-1.5 text-xs font-medium text-gold shadow-xs transition-all hover:border-gold/55 hover:bg-surface-elevated hover:text-gold-bright active:scale-[0.98]"
        >
          <ArrowLeft className="size-3.5" /> Daftar Karakter
        </Link>

        {/* Mobile Compact Actions Dropdown */}
        <div className="flex items-center gap-1.5 md:hidden">
          {isOwner && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={isPending}
              onClick={handleLongRest}
              className="border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
            >
              <Moon className="size-3.5" /> Long Rest
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="xs"
                variant="outline"
                className="border-border bg-surface text-parchment"
              >
                Menu <ChevronDown className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-52 border-border bg-popover text-parchment"
            >
              <DropdownMenuItem asChild className="cursor-pointer text-gold-bright">
                <Link href={`/characters/${character.id}/print`} className="gap-2">
                  <Printer className="size-3.5" /> Cetak / Simpan PDF (A4)
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={isExportingPng}
                onClick={() => void handleDownloadPngCard()}
                className="gap-2 cursor-pointer"
              >
                <Download className="size-3.5 text-gold" /> Unduh Kartu PNG
              </DropdownMenuItem>
              {isOwner && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setEditLevelOpen(true)}
                    className="gap-2 cursor-pointer"
                  >
                    <Pencil className="size-3.5" /> Level / XP / Hit Dice
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={handleDeleteCharacter}
                    className="gap-2 cursor-pointer text-crimson-soft focus:text-crimson-soft"
                  >
                    <Trash2 className="size-3.5" /> Hapus Karakter
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Desktop Full Action Row with Beginner Tooltips */}
        <div className="hidden md:flex flex-wrap items-center gap-2">
          <ActionTooltip
            title="Cetak Lembar Karakter A4"
            content="Buka tampilan lembar karakter siap print (atau simpan sebagai PDF)."
          >
            <Button
              asChild
              size="xs"
              variant="outline"
              className="border-gold/40 bg-gold/10 text-gold-bright hover:bg-gold/20"
            >
              <Link href={`/characters/${character.id}/print`}>
                <Printer className="size-3.5" /> Cetak / PDF
              </Link>
            </Button>
          </ActionTooltip>
          <ActionTooltip
            title="Unduh Kartu Ringkas PNG"
            content="Simpan kartu potret & stat karakter sebagai gambar PNG siap cetak atau dibagikan."
          >
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={isExportingPng}
              onClick={() => void handleDownloadPngCard()}
              className="border-border bg-surface text-parchment hover:border-gold/40"
            >
              {isExportingPng ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5 text-gold" />
              )}
              Unduh Kartu PNG
            </Button>
          </ActionTooltip>

          {isOwner && (
            <>
              <ActionTooltip
                title="Istirahat Panjang (Long Rest)"
                content="Memulihkan HP hingga penuh, mereset slot spell, dan memulihkan setengah Hit Dice (istirahat 8 jam dalam cerita)."
              >
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={isPending}
                  onClick={handleLongRest}
                  className="border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
                >
                  <Moon className="size-3.5" /> Long Rest
                </Button>
              </ActionTooltip>
              <ActionTooltip content="Ubah Level, XP, atau Hit Dice karaktermu saat naik tingkat">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setEditLevelOpen(true)}
                  className="border-border bg-surface text-parchment"
                >
                  <Pencil className="size-3" /> Level / XP / Hit Dice
                </Button>
              </ActionTooltip>
              <ActionTooltip content="Hapus karakter ini secara permanen">
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={handleDeleteCharacter}
                  aria-label="Hapus karakter"
                  className="text-crimson-soft hover:bg-crimson-rpg/15"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </ActionTooltip>
            </>
          )}
        </div>
      </div>

      {/* Character Identity & Core Combat Stat Banner */}
      <section className="panel-parchment-edge rounded-md p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <CharacterAvatar
                config={character.appearance_config}
                portraitUrl={character.portrait_path}
                speciesSlug={character.species_slug}
                classSlug={character.class_slug}
                name={character.name}
                size="md"
              />
              {(() => {
                const newlyUnlocked = getNewlyUnlockedSkillsAtLevel(
                  character.class_slug,
                  character.level,
                );
                if (newlyUnlocked.length === 0) return null;
                return (
                  <span
                    title={`Terbuka di Lv ${character.level}: ${newlyUnlocked.join(", ")}`}
                    className="absolute -bottom-2 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-gold-bright/85 bg-[#231a09]/95 px-2 py-0.5 text-[9.5px] font-bold text-gold-bright shadow-md"
                  >
                    <Sparkles className="size-3 shrink-0" /> Skill Baru Terbuka!
                  </span>
                );
              })()}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
                  {character.name}
                </h1>
                <PageHelpTooltip pageKey="characterSheet" />
                <Badge className="bg-gold/20 text-gold-bright border border-gold/40">
                  Level {character.level}
                </Badge>
              </div>
              <p className="text-sm text-ink-secondary">
                {character.species_name ?? "Adventurer"}{" "}
                {character.class_name ?? ""}
                {character.subclass_name ? ` (${character.subclass_name})` : ""}
                {character.background_name ? ` · ${character.background_name}` : ""}
              </p>
              <p className="font-mono text-xs text-ink-muted">
                XP: {character.experience_points.toLocaleString()}
                {nextXp ? ` / ${nextXp.toLocaleString()}` : " (Max Level)"} ·{" "}
                {ruleset.shortName}
              </p>
              {factionReputations.length > 0 && (
                <FactionReputationBadges
                  factions={factionReputations}
                  compact
                  className="pt-1"
                />
              )}
            </div>
          </div>

          {/* Core Stat Badges (BG3-style dotted underline tooltips — zero `?` clutter!) */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <div className="rounded border border-gold/40 bg-abyss px-3 py-2 text-center">
              <p className="text-[10px] uppercase text-ink-muted">
                <GlossaryTerm term="ac">AC</GlossaryTerm>
              </p>
              <p className="font-mono text-xl font-bold text-gold-bright inline-flex items-center gap-1">
                <Shield className="size-4 text-gold" /> {liveArmorClass}
              </p>
            </div>

            <div className="rounded border border-border bg-abyss px-3 py-2 text-center">
              <p className="text-[10px] uppercase text-ink-muted">
                <GlossaryTerm term="initiative">Inisiatif</GlossaryTerm>
              </p>
              <button
                type="button"
                disabled={isSkillCheckLocked}
                onClick={() => rollCheck(initMod)}
                title={
                  isSkillCheckLocked
                    ? "Menunggu izin Cek Skill dari DM"
                    : "Lempar Inisiatif (1d20 + DEX)"
                }
                className={cn(
                  "font-mono text-xl font-bold transition-colors",
                  isSkillCheckLocked
                    ? "text-ink-muted cursor-not-allowed"
                    : "text-parchment hover:text-gold-bright",
                )}
              >
                {formatModifier(initMod)}
              </button>
            </div>

            <div className="rounded border border-border bg-abyss px-3 py-2 text-center">
              <p className="text-[10px] uppercase text-ink-muted">
                <GlossaryTerm term="speed">Kecepatan</GlossaryTerm>
              </p>
              <p className="font-mono text-xl font-bold text-parchment">
                <GlossaryTerm term="sq">
                  {formatSquaresLabel(character.speed)}
                </GlossaryTerm>
              </p>
            </div>

            <div className="rounded border border-border bg-abyss px-3 py-2 text-center">
              <p className="text-[10px] uppercase text-ink-muted">
                <GlossaryTerm term="proficiency">Profisiensi</GlossaryTerm>
              </p>
              <p className="font-mono text-xl font-bold text-gold">
                {formatModifier(profBonus)}
              </p>
            </div>
          </div>
        </div>

        {/* Hit Points, Temp HP, Hit Dice & Death Saves Bar */}
        <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-parchment">
                <Heart className="size-4 text-emerald-soft" />{" "}
                <GlossaryTerm term="hp">Hit Points</GlossaryTerm>:{" "}
                <span className="font-mono text-base">
                  {liveHpCurrent} / {liveHpMax}
                </span>
                {liveHpTemp > 0 && (
                  <span className="rounded bg-gold/20 px-1.5 py-0.5 font-mono text-gold-bright">
                    +{liveHpTemp} Temp
                  </span>
                )}
              </span>

              <span className="font-mono text-ink-muted">
                Hit Dice: {character.level - character.hit_dice_used}/
                {character.level} d{character.hit_die}
              </span>
            </div>

            <Progress value={hpPct} className="h-2.5 bg-surface" />

            {isCampaignDm ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Input
                  type="number"
                  min={1}
                  max={500}
                  value={hpInput}
                  onChange={(e) => setHpInput(e.target.value)}
                  aria-label="HP amount"
                  className="h-8 w-20 bg-surface border-border font-mono text-xs"
                />
                <Button
                  type="button"
                  size="xs"
                  disabled={isPending}
                  onClick={() => handleHpDelta(-1)}
                  className="bg-crimson-rpg text-parchment hover:bg-crimson-rpg/90"
                >
                  Damage
                </Button>
                <Button
                  type="button"
                  size="xs"
                  disabled={isPending}
                  onClick={() => handleHpDelta(1)}
                  className="bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90"
                >
                  Heal
                </Button>

                <div className="ml-auto flex items-center gap-1.5">
                  <Input
                    type="number"
                    min={0}
                    max={200}
                    value={tempHpInput}
                    onChange={(e) => setTempHpInput(e.target.value)}
                    placeholder="Temp"
                    className="h-8 w-16 bg-surface border-border font-mono text-xs"
                  />
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={isPending}
                    onClick={handleSaveTempHp}
                    className="border-border bg-surface text-xs"
                  >
                    Set Temp HP
                  </Button>
                </div>
              </div>
            ) : (
              <p className="flex items-center gap-1.5 pt-0.5 text-[11px] text-ink-muted">
                <Lock className="size-3 shrink-0 text-gold/75" />
                <span>
                  HP &amp; Temp HP dikelola DM — pulihkan lewat Potion, Spell Heal, atau Short/Long Rest.
                </span>
              </p>
            )}
          </div>

          {/* Death Saving Throws & Conditions (BG3 dotted-underline tooltips) */}
          <div className="space-y-2.5 lg:col-span-5">
            <div className="flex items-center justify-between rounded border border-border bg-abyss/70 px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
                <Skull className="size-3.5 text-crimson-soft" />
                <GlossaryTerm term="death_saves">Death Saves</GlossaryTerm>
              </span>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-emerald-soft">Succ</span>
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!isCampaignDm}
                      onClick={() =>
                        updateDeathSave(
                          "success",
                          liveDeathSuccesses === n ? n - 1 : n,
                        )
                      }
                      className={cn(
                        "size-3.5 rounded-full border",
                        n <= liveDeathSuccesses
                          ? "border-emerald-soft bg-emerald-soft"
                          : "border-border bg-surface",
                      )}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-crimson-soft">Fail</span>
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!isCampaignDm}
                      onClick={() =>
                        updateDeathSave(
                          "failure",
                          liveDeathFailures === n ? n - 1 : n,
                        )
                      }
                      className={cn(
                        "size-3.5 rounded-full border",
                        n <= liveDeathFailures
                          ? "border-crimson-soft bg-crimson-soft"
                          : "border-border bg-surface",
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {DND_CONDITIONS.slice(0, 10).map((cond) => {
                const active = liveConditions.includes(cond);
                return (
                  <div
                    key={cond}
                    className={cn(
                      "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] transition-colors",
                      active
                        ? "border-crimson-soft bg-crimson-rpg/25 text-parchment font-semibold"
                        : "border-border bg-obsidian text-ink-muted hover:text-ink-secondary",
                    )}
                  >
                    <GlossaryTerm term={cond.toLowerCase()} className="text-[10px]">
                      {cond}
                    </GlossaryTerm>
                    {isCampaignDm && (
                      <button
                        type="button"
                        onClick={() => toggleCondition(cond)}
                        aria-label={`${active ? "Hapus" : "Aktifkan"} kondisi ${cond}`}
                        className="ml-0.5 text-[9px] text-gold hover:text-gold-bright"
                      >
                        {active ? "×" : "+"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Progressive Disclosure: 4 Compact Character Sheet Tabs */}
      <Tabs defaultValue="stats" className="panel-stone rounded-md p-3.5 sm:p-5">
        <TabsList className="mb-4 flex h-auto w-full flex-nowrap justify-start gap-1 overflow-x-auto no-scrollbar bg-abyss border border-border p-1">
          <TabsTrigger value="stats" className="shrink-0 inline-flex items-center gap-1.5 text-xs">
            <BarChart3 className="size-3.5 shrink-0 text-gold" />
            Ringkasan &amp; Stats
          </TabsTrigger>
          <TabsTrigger value="actions" className="shrink-0 inline-flex items-center gap-1.5 text-xs">
            <Swords className="size-3.5 shrink-0 text-gold" />
            Aksi &amp; Spell ({computedAttacks.length + spells.length})
          </TabsTrigger>
          <TabsTrigger value="inventory" className="shrink-0 inline-flex items-center gap-1.5 text-xs">
            <Backpack className="size-3.5 shrink-0 text-gold" />
            Inventory &amp; Companion ({liveInventory.length})
          </TabsTrigger>
          <TabsTrigger value="features" className="shrink-0 inline-flex items-center gap-1.5 text-xs">
            <BookOpen className="size-3.5 shrink-0 text-gold" />
            Fitur &amp; Catatan
          </TabsTrigger>
          <TabsTrigger value="progression" className="shrink-0 inline-flex items-center gap-1.5 text-xs">
            <TrendingUp className="size-3.5 shrink-0 text-gold" />
            Progres Kelas
          </TabsTrigger>
          <TabsTrigger value="history" className="shrink-0 inline-flex items-center gap-1.5 text-xs">
            <ScrollText className="size-3.5 shrink-0 text-gold" />
            Riwayat Aksi &amp; Item ({sheet.activityLogs.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: RINGKASAN & STATS (Abilities, Saving Throws, Skills) */}
        <TabsContent value="stats" className="space-y-5">
          {isSkillCheckLocked && (
            <div className="flex items-center gap-2 rounded-md border border-gold/30 bg-gold/5 px-3 py-2 text-xs text-ink-secondary">
              <Lock className="size-3.5 shrink-0 text-gold" />
              <span>
                Tombol lempar <strong className="text-parchment">Cek Skill &amp; Atribut</strong> terkunci — <strong className="text-gold-bright">Menunggu izin Cek Skill dari DM</strong>. (Serangan &amp; Spell tetap bebas dipakai di tab Aksi &amp; Spell.)
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Ability Scores + Saving Throws */}
            <div className="space-y-5 lg:col-span-5">
              {/* 6 Ability Scores */}
              <section className="rounded-md border border-border bg-abyss/50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-parchment">
                    Ability Scores
                  </h2>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setEditAbilitiesOpen(true)}
                      className="text-xs text-gold hover:underline"
                    >
                      Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {ABILITIES.map((ab) => {
                    const score = liveAbilities[ab];
                    const mod = abilityModifier(score);
                    return (
                      <div
                        key={ab}
                        className={cn(
                          "rounded border border-border bg-abyss/80 p-2 text-center transition-colors space-y-0.5",
                          isSkillCheckLocked ? "opacity-85" : "hover:border-gold",
                        )}
                      >
                        <div className="text-[10px] font-semibold uppercase text-ink-muted flex items-center justify-center gap-0.5">
                          <GlossaryTerm term={ab}>{ab.toUpperCase()}</GlossaryTerm>
                          {isSkillCheckLocked && <Lock className="size-2.5 text-gold/70" />}
                        </div>
                        <button
                          type="button"
                          disabled={isSkillCheckLocked}
                          onClick={() => rollCheck(mod)}
                          title={
                            isSkillCheckLocked
                              ? "Menunggu izin Cek Skill dari DM"
                              : `Lempar cek ${ABILITY_NAMES[ab]} (1d20 ${formatModifier(mod)})`
                          }
                          className={cn(
                            "block w-full focus:outline-none",
                            isSkillCheckLocked && "cursor-not-allowed",
                          )}
                        >
                          <p className="font-display text-xl font-bold text-gold-bright">
                            {formatModifier(mod)}
                          </p>
                          <p className="font-mono text-xs text-ink-secondary">{score}</p>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Saving Throws */}
              <section className="rounded-md border border-border bg-abyss/50 p-4 space-y-2.5">
                <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-parchment">
                  <GlossaryTerm term="saving_throw">Saving Throws</GlossaryTerm>
                </h2>
                <div className="grid grid-cols-2 gap-1.5">
                  {ABILITIES.map((ab) => {
                    const isProf = normalizedSavingThrowProfs.has(ab);
                    const mod = savingThrowModifier(
                      liveAbilities[ab],
                      character.level,
                      isProf,
                    );
                    return (
                      <ActionTooltip
                        key={ab}
                        content={
                          isSkillCheckLocked
                            ? "Menunggu izin Cek Skill dari DM"
                            : `Lempar ${ABILITY_NAMES[ab]} Saving Throw`
                        }
                      >
                        <button
                          type="button"
                          disabled={isSkillCheckLocked}
                          onClick={() => rollCheck(mod)}
                          className={cn(
                            "flex items-center justify-between rounded border px-2.5 py-1.5 text-xs transition-colors",
                            isProf
                              ? "border-gold/40 bg-obsidian text-parchment"
                              : "border-border bg-abyss/50 text-ink-secondary",
                            isSkillCheckLocked
                              ? "opacity-75 cursor-not-allowed"
                              : "hover:border-gold",
                          )}
                        >
                          <span className="uppercase">{ab}</span>
                          <span className="font-mono font-semibold text-gold-bright inline-flex items-center gap-1">
                            {isSkillCheckLocked && <Lock className="size-2.5 text-ink-muted" />}
                            {formatModifier(mod)}
                          </span>
                        </button>
                      </ActionTooltip>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Right: Skills + Quick Sort + Passive Perception */}
            <section className="rounded-md border border-border bg-abyss/50 p-4 space-y-3 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-parchment">
                  Skills
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center rounded-md border border-border bg-obsidian p-0.5 text-[10.5px]">
                    {SKILL_SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSkillSort(opt.id)}
                        className={cn(
                          "rounded px-2 py-0.5 font-semibold transition-colors",
                          skillSort === opt.id
                            ? "bg-gold text-abyss"
                            : "text-ink-secondary hover:text-parchment",
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-gold">
                    <Eye className="size-3.5" />{" "}
                    <GlossaryTerm term="passive_perception">
                      Passive {passPerc}
                    </GlossaryTerm>
                  </span>
                </div>
              </div>

              <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {sortSkillItems(
                  ruleset.skills.map((sk) => {
                    const prof = (skillMap.get(sk.key) ??
                      "none") as SkillProficiencyLevel;
                    const modifier = skillModifier(
                      liveAbilities[sk.ability],
                      character.level,
                      prof,
                    );
                    return { ...sk, prof, modifier };
                  }),
                  skillSort,
                ).map((sk) => {
                  const { prof, modifier: mod } = sk;
                  return (
                    <li
                      key={sk.key}
                      className="flex items-center justify-between rounded border border-border/60 bg-abyss/60 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          disabled={!isOwner}
                          onClick={() => cycleSkillProficiency(sk.key)}
                          title="Cycle proficiency (None → Proficient → Expertise)"
                          className={cn(
                            "size-3 shrink-0 rounded-full border",
                            prof === "expertise"
                              ? "border-gold bg-gold"
                              : prof === "proficient"
                                ? "border-emerald-soft bg-emerald-soft"
                                : "border-border bg-surface",
                          )}
                        />
                        <GlossaryTerm
                          term={sk.key}
                          className="truncate text-parchment"
                        >
                          {sk.name}
                        </GlossaryTerm>
                        <GlossaryTerm
                          term={sk.ability}
                          className="font-mono text-[10px] uppercase text-ink-muted shrink-0"
                        >
                          {sk.ability}
                        </GlossaryTerm>
                        {prof === "expertise" && (
                          <GlossaryTerm
                            term="expertise"
                            className="inline-flex items-center text-[10px] font-bold text-gold shrink-0"
                          >
                            <Star className="size-3 fill-gold text-gold" />
                          </GlossaryTerm>
                        )}
                      </div>

                      <ActionTooltip
                        content={
                          isSkillCheckLocked
                            ? "Menunggu izin Cek Skill dari DM"
                            : `Lempar ${sk.name} (1d20 ${formatModifier(mod)})`
                        }
                      >
                        <button
                          type="button"
                          disabled={isSkillCheckLocked}
                          onClick={() => rollCheck(mod)}
                          className={cn(
                            "font-mono font-semibold inline-flex items-center gap-1 shrink-0",
                            isSkillCheckLocked
                              ? "text-ink-muted cursor-not-allowed"
                              : "text-gold-bright hover:underline",
                          )}
                        >
                          {isSkillCheckLocked && <Lock className="size-2.5" />}
                          {formatModifier(mod)}
                        </button>
                      </ActionTooltip>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </TabsContent>

        {/* TAB 2: AKSI & SPELL (Attacks + Spellbook — always usable during Combat!) */}
        <TabsContent value="actions" className="space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-parchment flex items-center gap-2">
                <Swords className="size-4 text-gold" /> Serangan Senjata (Equipped)
              </h2>
              <span className="text-xs text-ink-muted">
                Equip senjata di tab Inventory untuk menambah opsi serangan
              </span>
            </div>

            <div className="space-y-2.5">
              {computedAttacks.map((atk) => (
                <div
                  key={atk.name}
                  className="flex flex-col gap-2 rounded-md border border-border bg-abyss/70 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-parchment">
                      {atk.name}
                    </p>
                    <p className="text-xs text-ink-muted uppercase">
                      {atk.abilityUsed} · {atk.damageType}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => openDiceDrawer(atk.attackRollNotation)}
                      className="bg-gold text-abyss font-mono font-semibold hover:bg-gold-bright"
                    >
                      <Dices className="size-3.5" /> Hit {atk.toHitFormatted}
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => openDiceDrawer(atk.damageNotation)}
                      className="border-border bg-surface font-mono text-parchment"
                    >
                      Dmg {atk.damageNotation}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-border pt-5">
            <SpellbookTab
              character={character}
              isOwner={isOwner}
              isCampaignDm={sheet.isCampaignDm}
              hasActiveCombat={sheet.hasActiveCombat}
              abilities={liveAbilities}
              characterSpells={spells}
              compendiumSpells={sheet.compendiumSpells}
            />
          </div>
        </TabsContent>

        {/* TAB 3: INVENTORY & COMPANION */}
        <TabsContent value="inventory" className="space-y-4">
          {companionFeature && (
            <div className="flex items-start gap-3 rounded-md border border-emerald-rpg/45 bg-emerald-rpg/10 p-3.5">
              <PawPrint className="mt-0.5 size-5 shrink-0 text-emerald-soft" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-display text-sm font-semibold text-emerald-soft">
                  Companion Aktif: {companionFeature.name}
                </p>
                {companionFeature.description && (
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    {companionFeature.description}
                  </p>
                )}
              </div>
            </div>
          )}

          <InventoryTab
            character={character}
            isOwner={isOwner}
            isCampaignDm={sheet.isCampaignDm}
            strengthScore={liveAbilities.str}
            inventory={liveInventory}
            compendiumItems={sheet.compendiumItems}
            onInventoryChange={(nextItems) =>
              setInvOverride({ propSig: invPropSig, items: nextItems })
            }
          />
        </TabsContent>

        {/* TAB 4: FITUR & CATATAN */}
        <TabsContent value="features">
          <FeaturesNotesTab
            character={character}
            isOwner={isOwner}
            features={features}
            initialPrivateNotes={sheet.privateNotes}
          />
        </TabsContent>

        {/* TAB 5: RIWAYAT AKSI & ITEM (Combat & Pemakaian Item untuk Semua Karakter) */}
        <TabsContent value="history" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="inline-flex items-center gap-2 font-display text-base font-semibold text-gold-bright">
                <ScrollText className="size-4 shrink-0 text-gold" />
                Riwayat Aksi Combat &amp; Pemakaian Item
              </h2>
              <p className="text-xs text-ink-secondary">
                Catatan kronologis serangan, spell, amunisi, konsumsi item, dan paket yang dibuka oleh{" "}
                <span className="font-semibold text-parchment">{character.name}</span>.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 rounded-md border border-border bg-abyss p-1 text-xs">
              {(
                [
                  ["all", "Semua"],
                  ["combat", "Combat & Spell"],
                  ["item", "Pemakaian Item"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setHistoryFilter(key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors",
                    historyFilter === key
                      ? "bg-gold text-abyss font-semibold"
                      : "text-ink-secondary hover:text-parchment",
                  )}
                >
                  {key === "combat" && <Swords className="size-3.5 shrink-0" />}
                  {key === "item" && <Backpack className="size-3.5 shrink-0" />}
                  {label}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const filteredLogs = sheet.activityLogs.filter((entry) =>
              historyFilter === "all" ? true : entry.category === historyFilter,
            );
            if (filteredLogs.length === 0) {
              return (
                <div className="rounded-md border border-dashed border-border bg-abyss/60 px-4 py-8 text-center text-xs text-ink-muted">
                  Belum ada riwayat {historyFilter === "item" ? "pemakaian item" : historyFilter === "combat" ? "aksi combat" : "aksi atau item"} tercatat untuk{" "}
                  {character.name}. Riwayat tercatat otomatis setiap kali menyerang, merapal spell, memakai amunisi/consumable, atau membuka paket perlengkapan.
                </div>
              );
            }
            return (
              <div className="max-h-[420px] space-y-2 overflow-y-auto overscroll-contain pr-1">
                {filteredLogs.map((entry) => {
                  const isItem = entry.category === "item";
                  const dateLabel = new Date(entry.created_at).toLocaleString(
                    "id-ID",
                    {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    },
                  );
                  return (
                    <div
                      key={`${entry.id}-${entry.created_at}`}
                      className={cn(
                        "flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-xs",
                        isItem
                          ? "border-amber-400/35 bg-amber-500/5"
                          : "border-border bg-abyss/75",
                      )}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className={cn(
                              "inline-flex items-center gap-1 px-1.5 py-0 text-[10px] font-semibold",
                              isItem
                                ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                                : "border-gold/40 bg-gold/10 text-gold-bright",
                            )}
                          >
                            {isItem ? (
                              <>
                                <Backpack className="size-3 shrink-0" /> Item
                              </>
                            ) : (
                              <>
                                <Swords className="size-3 shrink-0" /> Combat
                              </>
                            )}
                          </Badge>
                          <span className="font-mono text-[10px] text-ink-muted">
                            {dateLabel}
                          </span>
                        </div>
                        <p className="whitespace-normal break-words leading-relaxed text-parchment">
                          {entry.summary}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </TabsContent>

        {/* TAB: PROGRES KELAS PER LEVEL (Timeline + GlossaryTerm) */}
        <TabsContent value="progression" className="space-y-4">
          {(() => {
            const timeline = getClassProgressionTimeline(character.class_slug);
            const rangerFreeMarks = getRangerFavoredEnemyFreeCasts(
              character.class_slug,
              character.level,
            );
            const nextMilestone = timeline.find(
              (f) => f.level > character.level,
            );
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gold/35 bg-abyss/80 px-3.5 py-3">
                  <div className="space-y-0.5">
                    <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-gold-bright">
                      <TrendingUp className="size-4 shrink-0 text-gold" />
                      Progres Kelas: {character.class_name ?? "Petualang"} (Level{" "}
                      {character.level})
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      Ketuk nama fitur bergaris titik untuk melihat penjelasan ramah pemula.
                      {nextMilestone && (
                        <>
                          {" "}
                          Target terdekat:{" "}
                          <strong className="text-gold-bright">
                            Level {nextMilestone.level} ({nextMilestone.name})
                          </strong>
                          .
                        </>
                      )}
                    </p>
                  </div>
                  {rangerFreeMarks > 0 && (
                    <Badge className="inline-flex items-center gap-1 border border-emerald-400/60 bg-emerald-500/15 text-emerald-200 text-xs font-semibold">
                      <Target className="size-3.5 shrink-0" /> Favored Enemy: {rangerFreeMarks}× Hunter&apos;s Mark Gratis
                    </Badge>
                  )}
                </div>

                <div className="space-y-2">
                  {timeline.map((feat, idx) => {
                    const isUnlocked = feat.level <= character.level;
                    const isNextLevel = feat.level === character.level + 1;
                    return (
                      <div
                        key={`${feat.level}-${feat.name}-${idx}`}
                        className={cn(
                          "flex flex-col gap-1.5 rounded-md border px-3.5 py-2.5 sm:flex-row sm:items-start sm:justify-between transition-colors",
                          isUnlocked
                            ? "border-emerald-400/45 bg-emerald-950/15"
                            : isNextLevel
                              ? "border-gold/55 bg-gold/10"
                              : "border-border/60 bg-abyss/50 opacity-65",
                        )}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase",
                                isUnlocked
                                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                                  : isNextLevel
                                    ? "bg-gold/25 text-gold-bright border border-gold/50"
                                    : "bg-obsidian text-ink-muted border border-border",
                              )}
                            >
                              Lv {feat.level}
                            </span>
                            <GlossaryTerm
                              term={feat.glossaryKey}
                              className={cn(
                                "font-display text-sm font-bold",
                                isUnlocked
                                  ? "text-parchment"
                                  : isNextLevel
                                    ? "text-gold-bright"
                                    : "text-ink-secondary",
                              )}
                            >
                              {feat.name}
                            </GlossaryTerm>
                            <Badge
                              variant="outline"
                              className="border-border bg-obsidian px-1.5 py-0 text-[9.5px] text-ink-secondary"
                            >
                              {feat.tag}
                            </Badge>
                          </div>
                          <p className="text-xs leading-relaxed text-ink-secondary">
                            {feat.summary}
                          </p>
                        </div>

                        <div className="shrink-0 pt-0.5">
                          {isUnlocked ? (
                            <Badge className="inline-flex items-center gap-1 border border-emerald-400/55 bg-emerald-500/20 text-emerald-200 text-[10px] font-bold">
                              <Check className="size-3 shrink-0" /> Aktif di Level Saat Ini
                            </Badge>
                          ) : isNextLevel ? (
                            <Badge className="inline-flex items-center gap-1 border border-gold/60 bg-gold/20 text-gold-bright text-[10px] font-bold">
                              <Unlock className="size-3 shrink-0" /> Next Level (Lv {feat.level})
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="inline-flex items-center gap-1 border-border bg-obsidian text-ink-muted text-[10px]"
                            >
                              <Lock className="size-3 shrink-0" /> Terkunci (Lv {feat.level})
                            </Badge>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            );
          })()}
        </TabsContent>
      </Tabs>

      {/* Edit Level / XP / Hit Dice Dialog */}
      <Dialog open={editLevelOpen} onOpenChange={setEditLevelOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Advancement &amp; Hit Dice
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveProgression} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="p-lvl">Character Level (1–20)</Label>
              <Input
                id="p-lvl"
                type="number"
                min={1}
                max={20}
                value={lvlVal}
                onChange={(e) => setLvlVal(Number(e.target.value) || 1)}
                className="bg-surface border-border font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="p-xp">Experience Points</Label>
              <Input
                id="p-xp"
                type="number"
                min={0}
                value={xpVal}
                onChange={(e) => setXpVal(Number(e.target.value) || 0)}
                className="bg-surface border-border font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="p-hd">Expended Hit Dice</Label>
              <Input
                id="p-hd"
                type="number"
                min={0}
                max={lvlVal}
                value={hdUsedVal}
                onChange={(e) => setHdUsedVal(Number(e.target.value) || 0)}
                className="bg-surface border-border font-mono"
              />
            </div>
            <DialogFooter>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isPending && <Loader2 className="size-4 animate-spin" />}
                Save Advancement
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Abilities Dialog */}
      <Dialog open={editAbilitiesOpen} onOpenChange={setEditAbilitiesOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Edit Ability Scores
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveAbilities} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {ABILITIES.map((ab) => (
                <div key={ab} className="space-y-1">
                  <Label className="uppercase text-xs">{ABILITY_NAMES[ab]}</Label>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={draftAbilities[ab]}
                    onChange={(e) =>
                      setDraftAbilities((prev) => ({
                        ...prev,
                        [ab]: Math.min(
                          Math.max(Number(e.target.value) || 1, 1),
                          30,
                        ),
                      }))
                    }
                    className="bg-surface border-border font-mono"
                  />
                </div>
              ))}
            </div>
            <DialogFooter>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                Save Scores
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Level Up Confirmation Modal */}
      {levelUpPreview && (
        <Dialog open={levelUpOpen} onOpenChange={setLevelUpOpen}>
          <DialogContent className="max-w-[94vw] sm:max-w-md border-2 border-gold bg-gradient-to-b from-[#251e11] via-obsidian to-[#11151d] text-parchment shadow-2xl">
            <DialogHeader className="text-left space-y-1.5 pr-6">
              <Badge className="w-fit bg-gold text-abyss font-bold text-[10px] uppercase tracking-wider">
                <Sparkles className="mr-1 size-3" />{" "}
                {levelUpPreview.canLevelUpByXp
                  ? "Naik Level (XP)"
                  : "Milestone Level Up (DM)"}
              </Badge>
              <DialogTitle className="font-display text-xl text-gold-bright">
                Naik Level: {character.name} → Lv. {levelUpPreview.nextLevel}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-md border border-border bg-abyss/80 p-3">
                  <p className="text-[10px] uppercase text-ink-muted">Level</p>
                  <p className="mt-0.5 font-display text-lg font-bold text-gold-bright">
                    Lv. {levelUpPreview.currentLevel} → Lv. {levelUpPreview.nextLevel}
                  </p>
                </div>
                <div className="rounded-md border border-border bg-abyss/80 p-3">
                  <p className="text-[10px] uppercase text-ink-muted">
                    Proficiency Bonus
                  </p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-parchment">
                    +{levelUpPreview.oldProfBonus} →{" "}
                    <span
                      className={cn(
                        levelUpPreview.newProfBonus > levelUpPreview.oldProfBonus
                          ? "text-emerald-300"
                          : "text-parchment",
                      )}
                    >
                      +{levelUpPreview.newProfBonus}
                    </span>
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-emerald-rpg/45 bg-emerald-950/25 p-3 flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase text-emerald-300 font-semibold">
                    Kenaikan HP Otomatis (d{character.hit_die} + CON{" "}
                    {formatModifier(abilityModifier(abilities.con))})
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-parchment">
                    HP Max: {levelUpPreview.oldMaxHp} → {levelUpPreview.newMaxHp}{" "}
                    <span className="text-emerald-300">
                      (+{levelUpPreview.hpGain} HP)
                    </span>
                  </p>
                  <p className="text-[11px] text-ink-secondary">
                    HP Saat Ini juga langsung bertambah: {levelUpPreview.oldCurrentHp} →{" "}
                    {levelUpPreview.newCurrentHp}
                  </p>
                </div>
                <Heart className="size-5 shrink-0 text-emerald-400" />
              </div>

              {levelUpPreview.spellSlotChanges.length > 0 && (
                <div className="rounded-md border border-sky-400/40 bg-sky-950/25 p-3 space-y-1.5">
                  <p className="text-[10px] uppercase text-sky-300 font-semibold">
                    Pembaruan Spell Slots ({ruleset.shortName})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {levelUpPreview.spellSlotChanges.map((sc) => (
                      <Badge
                        key={sc.spellLevel}
                        variant="outline"
                        className={cn(
                          "font-mono text-[11px]",
                          sc.newMax > sc.oldMax
                            ? "border-sky-400/70 bg-sky-500/20 text-sky-200"
                            : "border-border bg-abyss text-ink-secondary",
                        )}
                      >
                        Lv.{sc.spellLevel}: {sc.oldMax} → {sc.newMax}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLevelUpOpen(false)}
                className="border-border bg-abyss text-parchment"
              >
                Batal
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={handleConfirmLevelUp}
                className="bg-gold text-abyss font-bold hover:bg-gold-bright"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                Konfirmasi Naik ke Lv. {levelUpPreview.nextLevel}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
