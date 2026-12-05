"use client";

import { useMemo, useState } from "react";
import { Gem, Search, Sparkles } from "lucide-react";
import type { InlineItemCardSpec } from "@/game/adventures/story-parser";
import { BUILTIN_ASSETS } from "@/game/adventures/custom-story";
import { ESSENTIAL_SRD_ITEMS } from "@/game/items/essential-srd-items";
import { StoryAssetPicker } from "@/components/campaigns/story-asset-picker";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type StoryItemCategory = NonNullable<InlineItemCardSpec["category"]>;
type StoryItemRarity = InlineItemCardSpec["rarity"];

interface StoryItemPreset {
  id: string;
  name: string;
  category: StoryItemCategory;
  rarity: StoryItemRarity;
  weight: number;
  imageUrl: string;
  visibleDescription: string;
  dmNote: string;
}

const STORY_ITEM_PRESETS: StoryItemPreset[] = [
  {
    id: "preset-healing-potion",
    name: "Potion of Healing",
    category: "consumable",
    rarity: "common",
    weight: 0.5,
    imageUrl: BUILTIN_ASSETS.items[0]?.url ?? "/items/cawan-sumpah.jpg",
    visibleDescription:
      "Botol kaca berisi cairan merah delima yang berkilau lembut saat digoyangkan.",
    dmNote: "Memulihkan 2d4 + 2 HP saat diminum (Bonus Action di D&D 2024).",
  },
  {
    id: "preset-vales-sword",
    name: "Pedang Cahaya Vale (+1)",
    category: "weapon",
    rarity: "rare",
    weight: 3,
    imageUrl: "/items/pedang-cahaya-vale.jpg",
    visibleDescription:
      "Pedang panjang berbilah perak dengan ukiran surya yang memancarkan hangat lembut.",
    dmNote: "Longsword +1; memancarkan cahaya terang 15 ft saat dihunus melawan Undead.",
  },
  {
    id: "preset-silver-letter",
    name: "Surat Berstempel Perak",
    category: "treasure",
    rarity: "common",
    weight: 0.1,
    imageUrl: "/items/surat-stempel-perak.jpg",
    visibleDescription:
      "Amplop perkamen tua yang disegel lilin perak retak berlogo ordo penjaga kuno.",
    dmNote: "Berisi petunjuk lokasi makam atau identitas pengkhianat desa.",
  },
  {
    id: "preset-lantern-revealing",
    name: "Lentera Penyingkap",
    category: "magic",
    rarity: "uncommon",
    weight: 2,
    imageUrl: "/items/lentera-penyingkap.jpg",
    visibleDescription:
      "Lentera kuningan berukir rune mata yang memancarkan api biru pucat.",
    dmNote: "Menyingkap makhluk atau pintu rahasia tak terlihat dalam radius 30 ft.",
  },
  {
    id: "preset-cawan-sumpah",
    name: "Cawan Sumpah Perak",
    category: "treasure",
    rarity: "rare",
    weight: 2,
    imageUrl: "/items/cawan-sumpah.jpg",
    visibleDescription:
      "Piala perak kuno berukir daun salam, tampak seperti relik upacara bangsawan.",
    dmNote: "Relik penting quest utama; bernilai 250 GP jika dijual.",
  },
  ...ESSENTIAL_SRD_ITEMS.slice(0, 10).map((srd) => ({
    id: `srd-${srd.slug}`,
    name: srd.name,
    category: srd.category as StoryItemCategory,
    rarity: (srd.rarity === "legendary" ? "artifact" : srd.rarity) as StoryItemRarity,
    weight: srd.weight,
    imageUrl:
      srd.category === "consumable"
        ? "/items/cawan-sumpah.jpg"
        : srd.category === "tool"
          ? "/items/jurnal-malrik.jpg"
          : "/items/lentera-penyingkap.jpg",
    visibleDescription: srd.description,
    dmNote: `Item SRD resmi (${srd.weight} lb · ${srd.cost_gp} GP).`,
  })),
];

