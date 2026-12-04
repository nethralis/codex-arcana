"use client";

import {
  PORTRAIT_FRAME_THEMES,
  PORTRAIT_TONE_FILTERS,
  RPG_PORTRAIT_PRESETS,
  parseAppearanceConfig,
  resolvePortraitForSpecies,
  resolvePresetPortraitPath,
  type CharacterAppearanceConfig,
} from "./appearance-types";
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

/**
 * Unified 512px HD RPG Portrait Renderer.
 * Every race renders as a crisp square portrait (integer-upscaled pixel art for
 * Craftpix/Goliath packs and crisp HD bust artwork for illustrated portraits).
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

  const isCustomUpload = Boolean(portraitUrl && portraitUrl.trim().length > 0);
  const imageSrc = isCustomUpload
    ? portraitUrl!.trim()
    : resolvePresetPortraitPath(preset, c.expression ?? 1);

  const isPixelArt = !isCustomUpload && Boolean(preset.isPixelArt);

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
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageSrc}
        alt={name}
        draggable={false}
        className={cn(
          "size-full select-none pointer-events-none transition-transform duration-300",
          isPixelArt
            ? "object-contain object-bottom pt-2 px-1 [image-rendering:pixelated]"
            : "object-cover object-top",
        )}
        style={{
          filter: isCustomUpload ? undefined : tone.cssFilter,
        }}
      />

      {/* Subtle portrait vignette */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-white/[0.04]" />
    </div>
  );
}
