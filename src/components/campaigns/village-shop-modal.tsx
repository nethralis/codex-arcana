"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Beer,
  Coins,
  FlaskConical,
  Loader2,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Store,
  Swords,
} from "lucide-react";
import { toast } from "sonner";
import { codexConfirm } from "@/stores/confirm-dialog-store";
import {
  characterTotalCopper,
  formatCoinPrice,
  mergeShopWithSrdArmory,
  type ArmorySubGroup,
  type VillageShopCatalog,
  type VillageShopItem,
} from "@/game/adventures/shops";
import { Input } from "@/components/ui/input";
import {
  computeReputationAdjustedPriceCp,
  getReputationTierMeta,
  resolveEffectiveShopFaction,
  type CampaignFactionReputationSummary,
} from "@/game/world/faction-reputation";
import { FactionReputationBadges } from "@/components/world/faction-reputation-badges";
import { pickLocalized } from "@/game/adventures/story-parser";
import type { Locale } from "@/lib/i18n/translations";
import { purchaseShopItemAction } from "@/app/(app)/campaigns/story-actions";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ItemDetailTooltip } from "@/components/items/item-detail-tooltip";
import { cn } from "@/lib/utils";

export interface ShopBuyerCharacter {
  id: string;
  name: string;
  ownerName: string;
  className: string;
  level: number;
  pp: number;
  gp: number;
  ep: number;
  sp: number;
  cp: number;
}

interface VillageShopModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId: string;
  shop: VillageShopCatalog;
  characters: ShopBuyerCharacter[];
  locale: Locale;
  isDm?: boolean;
  shopOpenToPlayers?: boolean;
  isTogglingShop?: boolean;
  onToggleShopOpen?: (nextOpen: boolean) => void;
  /** Visible campaign factions so shop prices & badges reflect live Faction Reputation! */
  factions?: CampaignFactionReputationSummary[];
}

const GROUP_LABELS: Record<
  VillageShopItem["group"],
  { id: string; en: string; icon: typeof Beer }
> = {
  tavern: { id: "Kedai & Hidangan", en: "Tavern & Meals", icon: Beer },
  supplies: { id: "Perbekalan", en: "Adventuring Gear", icon: Package },
  potions: { id: "Ramuan & Khusus", en: "Potions & Special", icon: FlaskConical },
  armory: { id: "Senjata & Armor", en: "Weapons & Armor", icon: Swords },
};

const ARMORY_SUB_FILTERS: Array<{
  value: "all" | "melee" | "ranged" | "ammo" | "armor_shield";
  id: string;
  en: string;
}> = [
  { value: "all", id: "Semua SRD", en: "All SRD" },
  { value: "melee", id: "Melee", en: "Melee" },
  { value: "ranged", id: "Ranged", en: "Ranged" },
  { value: "ammo", id: "Amunisi", en: "Ammo" },
  { value: "armor_shield", id: "Armor & Perisai", en: "Armor & Shields" },
];

