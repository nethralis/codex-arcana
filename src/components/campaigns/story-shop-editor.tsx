"use client";

import { useState } from "react";
import { Plus, Store, Swords, Trash2 } from "lucide-react";
import {
  formatCoinPrice,
  SRD_ARMORY_SHOP_ITEMS,
  type VillageShopCatalog,
  type VillageShopItem,
} from "@/game/adventures/shops";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface StoryShopEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shop: VillageShopCatalog;
  onChange: (nextShop: VillageShopCatalog) => void;
  onSave: () => void;
}

export function StoryShopEditor({
  open,
  onOpenChange,
  shop,
  onChange,
  onSave,
}: StoryShopEditorProps) {
  const [selectedArmoryId, setSelectedArmoryId] = useState<string>(
    SRD_ARMORY_SHOP_ITEMS[0]?.id ?? "",
  );

  function updateItem(idx: number, patch: Partial<VillageShopItem>) {
    onChange({
      ...shop,
      items: shop.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    });
  }

  function handleAddSrdArmoryItem() {
    const preset = SRD_ARMORY_SHOP_ITEMS.find((i) => i.id === selectedArmoryId);
    if (!preset) return;
    if (shop.items.some((it) => it.id === preset.id)) return;
    onChange({ ...shop, items: [...shop.items, { ...preset }] });
  }

  function handleAddItem() {
    const nextItem: VillageShopItem = {
      id: `shop-item-${Date.now().toString(36)}`,
      name: { id: "Item Toko Baru", en: "New Shop Item" },
      inventoryName: "Custom Shop Item",
      category: "gear",
      rarity: "common",
      costCp: 100, // 1 GP
      weight: 1,
      description: {
        id: "Barang berguna untuk petualangan.",
        en: "Useful adventuring gear.",
      },
      group: "supplies",
    };
    onChange({ ...shop, items: [...shop.items, nextItem] });
  }

  function handleDeleteItem(idx: number) {
    onChange({
      ...shop,
      items: shop.items.filter((_, i) => i !== idx),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl text-gold-bright flex items-center gap-2">
            <Store className="size-5 text-gold" /> Editor Menu Kedai / Toko Desa
          </DialogTitle>
          <DialogDescription className="text-xs text-ink-secondary">
            Tambah, ubah harga (dalam CP: 10 CP = 1 SP, 100 CP = 1 GP), atau hapus barang dagangan khusus campaign ini.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Nama Kedai / Toko</Label>
              <Input
                value={shop.name.id}
                onChange={(e) =>
                  onChange({
                    ...shop,
                    name: { id: e.target.value, en: e.target.value },
                  })
                }
                className="h-8 bg-abyss border-border text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Nama Penjaga Toko</Label>
              <Input
                value={shop.keeperName.id}
                onChange={(e) =>
                  onChange({
                    ...shop,
                    keeperName: { id: e.target.value, en: e.target.value },
                  })
                }
                className="h-8 bg-abyss border-border text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-gold">
              Daftar Barang Kustom ({shop.items.length})
            </p>
            <Button
              type="button"
              size="xs"
              onClick={handleAddItem}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Plus className="size-3" /> Tambah Barang
            </Button>
          </div>

          {/* Quick DM Override Picker from SRD Weapons / Ammo / Armor */}
          <div className="flex flex-col gap-1.5 rounded-md border border-gold/25 bg-abyss/65 p-2.5 sm:flex-row sm:items-center">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gold-bright shrink-0">
              <Swords className="size-3.5 text-gold" /> Kustomisasi SRD:
            </span>
            <div className="flex-1">
              <FantasySelect
                size="sm"
                aria-label="Pilih senjata atau armor SRD untuk diatur harganya"
                value={selectedArmoryId}
                onValueChange={setSelectedArmoryId}
                options={SRD_ARMORY_SHOP_ITEMS.map((item) => ({
                  value: item.id,
                  label: `${item.name.id} (${formatCoinPrice(item.costCp)})`,
                }))}
              />
            </div>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={handleAddSrdArmoryItem}
              className="border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15 shrink-0"
            >
              <Plus className="size-3" /> Tambah ke Daftar
            </Button>
          </div>

          <div className="space-y-2">
            {shop.items.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-md border border-border bg-abyss/80 p-3 space-y-2"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <Label className="text-[10px] text-ink-muted">Nama Item</Label>
                    <Input
                      value={item.name.id}
                      onChange={(e) =>
                        updateItem(idx, {
                          name: { id: e.target.value, en: e.target.value },
                          inventoryName: e.target.value,
                        })
                      }
                      className="h-7 bg-obsidian border-border text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Label className="text-[10px] text-ink-muted">
                      Harga CP ({formatCoinPrice(item.costCp)})
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      max={1000000}
                      value={item.costCp}
                      onChange={(e) =>
                        updateItem(idx, {
                          costCp: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="h-7 bg-obsidian border-border font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Label className="text-[10px] text-ink-muted">Kategori</Label>
                    <FantasySelect
                      size="sm"
                      value={item.group}
                      onValueChange={(v) =>
                        updateItem(idx, {
                          group: v as VillageShopItem["group"],
                          category:
                            v === "armory"
                              ? item.category === "armor" || item.category === "shield"
                                ? item.category
                                : "weapon"
                              : v === "supplies"
                                ? "gear"
                                : "consumable",
                        })
                      }
                      options={[
                        { value: "tavern", label: "Kedai" },
                        { value: "supplies", label: "Perbekalan" },
                        { value: "potions", label: "Ramuan" },
                        { value: "armory", label: "Senjata & Armor" },
                      ]}
                    />
                  </div>
                  <div className="sm:col-span-1 flex items-end justify-end">
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      onClick={() => handleDeleteItem(idx)}
                      className="text-crimson-soft hover:bg-crimson-rpg/20"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
                <Input
                  value={item.description.id}
                  onChange={(e) =>
                    updateItem(idx, {
                      description: { id: e.target.value, en: e.target.value },
                    })
                  }
                  placeholder="Deskripsi singkat efek item..."
                  className="h-7 bg-obsidian border-border text-[11px]"
                />
              </div>
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={() => {
              onSave();
              onOpenChange(false);
            }}
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
          >
            Simpan Menu Toko
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
