"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  Heart,
  Loader2,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import type { CharacterBuilderCompendium } from "@/lib/data/character-data";
import type { GlobalRacePortraitRow } from "@/types/database";
import { createFullCharacterAction } from "../actions";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  ABILITIES,
  getRuleset,
  isRulesetId,
  type Ability,
  type RulesetId,
} from "@/game/rulesets";
import {
  abilityModifier,
  formatModifier,
  proficiencyBonus,
} from "@/game/rules/core";
import {
  buildEquippedArmorInputs,
  calculateArmorClass,
  calculateInventorySummary,
  calculateMaxHp,
  calculatePerLevelHpBonus,
  calculatePointBuySpent,
  initiativeModifier,
  passivePerception,
  savingThrowModifier,
  skillModifier,
  validateAbilityAllocation,
  type AbilityAllocationMethod,
  type AbilityScores,
} from "@/game/character/calculations";
import {
  getClassStarterPackItems,
  getRecommendedStarterSpellIds,
} from "@/game/character/starter-packs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { FantasySelect } from "@/components/ui/fantasy-select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { SpellActionBadge } from "@/components/spells/spell-action-badge";
import { SpellDetailTooltip } from "@/components/spells/spell-detail-tooltip";
import { formatSpellQuickSummary } from "@/game/combat/spell-mechanics";
import { getSpellRangeSquares } from "@/game/rules/grid-units";
import { ItemDetailTooltip } from "@/components/items/item-detail-tooltip";
import { AppearanceStudio } from "@/components/characters/appearance-studio";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import {
  CLASS_FRAME_MAP,
  defaultAppearanceFor,
  resolvePortraitForSpecies,
  resolvePresetPortraitPath,
  type CharacterAppearanceConfig,
} from "@/components/characters/appearance-types";
import { useI18n } from "@/lib/i18n/use-i18n";
import {
  translateBackgroundDesc,
  translateBackgroundFeature,
  translateClassDesc,
  translateClassFeature,
  translateProficiency,
  translateSpeciesDesc,
  translateSpeciesTrait,
} from "@/lib/i18n/srd-id";
import { cn } from "@/lib/utils";

const STEPS = [
  { num: 1, title: "Identity" },
  { num: 2, title: "Species" },
  { num: 3, title: "Class" },
  { num: 4, title: "Background" },
  { num: 5, title: "Abilities" },
  { num: 6, title: "Skills" },
  { num: 7, title: "Equipment" },
  { num: 8, title: "Review" },
] as const;

const ALIGNMENTS = [
  "Lawful Good",
  "Neutral Good",
  "Chaotic Good",
  "Lawful Neutral",
  "True Neutral",
  "Chaotic Neutral",
  "Lawful Evil",
  "Neutral Evil",
  "Chaotic Evil",
  "Unaligned",
];

type TraitItem = { name: string; summary?: string; description?: string; level?: number };

