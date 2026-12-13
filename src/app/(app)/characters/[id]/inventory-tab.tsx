"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Coins,
  Loader2,
  PackageOpen,
  PackagePlus,
  Plus,
  Redo2,
  Scale,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  CharacterInventoryRow,
  CharacterRow,
  ItemCategory,
  ItemRarity,
  ItemRow,
} from "@/types/database";
import {
  addCustomInventoryItemAction,
  addSrdItemToCharacterAction,
  removeInventoryItemAction,
  syncInventoryUndoEntryAction,
  toggleEquipInventoryItemAction,
  unpackInventoryPackAction,
  updateCharacterCurrencyAction,
  updateInventoryQuantityAction,
} from "../actions";
import { consumeInventoryItemAction } from "@/app/(app)/combat/actions";
import { useDiceOverlayStore } from "@/stores/dice-overlay-store";
import { isUnpackablePack } from "@/game/items/equipment-packs";
import {
  isUsableInventoryItem,
  pushInventoryHistory,
  redoInventoryHistory,
  undoInventoryHistory,
  type InventoryHistoryState,
  type InventoryUndoEntry,
} from "@/game/items/inventory-history";
import {
  isQuestInventoryItem,
  matchesSrdModalCategory,
  SRD_MODAL_CATEGORY_TABS,
  type SrdModalCategoryTab,
} from "@/game/items/quest-tag";
import {
  OFFICIAL_RARE_LOOT_CATALOG,
  resolveItemIconUrl,
} from "@/game/items/rare-loot-catalog";
import { calculateInventorySummary } from "@/game/character/calculations";
import { isRulesetId } from "@/game/rulesets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { FantasySelect } from "@/components/ui/fantasy-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ItemDetailTooltip } from "@/components/items/item-detail-tooltip";
import { useI18n } from "@/lib/i18n/use-i18n";
import { scheduleGlobalRouterRefresh } from "@/lib/realtime/refresh-scheduler";
import { cn } from "@/lib/utils";

const CATEGORIES: { value: "all" | "quest" | ItemCategory; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "quest", label: "📜 Quest" },
  { value: "weapon", label: "Senjata" },
  { value: "armor", label: "Zirah" },
  { value: "shield", label: "Perisai" },
  { value: "gear", label: "Perlengkapan" },
  { value: "tool", label: "Alat" },
  { value: "consumable", label: "Habis Pakai" },
  { value: "magic", label: "Sihir" },
  { value: "treasure", label: "Harta" },
  { value: "custom", label: "Kustom" },
];

