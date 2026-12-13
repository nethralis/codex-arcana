"use client";

import {
  Flame,
  Heart,
  Leaf,
  Music,
  Shield,
  Sparkles,
  Swords,
  Target,
  UserRound,
  Wand2,
} from "lucide-react";
import {
  PORTRAIT_FRAME_THEMES,
  PORTRAIT_TONE_FILTERS,
  RPG_PORTRAIT_PRESETS,
  parseAppearanceConfig,
  resolvePortraitForSpecies,
  resolvePresetPortraitPath,
  type CharacterAppearanceConfig,
} from "./appearance-types";
import { SafePortraitImage } from "@/components/ui/safe-portrait-image";
import {
  getAvatarInitials,
  resolveSafeMediaUrl,
} from "@/lib/media/safe-media-url";
import { cn } from "@/lib/utils";

interface CharacterAvatarProps {
  config?: CharacterAppearanceConfig | unknown;
  portraitUrl?: string | null;
  speciesSlug?: string | null;
  classSlug?: string | null;
  name?: string;
  size?: "sm" | "md" | "lg" | "xl" | "card";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "size-11",
  md: "size-16",
  lg: "size-28",
  xl: "size-56",
  card: "w-full aspect-square",
};

function renderClassFallbackIcon(slug?: string | null, iconClassName?: string) {
  const s = (slug ?? "").toLowerCase();
  if (s.includes("wizard") || s.includes("sorcerer") || s.includes("warlock")) {
    return <Wand2 className={iconClassName} />;
  }
  if (s.includes("cleric") || s.includes("paladin")) {
    return <Shield className={iconClassName} />;
  }
  if (s.includes("ranger") || s.includes("rogue")) {
    return <Target className={iconClassName} />;
  }
  if (s.includes("druid")) {
    return <Leaf className={iconClassName} />;
  }
  if (s.includes("bard")) {
    return <Music className={iconClassName} />;
  }
  if (s.includes("barbarian")) {
    return <Flame className={iconClassName} />;
  }
  if (s.includes("monk")) {
    return <Sparkles className={iconClassName} />;
  }
  if (s.includes("fighter")) {
    return <Swords className={iconClassName} />;
  }
  if (s.includes("healer")) {
    return <Heart className={iconClassName} />;
  }
  return <UserRound className={iconClassName} />;
}

/**
 * Unified 512px HD RPG Portrait Renderer with guaranteed fallback chain:
 * 1) Custom uploaded portrait URL (resolved safely including `db.codexarcana.online`)
 * 2) Preset species/gender portrait
 * 3) Clean dark-fantasy Hero Initials + RPG Class Icon (NEVER a broken image icon!)
 */
export function CharacterAvatar({
  config,
  portraitUrl,
  speciesSlug,
  classSlug,
  name = "Adventurer",
  size = "md",
  className,
}: CharacterAvatarProps) {
  const c = parseAppearanceConfig(
    config,
    speciesSlug || "human",
    classSlug || "fighter",
  );

  const frame =
    PORTRAIT_FRAME_THEMES[c.frameTheme] ?? PORTRAIT_FRAME_THEMES.jrpg_gold;
  const tone =
    PORTRAIT_TONE_FILTERS[c.colorTone] ?? PORTRAIT_TONE_FILTERS.natural;

  const preset =
    RPG_PORTRAIT_PRESETS.find((p) => p.key === c.portraitKey) ??
    resolvePortraitForSpecies(c.speciesSlug, c.gender);

  const safeCustomUrl = resolveSafeMediaUrl(portraitUrl);
  const presetUrl = resolvePresetPortraitPath(preset, c.expression ?? 1);
  const isCustomUpload = Boolean(safeCustomUrl);
  const isPresetPixelArt = Boolean(preset.isPixelArt);
  const initials = getAvatarInitials(name, "P");

  const compactFallback = size === "sm";

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-md border-2 bg-[radial-gradient(circle_at_50%_35%,#252c38_0%,#14171d_68%,#0c0e12_100%)] shadow-md",
        frame.borderClass,
        frame.glowClass,
        SIZE_CLASSES[size],
        className,
      )}
      aria-label={`${name} RPG portrait`}
    >
      <SafePortraitImage
        src={isCustomUpload ? safeCustomUrl : presetUrl}
        fallbackSrc={isCustomUpload ? presetUrl : null}
        alt={name}
        draggable={false}
        className={cn(
          "size-full select-none pointer-events-none transition-transform duration-300",
          !isCustomUpload && isPresetPixelArt
            ? "object-contain object-bottom pt-2 px-1 [image-rendering:pixelated]"
            : "object-cover object-top",
        )}
        fallbackClassName={cn(
          "size-full select-none pointer-events-none transition-transform duration-300",
          isPresetPixelArt
            ? "object-contain object-bottom pt-2 px-1 [image-rendering:pixelated]"
            : "object-cover object-top",
        )}
        style={{
          filter: isCustomUpload ? undefined : tone.cssFilter,
        }}
        fallbackStyle={{
          filter: tone.cssFilter,
        }}
        fallback={
          <div className="flex size-full flex-col items-center justify-center gap-0.5 bg-gradient-to-br from-[#232938] via-obsidian to-[#17120a] text-gold-bright select-none">
            {!compactFallback &&
              renderClassFallbackIcon(
                classSlug,
                size === "xl" || size === "card"
                  ? "size-9 text-gold/80"
                  : size === "lg"
                    ? "size-6 text-gold/80"
                    : "size-4 text-gold/80",
              )}
            <span
              className={cn(
                "font-display font-bold tracking-wider text-gold-bright leading-none",
                size === "xl" || size === "card"
                  ? "text-2xl"
                  : size === "lg"
                    ? "text-base"
                    : size === "md"
                      ? "text-xs"
                      : "text-[11px]",
              )}
            >
              {initials}
            </span>
          </div>
        }
      />

      {/* Subtle portrait vignette */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-white/[0.04]" />
    </div>
  );
}