export interface StoryItemEditorDraft {
  id?: string;
  afterBlockIndex: number;
  name: string;
  imageUrl: string;
  category: StoryItemCategory;
  rarity: StoryItemRarity;
  weight: number;
  visibleDescription: string;
  dmNote: string;
}

interface StoryItemEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialDraft: StoryItemEditorDraft | null;
  userId?: string;
  onSave: (draft: StoryItemEditorDraft) => void;
}

export function StoryItemEditorDialog({
  open,
  onOpenChange,
  initialDraft,
  userId,
  onSave,
}: StoryItemEditorDialogProps) {
  const [presetSearch, setPresetSearch] = useState("");
  const [name, setName] = useState(initialDraft?.name ?? "");
  const [imageUrl, setImageUrl] = useState(
    initialDraft?.imageUrl ?? "/items/lentera-penyingkap.jpg",
  );
  const [category, setCategory] = useState<StoryItemCategory>(
    initialDraft?.category ?? "gear",
  );
  const [rarity, setRarity] = useState<StoryItemRarity>(
    initialDraft?.rarity ?? "common",
  );
  const [weight, setWeight] = useState<number>(initialDraft?.weight ?? 1);
  const [visibleDescription, setVisibleDescription] = useState(
    initialDraft?.visibleDescription ?? "",
  );
  const [dmNote, setDmNote] = useState(initialDraft?.dmNote ?? "");

  // Reset form state cleanly whenever initialDraft changes
  const [lastDraftKey, setLastDraftKey] = useState<string>("");
  const draftKey = initialDraft
    ? `${initialDraft.id ?? "new"}:${initialDraft.afterBlockIndex}:${initialDraft.name}`
    : "closed";
  if (open && initialDraft && draftKey !== lastDraftKey) {
    setLastDraftKey(draftKey);
    setPresetSearch("");
    setName(initialDraft.name);
    setImageUrl(initialDraft.imageUrl || "/items/lentera-penyingkap.jpg");
    setCategory(initialDraft.category || "gear");
    setRarity(initialDraft.rarity || "common");
    setWeight(Number.isFinite(initialDraft.weight) ? initialDraft.weight : 1);
    setVisibleDescription(initialDraft.visibleDescription);
    setDmNote(initialDraft.dmNote);
  }

  const filteredPresets = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    if (!q) return STORY_ITEM_PRESETS.slice(0, 10);
    return STORY_ITEM_PRESETS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.visibleDescription.toLowerCase().includes(q),
    );
  }, [presetSearch]);

  function applyPreset(preset: StoryItemPreset) {
    setName(preset.name);
    setCategory(preset.category);
    setRarity(preset.rarity);
    setWeight(preset.weight);
    setImageUrl(preset.imageUrl);
    setVisibleDescription(preset.visibleDescription);
    setDmNote(preset.dmNote);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!initialDraft) return;
    const cleanName = name.trim();
    if (!cleanName) return;

    onSave({
      id: initialDraft.id,
      afterBlockIndex: initialDraft.afterBlockIndex,
      name: cleanName,
      imageUrl: imageUrl.trim() || "/items/lentera-penyingkap.jpg",
      category,
      rarity,
      weight: Math.max(0, Number(weight) || 0),
      visibleDescription:
        visibleDescription.trim() ||
        "Item petualangan yang dapat ditampilkan atau diberikan kepada pemain.",
      dmNote:
        dmNote.trim() || "Catatan mekanik / rahasia khusus DM.",
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-gold/45 bg-obsidian text-parchment sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-lg text-gold-bright flex items-center gap-2">
            <Gem className="size-4 text-gold" />
            {initialDraft?.id ? "Edit Kartu Item Cerita" : "Pilih / Sisipkan Item ke Cerita"}
          </DialogTitle>
          <DialogDescription className="text-xs text-ink-secondary">
            Pilih cepat dari preset SRD/cerita atau atur sendiri nama, gambar, kategori inventory, berat, dan deskripsinya.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Quick Preset Picker (SRD + Story Relics) */}
          <div className="rounded-md border border-border bg-abyss/75 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gold-bright">
                <Sparkles className="size-3" /> Preset Cepat (SRD &amp; Relik Cerita)
              </span>
              <div className="relative w-44">
                <Search className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-ink-muted" />
                <Input
                  value={presetSearch}
                  onChange={(e) => setPresetSearch(e.target.value)}
                  placeholder="Cari item…"
                  className="h-7 bg-obsidian border-border pl-7 text-[11px]"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
              {filteredPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="rounded border border-border bg-obsidian px-2 py-1 text-[11px] text-ink-secondary transition-colors hover:border-gold/60 hover:text-gold-bright"
                >
                  + {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Item Form */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="story-item-name" className="text-xs">
                Nama Item *
              </Label>
              <Input
                id="story-item-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="cth. Kunci Menara Tua, Potion of Healing"
                className="bg-surface border-border text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Gambar Item (`public/items/` / Upload)</Label>
              <StoryAssetPicker
                kind="item"
                value={imageUrl}
                onChange={setImageUrl}
                userId={userId}
                compact
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <Label className="text-[11px]">Kategori Inventory</Label>
              <FantasySelect
                size="sm"
                value={category}
                onValueChange={(v) => setCategory(v as StoryItemCategory)}
                options={[
                  { value: "weapon", label: "Weapon (Senjata)" },
                  { value: "armor", label: "Armor (Zirah)" },
                  { value: "shield", label: "Shield (Perisai)" },
                  { value: "consumable", label: "Consumable (Ramuan)" },
                  { value: "gear", label: "Gear (Perlengkapan)" },
                  { value: "tool", label: "Tool (Alat/Kit)" },
                  { value: "magic", label: "Magic Item" },
                  { value: "treasure", label: "Treasure (Harta/Relik)" },
                ]}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-[11px]">Kelangkaan</Label>
              <FantasySelect
                size="sm"
                value={rarity}
                onValueChange={(v) => setRarity(v as StoryItemRarity)}
                options={[
                  { value: "common", label: "Common" },
                  { value: "uncommon", label: "Uncommon" },
                  { value: "rare", label: "Rare" },
                  { value: "very_rare", label: "Very Rare" },
                  { value: "artifact", label: "Artifact" },
                ]}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="story-item-weight" className="text-[11px]">
                Berat (lb)
              </Label>
              <Input
                id="story-item-weight"
                type="number"
                min={0}
                max={500}
                step={0.1}
                value={weight}
                onChange={(e) => setWeight(Math.max(0, Number(e.target.value) || 0))}
                className="h-8 bg-surface border-border font-mono text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="story-item-vis" className="text-xs">
              Deskripsi untuk Pemain (Tampil di Handout &amp; Inventory)
            </Label>
            <Textarea
              id="story-item-vis"
              rows={2}
              value={visibleDescription}
              onChange={(e) => setVisibleDescription(e.target.value)}
              placeholder="Tampilan fisik dan kegunaan dasar yang aman dilihat pemain…"
              className="bg-surface border-border text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="story-item-dm" className="text-xs text-amber-300">
              Catatan Rahasia DM (Tidak Tampil ke Pemain)
            </Label>
            <Textarea
              id="story-item-dm"
              rows={2}
              value={dmNote}
              onChange={(e) => setDmNote(e.target.value)}
              placeholder="Efek kutukan, harga jual, atau rahasia lore khusus DM…"
              className="bg-surface border-border text-xs"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-border bg-surface text-parchment"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={!name.trim()}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Gem className="size-3.5" />
              {initialDraft?.id ? "Simpan Perubahan Item" : "Sisipkan ke Cerita"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