export function VillageShopModal({
  open,
  onOpenChange,
  campaignId,
  shop,
  characters,
  locale,
  isDm = false,
  shopOpenToPlayers = false,
  isTogglingShop = false,
  onToggleShopOpen,
  factions = [],
}: VillageShopModalProps) {
  const router = useRouter();
  const [selectedCharId, setSelectedCharId] = useState<string>(
    characters[0]?.id ?? "",
  );
  const [groupFilter, setGroupFilter] = useState<"all" | VillageShopItem["group"]>(
    "all",
  );
  const [armorySubFilter, setArmorySubFilter] = useState<
    "all" | "melee" | "ranged" | "ammo" | "armor_shield"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [buyingItemId, setBuyingItemId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const mergedShop = useMemo(() => mergeShopWithSrdArmory(shop), [shop]);

  // Keep selected character valid if list updates
  const activeChar = useMemo(() => {
    return (
      characters.find((c) => c.id === selectedCharId) ?? characters[0] ?? null
    );
  }, [characters, selectedCharId]);

  const activeTotalCp = activeChar ? characterTotalCopper(activeChar) : 0;
  const effectiveFaction = useMemo(
    () => resolveEffectiveShopFaction(factions),
    [factions],
  );
  const effectiveTier = effectiveFaction?.reputationTier ?? 0;
  const repMeta = getReputationTierMeta(effectiveTier);
  const isHostileShopLocked = Boolean(
    !isDm && effectiveFaction && effectiveTier <= -2 && effectiveFaction.shopLocked,
  );

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedShop.items.filter((it) => {
      if (groupFilter !== "all" && it.group !== groupFilter) return false;
      if (groupFilter === "armory" && armorySubFilter !== "all") {
        const sub: ArmorySubGroup | undefined = it.subGroup;
        if (armorySubFilter === "armor_shield") {
          if (
            sub !== "armor" &&
            sub !== "shield" &&
            it.category !== "armor" &&
            it.category !== "shield"
          ) {
            return false;
          }
        } else if (sub !== armorySubFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        it.name.id.toLowerCase().includes(q) ||
        it.name.en.toLowerCase().includes(q) ||
        it.inventoryName.toLowerCase().includes(q) ||
        it.description.id.toLowerCase().includes(q) ||
        it.description.en.toLowerCase().includes(q)
      );
    });
  }, [mergedShop.items, groupFilter, armorySubFilter, searchQuery]);

  function getQty(itemId: string) {
    return quantities[itemId] ?? 1;
  }

  function adjustQty(itemId: string, delta: number) {
    setQuantities((prev) => ({
      ...prev,
      [itemId]: Math.min(20, Math.max(1, (prev[itemId] ?? 1) + delta)),
    }));
  }

  async function handleBuy(item: VillageShopItem) {
    if (buyingItemId !== null) return;
    if (!activeChar) {
      toast.error(
        locale === "en"
          ? "No character linked to this campaign yet."
          : "Belum ada karakter yang tertaut ke campaign ini.",
      );
      return;
    }
    const qty = getQty(item.id);
    const unitPriceCp = computeReputationAdjustedPriceCp(
      item.costCp,
      effectiveTier,
    );
    const totalPriceLabel = formatCoinPrice(unitPriceCp * qty);
    const itemNameLabel = pickLocalized(item.name, locale);
    const confirmed = await codexConfirm({
      title: `Beli ${qty}× ${itemNameLabel} seharga ${totalPriceLabel}?`,
      message: `Koin akan langsung dipotong dari kantong ${activeChar.name} dan item otomatis masuk ke Tas.`,
      confirmLabel: "Ya, Beli",
      cancelLabel: "Batal",
      variant: "default",
    });
    if (!confirmed) return;

    setBuyingItemId(item.id);

    startTransition(async () => {
      try {
        const res = await purchaseShopItemAction({
          campaignId,
          characterId: activeChar.id,
          shopId: shop.id,
          itemId: item.id,
          quantity: qty,
        });
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Pembelian gagal.");
          return;
        }
        toast.success(
          locale === "en"
            ? `${res.data.characterName} bought ${res.data.quantity}× ${itemNameLabel}! Added to inventory.`
            : `${res.data.characterName} membeli ${res.data.quantity}× ${itemNameLabel}! Gold otomatis terpotong & masuk Inventory.`,
        );
        router.refresh();
      } finally {
        setBuyingItemId(null);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <Badge className="bg-gold/15 text-gold-bright border border-gold/40 text-[10px] uppercase">
              <Store className="mr-1 size-3" />
              {pickLocalized(shop.keeperName, locale)}
            </Badge>
            {isDm && onToggleShopOpen && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={isTogglingShop}
                onClick={() => onToggleShopOpen(!shopOpenToPlayers)}
                className={cn(
                  "text-[11px] font-semibold",
                  shopOpenToPlayers
                    ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                    : "border-amber-500/45 bg-abyss text-amber-200 hover:bg-amber-500/15",
                )}
              >
                {isTogglingShop && <Loader2 className="size-3 animate-spin" />}
                {shopOpenToPlayers
                  ? locale === "en"
                    ? "Shop Open · Close for Players"
                    : "Toko Terbuka · Tutup Toko"
                  : locale === "en"
                    ? "Shop Closed · Open to Players"
                    : "Toko Tertutup · Buka ke Pemain"}
              </Button>
            )}
          </div>
          <DialogTitle className="font-display text-xl text-gold-bright">
            {pickLocalized(shop.name, locale)}
          </DialogTitle>
          <DialogDescription className="text-xs italic text-ink-secondary">
            {pickLocalized(shop.greeting, locale)}
          </DialogDescription>
          {factions.length > 0 && (
            <div className="pt-1.5 space-y-1">
              <FactionReputationBadges
                factions={factions}
                locale={locale}
                compact
              />
              {isHostileShopLocked && effectiveFaction && (
                <div className="inline-flex items-center gap-1.5 rounded border border-crimson-soft/70 bg-crimson-rpg/25 px-2.5 py-1.5 text-[11px] font-semibold text-red-200">
                  <Swords className="size-3.5 shrink-0" />
                  <span>
                    {effectiveFaction.name} mengunci toko ini karena reputasi{" "}
                    <span className="underline">Musuhan (-2)</span>!
                  </span>
                </div>
              )}
            </div>
          )}
        </DialogHeader>

        {/* Buyer Character Selector + Live Coin Pouch */}
        <div className="rounded-md border border-gold/30 bg-abyss/85 p-3 space-y-2.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-medium text-parchment">
              {locale === "en" ? "Purchasing Character:" : "Karakter Pembeli:"}
            </span>
            {characters.length > 0 ? (
              <div className="w-full sm:w-72">
                <FantasySelect
                  size="sm"
                  aria-label="Pilih karakter pembeli"
                  value={activeChar?.id ?? ""}
                  onValueChange={setSelectedCharId}
                  options={characters.map((c) => ({
                    value: c.id,
                    label: `${c.name} · Lv ${c.level} ${c.className} (${c.gp} GP)`,
                  }))}
                />
              </div>
            ) : (
              <span className="text-xs text-amber-300">
                {locale === "en"
                  ? "Link a character to this campaign first."
                  : "Tautkan karakter ke campaign terlebih dahulu."}
              </span>
            )}
          </div>

          {activeChar && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                <Coins className="size-3.5 text-gold" />
                {locale === "en" ? "Coin Pouch:" : "Dompet Koin:"}
              </span>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                {activeChar.pp > 0 && (
                  <span className="rounded bg-obsidian px-2 py-0.5 text-sky-200 border border-border">
                    {activeChar.pp} PP
                  </span>
                )}
                <span className="rounded bg-obsidian px-2 py-0.5 text-gold-bright border border-gold/40 font-semibold">
                  {activeChar.gp} GP
                </span>
                <span className="rounded bg-obsidian px-2 py-0.5 text-parchment border border-border">
                  {activeChar.sp} SP
                </span>
                <span className="rounded bg-obsidian px-2 py-0.5 text-amber-300 border border-border">
                  {activeChar.cp} CP
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Category Filter Tabs + Search */}
        <div className="sticky top-0 z-10 -mx-1 space-y-2 border-b border-border/70 bg-obsidian/95 px-1 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setGroupFilter("all")}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                groupFilter === "all"
                  ? "border-gold bg-gold/20 text-gold-bright"
                  : "border-border bg-abyss text-ink-secondary hover:text-parchment",
              )}
            >
              {locale === "en" ? "All Goods" : "Semua"}
            </button>
            {(["tavern", "supplies", "potions", "armory"] as const).map((g) => {
              const Icon = GROUP_LABELS[g].icon;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                    groupFilter === g
                      ? "border-gold bg-gold/20 text-gold-bright"
                      : "border-border bg-abyss text-ink-secondary hover:text-parchment",
                  )}
                >
                  <Icon className="size-3" />
                  {locale === "en" ? GROUP_LABELS[g].en : GROUP_LABELS[g].id}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-ink-muted" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  groupFilter === "armory"
                    ? "Cari senjata, amunisi, atau armor SRD..."
                    : "Cari barang di toko..."
                }
                className="h-7 bg-abyss border-border pl-8 text-xs"
              />
            </div>

            {groupFilter === "armory" && (
              <div className="flex flex-wrap items-center gap-1">
                {ARMORY_SUB_FILTERS.map((sf) => (
                  <button
                    key={sf.value}
                    type="button"
                    onClick={() => setArmorySubFilter(sf.value)}
                    className={cn(
                      "rounded border px-2 py-0.5 text-[10.5px] font-medium transition-colors",
                      armorySubFilter === sf.value
                        ? "border-gold bg-gold/20 text-gold-bright"
                        : "border-border bg-abyss text-ink-muted hover:text-parchment",
                    )}
                  >
                    {locale === "en" ? sf.en : sf.id}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Shop Item List */}
        <div className="space-y-2">
          {visibleItems.length === 0 && (
            <p className="rounded-md border border-dashed border-border py-6 text-center text-xs text-ink-muted">
              Tidak ada barang yang cocok dengan pencarianmu.
            </p>
          )}
          {visibleItems.map((item) => {
            const qty = getQty(item.id);
            const unitAdjustedCp = computeReputationAdjustedPriceCp(
              item.costCp,
              effectiveTier,
            );
            const hasPriceDelta = unitAdjustedCp !== item.costCp;
            const totalCost = unitAdjustedCp * qty;
            const canAfford =
              !isHostileShopLocked &&
              Boolean(activeChar) &&
              activeTotalCp >= totalCost;
            const isBuyingThis = isPending && buyingItemId === item.id;

            return (
              <div
                key={item.id}
                className="flex flex-col gap-2 rounded-md border border-border bg-abyss/80 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-parchment">
                      {pickLocalized(item.name, locale)}
                    </p>
                    <ItemDetailTooltip
                      locale={locale}
                      item={{
                        name: pickLocalized(item.name, locale),
                        category: item.category,
                        rarity: item.rarity,
                        weight: item.weight,
                        description: pickLocalized(item.description, locale),
                        damageDice: item.damageDice ?? null,
                        damageType: item.damageType ?? null,
                        weaponFinesse: item.weaponFinesse,
                        weaponRanged: item.weaponRanged,
                        armorClassBase: item.armorClassBase ?? null,
                        dexCap: item.dexCap ?? null,
                      }}
                    />
                    {item.packQuantity && item.packQuantity > 1 && (
                      <Badge
                        variant="outline"
                        className="border-sky-400/45 bg-sky-500/10 font-mono text-[10px] text-sky-200"
                      >
                        Isi {item.packQuantity}
                      </Badge>
                    )}
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-mono text-[10px]",
                        effectiveTier > 0
                          ? "border-emerald-400/55 bg-emerald-500/15 text-emerald-200"
                          : effectiveTier < 0
                            ? "border-amber-400/55 bg-amber-500/15 text-amber-200"
                            : "border-gold/45 bg-gold/10 text-gold-bright",
                      )}
                    >
                      {hasPriceDelta && (
                        <span className="mr-1 line-through opacity-60">
                          {formatCoinPrice(item.costCp)}
                        </span>
                      )}
                      {formatCoinPrice(unitAdjustedCp)}
                      {hasPriceDelta && ` (${repMeta.pricePercentDelta > 0 ? "+" : ""}${repMeta.pricePercentDelta}%)`}
                    </Badge>
                  </div>
                  <p className="text-[11.5px] text-ink-muted">
                    {pickLocalized(item.description, locale)}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  {/* Qty Stepper */}
                  <div className="inline-flex items-center rounded border border-border bg-obsidian">
                    <button
                      type="button"
                      onClick={() => adjustQty(item.id, -1)}
                      disabled={qty <= 1}
                      className="px-1.5 py-1 text-ink-secondary hover:text-parchment disabled:opacity-30"
                      aria-label="Kurangi jumlah"
                    >
                      <Minus className="size-3" />
                    </button>
                    <span className="w-6 text-center font-mono text-xs text-parchment">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustQty(item.id, 1)}
                      disabled={qty >= 20}
                      className="px-1.5 py-1 text-ink-secondary hover:text-parchment disabled:opacity-30"
                      aria-label="Tambah jumlah"
                    >
                      <Plus className="size-3" />
                    </button>
                  </div>

                  <Button
                    type="button"
                    size="xs"
                    disabled={!canAfford || isPending}
                    onClick={() => handleBuy(item)}
                    className={cn(
                      "min-w-[92px] font-semibold",
                      canAfford
                        ? "bg-gold text-abyss hover:bg-gold-bright"
                        : "bg-obsidian text-ink-muted border border-border",
                    )}
                  >
                    {isBuyingThis ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <ShoppingBag className="size-3" />
                    )}
                    {formatCoinPrice(totalCost)}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
