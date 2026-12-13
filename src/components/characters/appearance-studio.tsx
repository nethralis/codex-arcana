"use client";

import { ExternalLink, Loader2, RotateCcw, Sparkles, Upload } from "lucide-react";
import {
  RPG_PORTRAIT_PRESETS,
  getPortraitsForSpecies,
  resolvePortraitForSpecies,
  resolvePresetPortraitPath,
  type CharacterAppearanceConfig,
  type PortraitExpression,
  type PortraitGender,
} from "./appearance-types";
import type { GlobalRacePortraitRow } from "@/types/database";
import { CharacterAvatar } from "./character-avatar";
import { SafePortraitImage } from "@/components/ui/safe-portrait-image";
import { getAvatarInitials } from "@/lib/media/safe-media-url";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/use-i18n";
import { cn } from "@/lib/utils";

const MANUAL_PORTRAIT_SPECIES = new Set(["human", "elf", "halfling"]);
const SDV_CHARACTER_CREATOR_URL = "https://jazzybee.itch.io/sdvcharactercreator";

interface AppearanceStudioProps {
  value: CharacterAppearanceConfig;
  onChange: (next: CharacterAppearanceConfig) => void;
  portraitUrl?: string;
  onUploadPortrait?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isUploadingPortrait?: boolean;
  onClearCustomPortrait?: () => void;
  characterName?: string;
  /** Displayed class name from Step 3 (independent of race portrait!) */
  classNameLabel?: string;
  speciesNameLabel?: string;
  /** Unlimited dynamic race portraits managed via Dev Studio (/admin) */
  dynamicPortraits?: GlobalRacePortraitRow[];
  onSelectDynamicPortraitUrl?: (url: string) => void;
}

/**
 * Clean, focused Race & Gender Portrait Selector (embedded directly in Step 2: Species).
 * Shows only Male / Female toggle, matching pixel-art portrait styles for the chosen race,
 * 4 facial expression buttons when supported, and an optional manual portrait creator
 * shortcut (Stardew Character Creator + direct PNG upload) for Human, Elf, and Halfling.
 */
