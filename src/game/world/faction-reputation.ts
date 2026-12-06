export type FactionReputationTier = -2 | -1 | 0 | 1 | 2;

export interface FactionReputationMeta {
  tier: FactionReputationTier;
  labelId: string;
  labelEn: string;
  emoji: string;
  /** Price multiplier applied to shop items: 0.85, 0.90, 1.00, 1.15, 1.30 */
  priceMultiplier: number;
  /** Signed percentage delta: -15, -10, 0, +15, +30 */
  pricePercentDelta: number;
  priceBadgeId: string;
  priceBadgeEn: string;
  persuasionMode: "advantage" | "disadvantage" | "normal";
  persuasionHintId: string | null;
  persuasionHintEn: string | null;
  badgeClassName: string;
  pillBorderClass: string;
}

export function clampReputationTier(value: number | null | undefined): FactionReputationTier {
  const n = Math.trunc(Number(value) || 0);
  if (n <= -2) return -2;
  if (n === -1) return -1;
  if (n === 1) return 1;
  if (n >= 2) return 2;
  return 0;
}

const REPUTATION_META_MAP: Record<FactionReputationTier, FactionReputationMeta> = {
  2: {
    tier: 2,
    labelId: "Sekutu",
    labelEn: "Allied",
    emoji: "🤝",
    priceMultiplier: 0.85,
    pricePercentDelta: -15,
    priceBadgeId: "Diskon -15%",
    priceBadgeEn: "-15% Discount",
    persuasionMode: "advantage",
    persuasionHintId: "Advantage cek Persuasion / Charisma dengan NPC faksi ini",
    persuasionHintEn: "Advantage on Persuasion / Charisma checks with faction NPCs",
    badgeClassName: "border-emerald-400/65 bg-emerald-500/20 text-emerald-200",
    pillBorderClass: "border-emerald-400/60",
  },
  1: {
    tier: 1,
    labelId: "Ramah",
    labelEn: "Friendly",
    emoji: "🛡️",
    priceMultiplier: 0.9,
    pricePercentDelta: -10,
    priceBadgeId: "Diskon -10%",
    priceBadgeEn: "-10% Discount",
    persuasionMode: "normal",
    persuasionHintId: null,
    persuasionHintEn: null,
    badgeClassName: "border-sky-400/60 bg-sky-500/15 text-sky-200",
    pillBorderClass: "border-sky-400/55",
  },
  0: {
    tier: 0,
    labelId: "Netral",
    labelEn: "Neutral",
    emoji: "⚖️",
    priceMultiplier: 1.0,
    pricePercentDelta: 0,
    priceBadgeId: "Harga Normal",
    priceBadgeEn: "Normal Price",
    persuasionMode: "normal",
    persuasionHintId: null,
    persuasionHintEn: null,
    badgeClassName: "border-border bg-abyss/80 text-ink-secondary",
    pillBorderClass: "border-border",
  },
  [-1]: {
    tier: -1,
    labelId: "Curiga",
    labelEn: "Suspicious",
    emoji: "👁️",
    priceMultiplier: 1.15,
    pricePercentDelta: 15,
    priceBadgeId: "Harga +15%",
    priceBadgeEn: "+15% Markup",
    persuasionMode: "normal",
    persuasionHintId: null,
    persuasionHintEn: null,
    badgeClassName: "border-amber-400/65 bg-amber-500/15 text-amber-200",
    pillBorderClass: "border-amber-400/60",
  },
  [-2]: {
    tier: -2,
    labelId: "Musuhan",
    labelEn: "Hostile",
    emoji: "⚔️",
    priceMultiplier: 1.3,
    pricePercentDelta: 30,
    priceBadgeId: "Harga +30%",
    priceBadgeEn: "+30% Markup",
    persuasionMode: "disadvantage",
    persuasionHintId: "Disadvantage cek Persuasion dengan NPC faksi ini",
    persuasionHintEn: "Disadvantage on Persuasion checks with faction NPCs",
    badgeClassName: "border-crimson-soft/75 bg-crimson-rpg/25 text-red-200",
    pillBorderClass: "border-crimson-soft/70",
  },
};

export function getReputationTierMeta(
  tier: number | null | undefined,
): FactionReputationMeta {
  return REPUTATION_META_MAP[clampReputationTier(tier)];
}

/** Computes exact integer Copper Piece price adjusted by Faction Reputation tier. */
export function computeReputationAdjustedPriceCp(
  baseCp: number,
  tier: number | null | undefined,
): number {
  if (baseCp <= 0) return 0;
  const meta = getReputationTierMeta(tier);
  return Math.max(1, Math.round(baseCp * meta.priceMultiplier));
}

export interface CampaignFactionReputationSummary {
  id: string;
  name: string;
  reputationTier: FactionReputationTier;
  shopLocked: boolean;
  standing?: string;
}

/**
 * Resolves which faction reputation governs the active Shop / Kedai:
 * 1. Explicit `shopFactionId` if linked,
 * 2. Otherwise any faction with `shopLocked` or strongest non-zero reputation modifier,
 * 3. Otherwise the first visible faction (Neutral).
 */
export function resolveEffectiveShopFaction(
  factions: readonly CampaignFactionReputationSummary[],
  shopFactionId?: string | null,
): CampaignFactionReputationSummary | null {
  if (!factions || factions.length === 0) return null;
  if (shopFactionId) {
    const matched = factions.find((f) => f.id === shopFactionId);
    if (matched) return matched;
  }
  const locked = factions.find((f) => f.reputationTier <= -2 && f.shopLocked);
  if (locked) return locked;

  const nonZero = [...factions]
    .filter((f) => f.reputationTier !== 0)
    .sort((a, b) => Math.abs(b.reputationTier) - Math.abs(a.reputationTier));
  if (nonZero.length > 0) return nonZero[0]!;

  return factions[0] ?? null;
}

/** Formats concise player-facing badge text, e.g. "🛡️ Serikat Pelaut: Ramah · Diskon -10%". */
export function formatFactionReputationBadge(
  faction: CampaignFactionReputationSummary,
  locale: "id" | "en" = "id",
): string {
  const meta = getReputationTierMeta(faction.reputationTier);
  const label = locale === "en" ? meta.labelEn : meta.labelId;
  if (faction.reputationTier <= -2 && faction.shopLocked) {
    return locale === "en"
      ? `${meta.emoji} ${faction.name}: ${label} · Shop Locked`
      : `${meta.emoji} ${faction.name}: ${label} · Toko Dikunci`;
  }
  const priceTag = locale === "en" ? meta.priceBadgeEn : meta.priceBadgeId;
  if (faction.reputationTier === 0) {
    return `${meta.emoji} ${faction.name}: ${label}`;
  }
  return `${meta.emoji} ${faction.name}: ${label} · ${priceTag}`;
}