export function CharacterWizard({
  userId,
  campaigns,
  defaultCampaignId,
  compendium,
  globalRacePortraits = [],
}: {
  userId: string;
  campaigns: { id: string; name: string }[];
  defaultCampaignId: string | null;
  compendium: CharacterBuilderCompendium;
  globalRacePortraits?: GlobalRacePortraitRow[];
}) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const rulesetId: RulesetId = isRulesetId(compendium.rulesetId)
    ? compendium.rulesetId
    : "dnd5e-2024";
  const ruleset = getRuleset(rulesetId);

  const [step, setStep] = useState<number>(1);
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);

  // Step 1: Identity & RPG Appearance
  const [name, setName] = useState("");
  const [portraitUrl, setPortraitUrl] = useState("");
  const [genderChoice, setGenderChoice] = useState<"male" | "female" | "custom">("male");
  const [customGender, setCustomGender] = useState("");
  const [alignment, setAlignment] = useState("Neutral Good");
  const [age, setAge] = useState("");
  const [appearance, setAppearance] = useState("");
  const [personalityTraits, setPersonalityTraits] = useState("");
  const [backstory, setBackstory] = useState("");
  const [level, setLevel] = useState<number>(1);
  const [campaignId, setCampaignId] = useState<string>(defaultCampaignId ?? "");

  // Step 2: Species
  const [speciesSlug, setSpeciesSlug] = useState<string>(
    compendium.species[0]?.slug ?? "human",
  );

  // Step 3: Class & Subclass
  const [classSlug, setClassSlug] = useState<string>(
    compendium.classes.find((c) => c.slug === "fighter")?.slug ??
      compendium.classes[0]?.slug ??
      "fighter",
  );
  const [subclassSlug, setSubclassSlug] = useState<string>("");

  const [appearanceConfig, setAppearanceConfig] =
    useState<CharacterAppearanceConfig>(() =>
      defaultAppearanceFor(
        compendium.species[0]?.slug ?? "human",
        "fighter",
        "masculine",
      ),
    );

  function handleGenderChoiceChange(choice: "male" | "female" | "custom") {
    setGenderChoice(choice);
    if (choice === "male" || choice === "female") {
      const nextGender = choice === "female" ? "feminine" : "masculine";
      setAppearanceConfig((prev) => {
        const matched = resolvePortraitForSpecies(prev.speciesSlug, nextGender);
        return {
          ...prev,
          gender: nextGender,
          portraitKey: matched.key,
          attireStyle: matched.archetype,
          expression: matched.hasExpressions ? (prev.expression ?? 1) : 1,
        };
      });
    }
  }

  const resolvedGenderPresentation =
    genderChoice === "male"
      ? t.builder.genderMale
      : genderChoice === "female"
        ? t.builder.genderFemale
        : customGender.trim();

  function selectSpeciesWithVisual(slug: string) {
    setSpeciesSlug(slug);
    setAppearanceConfig((prev) => {
      const matched = resolvePortraitForSpecies(slug, prev.gender);
      return {
        ...prev,
        speciesSlug: slug,
        portraitKey: matched.key,
        colorTone: matched.defaultTone ?? "natural",
        attireStyle: matched.archetype,
      };
    });
  }

  // Step 4: Background
  const [backgroundSlug, setBackgroundSlug] = useState<string>(
    compendium.backgrounds[0]?.slug ?? "soldier",
  );

  // Step 5: Ability Scores
  const [allocationMethod, setAllocationMethod] =
    useState<AbilityAllocationMethod>("standard_array");
  const [abilities, setAbilities] = useState<AbilityScores>({
    str: 15,
    dex: 14,
    con: 13,
    int: 12,
    wis: 10,
    cha: 8,
  });

  // Step 6: Chosen Class Skills & Expertise
  const [chosenClassSkills, setChosenClassSkills] = useState<string[]>([]);
  const [expertiseSkills, setExpertiseSkills] = useState<string[]>([]);
  const [extraLanguage, setExtraLanguage] = useState<string>("Elvish");

  // Step 7: Starting Equipment & Spells
  const [itemSearch, setItemSearch] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>(() => {
    const defaultClass =
      compendium.classes.find((c) => c.slug === "fighter") ?? compendium.classes[0];
    if (!defaultClass) return [];
    const slugSet = new Set(defaultClass.starting_equipment_slugs);
    return compendium.items.filter((i) => slugSet.has(i.slug)).map((i) => i.id);
  });
  const [startingGold, setStartingGold] = useState<number>(15);
  const [selectedSpellIds, setSelectedSpellIds] = useState<string[]>(() => {
    const defaultClass =
      compendium.classes.find((c) => c.slug === "fighter") ?? compendium.classes[0];
    return getRecommendedStarterSpellIds(defaultClass?.slug, compendium.spells);
  });

  // Active reference records
  const selectedSpecies = useMemo(
    () =>
      compendium.species.find((s) => s.slug === speciesSlug) ??
      compendium.species[0]!,
    [compendium.species, speciesSlug],
  );
  const selectedClass = useMemo(
    () =>
      compendium.classes.find((c) => c.slug === classSlug) ??
      compendium.classes[0]!,
    [compendium.classes, classSlug],
  );
  const availableSubclasses = useMemo(
    () => compendium.subclasses.filter((sc) => sc.class_slug === selectedClass?.slug),
    [compendium.subclasses, selectedClass],
  );
  const selectedSubclass = useMemo(
    () => availableSubclasses.find((sc) => sc.slug === subclassSlug) ?? null,
    [availableSubclasses, subclassSlug],
  );
  const selectedBackground = useMemo(
    () =>
      compendium.backgrounds.find((b) => b.slug === backgroundSlug) ??
      compendium.backgrounds[0]!,
    [compendium.backgrounds, backgroundSlug],
  );

  // Apply recommended equipment & starter spells when switching class (keep Race portrait untouched!)
  function selectClassCard(slug: string) {
    setClassSlug(slug);
    setSubclassSlug("");
    setChosenClassSkills([]);
    setExpertiseSkills([]);
    setSelectedSpellIds(getRecommendedStarterSpellIds(slug, compendium.spells));
    setAppearanceConfig((prev) => ({
      ...prev,
      frameTheme: CLASS_FRAME_MAP[slug] ?? "jrpg_gold",
    }));
    const cls = compendium.classes.find((c) => c.slug === slug);
    if (cls) {
      const slugSet = new Set(cls.starting_equipment_slugs);
      setSelectedItemIds(
        compendium.items.filter((i) => slugSet.has(i.slug)).map((i) => i.id),
      );
    }
  }

  // Combined skill proficiencies (Background + Class choices)
  const backgroundSkillSet = useMemo(
    () => new Set(selectedBackground?.skill_proficiencies ?? []),
    [selectedBackground],
  );
  const allProficientSkills = useMemo(() => {
    return Array.from(
      new Set([...(selectedBackground?.skill_proficiencies ?? []), ...chosenClassSkills]),
    );
  }, [selectedBackground, chosenClassSkills]);

  // Languages & Tools
  const computedLanguages = useMemo(() => {
    const base = (selectedSpecies?.languages ?? ["Common"]).map((lang) =>
      lang.includes("choice") ? extraLanguage || "Dwarvish" : lang,
    );
    return Array.from(new Set(base));
  }, [selectedSpecies, extraLanguage]);

  const computedTools = useMemo(() => {
    const list = [...(selectedBackground?.tool_proficiencies ?? [])];
    if (selectedClass?.slug === "rogue" && !list.includes("Thieves' Tools")) {
      list.push("Thieves' Tools");
    }
    return list;
  }, [selectedBackground, selectedClass]);

  // Derived Statistics Preview
  const selectedItems = useMemo(() => {
    const idSet = new Set(selectedItemIds);
    return compendium.items.filter((i) => idSet.has(i.id));
  }, [compendium.items, selectedItemIds]);

  const derivedAc = useMemo(() => {
    const eq = buildEquippedArmorInputs(
      selectedItems.map((item) => ({
        name: item.name,
        category: item.category,
        equipped: true,
        armor_class_base: item.armor_class_base,
        dex_cap: item.dex_cap,
        magic_bonus: item.magic_bonus,
      })),
    );
    return calculateArmorClass(abilities, eq, selectedClass?.slug);
  }, [selectedItems, abilities, selectedClass]);

  const derivedMaxHp = useMemo(() => {
    const bonus = calculatePerLevelHpBonus(
      selectedSpecies?.slug,
      selectedSubclass?.slug,
      level,
    );
    return calculateMaxHp(
      selectedClass?.hit_die ?? 8,
      level,
      abilities.con,
      bonus,
    );
  }, [selectedClass, selectedSpecies, selectedSubclass, level, abilities.con]);

  const perceptionProf = expertiseSkills.includes("perception")
    ? "expertise"
    : allProficientSkills.includes("perception")
      ? "proficient"
      : "none";

  const derivedPassivePerception = passivePerception(
    abilities.wis,
    level,
    perceptionProf,
  );

  const allocationValidation = validateAbilityAllocation(
    abilities,
    allocationMethod,
    rulesetId,
  );
  const pointBuyInfo = calculatePointBuySpent(abilities, rulesetId);

  const autoStarterPackItems = useMemo(
    () =>
      getClassStarterPackItems(selectedClass?.slug, {
        selectedItemSlugs: selectedItems.map((i) => i.slug),
        existingItemNames: selectedItems.map((i) => i.name),
      }),
    [selectedClass, selectedItems],
  );

  const inventoryPreview = calculateInventorySummary(
    [
      ...selectedItems.map((i) => ({ quantity: 1, weight: Number(i.weight) })),
      ...autoStarterPackItems.map((p) => ({
        quantity: p.quantity,
        weight: p.weight,
      })),
    ],
    abilities.str,
    { cp: 0, sp: 0, ep: 0, gp: startingGold, pp: 0 },
    rulesetId,
  );

  // Spells available to the chosen class
  const classSpells = useMemo(() => {
    if (!selectedClass || selectedClass.spellcaster_progression === "none") {
      return [];
    }
    const maxSpellLevel =
      selectedClass.spellcaster_progression === "full"
        ? Math.min(5, Math.ceil(level / 2))
        : selectedClass.spellcaster_progression === "pact"
          ? Math.min(5, Math.ceil(level / 2))
          : Math.min(3, Math.ceil(level / 4));
    return compendium.spells.filter(
      (sp) =>
        sp.classes.includes(selectedClass.slug) && sp.level <= maxSpellLevel,
    );
  }, [compendium.spells, selectedClass, level]);

  async function handlePortraitUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t.builder.toastPortraitTooLarge);
      e.target.value = "";
      return;
    }

    setIsUploading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `${userId}/${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("portraits")
        .upload(filePath, file, { upsert: true });
      if (uploadErr) {
        toast.error(uploadErr.message);
        return;
      }
      const { data } = supabase.storage.from("portraits").getPublicUrl(filePath);
      setPortraitUrl(data.publicUrl);
      toast.success(t.builder.toastPortraitUploaded);
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  }

  function handleAbilityMethodChange(method: AbilityAllocationMethod) {
    setAllocationMethod(method);
    if (method === "standard_array") {
      setAbilities({ str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 });
    } else if (method === "point_buy") {
      setAbilities({ str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 });
    }
  }

  function assignStandardArrayScore(ability: Ability, newVal: number) {
    setAbilities((prev) => {
      const swapEntry = ABILITIES.find(
        (other) => other !== ability && prev[other] === newVal,
      );
      if (swapEntry) {
        return {
          ...prev,
          [ability]: newVal,
          [swapEntry]: prev[ability],
        };
      }
      return { ...prev, [ability]: newVal };
    });
  }

  function toggleClassSkill(skillKey: string) {
    if (backgroundSkillSet.has(skillKey)) return;
    setChosenClassSkills((prev) => {
      if (prev.includes(skillKey)) {
        setExpertiseSkills((exp) => exp.filter((k) => k !== skillKey));
        return prev.filter((k) => k !== skillKey);
      }
      if (prev.length >= (selectedClass?.skill_choice_count ?? 2)) {
        toast.info(
          t.builder.toastClassSkillLimit.replace(
            "{count}",
            String(selectedClass?.skill_choice_count ?? 2),
          ),
        );
        return prev;
      }
      return [...prev, skillKey];
    });
  }

  function toggleExpertise(skillKey: string) {
    if (!allProficientSkills.includes(skillKey)) return;
    const maxExp = selectedClass?.expertise_count ?? 0;
    if (maxExp <= 0) return;
    setExpertiseSkills((prev) => {
      if (prev.includes(skillKey)) return prev.filter((k) => k !== skillKey);
      if (prev.length >= maxExp) {
        toast.info(
          t.builder.toastExpertiseLimit.replace("{count}", String(maxExp)),
        );
        return prev;
      }
      return [...prev, skillKey];
    });
  }

  function toggleStartingItem(itemId: string) {
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  }

  function toggleStartingSpell(spellId: string) {
    setSelectedSpellIds((prev) =>
      prev.includes(spellId) ? prev.filter((id) => id !== spellId) : [...prev, spellId],
    );
  }

  function canAdvanceFromStep(currentStep: number): string | null {
    if (currentStep === 1 && name.trim().length < 2) {
      return t.builder.toastEnterNameMin2;
    }
    if (currentStep === 5 && !allocationValidation.valid) {
      return allocationValidation.error ?? t.builder.toastFixAbilities;
    }
    return null;
  }

  function goNext() {
    const err = canAdvanceFromStep(step);
    if (err) {
      toast.error(err);
      return;
    }
    setStep((s) => Math.min(8, s + 1));
  }

  function handleCreateSubmit() {
    const step1Err = canAdvanceFromStep(1);
    if (step1Err) {
      setStep(1);
      toast.error(step1Err);
      return;
    }
    if (!allocationValidation.valid) {
      setStep(5);
      toast.error(allocationValidation.error ?? t.builder.toastInvalidAbilities);
      return;
    }

    startTransition(async () => {
      const res = await createFullCharacterAction({
        name,
        portraitUrl: portraitUrl || undefined,
        genderPresentation: resolvedGenderPresentation || undefined,
        alignment: alignment || undefined,
        age: age || undefined,
        appearance: appearance || undefined,
        personalityTraits: personalityTraits || undefined,
        backstory: backstory || undefined,
        rulesetId,
        campaignId: campaignId || null,
        level,
        speciesSlug,
        classSlug,
        subclassSlug: subclassSlug || undefined,
        backgroundSlug,
        allocationMethod,
        abilities,
        proficientSkills: allProficientSkills,
        expertiseSkills,
        toolProficiencies: computedTools,
        languages: computedLanguages,
        startingItemIds: selectedItemIds,
        startingGold,
        initialSpellIds: selectedSpellIds,
        appearanceConfig: appearanceConfig as unknown as Record<string, unknown>,
      });

      if (!res.ok || !res.data) {
        toast.error(res.error ?? t.builder.toastCreateFailed);
        return;
      }

      toast.success(t.builder.toastCreatedSuccess.replace("{name}", name));
      router.push(`/characters/${res.data.id}`);
    });
  }

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return compendium.items;
    return compendium.items.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q),
    );
  }, [compendium.items, itemSearch]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-24 sm:pb-16">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/characters"
            className="inline-flex items-center gap-1.5 rounded-md border border-border/90 bg-surface/85 px-3 py-1.5 text-xs font-medium text-gold shadow-xs transition-all hover:border-gold/55 hover:bg-surface-elevated hover:text-gold-bright active:scale-[0.98]"
          >
            <ArrowLeft className="size-3.5" /> {t.builder.backToRoster}
          </Link>
          <div className="flex items-center gap-2 mt-1">
            <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
              {t.builder.title}
            </h1>
            <PageHelpTooltip pageKey="characterNew" />
          </div>
          <p className="text-sm text-ink-secondary">
            {ruleset.name}
          </p>
        </div>

        {/* Live Vital Summary Pill Strip with BG3 Dotted-Underline GlossaryTerm */}
        <div className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          <div className="rounded border border-border bg-obsidian px-2.5 py-1.5 text-center sm:text-left text-xs">
            <GlossaryTerm term="hp" className="text-ink-muted">HP</GlossaryTerm>{" "}
            <span className="font-mono font-semibold text-emerald-soft">
              {derivedMaxHp}
            </span>
          </div>
          <div className="rounded border border-border bg-obsidian px-2.5 py-1.5 text-center sm:text-left text-xs">
            <GlossaryTerm term="ac" className="text-ink-muted">AC</GlossaryTerm>{" "}
            <span className="font-mono font-semibold text-gold">{derivedAc}</span>
          </div>
          <div className="rounded border border-border bg-obsidian px-2.5 py-1.5 text-center sm:text-left text-xs">
            <GlossaryTerm term="initiative" className="text-ink-muted">Init</GlossaryTerm>{" "}
            <span className="font-mono font-semibold text-parchment">
              {formatModifier(initiativeModifier(abilities.dex))}
            </span>
          </div>
          <div className="rounded border border-border bg-obsidian px-2.5 py-1.5 text-center sm:text-left text-xs">
            <GlossaryTerm term="proficiency" className="text-ink-muted">PB</GlossaryTerm>{" "}
            <span className="font-mono font-semibold text-gold">
              {formatModifier(proficiencyBonus(level))}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile Compact Stepper Dropdown + Progress Bar (replaces 8 cluttered boxes on phones) */}
      <div className="sm:hidden space-y-2 rounded-md border border-border bg-obsidian p-2.5">
        <div className="flex items-center justify-between gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full justify-between border-gold/40 bg-abyss text-parchment"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-gold font-mono text-[11px] font-bold text-abyss">
                    {step}
                  </span>
                  <span className="truncate text-xs font-semibold text-gold-bright">
                    Langkah {step}/8: {t.builder.steps[step - 1] ?? STEPS[step - 1]?.title}
                  </span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-gold" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="w-[calc(100vw-2.5rem)] max-w-sm border-border bg-popover text-parchment"
            >
              {STEPS.map((s) => {
                const isCurrent = step === s.num;
                const isDone = step > s.num;
                return (
                  <DropdownMenuItem
                    key={s.num}
                    onClick={() => {
                      if (s.num > 1 && name.trim().length < 2) {
                        toast.error(t.builder.toastEnterNameStep1);
                        return;
                      }
                      setStep(s.num);
                    }}
                    className={cn(
                      "flex items-center gap-2.5 cursor-pointer text-xs",
                      isCurrent && "bg-gold/15 text-gold-bright font-semibold",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px]",
                        isCurrent
                          ? "bg-gold text-abyss font-bold"
                          : isDone
                            ? "bg-emerald-rpg text-parchment"
                            : "bg-surface text-ink-muted",
                      )}
                    >
                      {isDone ? <Check className="size-3" /> : s.num}
                    </span>
                    <span className="truncate">{t.builder.steps[s.num - 1] ?? s.title}</span>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
          <div
            className="h-full bg-gold transition-all duration-200"
            style={{ width: `${(step / 8) * 100}%` }}
          />
        </div>
      </div>

      {/* Desktop 8-Step Stepper Navigation */}
      <ol className="hidden sm:grid gap-1.5 sm:grid-cols-4 lg:grid-cols-8">
        {STEPS.map((s) => {
          const isCurrent = step === s.num;
          const isDone = step > s.num;
          return (
            <li key={s.num}>
              <button
                type="button"
                onClick={() => {
                  if (s.num > 1 && name.trim().length < 2) {
                    toast.error(t.builder.toastEnterNameStep1);
                    return;
                  }
                  setStep(s.num);
                }}
                className={cn(
                  "flex w-full items-center gap-2 rounded border px-2.5 py-2 text-left text-xs transition-colors",
                  isCurrent
                    ? "border-gold bg-gold/15 text-gold-bright font-semibold"
                    : isDone
                      ? "border-emerald-rpg/50 bg-obsidian text-parchment hover:border-gold/40"
                      : "border-border bg-obsidian/60 text-ink-muted hover:text-parchment",
                )}
              >
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px]",
                    isCurrent
                      ? "bg-gold text-abyss font-bold"
                      : isDone
                        ? "bg-emerald-rpg text-parchment"
                        : "bg-surface text-ink-muted",
                  )}
                >
                  {isDone ? <Check className="size-3" /> : s.num}
                </span>
                <span className="truncate">{t.builder.steps[s.num - 1] ?? s.title}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Step Content Container */}
      <div className="panel-parchment-edge rounded-md p-5 sm:p-7">
        {/* STEP 1: IDENTITY */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-parchment">
                {t.builder.stepPrefix} 1 · {t.builder.step1Title}
              </h2>
              <p className="text-xs text-ink-secondary">
                {t.builder.step1Subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="wiz-name">{t.builder.characterName}</Label>
                <Input
                  id="wiz-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.builder.namePlaceholder}
                  className="bg-surface border-border"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wiz-level">{t.builder.startingLevel}</Label>
                <Input
                  id="wiz-level"
                  type="number"
                  min={1}
                  max={20}
                  value={level}
                  onChange={(e) =>
                    setLevel(Math.min(Math.max(Number(e.target.value) || 1, 1), 20))
                  }
                  className="bg-surface border-border font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="wiz-gender">{t.builder.genderOptional}</Label>
                <FantasySelect
                  id="wiz-gender"
                  value={genderChoice}
                  onValueChange={(v) =>
                    handleGenderChoiceChange(v as "male" | "female" | "custom")
                  }
                  options={[
                    { value: "male", label: t.builder.genderMale },
                    { value: "female", label: t.builder.genderFemale },
                    { value: "custom", label: t.builder.genderCustom },
                  ]}
                />
                {genderChoice === "custom" && (
                  <Input
                    id="wiz-gender-custom"
                    value={customGender}
                    onChange={(e) => setCustomGender(e.target.value)}
                    placeholder={t.builder.genderCustomPlaceholder}
                    className="mt-1.5 bg-surface border-border"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wiz-align">{t.builder.alignmentOptional}</Label>
                <FantasySelect
                  id="wiz-align"
                  value={alignment}
                  onValueChange={setAlignment}
                  options={ALIGNMENTS.map((al) => ({
                    value: al,
                    label: t.builder.alignments[al] ?? al,
                  }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wiz-age">{t.builder.ageOptional}</Label>
                <Input
                  id="wiz-age"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder={t.builder.agePlaceholder}
                  className="bg-surface border-border"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="wiz-portrait">{t.builder.portraitUrlUpload}</Label>
                <div className="flex gap-2">
                  <Input
                    id="wiz-portrait"
                    value={portraitUrl}
                    onChange={(e) => setPortraitUrl(e.target.value)}
                    placeholder="https://…"
                    className="min-w-0 bg-surface border-border"
                  />
                  <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-parchment hover:bg-surface-elevated">
                    {isUploading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Upload className="size-3.5 text-gold" />
                    )}
                    {t.builder.upload}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePortraitUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wiz-camp">{t.builder.assignCampaign}</Label>
                <FantasySelect
                  id="wiz-camp"
                  value={campaignId}
                  onValueChange={setCampaignId}
                  options={[
                    { value: "", label: t.builder.standaloneUnassigned },
                    ...campaigns.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="wiz-app">{t.builder.appearanceNotes}</Label>
                <Textarea
                  id="wiz-app"
                  rows={2}
                  value={appearance}
                  onChange={(e) => setAppearance(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wiz-pers">{t.builder.personalityTraits}</Label>
                <Textarea
                  id="wiz-pers"
                  rows={2}
                  value={personalityTraits}
                  onChange={(e) => setPersonalityTraits(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wiz-back">{t.builder.backstory}</Label>
              <Textarea
                id="wiz-back"
                rows={3}
                value={backstory}
                onChange={(e) => setBackstory(e.target.value)}
                className="bg-surface border-border"
              />
            </div>
          </div>
        )}

        {/* STEP 2: SPECIES & PORTRAIT */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-parchment">
                  {t.builder.stepPrefix} 2 · {t.builder.step2Title}
                </h2>
                <p className="text-xs text-ink-secondary">
                  {t.builder.step2RaceNote}
                </p>
              </div>
            </div>

            {/* Clean Race & Gender Portrait Studio (Male/Female + Variants + Expressions) */}
            <AppearanceStudio
              value={appearanceConfig}
              onChange={(next) => {
                setAppearanceConfig(next);
                if (genderChoice !== "custom") {
                  setGenderChoice(next.gender === "feminine" ? "female" : "male");
                }
              }}
              portraitUrl={portraitUrl}
              onUploadPortrait={handlePortraitUpload}
              isUploadingPortrait={isUploading}
              dynamicPortraits={globalRacePortraits}
              onSelectDynamicPortraitUrl={(url) => setPortraitUrl(url)}
              onClearCustomPortrait={() => setPortraitUrl("")}
              characterName={name}
              speciesNameLabel={selectedSpecies?.name ?? ""}
              classNameLabel={selectedClass?.name ?? ""}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {compendium.species.map((sp) => {
                const active = sp.slug === speciesSlug;
                const previewPreset = resolvePortraitForSpecies(
                  sp.slug,
                  appearanceConfig.gender,
                );
                const previewSrc = resolvePresetPortraitPath(previewPreset, 1);
                return (
                  <button
                    key={sp.slug}
                    type="button"
                    onClick={() => selectSpeciesWithVisual(sp.slug)}
                    className={cn(
                      "flex min-w-0 items-start gap-3 rounded-md border p-3.5 text-left transition-colors",
                      active
                        ? "border-gold bg-gold/10"
                        : "border-border bg-surface/60 hover:border-bronze/60",
                    )}
                  >
                    <div className="size-14 shrink-0 overflow-hidden rounded border border-gold/30 bg-[radial-gradient(circle_at_50%_40%,#252c38_0%,#0e1116_100%)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewSrc}
                        alt={sp.name}
                        className="size-full object-contain object-bottom pt-0.5 [image-rendering:pixelated]"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <span className="font-display text-sm font-semibold leading-tight text-parchment">
                          {sp.name}
                        </span>
                        <span className="shrink-0 whitespace-nowrap rounded border border-gold/30 bg-abyss/80 px-1.5 py-0.5 font-mono text-[10px] text-gold">
                          {t.builder.sizes[sp.size] ?? sp.size} · {sp.speed}{" "}
                          {t.builder.feetUnit}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-ink-secondary line-clamp-2">
                        {translateSpeciesDesc(sp.slug, sp.description, locale)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedSpecies && (
              <div className="rounded-md border border-border bg-abyss/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-gold-bright">
                    {selectedSpecies.name} · {t.builder.traitsLabel}
                  </h3>
                  <span className="text-xs text-ink-muted">
                    {t.builder.languagesLabel}:{" "}
                    {selectedSpecies.languages
                      .map((l) =>
                        l.includes("choice") ? t.builder.bonusLanguageChoice : l,
                      )
                      .join(", ")}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(Array.isArray(selectedSpecies.traits)
                    ? (selectedSpecies.traits as unknown as TraitItem[])
                    : []
                  ).map((trait) => (
                    <div
                      key={trait.name}
                      className="rounded border border-border bg-obsidian p-3 text-xs space-y-1"
                    >
                      <p className="font-semibold text-parchment">{trait.name}</p>
                      <p className="text-ink-secondary">
                        {translateSpeciesTrait(
                          selectedSpecies.slug,
                          trait.name,
                          trait.summary ?? trait.description ?? "",
                          locale,
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: CLASS & SUBCLASS */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-parchment">
                  {t.builder.stepPrefix} 3 · {t.builder.step3Title}
                </h2>
                <p className="text-xs text-ink-secondary">
                  {t.builder.step3ClassNote}
                </p>
              </div>
              <div className="flex items-center gap-2.5 rounded-md border border-gold/30 bg-abyss/80 px-3 py-1.5">
                <CharacterAvatar
                  config={appearanceConfig}
                  portraitUrl={portraitUrl}
                  name={name || t.builder.unnamedHero}
                  size="sm"
                />
                <div className="text-xs">
                  <p className="font-display font-semibold text-parchment">
                    {selectedSpecies?.name ?? ""} ·{" "}
                    <span className="text-gold-bright">{selectedClass?.name ?? ""}</span>
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    d{selectedClass?.hit_die ?? 8} · HP {derivedMaxHp} · AC {derivedAc}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {compendium.classes.map((cls) => {
                const active = cls.slug === classSlug;
                return (
                  <button
                    key={cls.slug}
                    type="button"
                    onClick={() => selectClassCard(cls.slug)}
                    className={cn(
                      "min-w-0 rounded-md border p-4 text-left transition-colors space-y-1.5",
                      active
                        ? "border-gold bg-gold/10"
                        : "border-border bg-surface/60 hover:border-bronze/60",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-base font-semibold leading-tight text-parchment">
                        {cls.name}
                      </span>
                      <Badge
                        variant="outline"
                        className="shrink-0 whitespace-nowrap border-gold/40 font-mono text-[10px] text-gold"
                      >
                        d{cls.hit_die}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-secondary line-clamp-2">
                      {translateClassDesc(cls.slug, cls.description, locale)}
                    </p>
                    <p className="text-[11px] text-ink-muted uppercase break-words">
                      {t.builder.primaryLabel}: {cls.primary_abilities.join("/")} ·{" "}
                      {t.builder.savesLabel}: {cls.saving_throw_proficiencies.join(", ")}
                    </p>
                  </button>
                );
              })}
            </div>

            {selectedClass && (
              <div className="rounded-md border border-border bg-abyss/70 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-gold-bright">
                      {selectedClass.name} · {t.builder.overviewLabel}
                    </h3>
                    <p className="text-xs text-ink-muted">
                      {t.builder.weaponsLabel}:{" "}
                      {selectedClass.weapon_proficiencies
                        .map((w) => translateProficiency(w, locale))
                        .join(", ") || t.builder.none}{" "}
                      · {t.builder.armorLabel}:{" "}
                      {selectedClass.armor_proficiencies
                        .map((a) => translateProficiency(a, locale))
                        .join(", ") || t.builder.none}
                    </p>
                  </div>

                  {availableSubclasses.length > 0 && (
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Label htmlFor="wiz-subclass" className="text-xs text-ink-secondary shrink-0">
                          <GlossaryTerm term="subclass">
                            {t.builder.subclassLabel}
                          </GlossaryTerm>{" "}
                          {level < 3 ? "(terbuka Lv 3)" : ""}:
                        </Label>
                        <div className="w-52">
                          <FantasySelect
                            id="wiz-subclass"
                            size="sm"
                            value={subclassSlug}
                            onValueChange={setSubclassSlug}
                            options={[
                              {
                                value: "",
                                label:
                                  level < 3 ? "Pilih nanti di Level 3" : t.builder.selectSubclass,
                              },
                              ...availableSubclasses.map((sc) => ({
                                value: sc.slug,
                                label: sc.name,
                              })),
                            ]}
                          />
                        </div>
                      </div>
                      {level < 3 && (
                        <p className="text-[11px] text-ink-muted">
                          Catatan: Subkelas (terbuka Lv 3) adalah spesialisasi lanjutan — untuk Level 1–2 boleh dibiarkan kosong.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(Array.isArray(selectedClass.features)
                    ? (selectedClass.features as unknown as TraitItem[])
                    : []
                  ).map((feat) => (
                    <div
                      key={feat.name}
                      className="rounded border border-border bg-obsidian p-3 text-xs space-y-1"
                    >
                      <p className="font-semibold text-parchment">
                        {feat.name}{" "}
                        <span className="font-mono text-[10px] text-gold">
                          Lv {feat.level ?? 1}
                        </span>
                      </p>
                      <p className="text-ink-secondary">
                        {translateClassFeature(
                          selectedClass.slug,
                          feat.name,
                          feat.description ?? "",
                          locale,
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: BACKGROUND */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-parchment">
                {t.builder.stepPrefix} 4 · {t.builder.step4Title}
              </h2>
              <p className="text-xs text-ink-secondary">
                {t.builder.step4Subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {compendium.backgrounds.map((bg) => {
                const active = bg.slug === backgroundSlug;
                return (
                  <button
                    key={bg.slug}
                    type="button"
                    onClick={() => {
                      setBackgroundSlug(bg.slug);
                      setStartingGold(bg.starting_gold);
                      setChosenClassSkills((prev) =>
                        prev.filter((k) => !bg.skill_proficiencies.includes(k)),
                      );
                    }}
                    className={cn(
                      "min-w-0 rounded-md border p-4 text-left transition-colors space-y-1.5",
                      active
                        ? "border-gold bg-gold/10"
                        : "border-border bg-surface/60 hover:border-bronze/60",
                    )}
                  >
                    <span className="block font-display text-base font-semibold leading-tight text-parchment">
                      {bg.name}
                    </span>
                    <p className="text-xs text-ink-secondary">
                      {translateBackgroundDesc(bg.slug, bg.description, locale)}
                    </p>
                    <p className="text-[11px] text-gold">
                      {t.builder.skillsLabel}:{" "}
                      {bg.skill_proficiencies
                        .map((s) => s.replace("_", " "))
                        .join(", ")}
                    </p>
                  </button>
                );
              })}
            </div>

            {selectedBackground && (() => {
              const bgFeat = translateBackgroundFeature(
                selectedBackground.slug,
                selectedBackground.feature_name,
                selectedBackground.feature_description,
                locale,
              );
              return (
                <div className="rounded-md border border-border bg-abyss/70 p-4 space-y-2 text-xs">
                  <p className="font-display text-sm font-semibold text-gold-bright">
                    {t.builder.featureLabel}: {bgFeat.name}
                  </p>
                  <p className="text-ink-secondary">{bgFeat.desc}</p>
                  <p className="text-ink-muted">
                    {t.builder.toolsLabel}:{" "}
                    {selectedBackground.tool_proficiencies
                      .map((tl) => translateProficiency(tl, locale))
                      .join(", ") || t.builder.none}{" "}
                    · {t.builder.kitItemsLabel}:{" "}
                    {selectedBackground.starting_equipment.join(", ")}
                  </p>
                </div>
              );
            })()}
          </div>
        )}

        {/* STEP 5: ABILITY SCORES */}
        {step === 5 && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold text-parchment">
                  {t.builder.stepPrefix} 5 · {t.builder.step5Title}
                </h2>
                <p className="text-xs text-ink-secondary">
                  {t.builder.step5Subtitle}
                </p>
              </div>

              <div className="inline-flex flex-wrap rounded border border-border bg-surface p-0.5 text-xs">
                {(
                  [
                    ["standard_array", t.builder.standardArray],
                    ["point_buy", t.builder.pointBuy],
                    ["manual", t.builder.manual],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleAbilityMethodChange(key)}
                    className={cn(
                      "rounded-xs px-3 py-1.5 font-medium transition-colors",
                      allocationMethod === key
                        ? "bg-gold text-abyss font-semibold"
                        : "text-ink-secondary hover:text-parchment",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {allocationMethod === "point_buy" && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-abyss px-4 py-2.5 text-xs">
                <span className="text-ink-secondary">{t.builder.pointBuyBudget}</span>
                <span
                  className={cn(
                    "font-mono font-semibold",
                    pointBuyInfo.remaining < 0
                      ? "text-crimson-soft"
                      : "text-gold-bright",
                  )}
                >
                  {pointBuyInfo.spent} / {pointBuyInfo.budget} {t.builder.spentLabel} (
                  {pointBuyInfo.remaining} {t.builder.remainingLabel})
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {ABILITIES.map((ab) => {
                const score = abilities[ab];
                const mod = abilityModifier(score);
                const isPrimary = selectedClass?.primary_abilities.includes(ab);
                return (
                  <div
                    key={ab}
                    className={cn(
                      "rounded-md border p-4 text-center space-y-2",
                      isPrimary
                        ? "border-gold/50 bg-obsidian"
                        : "border-border bg-surface/60",
                    )}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                      {t.builder.abilityNames[ab]}
                    </p>
                    <p className="font-display text-2xl font-bold text-gold-bright">
                      {formatModifier(mod)}
                    </p>

                    {allocationMethod === "standard_array" ? (
                      <FantasySelect
                        size="sm"
                        aria-label={t.builder.abilityNames[ab]}
                        value={String(score)}
                        onValueChange={(v) =>
                          assignStandardArrayScore(ab, Number(v))
                        }
                        options={ruleset.standardArray.map((val) => ({
                          value: String(val),
                          label: String(val),
                        }))}
                      />
                    ) : allocationMethod === "point_buy" ? (
                      <div className="flex items-center justify-center gap-1.5">
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="outline"
                          disabled={score <= ruleset.pointBuy.min}
                          onClick={() =>
                            setAbilities((prev) => ({
                              ...prev,
                              [ab]: Math.max(ruleset.pointBuy.min, prev[ab] - 1),
                            }))
                          }
                        >
                          -
                        </Button>
                        <span className="w-8 font-mono text-sm font-semibold text-parchment">
                          {score}
                        </span>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="outline"
                          disabled={score >= ruleset.pointBuy.max}
                          onClick={() =>
                            setAbilities((prev) => ({
                              ...prev,
                              [ab]: Math.min(ruleset.pointBuy.max, prev[ab] + 1),
                            }))
                          }
                        >
                          +
                        </Button>
                      </div>
                    ) : (
                      <Input
                        type="number"
                        min={1}
                        max={20}
                        value={score}
                        onChange={(e) =>
                          setAbilities((prev) => ({
                            ...prev,
                            [ab]: Math.min(
                              Math.max(Number(e.target.value) || 1, 1),
                              20,
                            ),
                          }))
                        }
                        className="h-8 bg-abyss border-border text-center font-mono"
                      />
                    )}

                    {isPrimary && (
                      <p className="text-[10px] uppercase text-gold">
                        {t.builder.primaryLabel}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {!allocationValidation.valid && (
              <p className="text-xs text-crimson-soft">
                {allocationValidation.error}
              </p>
            )}
          </div>
        )}

        {/* STEP 6: SKILLS & PROFICIENCIES */}
        {step === 6 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold text-parchment">
                  {t.builder.stepPrefix} 6 · {t.builder.step6Title}
                </h2>
                <p className="text-xs text-ink-secondary">
                  {selectedClass?.name ?? ""}: {chosenClassSkills.length}/
                  {selectedClass?.skill_choice_count ?? 0} ·{" "}
                  {selectedBackground?.name ?? ""}:{" "}
                  {(selectedBackground?.skill_proficiencies ?? [])
                    .map((s) => s.replace("_", " "))
                    .join(" & ")}
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded border border-gold/40 bg-obsidian px-3 py-1.5 text-xs">
                <Eye className="size-3.5 text-gold" />
                <span className="text-ink-secondary">{t.builder.passivePerception}:</span>
                <span className="font-mono font-bold text-gold-bright">
                  {derivedPassivePerception}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {ruleset.skills.map((skill) => {
                const fromBg = backgroundSkillSet.has(skill.key);
                const fromClass = chosenClassSkills.includes(skill.key);
                const isClassOption = (selectedClass?.skill_options ?? []).includes(
                  skill.key,
                );
                const isExpert = expertiseSkills.includes(skill.key);
                const profLevel = isExpert
                  ? "expertise"
                  : fromBg || fromClass
                    ? "proficient"
                    : "none";
                const totalMod = skillModifier(
                  abilities[skill.ability],
                  level,
                  profLevel,
                );

                return (
                  <div
                    key={skill.key}
                    className={cn(
                      "flex min-w-0 items-center justify-between gap-2 rounded border px-3 py-2 text-xs",
                      profLevel !== "none"
                        ? "border-gold/40 bg-obsidian"
                        : "border-border bg-surface/40",
                    )}
                  >
                    <label className="flex min-w-0 items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={fromBg || fromClass}
                        disabled={fromBg || (!isClassOption && !fromClass)}
                        onChange={() => toggleClassSkill(skill.key)}
                        className="shrink-0 accent-[#c6a76b]"
                      />
                      <span
                        className={cn(
                          "truncate font-medium",
                          profLevel !== "none"
                            ? "text-parchment"
                            : isClassOption
                              ? "text-ink-secondary"
                              : "text-ink-muted",
                        )}
                      >
                        {skill.name}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] uppercase text-ink-muted">
                        ({skill.ability})
                      </span>
                    </label>

                    <div className="flex shrink-0 items-center gap-2">
                      {(selectedClass?.expertise_count ?? 0) > 0 &&
                        (fromBg || fromClass) && (
                          <button
                            type="button"
                            onClick={() => toggleExpertise(skill.key)}
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                              isExpert
                                ? "bg-gold text-abyss"
                                : "border border-border text-ink-muted hover:text-parchment",
                            )}
                          >
                            2×
                          </button>
                        )}
                      <span className="w-7 text-right font-mono font-semibold text-gold-bright">
                        {formatModifier(totalMod)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-2">
              <div className="rounded border border-border bg-abyss/60 p-3 text-xs space-y-1.5">
                <p className="font-semibold text-gold uppercase tracking-wider">
                  {t.builder.savingThrows}
                </p>
                <div className="grid grid-cols-2 gap-1 font-mono">
                  {ABILITIES.map((ab) => {
                    const isProf = (
                      selectedClass?.saving_throw_proficiencies ?? []
                    ).includes(ab);
                    return (
                      <span
                        key={ab}
                        className={
                          isProf ? "text-parchment font-semibold" : "text-ink-muted"
                        }
                      >
                        {ab.toUpperCase()}{" "}
                        {formatModifier(
                          savingThrowModifier(abilities[ab], level, isProf),
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="rounded border border-border bg-abyss/60 p-3 text-xs space-y-1.5">
                <p className="font-semibold text-gold uppercase tracking-wider">
                  {t.builder.toolProficiencies}
                </p>
                <p className="text-ink-secondary">
                  {computedTools
                    .map((tl) => translateProficiency(tl, locale))
                    .join(", ") || t.builder.none}
                </p>
              </div>

              <div className="rounded border border-border bg-abyss/60 p-3 text-xs space-y-1.5">
                <p className="font-semibold text-gold uppercase tracking-wider">
                  {t.builder.languagesLabel}
                </p>
                <p className="text-ink-secondary">{computedLanguages.join(", ")}</p>
                {(selectedSpecies?.languages ?? []).some((l) =>
                  l.includes("choice"),
                ) && (
                  <Input
                    value={extraLanguage}
                    onChange={(e) => setExtraLanguage(e.target.value)}
                    placeholder={t.builder.bonusLanguagePlaceholder}
                    className="h-7 bg-surface border-border text-xs"
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 7: STARTING EQUIPMENT & SPELLS */}
        {step === 7 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold text-parchment">
                  {t.builder.stepPrefix} 7 · {t.builder.step7Title}
                </h2>
                <p className="text-xs text-ink-secondary">
                  {t.builder.step7Subtitle}{" "}
                  <span className="font-mono text-parchment">
                    {inventoryPreview.carriedWeightLb} / {inventoryPreview.capacityLb} lb
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    const slugSet = new Set(
                      selectedClass?.starting_equipment_slugs ?? [],
                    );
                    setSelectedItemIds(
                      compendium.items
                        .filter((i) => slugSet.has(i.slug))
                        .map((i) => i.id),
                    );
                  }}
                  className="border-border bg-surface text-xs"
                >
                  <RotateCcw className="size-3" /> {t.builder.resetPack}
                </Button>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-ink-muted">{t.builder.goldGp}</span>
                  <Input
                    type="number"
                    min={0}
                    max={10000}
                    value={startingGold}
                    onChange={(e) =>
                      setStartingGold(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="h-8 w-20 bg-surface border-border font-mono"
                  />
                </div>
              </div>
            </div>

            {autoStarterPackItems.length > 0 && (
              <div className="rounded-md border border-gold/35 bg-gold/5 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-gold-bright">
                    Paket Perlengkapan Otomatis Class ({selectedClass?.name ?? "Adventurer"})
                  </p>
                  <Badge className="bg-emerald-rpg/20 text-emerald-soft border border-emerald-rpg/40 text-[10px]">
                    Otomatis Masuk Inventory
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {autoStarterPackItems.map((packItem) => (
                    <span
                      key={packItem.key}
                      className="inline-flex items-center gap-1 rounded border border-gold/25 bg-obsidian/80 px-2 py-0.5 text-[11px] text-parchment"
                    >
                      <span className="font-mono text-gold-bright">
                        {packItem.quantity}×
                      </span>
                      <ItemDetailTooltip
                        item={{
                          name: packItem.name,
                          category: packItem.category,
                          weight: packItem.weight,
                          description: packItem.description,
                        }}
                        locale={locale}
                      >
                        {packItem.name}
                      </ItemDetailTooltip>
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-ink-muted">
                  Auto-Amunisi aktif: memilih Shortbow/Longbow otomatis menambah 20× Arrows, dan Light/Heavy Crossbow otomatis menambah 20× Crossbow Bolts. Ketuk nama item bergaris titik untuk melihat kegunaannya.
                </p>
              </div>
            )}

            <Input
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              placeholder={t.builder.searchEquipment}
              className="bg-surface border-border"
            />

            <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((item) => {
                const picked = selectedItemIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => toggleStartingItem(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleStartingItem(item.id);
                      }
                    }}
                    className={cn(
                      "flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded border px-3 py-2 text-left text-xs transition-colors",
                      picked
                        ? "border-gold bg-gold/15 text-parchment"
                        : "border-border bg-surface/40 text-ink-secondary hover:text-parchment",
                    )}
                  >
                    <div className="min-w-0">
                      <div
                        className="truncate font-medium"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ItemDetailTooltip
                          item={{
                            name: item.name,
                            category: item.category,
                            weight: Number(item.weight),
                            damageDice: item.damage_dice,
                            damageType: item.damage_type,
                            armorClassBase: item.armor_class_base,
                            description: item.description,
                          }}
                          locale={locale}
                        >
                          {item.name}
                        </ItemDetailTooltip>
                      </div>
                      <p className="truncate text-[10px] text-ink-muted">
                        {t.builder.itemCategories[item.category] ?? item.category}
                        {item.damage_dice ? ` · ${item.damage_dice}` : ""}
                        {item.armor_class_base
                          ? ` · AC ${item.armor_class_base}`
                          : ""}{" "}
                        · {Number(item.weight)} lb
                      </p>
                    </div>
                    {picked && <Check className="size-4 text-gold shrink-0" />}
                  </div>
                );
              })}
            </div>

            {classSpells.length > 0 && (
              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-gold-bright flex items-center gap-1.5">
                      <Sparkles className="size-4" /> {t.builder.initialSpells} (
                      {selectedSpellIds.length} {t.builder.selectedCount})
                    </h3>
                    <span className="text-xs text-ink-muted">
                      Rekomendasi mantra awal untuk {selectedClass?.name ?? "Class"} sudah otomatis dipilih (bebas diubah).
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      setSelectedSpellIds(
                        getRecommendedStarterSpellIds(
                          selectedClass?.slug,
                          compendium.spells,
                        ),
                      )
                    }
                    className="border-gold/35 bg-surface text-xs text-gold-bright"
                  >
                    <RotateCcw className="size-3" /> Reset Mantra Rekomendasi
                  </Button>
                </div>
                <div className="grid max-h-80 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                  {classSpells.map((sp) => {
                    const picked = selectedSpellIds.includes(sp.id);
                    const rangeSpec = getSpellRangeSquares(sp.range_text);
                    const rangeSqLabel =
                      rangeSpec.maxSq === 0
                        ? "Self"
                        : `${rangeSpec.maxSq} sq`;
                    const summary = formatSpellQuickSummary(
                      {
                        name: sp.name,
                        slug: sp.slug,
                        level: sp.level,
                        castingTime: sp.casting_time,
                        rangeText: sp.range_text,
                        description: sp.description,
                      },
                      { casterLevel: level, rangeSqLabel },
                    );
                    return (
                      <div
                        key={sp.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => toggleStartingSpell(sp.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleStartingSpell(sp.id);
                          }
                        }}
                        className={cn(
                          "flex min-w-0 flex-col justify-between gap-1.5 rounded-md border px-3 py-2 text-left text-xs cursor-pointer transition-colors",
                          picked
                            ? "border-gold bg-gold/15 text-parchment shadow-sm"
                            : "border-border bg-surface/40 text-ink-secondary hover:border-gold/45 hover:text-parchment",
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1">
                              <SpellDetailTooltip
                                spell={{
                                  slug: sp.slug,
                                  name: sp.name,
                                  level: sp.level,
                                  school: sp.school,
                                  castingTime: sp.casting_time,
                                  rangeText: sp.range_text,
                                  duration: sp.duration,
                                  concentration: sp.concentration,
                                  ritual: sp.ritual,
                                  description: sp.description,
                                  higherLevel: sp.higher_level,
                                }}
                                locale={locale}
                                className="font-semibold text-parchment hover:text-gold-bright"
                              >
                                {sp.name}
                              </SpellDetailTooltip>
                              <span className="text-[10px] text-ink-muted">
                                ·{" "}
                                {sp.level === 0
                                  ? t.builder.cantripLabel
                                  : `Lv ${sp.level}`}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1">
                              <SpellActionBadge
                                castingTime={sp.casting_time}
                                spellName={sp.name}
                              />
                              <span
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center rounded-full border border-border/80 bg-abyss/80 px-1.5 py-0.5 font-mono text-[9.5px] leading-none text-gold-bright"
                              >
                                <GlossaryTerm term="sq" className="no-underline">
                                  📏 {rangeSqLabel}
                                </GlossaryTerm>
                              </span>
                            </div>
                          </div>
                          {picked && <Check className="size-4 text-gold shrink-0 mt-0.5" />}
                        </div>
                        <p className="line-clamp-1 text-[10.5px] text-ink-secondary">
                          {summary.effectLabel}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 8: REVIEW & VALIDATE */}
        {step === 8 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold text-parchment">
                  {t.builder.stepPrefix} 8 · {t.builder.step8Title}
                </h2>
                <p className="text-xs text-ink-secondary">
                  {t.builder.step8Subtitle}
                </p>
              </div>
              <Badge className="bg-emerald-rpg/20 text-emerald-soft border border-emerald-rpg/40">
                <CheckCircle2 className="mr-1 size-3.5" /> {t.builder.validatedBadge}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded border border-border bg-abyss/70 p-4 space-y-3 md:col-span-2">
                <div className="flex flex-wrap items-center gap-4">
                  <CharacterAvatar
                    config={appearanceConfig}
                    portraitUrl={portraitUrl}
                    name={name || t.builder.unnamedHero}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-xl font-semibold text-gold-bright">
                      {name || t.builder.unnamedHero}
                    </h3>
                    <p className="text-sm text-parchment">
                      {t.builder.levelLabel} {level} {selectedSpecies?.name ?? ""}{" "}
                      {selectedClass?.name ?? ""}
                      {selectedSubclass ? ` (${selectedSubclass.name})` : ""} ·{" "}
                      {selectedBackground?.name ?? ""}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {t.builder.alignments[alignment] ?? alignment} ·{" "}
                      {t.builder.languagesLabel}: {computedLanguages.join(", ")}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 text-center sm:grid-cols-6">
                  {ABILITIES.map((ab) => (
                    <div
                      key={ab}
                      className="rounded border border-border bg-obsidian p-2"
                    >
                      <p className="text-[10px] uppercase text-ink-muted">{ab}</p>
                      <p className="font-mono text-sm font-bold text-parchment">
                        {abilities[ab]}
                      </p>
                      <p className="font-mono text-xs text-gold">
                        {formatModifier(abilityModifier(abilities[ab]))}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded border border-border bg-abyss/70 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-ink-muted">
                    <Heart className="size-3.5 text-emerald-soft" /> {t.builder.maxHitPoints}
                  </span>
                  <span className="font-mono text-base font-bold text-parchment">
                    {derivedMaxHp}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-ink-muted">
                    <Shield className="size-3.5 text-gold" /> {t.builder.armorClass}
                  </span>
                  <span className="font-mono text-base font-bold text-gold">
                    {derivedAc}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-muted">{t.builder.passivePerception}</span>
                  <span className="font-mono font-semibold text-parchment">
                    {derivedPassivePerception}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-muted">{t.builder.proficientSkills}</span>
                  <span className="font-mono text-parchment">
                    {allProficientSkills.length}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-muted">{t.builder.startingItems}</span>
                  <span className="font-mono text-parchment">
                    {selectedItems.length} ({inventoryPreview.carriedWeightLb} lb)
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-muted">{t.builder.startingGold}</span>
                  <span className="font-mono text-gold">{startingGold} GP</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Wizard Footer Controls */}
        <div className="mt-7 flex items-center justify-between gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            disabled={step === 1 || isPending}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="border-border bg-surface text-parchment"
          >
            <ArrowLeft className="size-4" /> {t.builder.previous}
          </Button>

          {step < 8 ? (
            <Button
              type="button"
              onClick={goNext}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              {t.builder.continue} <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={isPending}
              onClick={handleCreateSubmit}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> {t.builder.creating}
                </>
              ) : (
                <>
                  <ScrollText className="size-4" /> {t.builder.createCharacter}
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