export function AppearanceStudio({
  value,
  onChange,
  portraitUrl,
  onUploadPortrait,
  isUploadingPortrait = false,
  onClearCustomPortrait,
  characterName,
  classNameLabel,
  speciesNameLabel,
  dynamicPortraits = [],
  onSelectDynamicPortraitUrl,
}: AppearanceStudioProps) {
  const { t } = useI18n();

  const currentGender: PortraitGender =
    value.gender === "feminine" ? "feminine" : "masculine";

  const activePreset =
    RPG_PORTRAIT_PRESETS.find((p) => p.key === value.portraitKey) ??
    resolvePortraitForSpecies(value.speciesSlug, currentGender);

  const racePortraits = getPortraitsForSpecies(value.speciesSlug, currentGender);
  const dynamicRacePortraits = (() => {
    const slug = value.speciesSlug.toLowerCase();
    const bySpecies = dynamicPortraits.filter(
      (p) => p.species_slug.toLowerCase() === slug,
    );
    const byGender = bySpecies.filter(
      (p) => p.gender === currentGender || p.gender === "androgynous",
    );
    return byGender.length > 0 ? byGender : bySpecies;
  })();
  const supportsManualPortrait = MANUAL_PORTRAIT_SPECIES.has(
    value.speciesSlug.toLowerCase(),
  );
  const hasCustomPortrait = Boolean(portraitUrl && portraitUrl.trim().length > 0);

  function handleGenderChange(gender: PortraitGender) {
    const matched = resolvePortraitForSpecies(value.speciesSlug, gender);
    onChange({
      ...value,
      gender,
      portraitKey: matched.key,
      attireStyle: matched.archetype,
      expression: matched.hasExpressions ? (value.expression ?? 1) : 1,
    });
  }

  return (
    <div className="rounded-md border border-gold/35 bg-abyss/80 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-gold-bright flex items-center gap-2">
            <Sparkles className="size-4 shrink-0" /> {t.builder.portraitStyleLabel} ·{" "}
            {speciesNameLabel || value.speciesSlug}
          </h3>
          <p className="text-xs text-ink-secondary">
            {t.builder.appearanceSubtitle}
          </p>
        </div>

        {/* Clean 2-Gender Toggle (Male / Female) */}
        <div className="inline-flex rounded-md border border-border bg-obsidian p-1 text-xs">
          <button
            type="button"
            onClick={() => handleGenderChange("masculine")}
            className={cn(
              "rounded px-3.5 py-1.5 font-medium transition-colors",
              currentGender === "masculine"
                ? "bg-gold text-abyss font-semibold"
                : "text-ink-secondary hover:text-parchment",
            )}
          >
            {t.builder.genderMale}
          </button>
          <button
            type="button"
            onClick={() => handleGenderChange("feminine")}
            className={cn(
              "rounded px-3.5 py-1.5 font-medium transition-colors",
              currentGender === "feminine"
                ? "bg-gold text-abyss font-semibold"
                : "text-ink-secondary hover:text-parchment",
            )}
          >
            {t.builder.genderFemale}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-12 items-start">
        {/* Live RPG Character Card Preview */}
        <div className="sm:col-span-4">
          <div className="overflow-hidden rounded-md border-2 border-[#4d6282]/70 bg-gradient-to-b from-[#171c24] to-[#0d1015] shadow-xl">
            <div className="relative">
              <CharacterAvatar
                config={value}
                portraitUrl={portraitUrl}
                name={characterName || t.builder.unnamedHero}
                size="card"
                className="rounded-none border-0"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/65 to-transparent px-3 pt-8 pb-2.5 text-center">
                <p className="truncate font-display text-base font-bold text-white drop-shadow">
                  {characterName || t.builder.unnamedHero}
                </p>
                <p className="truncate text-xs font-medium text-[#7cc2ff]">
                  {speciesNameLabel || value.speciesSlug}
                  {classNameLabel ? ` · ${classNameLabel}` : ""}
                </p>
              </div>
            </div>
            <div className="space-y-1.5 border-t border-white/10 bg-[#0d1117]/95 px-3 py-2.5 font-mono text-[11px]">
              <div className="flex items-center gap-2">
                <span className="w-6 shrink-0 font-bold text-[#7cc2ff]">HP</span>
                <div className="h-2 flex-1 overflow-hidden rounded-sm bg-black/80 ring-1 ring-white/10">
                  <div className="h-full w-full bg-gradient-to-r from-[#d97706] via-[#f59e0b] to-[#fbbf24]" />
                </div>
                <span className="w-11 shrink-0 text-right text-parchment">
                  {t.builder.hpFull}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-6 shrink-0 font-bold text-[#7cc2ff]">MP</span>
                <div className="h-2 flex-1 overflow-hidden rounded-sm bg-black/80 ring-1 ring-white/10">
                  <div className="h-full w-3/4 bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#60a5fa]" />
                </div>
                <span className="w-11 shrink-0 text-right text-ink-secondary">
                  {t.builder.mpReady}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Portrait Variants & Expressions for Selected Race + Gender */}
        <div className="sm:col-span-8 space-y-4">
          <div className="space-y-2">
            <Label className="text-xs text-ink-secondary">
              {t.builder.portraitModelsLabel} —{" "}
              {speciesNameLabel || value.speciesSlug} (
              {currentGender === "feminine"
                ? t.builder.genderFemale
                : t.builder.genderMale}
              )
            </Label>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {dynamicRacePortraits.map((dyn) => {
                const selectedDyn =
                  Boolean(portraitUrl) && portraitUrl === dyn.image_url;
                return (
                  <button
                    key={dyn.id}
                    type="button"
                    onClick={() => {
                      onSelectDynamicPortraitUrl?.(dyn.image_url);
                      onChange({
                        ...value,
                        speciesSlug: dyn.species_slug,
                        gender:
                          dyn.gender === "feminine"
                            ? "feminine"
                            : dyn.gender === "androgynous"
                              ? "androgynous"
                              : "masculine",
                        attireStyle: dyn.label,
                      });
                    }}
                    className={cn(
                      "group overflow-hidden rounded-md border-2 bg-[radial-gradient(circle_at_50%_40%,#252c38_0%,#0e1116_100%)] text-left transition-all",
                      selectedDyn
                        ? "border-gold ring-2 ring-gold/40 shadow-md"
                        : "border-gold/35 hover:border-gold/70",
                    )}
                  >
                    <div className="aspect-square w-full overflow-hidden">
                      <SafePortraitImage
                        src={dyn.image_url}
                        alt={dyn.label}
                        className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
                        fallback={
                          <div className="flex size-full items-center justify-center bg-obsidian font-display text-sm font-bold text-gold-bright">
                            {getAvatarInitials(dyn.label, "P")}
                          </div>
                        }
                      />
                    </div>
                    <div className="bg-black/85 px-1.5 py-1 text-center text-[10px] font-medium text-gold-bright truncate">
                      {dyn.label}
                    </div>
                  </button>
                );
              })}
              {dynamicRacePortraits.length === 0 &&
                racePortraits.map((preset) => {
                const selected = value.portraitKey === preset.key;
                const thumbSrc = resolvePresetPortraitPath(
                  preset,
                  selected ? (value.expression ?? 1) : 1,
                );
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => {
                      if (hasCustomPortrait) onClearCustomPortrait?.();
                      onChange({
                        ...value,
                        speciesSlug: preset.speciesSlug,
                        portraitKey: preset.key,
                        gender: preset.gender,
                        attireStyle: preset.archetype,
                        expression: preset.hasExpressions
                          ? (value.expression ?? 1)
                          : 1,
                      });
                    }}
                    className={cn(
                      "group overflow-hidden rounded-md border-2 bg-[radial-gradient(circle_at_50%_40%,#252c38_0%,#0e1116_100%)] text-left transition-all",
                      selected && !hasCustomPortrait
                        ? "border-gold ring-2 ring-gold/40 shadow-md"
                        : "border-border hover:border-gold/50",
                    )}
                  >
                    <div className="aspect-square w-full overflow-hidden">
                      <SafePortraitImage
                        src={thumbSrc}
                        alt={preset.label}
                        className="size-full object-contain object-bottom pt-1 px-0.5 transition-transform duration-200 group-hover:scale-105 [image-rendering:pixelated]"
                        fallback={
                          <div className="flex size-full items-center justify-center bg-obsidian font-display text-sm font-bold text-gold-bright">
                            {getAvatarInitials(preset.archetype, "P")}
                          </div>
                        }
                      />
                    </div>
                    <div className="bg-black/85 px-1.5 py-1 text-center text-[10px] font-medium text-parchment truncate">
                      {preset.archetype}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activePreset.hasExpressions && (
            <div className="space-y-1.5">
              <Label className="text-xs text-ink-secondary">
                {t.builder.facialExpressionLabel}
              </Label>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {([1, 2, 3, 4] as PortraitExpression[]).map((exprNum, idx) => {
                  const active = (value.expression ?? 1) === exprNum;
                  return (
                    <button
                      key={exprNum}
                      type="button"
                      onClick={() => onChange({ ...value, expression: exprNum })}
                      className={cn(
                        "rounded border px-2 py-1.5 text-xs transition-colors",
                        active
                          ? "border-gold bg-gold/20 text-gold-bright font-semibold"
                          : "border-border bg-obsidian text-ink-secondary hover:text-parchment",
                      )}
                    >
                      {t.builder.expressions[idx]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Manual Portrait Creator Option (Human, Elf, Halfling only) */}
          {supportsManualPortrait && (
            <div className="rounded-md border border-gold/35 bg-obsidian/90 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-sm font-semibold text-gold-bright">
                  {t.builder.customPortraitTitle}
                </p>
                {hasCustomPortrait && (
                  <Badge
                    variant="outline"
                    className="border-emerald-rpg/50 bg-emerald-rpg/15 text-[10px] text-emerald-soft"
                  >
                    {t.builder.customPortraitActiveBadge}
                  </Badge>
                )}
              </div>
              <p className="text-xs leading-relaxed text-ink-secondary">
                {t.builder.customPortraitDesc}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <a
                  href={SDV_CHARACTER_CREATOR_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gold/45 bg-gold/15 px-3 text-xs font-semibold text-gold-bright transition-colors hover:bg-gold/25"
                >
                  <ExternalLink className="size-3.5 shrink-0" />
                  {t.builder.openSdvCreatorBtn}
                </a>

                {onUploadPortrait && (
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-gold px-3 text-xs font-semibold text-abyss transition-colors hover:bg-gold-bright">
                    {isUploadingPortrait ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin shrink-0" />
                        {t.builder.uploadingBtn}
                      </>
                    ) : (
                      <>
                        <Upload className="size-3.5 shrink-0" />
                        {t.builder.uploadPngBtn}
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={isUploadingPortrait}
                      onChange={onUploadPortrait}
                      className="hidden"
                    />
                  </label>
                )}

                {hasCustomPortrait && onClearCustomPortrait && (
                  <button
                    type="button"
                    onClick={onClearCustomPortrait}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:text-parchment"
                  >
                    <RotateCcw className="size-3 shrink-0" />
                    {t.builder.useDefaultPresetBtn}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