export function InventoryTab({
  character,
  isOwner,
  isCampaignDm = false,
  strengthScore,
  inventory,
  compendiumItems,
  onInventoryChange,
}: {
  character: CharacterRow;
  isOwner: boolean;
  isCampaignDm?: boolean;
  strengthScore: number;
  inventory: CharacterInventoryRow[];
  compendiumItems: ItemRow[];
  onInventoryChange?: (next: CharacterInventoryRow[]) => void;
}) {
  const canAddManualItems = Boolean(isCampaignDm);
  const canManageExisting = isOwner || Boolean(isCampaignDm);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [categoryFilter, setCategoryFilter] = useState<
    "all" | "quest" | ItemCategory
  >("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"equipped" | "name" | "weight">("equipped");

  // Currency state
  const [coins, setCoins] = useState({
    cp: character.cp,
    sp: character.sp,
    ep: character.ep,
    gp: character.gp,
    pp: character.pp,
  });
  const { locale } = useI18n();

  // Modals & Undo/Redo state
  const [srdOpen, setSrdOpen] = useState(false);
  const [srdSearch, setSrdSearch] = useState("");
  const [srdCategoryTab, setSrdCategoryTab] =
    useState<SrdModalCategoryTab>("all");
  const [customOpen, setCustomOpen] = useState(false);
  const [pendingDeleteItem, setPendingDeleteItem] =
    useState<CharacterInventoryRow | null>(null);
  const [invHistory, setInvHistory] = useState<InventoryHistoryState>({
    past: [],
    future: [],
  });
  const [undoBannerText, setUndoBannerText] = useState<string | null>(null);
  const undoBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (undoBannerTimerRef.current) clearTimeout(undoBannerTimerRef.current);
    };
  }, []);

  function flashUndoBanner(text: string) {
    setUndoBannerText(text);
    if (undoBannerTimerRef.current) clearTimeout(undoBannerTimerRef.current);
    undoBannerTimerRef.current = setTimeout(() => {
      setUndoBannerText(null);
      undoBannerTimerRef.current = null;
    }, 8000);
  }

  function toSnapshotInput(row: CharacterInventoryRow) {
    return {
      id: row.id,
      item_id: row.item_id ?? null,
      name: row.name,
      category: row.category,
      rarity: row.rarity,
      quantity: Math.max(1, Math.trunc(row.quantity)),
      weight: Math.max(0, Number(row.weight) || 0),
      equipped: Boolean(row.equipped),
      armor_class_base: row.armor_class_base ?? null,
      dex_cap: row.dex_cap ?? null,
      damage_dice: row.damage_dice ?? null,
      damage_type: row.damage_type ?? null,
      weapon_finesse: Boolean(row.weapon_finesse),
      weapon_ranged: Boolean(row.weapon_ranged),
      magic_bonus: Number(row.magic_bonus) || 0,
      properties: Array.isArray(row.properties) ? row.properties : [],
      description: row.description ?? "",
    };
  }

  function applyHistoryEntry(entry: InventoryUndoEntry, direction: "undo" | "redo") {
    const targetRow = direction === "undo" ? entry.before : entry.after;
    const prevList = inventory;

    // Optimistic local list update
    if (onInventoryChange) {
      if (!targetRow) {
        onInventoryChange(inventory.filter((r) => r.id !== entry.before.id));
      } else {
        const exists = inventory.some((r) => r.id === targetRow.id);
        onInventoryChange(
          exists
            ? inventory.map((r) => (r.id === targetRow.id ? targetRow : r))
            : [targetRow, ...inventory],
        );
      }
    }

    startTransition(async () => {
      const res = await syncInventoryUndoEntryAction(
        !targetRow
          ? {
              characterId: character.id,
              mode: "delete",
              inventoryId: entry.before.id,
            }
          : {
              characterId: character.id,
              mode: "restore",
              snapshot: toSnapshotInput(targetRow),
            },
      );
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyinkronkan Undo/Redo ke database.");
        onInventoryChange?.(prevList);
        return;
      }
      if (res.data?.inventory && onInventoryChange) {
        onInventoryChange(res.data.inventory);
      } else {
        scheduleGlobalRouterRefresh(() => router.refresh());
      }
      setUndoBannerText(null);
      toast.info(
        direction === "undo"
          ? `Undo: ${entry.label} dikembalikan.`
          : `Redo: ${entry.label} diulangi.`,
        { id: "inv-undo-redo", duration: 3000 },
      );
    });
  }

  function handleUndoInventory() {
    const { nextHistory, entry } = undoInventoryHistory(invHistory);
    if (!entry) return;
    setInvHistory(nextHistory);
    applyHistoryEntry(entry, "undo");
  }

  function handleRedoInventory() {
    const { nextHistory, entry } = redoInventoryHistory(invHistory);
    if (!entry) return;
    setInvHistory(nextHistory);
    applyHistoryEntry(entry, "redo");
  }

  // Custom item fields
  const [cName, setCName] = useState("");
  const [cCategory, setCCategory] = useState<ItemCategory>("gear");
  const [cRarity, setCRarity] = useState<ItemRarity>("common");
  const [cQty, setCQty] = useState(1);
  const [cWeight, setCWeight] = useState(1);
  const [cDmgDice, setCDmgDice] = useState("1d6");
  const [cDmgType, setCDmgType] = useState("slashing");
  const [cFinesse, setCFinesse] = useState(false);
  const [cRanged, setCRanged] = useState(false);
  const [cAcBase, setCAcBase] = useState(12);
  const [cMagicBonus, setCMagicBonus] = useState(0);
  const [cDesc, setCDesc] = useState("");

  const rulesetId = isRulesetId(character.ruleset_id)
    ? character.ruleset_id
    : "dnd5e-2024";

  const summary = useMemo(
    () =>
      calculateInventorySummary(
        inventory.map((i) => ({
          quantity: i.quantity,
          weight: Number(i.weight),
        })),
        strengthScore,
        coins,
        rulesetId,
      ),
    [inventory, strengthScore, coins, rulesetId],
  );

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory
      .filter((item) => {
        if (categoryFilter === "quest") {
          if (!isQuestInventoryItem(item)) return false;
        } else if (
          categoryFilter !== "all" &&
          item.category !== categoryFilter
        ) {
          return false;
        }
        if (q && !item.name.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "equipped") {
          if (a.equipped !== b.equipped) return a.equipped ? -1 : 1;
          return a.name.localeCompare(b.name);
        }
        if (sortBy === "weight") {
          return (
            Number(b.weight) * b.quantity - Number(a.weight) * a.quantity
          );
        }
        return a.name.localeCompare(b.name);
      });
  }, [inventory, categoryFilter, search, sortBy]);

  function handleSaveCoins(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateCharacterCurrencyAction(character.id, coins);
      if (res.ok) {
        toast.success("Currency pouch updated");
      } else {
        toast.error(res.error ?? "Failed to update coins");
      }
    });
  }

  function handleToggleEquip(item: CharacterInventoryRow) {
    const nextEquipped = !item.equipped;
    const prev = inventory;
    if (onInventoryChange) {
      const nextList = inventory.map((row) => {
        if (row.id === item.id) {
          return { ...row, equipped: nextEquipped };
        }
        if (
          nextEquipped &&
          (item.category === "armor" || item.category === "shield") &&
          row.category === item.category
        ) {
          return { ...row, equipped: false };
        }
        return row;
      });
      onInventoryChange(nextList);
    }
    startTransition(async () => {
      const res = await toggleEquipInventoryItemAction(
        character.id,
        item.id,
        nextEquipped,
      );
      if (!res.ok) {
        toast.error(res.error ?? "Could not toggle equipment");
        onInventoryChange?.(prev);
      }
    });
  }

  function handleQtyDelta(item: CharacterInventoryRow, delta: number) {
    const nextQty = item.quantity + delta;
    const prev = inventory;
    if (onInventoryChange) {
      const nextList =
        nextQty <= 0
          ? inventory.filter((r) => r.id !== item.id)
          : inventory.map((r) =>
              r.id === item.id ? { ...r, quantity: nextQty } : r,
            );
      onInventoryChange(nextList);
    }
    startTransition(async () => {
      const res = await updateInventoryQuantityAction(
        character.id,
        item.id,
        nextQty,
      );
      if (!res.ok) {
        toast.error(res.error ?? "Could not update quantity");
        onInventoryChange?.(prev);
      }
    });
  }

  function handleConfirmDeleteItem(item: CharacterInventoryRow) {
    setPendingDeleteItem(null);
    const prev = inventory;
    const entry: InventoryUndoEntry = {
      id: `del-${item.id}-${Date.now()}`,
      action: "delete",
      label: `Hapus ${item.name} (×${item.quantity})`,
      before: { ...item },
      after: null,
    };
    if (onInventoryChange) {
      onInventoryChange(inventory.filter((r) => r.id !== item.id));
    }
    startTransition(async () => {
      const res = await removeInventoryItemAction(character.id, item.id);
      if (res.ok) {
        setInvHistory((h) => pushInventoryHistory(h, entry));
        flashUndoBanner(`${item.name} (×${item.quantity}) dihapus dari tas.`);
        toast.success(`Menghapus ${item.name}`, {
          action: {
            label: "Undo",
            onClick: () => {
              setInvHistory((h) => {
                const { nextHistory, entry: popped } = undoInventoryHistory(h);
                if (popped) applyHistoryEntry(popped, "undo");
                return nextHistory;
              });
            },
          },
          duration: 5500,
        });
      } else {
        toast.error(res.error ?? "Gagal menghapus item.");
        onInventoryChange?.(prev);
      }
    });
  }

  function handleUnpackPack(item: CharacterInventoryRow) {
    startTransition(async () => {
      const res = await unpackInventoryPackAction(character.id, item.id);
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal membuka paket perlengkapan.");
        return;
      }
      if (onInventoryChange) {
        onInventoryChange(res.data.inventory);
      } else {
        scheduleGlobalRouterRefresh(() => router.refresh());
      }
      toast.success(
        `${res.data.packLabel} berhasil dibuka! ${res.data.addedCount} jenis perlengkapan masuk ke tas.`,
      );
    });
  }

  function handleUseConsumableItem(item: CharacterInventoryRow) {
    if (item.quantity <= 0) return;
    startTransition(async () => {
      const res = await consumeInventoryItemAction({
        characterId: character.id,
        inventoryItemId: item.id,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memakai item habis pakai.");
        return;
      }
      const d = res.data;
      const afterRow: CharacterInventoryRow | null =
        d.remainingQty === 0 ? null : { ...item, quantity: d.remainingQty };
      const entry: InventoryUndoEntry = {
        id: `use-${item.id}-${Date.now()}`,
        action: "consume",
        label: `Pakai 1× ${item.name}`,
        before: { ...item },
        after: afterRow,
      };
      setInvHistory((h) => pushInventoryHistory(h, entry));
      flashUndoBanner(`Memakai 1× ${item.name}.`);
      if (onInventoryChange) {
        onInventoryChange(
          d.remainingQty === 0
            ? inventory.filter((r) => r.id !== item.id)
            : inventory.map((r) =>
                r.id === item.id ? { ...r, quantity: d.remainingQty } : r,
              ),
        );
      }
      if (d.healedAmount > 0) {
        useDiceOverlayStore.getState().triggerRoll({
          id: `inv-consume-${item.id}-${Date.now()}`,
          title: `🧪 ${d.itemName}`,
          subtitle: character.name,
          naturalD20: Math.min(20, d.healedAmount),
          modifier: 0,
          total: d.healedAmount,
          breakdown: d.rollBreakdown ?? `+${d.healedAmount} HP`,
          outcomeLabel: `PULIH +${d.healedAmount} HP!`,
          outcomeTone: "success",
        });
      }
      toast.success(d.summary, {
        action: {
          label: "Undo",
          onClick: () => {
            setInvHistory((h) => {
              const { nextHistory, entry: popped } = undoInventoryHistory(h);
              if (popped) applyHistoryEntry(popped, "undo");
              return nextHistory;
            });
          },
        },
        duration: 5500,
      });
      scheduleGlobalRouterRefresh(() => router.refresh(), 500);
    });
  }

  function handleAddSrd(item: ItemRow) {
    startTransition(async () => {
      if (item.id.startsWith("rare-catalog:")) {
        const res = await addCustomInventoryItemAction(character.id, {
          name: item.name,
          category: item.category,
          rarity: item.rarity,
          quantity: 1,
          weight: Number(item.weight) || 1,
          damageDice: item.damage_dice ?? undefined,
          damageType: item.damage_type ?? undefined,
          weaponFinesse: false,
          weaponRanged: item.name.toLowerCase().includes("bow"),
          armorClassBase: item.armor_class_base,
          dexCap: item.category === "armor" ? 2 : null,
          magicBonus: item.magic_bonus ?? 0,
          description: item.description ?? "",
        });
        if (res.ok) {
          toast.success(`Added ${item.name}`);
          scheduleGlobalRouterRefresh(() => router.refresh());
        } else {
          toast.error(res.error ?? "Could not add item");
        }
        return;
      }

      const res = await addSrdItemToCharacterAction(character.id, item.id, 1);
      if (res.ok) {
        toast.success(`Added ${item.name}`);
        scheduleGlobalRouterRefresh(() => router.refresh());
      } else {
        toast.error(res.error ?? "Could not add item");
      }
    });
  }

  function handleCreateCustom(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await addCustomInventoryItemAction(character.id, {
        name: cName,
        category: cCategory,
        rarity: cRarity,
        quantity: Number(cQty),
        weight: Number(cWeight),
        damageDice: cCategory === "weapon" ? cDmgDice : undefined,
        damageType: cCategory === "weapon" ? cDmgType : undefined,
        weaponFinesse: cCategory === "weapon" ? cFinesse : false,
        weaponRanged: cCategory === "weapon" ? cRanged : false,
        armorClassBase:
          cCategory === "armor" || cCategory === "shield"
            ? Number(cAcBase)
            : null,
        dexCap: cCategory === "armor" ? 2 : null,
        magicBonus: Number(cMagicBonus) || 0,
        description: cDesc,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Could not create item");
        return;
      }
      toast.success(`Added ${cName}`);
      setCName("");
      setCDesc("");
      setCustomOpen(false);
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  const weightPct = Math.min(
    100,
    Math.round((summary.carriedWeightLb / Math.max(1, summary.capacityLb)) * 100),
  );

  const mergedCompendiumItems = useMemo(() => {
    const existingNames = new Set(
      compendiumItems.map((i) => i.name.trim().toLowerCase()),
    );
    const extras: ItemRow[] = OFFICIAL_RARE_LOOT_CATALOG.filter(
      (r) => !existingNames.has(r.name.trim().toLowerCase()),
    ).map((r) => ({
      id: `rare-catalog:${r.slug}`,
      ruleset_id: rulesetId,
      source_id: "srd-5.2",
      owner_id: null,
      slug: r.slug,
      name: r.name,
      category: r.category,
      rarity: r.rarity,
      weight: r.weight,
      cost_gp: r.costGp,
      damage_dice: r.damageDice ?? null,
      damage_type: r.damageType ?? null,
      weapon_finesse: false,
      weapon_ranged: r.name.toLowerCase().includes("bow"),
      armor_class_base: r.armorClassBase ?? null,
      dex_cap: r.category === "armor" ? 2 : null,
      magic_bonus: r.magicBonus ?? 0,
      properties: [],
      description: locale === "en" ? r.descriptionEn : r.descriptionId,
      created_at: "",
    }));
    return [...compendiumItems, ...extras];
  }, [compendiumItems, rulesetId, locale]);

  const filteredSrd = useMemo(() => {
    const q = srdSearch.trim().toLowerCase();
    return mergedCompendiumItems.filter((i) => {
      if (!matchesSrdModalCategory(i, srdCategoryTab)) return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        (i.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [mergedCompendiumItems, srdSearch, srdCategoryTab]);

  return (
    <div className="space-y-5">
      {/* Encumbrance & Currency Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Encumbrance */}
        <div className="rounded-md border border-border bg-abyss/60 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-parchment">
              <Scale className="size-3.5 text-gold" /> Carrying Capacity
            </span>
            <span
              className={cn(
                "font-mono font-semibold",
                summary.encumbered ? "text-crimson-soft" : "text-parchment",
              )}
            >
              {summary.carriedWeightLb} / {summary.capacityLb} lb{" "}
              {summary.encumbered ? "(Encumbered)" : ""}
            </span>
          </div>
          <Progress value={weightPct} className="h-2 bg-surface" />
        </div>

        {/* Currency Pouch */}
        <form
          onSubmit={handleSaveCoins}
          className="rounded-md border border-border bg-abyss/60 p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-parchment">
              <Coins className="size-3.5 text-gold" /> Coin Pouch
            </span>
            <span className="font-mono text-gold">
              Total ≈ {summary.totalWealthGp} GP
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {(["cp", "sp", "ep", "gp", "pp"] as const).map((coin) => (
              <div key={coin} className="space-y-0.5 text-center">
                <label className="block font-mono text-[10px] uppercase text-ink-muted">
                  {coin}
                </label>
                <Input
                  type="number"
                  min={0}
                  disabled={!canManageExisting}
                  value={coins[coin]}
                  onChange={(e) =>
                    setCoins((prev) => ({
                      ...prev,
                      [coin]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="h-7 bg-surface border-border px-1.5 text-center font-mono text-xs"
                />
              </div>
            ))}
          </div>

          {canManageExisting && (
            <div className="flex justify-end">
              <Button
                type="submit"
                size="xs"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                Save Coins
              </Button>
            </div>
          )}
        </form>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2">
          <div className="relative flex-1 max-w-xs">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter pack…"
              className="h-8 bg-surface border-border pl-8 text-xs"
            />
          </div>
          <div className="w-44">
            <FantasySelect
              size="sm"
              aria-label="Sort inventory"
              value={sortBy}
              onValueChange={(v) =>
                setSortBy(v as "equipped" | "name" | "weight")
              }
              options={[
                { value: "equipped", label: "Sort: Equipped First" },
                { value: "name", label: "Sort: Name" },
                { value: "weight", label: "Sort: Weight" },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageExisting && (
            <div className="inline-flex items-center gap-1 rounded-md border border-border bg-obsidian p-0.5">
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={isPending || invHistory.past.length === 0}
                onClick={handleUndoInventory}
                title={
                  invHistory.past.length > 0
                    ? `Undo: ${invHistory.past[invHistory.past.length - 1]!.label}`
                    : "Belum ada perubahan untuk di-Undo"
                }
                className="h-7 px-2 text-xs text-parchment hover:bg-surface disabled:opacity-40"
              >
                <Undo2 className="size-3.5 text-gold" /> Undo
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={isPending || invHistory.future.length === 0}
                onClick={handleRedoInventory}
                title={
                  invHistory.future.length > 0
                    ? `Redo: ${invHistory.future[0]!.label}`
                    : "Belum ada perubahan untuk di-Redo"
                }
                className="h-7 px-2 text-xs text-parchment hover:bg-surface disabled:opacity-40"
              >
                <Redo2 className="size-3.5 text-gold" /> Redo
              </Button>
            </div>
          )}

          {canAddManualItems ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => setSrdOpen(true)}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                <PackagePlus className="size-4" /> + Item SRD (DM)
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setCustomOpen(true)}
                className="border-border bg-surface text-parchment"
              >
                <Plus className="size-4 text-gold" /> + Item Kustom
              </Button>
            </div>
          ) : isOwner ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-obsidian/70 px-2.5 py-1 text-[11px] text-ink-muted">
              🔒 Item diperoleh dari Toko atau diberikan oleh DM
            </span>
          ) : null}
        </div>
      </div>

      {/* Inline Undo Banner right after delete / consume */}
      {undoBannerText && invHistory.past.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gold/45 bg-gold/10 px-3 py-2 text-xs text-parchment">
          <span className="min-w-0 truncate">{undoBannerText}</span>
          <Button
            type="button"
            size="xs"
            disabled={isPending}
            onClick={handleUndoInventory}
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright shrink-0"
          >
            <Undo2 className="size-3.5" /> Batalkan (Undo)
          </Button>
        </div>
      )}

      {/* Category Pills */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            type="button"
            onClick={() => setCategoryFilter(cat.value)}
            className={cn(
              "rounded border px-2.5 py-1 text-xs transition-colors",
              categoryFilter === cat.value
                ? "border-gold bg-gold/15 text-gold-bright font-medium"
                : "border-border bg-obsidian text-ink-muted hover:text-parchment",
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Item List */}
      {visibleItems.length === 0 ? (
        <p className="rounded border border-dashed border-border py-8 text-center text-xs text-ink-muted">
          No matching items in pack.
        </p>
      ) : (
        <ul className="space-y-2">
          {visibleItems.map((item) => {
            const equippable =
              item.category === "weapon" ||
              item.category === "armor" ||
              item.category === "shield" ||
              item.category === "magic";
            return (
              <li
                key={item.id}
                className={cn(
                  "flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between",
                  item.equipped
                    ? "border-gold/40 bg-obsidian"
                    : "border-border bg-abyss/60",
                )}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ItemDetailTooltip
                      locale={locale}
                      item={{
                        name: item.name,
                        category: item.category,
                        rarity: item.rarity,
                        weight: Number(item.weight),
                        description: item.description,
                        damageDice: item.damage_dice,
                        damageType: item.damage_type,
                        weaponFinesse: item.weapon_finesse,
                        weaponRanged: item.weapon_ranged,
                        armorClassBase: item.armor_class_base,
                        dexCap: item.dex_cap,
                        magicBonus: item.magic_bonus,
                      }}
                      className="text-sm font-semibold text-parchment"
                    >
                      {item.name}
                    </ItemDetailTooltip>
                    {isQuestInventoryItem(item) && (
                      <Badge
                        variant="outline"
                        className="border-amber-400/50 bg-amber-500/15 text-[10px] font-semibold text-amber-200"
                      >
                        📜 Quest
                      </Badge>
                    )}
                    <Badge
                      variant="outline"
                      className="border-border text-[10px] capitalize text-ink-muted"
                    >
                      {item.category}
                    </Badge>
                    {item.rarity !== "common" && (
                      <Badge
                        variant="outline"
                        className="border-gold/40 text-[10px] capitalize text-gold"
                      >
                        <Sparkles className="mr-1 size-2.5" />
                        {item.rarity.replace("_", " ")}
                      </Badge>
                    )}
                    {item.damage_dice && (
                      <span className="font-mono text-xs text-gold">
                        {item.damage_dice} {item.damage_type ?? ""}
                      </span>
                    )}
                    {item.armor_class_base && (
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-gold">
                        <Shield className="size-3" /> AC {item.armor_class_base}
                      </span>
                    )}
                  </div>
                  {item.description && (
                    <p className="text-xs text-ink-secondary line-clamp-2">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-xs text-ink-muted">
                    {Math.round(Number(item.weight) * item.quantity * 100) / 100} lb
                  </span>

                  {canManageExisting && (
                    <>
                      <div className="flex items-center rounded border border-border bg-surface">
                        <span className="px-2 py-0.5 font-mono text-xs text-parchment">
                          ×{item.quantity}
                        </span>
                        {canAddManualItems && (
                          <button
                            type="button"
                            onClick={() => handleQtyDelta(item, 1)}
                            aria-label="Tambah jumlah (DM)"
                            className="border-l border-border p-1 text-ink-secondary hover:text-parchment"
                          >
                            <Plus className="size-3" />
                          </button>
                        )}
                      </div>

                      {isUsableInventoryItem(item) && item.quantity > 0 && (
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending}
                          onClick={() => handleUseConsumableItem(item)}
                          className="border border-orange-400/60 bg-orange-500/20 text-orange-100 font-semibold hover:bg-orange-500/35"
                        >
                          Pakai
                        </Button>
                      )}

                      {isUnpackablePack(item.name) && (
                        <Button
                          type="button"
                          size="xs"
                          disabled={isPending}
                          onClick={() => handleUnpackPack(item)}
                          className="bg-emerald-rpg text-parchment font-semibold hover:bg-emerald-rpg/90"
                        >
                          <PackageOpen className="size-3.5" /> Buka Paket
                        </Button>
                      )}

                      {equippable && (
                        <Button
                          type="button"
                          size="xs"
                          variant={item.equipped ? "default" : "outline"}
                          onClick={() => handleToggleEquip(item)}
                          className={
                            item.equipped
                              ? "bg-gold text-abyss font-semibold hover:bg-gold-bright"
                              : "border-border bg-surface text-ink-secondary"
                          }
                        >
                          {item.equipped ? "Equipped" : "Equip"}
                        </Button>
                      )}

                      <button
                        type="button"
                        onClick={() => setPendingDeleteItem(item)}
                        aria-label={`Hapus ${item.name}`}
                        className="flex size-8 items-center justify-center rounded p-1.5 text-ink-muted hover:bg-crimson-rpg/20 hover:text-crimson-soft cursor-pointer touch-manipulation"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Short Confirmation Dialog before removing an item */}
      <Dialog
        open={Boolean(pendingDeleteItem)}
        onOpenChange={(o) => !o && setPendingDeleteItem(null)}
      >
        <DialogContent className="border-crimson-soft/45 bg-obsidian text-parchment sm:max-w-sm">
          {pendingDeleteItem && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-lg text-parchment flex items-center gap-2">
                  <Trash2 className="size-4 text-crimson-soft" /> Hapus Item dari Tas?
                </DialogTitle>
                <DialogDescription className="text-xs text-ink-secondary">
                  Apakah kamu yakin ingin membuang{" "}
                  <strong className="text-parchment">
                    {pendingDeleteItem.name} (×{pendingDeleteItem.quantity})
                  </strong>
                  ? Kamu tetap bisa mengembalikannya dengan tombol{" "}
                  <strong className="text-gold-bright">Undo</strong>.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPendingDeleteItem(null)}
                  className="border-border bg-surface text-parchment"
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleConfirmDeleteItem(pendingDeleteItem)}
                  className="bg-crimson-rpg text-parchment font-semibold hover:bg-crimson-rpg/90"
                >
                  <Trash2 className="size-3.5" /> Ya, Hapus
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Add SRD Item Modal */}
      <Dialog open={srdOpen} onOpenChange={setSrdOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Add Official SRD Item
            </DialogTitle>
            <DialogDescription className="text-ink-secondary">
              Select weapons, armor, shields, tools, consumables, or magic items.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={srdSearch}
            onChange={(e) => setSrdSearch(e.target.value)}
            placeholder="Cari item resmi SRD…"
            className="bg-surface border-border"
          />
          <div className="flex flex-wrap gap-1.5">
            {SRD_MODAL_CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSrdCategoryTab(tab.id)}
                className={cn(
                  "rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
                  srdCategoryTab === tab.id
                    ? "border-gold bg-gold/20 text-gold-bright"
                    : "border-border bg-abyss text-ink-secondary hover:text-parchment",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
            {filteredSrd.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-muted">
                Tidak ada item SRD yang cocok di kategori ini.
              </p>
            ) : (
              filteredSrd.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded border border-border bg-abyss/70 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveItemIconUrl(item.name, item.category)}
                    alt={item.name}
                    className="size-8 shrink-0 rounded border border-border bg-obsidian object-contain p-0.5"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ItemDetailTooltip
                        locale={locale}
                        item={{
                          name: item.name,
                          category: item.category,
                          rarity: item.rarity,
                          weight: Number(item.weight),
                          description: item.description,
                          damageDice: item.damage_dice,
                          damageType: item.damage_type,
                          armorClassBase: item.armor_class_base,
                          dexCap: item.dex_cap,
                        }}
                        className="font-semibold text-parchment truncate"
                      >
                        {item.name}
                      </ItemDetailTooltip>
                      {item.rarity !== "common" && (
                        <Badge
                          variant="outline"
                          className="border-gold/40 bg-gold/10 px-1 py-0 text-[9px] capitalize text-gold-bright"
                        >
                          {item.rarity.replace("_", " ")}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-ink-muted capitalize">
                      {item.category} · {Number(item.weight)} lb · {Number(item.cost_gp)} GP
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="xs"
                  disabled={isPending}
                  onClick={() => handleAddSrd(item)}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright shrink-0"
                >
                  <Plus className="size-3" /> Add
                </Button>
              </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Custom Item Modal */}
      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Create Custom Item
            </DialogTitle>
            <DialogDescription className="text-ink-secondary">
              Add custom loot, treasure, weapons, or campaign relics to your inventory.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCustom} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="ci-name">Item Name</Label>
              <Input
                id="ci-name"
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Sunforged Blade"
                className="bg-surface border-border"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="ci-cat">Category</Label>
                <FantasySelect
                  id="ci-cat"
                  size="sm"
                  value={cCategory}
                  onValueChange={(v) => setCCategory(v as ItemCategory)}
                  options={CATEGORIES.filter((c) => c.value !== "all").map((c) => ({
                    value: c.value,
                    label: c.label,
                  }))}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="ci-rar">Rarity</Label>
                <FantasySelect
                  id="ci-rar"
                  size="sm"
                  value={cRarity}
                  onValueChange={(v) => setCRarity(v as ItemRarity)}
                  options={[
                    { value: "common", label: "Common" },
                    { value: "uncommon", label: "Uncommon" },
                    { value: "rare", label: "Rare" },
                    { value: "very_rare", label: "Very Rare" },
                    { value: "legendary", label: "Legendary" },
                    { value: "artifact", label: "Artifact" },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="ci-qty">Qty</Label>
                <Input
                  id="ci-qty"
                  type="number"
                  min={1}
                  value={cQty}
                  onChange={(e) => setCQty(Number(e.target.value) || 1)}
                  className="bg-surface border-border font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ci-wt">Weight (lb)</Label>
                <Input
                  id="ci-wt"
                  type="number"
                  step="0.1"
                  min={0}
                  value={cWeight}
                  onChange={(e) => setCWeight(Number(e.target.value) || 0)}
                  className="bg-surface border-border font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ci-mag">Magic +</Label>
                <Input
                  id="ci-mag"
                  type="number"
                  min={0}
                  max={5}
                  value={cMagicBonus}
                  onChange={(e) => setCMagicBonus(Number(e.target.value) || 0)}
                  className="bg-surface border-border font-mono"
                />
              </div>
            </div>

            {cCategory === "weapon" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="ci-dice">Damage Dice</Label>
                  <Input
                    id="ci-dice"
                    value={cDmgDice}
                    onChange={(e) => setCDmgDice(e.target.value)}
                    placeholder="1d8"
                    className="bg-surface border-border font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ci-dtype">Damage Type</Label>
                  <Input
                    id="ci-dtype"
                    value={cDmgType}
                    onChange={(e) => setCDmgType(e.target.value)}
                    placeholder="radiant"
                    className="bg-surface border-border"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={cFinesse}
                    onChange={(e) => setCFinesse(e.target.checked)}
                  />
                  Finesse
                </label>
                <label className="flex items-center gap-2 text-xs text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={cRanged}
                    onChange={(e) => setCRanged(e.target.checked)}
                  />
                  Ranged
                </label>
              </div>
            )}

            {(cCategory === "armor" || cCategory === "shield") && (
              <div className="space-y-1">
                <Label htmlFor="ci-ac">Base AC</Label>
                <Input
                  id="ci-ac"
                  type="number"
                  min={1}
                  max={30}
                  value={cAcBase}
                  onChange={(e) => setCAcBase(Number(e.target.value) || 10)}
                  className="bg-surface border-border font-mono"
                />
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="ci-desc">Description</Label>
              <Textarea
                id="ci-desc"
                rows={2}
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
                className="bg-surface border-border"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCustomOpen(false)}
                className="border-border bg-surface"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isPending && <Loader2 className="size-4 animate-spin" />}
                Save Item
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
