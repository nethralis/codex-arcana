"use client";

import {
  formatFactionReputationBadge,
  getReputationTierMeta,
  type CampaignFactionReputationSummary,
} from "@/game/world/faction-reputation";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { RpgIcon } from "@/components/ui/rpg-icon";
import { cn } from "@/lib/utils";

interface FactionReputationBadgesProps {
  factions: readonly CampaignFactionReputationSummary[];
  locale?: "id" | "en";
  compact?: boolean;
  className?: string;
}

/**
 * Displays clear, color-coded Faction Reputation Badges for players
 * (e.g. "🛡️ Serikat Pelaut: Ramah · Diskon -10%") with interactive tooltip
 * explaining shop pricing and Persuasion Advantage/Disadvantage gameplay effects.
 */
export function FactionReputationBadges({
  factions,
  locale = "id",
  compact = false,
  className,
}: FactionReputationBadgesProps) {
  if (!factions || factions.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {factions.map((fac) => {
        const meta = getReputationTierMeta(fac.reputationTier);
        const badgeText = formatFactionReputationBadge(fac, locale).replace(
          /^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]+\s*/u,
          "",
        );
        const persuasionLine =
          locale === "en" ? meta.persuasionHintEn : meta.persuasionHintId;
        const priceLine =
          fac.reputationTier <= -2 && fac.shopLocked
            ? locale === "en"
              ? "Faction shop is currently locked by DM due to Hostile standing."
              : "Toko faksi sedang dikunci oleh DM karena reputasi Musuhan (-2)."
            : locale === "en"
              ? `Shop price effect: ${meta.priceBadgeEn}`
              : `Efek harga Toko/Kedai: ${meta.priceBadgeId}`;

        const desc = persuasionLine
          ? `${priceLine}. ${persuasionLine}.`
          : `${priceLine}.`;

        return (
          <span
            key={fac.id}
            className={cn(
              "inline-flex items-center rounded-full border font-medium transition-colors",
              compact
                ? "px-2 py-0.5 text-[10px] leading-tight"
                : "px-2.5 py-1 text-[11px] leading-tight",
              meta.badgeClassName,
            )}
          >
            <GlossaryTerm
              title={`Reputasi: ${fac.name} (${locale === "en" ? meta.labelEn : meta.labelId})`}
              description={desc}
              rule={
                meta.persuasionMode === "advantage"
                  ? "Diskon -15% · Advantage Persuasion/Charisma"
                  : meta.persuasionMode === "disadvantage"
                    ? "Harga +30% / Toko Kunci · Disadvantage Persuasion"
                    : meta.priceBadgeId
              }
              className="no-underline inline-flex items-center gap-1"
            >
              <RpgIcon name={meta.emoji} className="size-3 shrink-0" />
              <span>{badgeText}</span>
            </GlossaryTerm>
          </span>
        );
      })}
    </div>
  );
}
