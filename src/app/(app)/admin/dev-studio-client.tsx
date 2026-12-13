"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  Crown,
  Download,
  FolderUp,
  Image as ImageIcon,
  Loader2,
  Lock,
  Megaphone,
  Package,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  Users,
  Wrench,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { DevStudioWorkspaceData } from "@/lib/data/dev-studio-data";
import type {
  GlobalAssetRow,
  GlobalRacePortraitRow,
  ItemCategory,
  ItemRarity,
  ItemRow,
  MonsterRow,
  SpellRow,
  SpellSchool,
} from "@/types/database";
import {
  devBroadcastSystemAnnouncementAction,
  devClearSystemAnnouncementAction,
  devDeleteGlobalAssetAction,
  devDeleteGlobalItemAction,
  devDeleteGlobalMonsterAction,
  devDeleteGlobalSpellAction,
  devDeleteRacePortraitAction,
  devSeedBuiltinAssetsAction,
  devSeedBuiltinPortraitsAction,
  devSetUserDevRoleAction,
  devUpsertGlobalAssetAction,
  devUpsertGlobalItemAction,
  devUpsertGlobalMonsterAction,
  devUpsertGlobalSpellAction,
  devUpsertRacePortraitAction,
} from "./actions";
import type { SystemAnnouncementTone } from "@/lib/realtime/system-broadcast";
import {
  BULK_BIOME_PRESETS,
  formatAssetTitleFromFilename,
  uploadAssetFileWithTimeout,
} from "@/lib/media/image-upload";
import { RPG_PORTRAIT_PRESETS } from "@/components/characters/appearance-types";
import { resolveItemIconUrl } from "@/game/items/rare-loot-catalog";
import {
  buildMonsterActionFromSrdWeapon,
  SRD_WEAPONS_CATALOG,
} from "@/game/items/srd-equipment-catalog";
import { resolveMonsterSprite } from "@/components/monsters/monster-sprites";
import { SpellActionBadge } from "@/components/spells/spell-action-badge";
import { codexConfirm } from "@/stores/confirm-dialog-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type DevTab =
  | "portraits"
  | "items"
  | "assets"
  | "monsters_spells"
  | "dev_access";

const ASSET_CATEGORIES: Array<{
  value: GlobalAssetRow["category"];
  label: string;
}> = [
  { value: "battle_map", label: "Battle Map Top-Down" },
  { value: "scene", label: "Ilustrasi Lokasi / Scenery" },
  { value: "world_map", label: "Peta Dunia" },
  { value: "token", label: "Token Monster / NPC" },
  { value: "item", label: "Ikon Item" },
];

const ITEM_CATEGORIES: ItemCategory[] = [
  "weapon",
  "armor",
  "shield",
  "gear",
  "tool",
  "consumable",
  "magic",
  "treasure",
  "custom",
];

const ITEM_RARITIES: ItemRarity[] = [
  "common",
  "uncommon",
  "rare",
  "very_rare",
  "legendary",
  "artifact",
];

const SPELL_SCHOOLS: SpellSchool[] = [
  "Abjuration",
  "Conjuration",
  "Divination",
  "Enchantment",
  "Evocation",
  "Illusion",
  "Necromancy",
  "Transmutation",
];

const CASTING_TIME_OPTIONS = [
  "1 Action",
  "1 Bonus Action",
  "1 Reaction",
  "1 Minute",
  "10 Minutes",
  "1 Hour",
] as const;

const FALLBACK_SPECIES = [
  { slug: "human", name: "Human" },
  { slug: "elf", name: "Elf" },
  { slug: "dwarf", name: "Dwarf" },
  { slug: "halfling", name: "Halfling" },
  { slug: "tiefling", name: "Tiefling" },
  { slug: "dragonborn", name: "Dragonborn" },
  { slug: "gnome", name: "Gnome" },
  { slug: "goliath", name: "Goliath" },
  { slug: "orc", name: "Orc" },
];

function ImageUploadButton({
  folder,
  onUploaded,
  label = "Unggah Gambar",
}: {
  folder: string;
  onUploaded: (url: string) => void;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    e.stopPropagation();
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const result = await uploadAssetFileWithTimeout({
        file,
        folder,
        isWide: folder === "assets",
        scope: "dev",
        timeoutMs: 25_000,
      });
      onUploaded(result.url);
      toast.success("Gambar berhasil diunggah ke Storage!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengunggah gambar.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        onChange={handleChange}
        className="hidden"
      />
      <Button
        type="button"
        size="xs"
        variant="outline"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="border-gold/45 bg-abyss text-gold-bright hover:bg-gold/15"
      >
        {busy ? <Loader2 className="size-3 animate-spin" /> : <Upload className="size-3" />}
        {busy ? "Mengunggah…" : label}
      </Button>
    </>
  );
}

export function DevStudioClient({
  initialData,
  devEmail,
}: {
  initialData: DevStudioWorkspaceData;
  devEmail: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<DevTab>("portraits");
  const [devUsers, setDevUsers] = useState(initialData.devUsers ?? []);
  const [devUserSearch, setDevUserSearch] = useState("");
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  const filteredDevUsers = useMemo(() => {
    const q = devUserSearch.trim().toLowerCase();
    if (!q) return devUsers;
    return devUsers.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q),
    );
  }, [devUsers, devUserSearch]);

  async function handleToggleUserDevRole(user: (typeof devUsers)[number]) {
    if (user.isMasterDev) {
      toast.info("👑 Master Dev terkunci permanen dan tidak dapat dicabut aksesnya.");
      return;
    }
    const nextIsDev = !user.isDev;
    const confirmed = await codexConfirm({
      title: nextIsDev
        ? `Berikan Akses Dev ke ${user.displayName}?`
        : `Cabut Akses Dev dari ${user.displayName}?`,
      message: nextIsDev
        ? `Akun ${user.email || user.displayName} akan mendapatkan akses penuh ke 🛠️ Dev Studio (/admin).`
        : `Akun ${user.email || user.displayName} tidak lagi dapat membuka 🛠️ Dev Studio (/admin).`,
      confirmLabel: nextIsDev ? "Berikan Akses Dev" : "Cabut Akses Dev",
      variant: nextIsDev ? "default" : "danger",
    });
    if (!confirmed) return;

    setTogglingUserId(user.id);
    try {
      const res = await devSetUserDevRoleAction({
        targetUserId: user.id,
        isDev: nextIsDev,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memperbarui akses Dev.");
        return;
      }
      setDevUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, isDev: nextIsDev } : u)),
      );
      toast.success(
        nextIsDev
          ? `🛠️ ${user.displayName} sekarang memiliki akses Dev Studio!`
          : `Akses Dev ${user.displayName} berhasil dicabut.`,
      );
      router.refresh();
    } finally {
      setTogglingUserId(null);
    }
  }

  // Global Update / Maintenance Broadcast modal state
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [announceMessage, setAnnounceMessage] = useState(
    "⚠️ Codex Arcana akan update dalam 1 menit — simpan aksimu!",
  );
  const [announceTone, setAnnounceTone] =
    useState<SystemAnnouncementTone>("warning");

  function handleSendAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await devBroadcastSystemAnnouncementAction({
        message: announceMessage,
        tone: announceTone,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengirim pengumuman.");
        return;
      }
      toast.success("Pengumuman live dikirim ke semua user online!");
      setAnnounceOpen(false);
    });
  }

  function handleClearAnnouncement() {
    startTransition(async () => {
      const res = await devClearSystemAnnouncementAction();
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menutup pengumuman.");
        return;
      }
      toast.success("Banner pengumuman ditutup di layar semua user online.");
      setAnnounceOpen(false);
    });
  }

  const speciesOptions =
    initialData.species.length > 0 ? initialData.species : FALLBACK_SPECIES;

  // =========================================================================
  // TAB 1: RACE PORTRAITS STATE
  // =========================================================================
  const [portraits, setPortraits] = useState<GlobalRacePortraitRow[]>(
    initialData.racePortraits,
  );
  const [portraitSpeciesFilter, setPortraitSpeciesFilter] = useState<string>("all");
  const [portraitModalOpen, setPortraitModalOpen] = useState(false);
  const [editingPortrait, setEditingPortrait] =
    useState<GlobalRacePortraitRow | null>(null);
  const [pSpecies, setPSpecies] = useState("human");
  const [pGender, setPGender] = useState<"masculine" | "feminine" | "androgynous">("masculine");
  const [pLabel, setPLabel] = useState("");
  const [pImageUrl, setPImageUrl] = useState("");
  const [pSortOrder, setPSortOrder] = useState(0);

  const filteredPortraits = useMemo(() => {
    if (portraitSpeciesFilter === "all") return portraits;
    return portraits.filter((p) => p.species_slug === portraitSpeciesFilter);
  }, [portraits, portraitSpeciesFilter]);

  function openNewPortraitModal() {
    setEditingPortrait(null);
    setPSpecies(portraitSpeciesFilter === "all" ? "human" : portraitSpeciesFilter);
    setPGender("masculine");
    setPLabel("");
    setPImageUrl("");
    setPSortOrder(portraits.length);
    setPortraitModalOpen(true);
  }

  function openEditPortraitModal(row: GlobalRacePortraitRow) {
    setEditingPortrait(row);
    setPSpecies(row.species_slug);
    setPGender(
      row.gender === "feminine"
        ? "feminine"
        : row.gender === "androgynous"
          ? "androgynous"
          : "masculine",
    );
    setPLabel(row.label);
    setPImageUrl(row.image_url);
    setPSortOrder(row.sort_order);
    setPortraitModalOpen(true);
  }

  function handleSavePortrait(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await devUpsertRacePortraitAction({
        id: editingPortrait?.id,
        speciesSlug: pSpecies,
        gender: pGender,
        label: pLabel,
        imageUrl: pImageUrl,
        sortOrder: Number(pSortOrder) || 0,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menyimpan portrait.");
        return;
      }
      const saved = res.data.portrait;
      setPortraits((prev) =>
        editingPortrait
          ? prev.map((p) => (p.id === saved.id ? saved : p))
          : [...prev, saved],
      );
      setPortraitModalOpen(false);
      toast.success(
        res.data.syncedCharacters > 0
          ? `Portrait disimpan & ${res.data.syncedCharacters} karakter pemain langsung tersinkron!`
          : "Portrait ras berhasil disimpan!",
      );
      router.refresh();
    });
  }

  function handleSeedBuiltinPortraits() {
    startTransition(async () => {
      const res = await devSeedBuiltinPortraitsAction();
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memuat ulang portrait bawaan.");
        return;
      }
      setPortraits(res.data.portraits);
      toast.success(
        res.data.addedCount > 0
          ? `📥 ${res.data.addedCount} portrait ras bawaan dimuat (total ${res.data.totalCount}).`
          : `Semua portrait ras bawaan sudah lengkap di database (${res.data.totalCount} portrait).`,
      );
      router.refresh();
    });
  }

  function handleSeedBuiltinAssets() {
    startTransition(async () => {
      const res = await devSeedBuiltinAssetsAction();
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memuat ulang aset galeri bawaan.");
        return;
      }
      setAssets(res.data.assets);
      toast.success(
        res.data.addedCount > 0
          ? `📥 ${res.data.addedCount} aset galeri bawaan dimuat (total ${res.data.totalCount}).`
          : `Semua aset galeri bawaan sudah lengkap di database (${res.data.totalCount} aset).`,
      );
      router.refresh();
    });
  }

  async function handleDeletePortrait(row: GlobalRacePortraitRow) {
    const ok = await codexConfirm({
      title: `Hapus Portrait "${row.label}"?`,
      message:
        "Karakter pemain yang sedang memakai portrait ini akan otomatis dipindahkan ke Portrait #1 ras tersebut (tidak akan menjadi gambar pecah).",
      confirmLabel: "Hapus Portrait",
      variant: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await devDeleteRacePortraitAction(row.id);
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menghapus portrait.");
        return;
      }
      setPortraits((prev) => prev.filter((p) => p.id !== row.id));
      toast.success(
        res.data.migratedCharacters > 0
          ? `Portrait dihapus (${res.data.migratedCharacters} karakter dipindahkan aman ke fallback).`
          : "Portrait dihapus.",
      );
      router.refresh();
    });
  }

  // =========================================================================
  // TAB 2: GLOBAL ITEMS & ICONS STATE
  // =========================================================================
  const [items, setItems] = useState<ItemRow[]>(initialData.items);
  const [itemSearch, setItemSearch] = useState("");
  const [itemCatFilter, setItemCatFilter] = useState<string>("all");
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemRow | null>(null);
  const [iName, setIName] = useState("");
  const [iCategory, setICategory] = useState<ItemCategory>("weapon");
  const [iRarity, setIRarity] = useState<ItemRarity>("common");
  const [iCostGp, setICostGp] = useState("10");
  const [iWeight, setIWeight] = useState("1");
  const [iDamageDice, setIDamageDice] = useState("");
  const [iDamageType, setIDamageType] = useState("");
  const [iAcBase, setIAcBase] = useState("");
  const [iMagicBonus, setIMagicBonus] = useState("0");
  const [iRanged, setIRanged] = useState(false);
  const [iFinesse, setIFinesse] = useState(false);
  const [iPropsText, setIPropsText] = useState("");
  const [iDesc, setIDesc] = useState("");
  const [iIconUrl, setIIconUrl] = useState("");

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return items.filter((it) => {
      if (itemCatFilter !== "all" && it.category !== itemCatFilter) return false;
      if (
        q &&
        !it.name.toLowerCase().includes(q) &&
        !it.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, itemSearch, itemCatFilter]);

  function openNewItemModal() {
    setEditingItem(null);
    setIName("");
    setICategory("weapon");
    setIRarity("common");
    setICostGp("10");
    setIWeight("1");
    setIDamageDice("");
    setIDamageType("");
    setIAcBase("");
    setIMagicBonus("0");
    setIRanged(false);
    setIFinesse(false);
    setIPropsText("");
    setIDesc("");
    setIIconUrl("");
    setItemModalOpen(true);
  }

  function openEditItemModal(row: ItemRow) {
    setEditingItem(row);
    setIName(row.name);
    setICategory(row.category);
    setIRarity(row.rarity);
    setICostGp(String(row.cost_gp ?? 0));
    setIWeight(String(row.weight ?? 0));
    setIDamageDice(row.damage_dice ?? "");
    setIDamageType(row.damage_type ?? "");
    setIAcBase(row.armor_class_base !== null ? String(row.armor_class_base) : "");
    setIMagicBonus(String(row.magic_bonus ?? 0));
    setIRanged(Boolean(row.weapon_ranged));
    setIFinesse(Boolean(row.weapon_finesse));
    setIPropsText((row.properties ?? []).join(", "));
    setIDesc(row.description ?? "");
    setIIconUrl(row.icon_url ?? "");
    setItemModalOpen(true);
  }

  function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await devUpsertGlobalItemAction({
        id: editingItem?.id,
        rulesetId: initialData.defaultRulesetId,
        name: iName,
        category: iCategory,
        rarity: iRarity,
        costGp: Number(iCostGp) || 0,
        weight: Number(iWeight) || 0,
        damageDice: iDamageDice.trim() || null,
        damageType: iDamageType.trim() || null,
        armorClassBase: iAcBase.trim() ? Number(iAcBase) : null,
        magicBonus: Number(iMagicBonus) || 0,
        weaponRanged: iRanged,
        weaponFinesse: iFinesse,
        properties: iPropsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        description: iDesc,
        iconUrl: iIconUrl.trim() || null,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menyimpan item.");
        return;
      }
      const saved = res.data;
      setItems((prev) =>
        editingItem
          ? prev.map((x) => (x.id === saved.id ? saved : x))
          : [saved, ...prev],
      );
      setItemModalOpen(false);
      toast.success(`Item global "${saved.name}" tersimpan & langsung live!`);
      router.refresh();
    });
  }

  async function handleDeleteItem(row: ItemRow) {
    const ok = await codexConfirm({
      title: `Hapus Item Global "${row.name}"?`,
      message: "Item ini akan dihapus dari katalog global Codex Arcana.",
      confirmLabel: "Hapus Item",
      variant: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await devDeleteGlobalItemAction(row.id);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menghapus item.");
        return;
      }
      setItems((prev) => prev.filter((x) => x.id !== row.id));
      toast.success(`Item "${row.name}" dihapus.`);
      router.refresh();
    });
  }

  // =========================================================================
  // TAB 3: GLOBAL ASSET GALLERY STATE
  // =========================================================================
  const [assets, setAssets] = useState<GlobalAssetRow[]>(initialData.globalAssets);
  const [assetCatFilter, setAssetCatFilter] = useState<string>("all");
  const [assetSearch, setAssetSearch] = useState("");
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<GlobalAssetRow | null>(null);
  const [aTitle, setATitle] = useState("");
  const [aCategory, setACategory] =
    useState<GlobalAssetRow["category"]>("battle_map");
  const [aBiome, setABiome] = useState("Umum");
  const [aImageUrl, setAImageUrl] = useState("");
  const [aTagsText, setATagsText] = useState("");

  // Bulk Asset Upload modal state (Tab 3: Galeri Aset)
  const bulkAssetInputRef = useRef<HTMLInputElement | null>(null);
  const [bulkAssetModalOpen, setBulkAssetModalOpen] = useState(false);
  const [bulkAssetCategory, setBulkAssetCategory] =
    useState<GlobalAssetRow["category"]>("battle_map");
  const [bulkAssetBiome, setBulkAssetBiome] = useState("Dungeon");
  const [bulkAssetProgress, setBulkAssetProgress] = useState<{
    current: number;
    total: number;
    currentName: string;
  } | null>(null);

  function openBulkAssetModal() {
    setBulkAssetCategory(
      assetCatFilter !== "all"
        ? (assetCatFilter as GlobalAssetRow["category"])
        : "battle_map",
    );
    setBulkAssetModalOpen(true);
  }

  async function handleDevBulkAssetFiles(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    e.stopPropagation();
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    const targetCategory = bulkAssetCategory;
    const targetBiome = bulkAssetBiome.trim() || "Umum";
    const isWide =
      targetCategory === "battle_map" ||
      targetCategory === "scene" ||
      targetCategory === "world_map";

    let succeeded = 0;
    let failed = 0;
    let firstError = "";

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]!;
        const cleanTitle = formatAssetTitleFromFilename(file.name);
        setBulkAssetProgress({
          current: i + 1,
          total: files.length,
          currentName: cleanTitle,
        });

        try {
          const result = await uploadAssetFileWithTimeout({
            file,
            folder: targetCategory,
            isWide,
            scope: "dev",
            registerInGallery: {
              title: cleanTitle,
              category: targetCategory as
                | "battle_map"
                | "scene"
                | "world_map"
                | "token"
                | "item",
              biome: targetBiome,
            },
            timeoutMs: 25_000,
          });
          succeeded += 1;
          if (result.asset) {
            setAssets((prev) => [result.asset!, ...prev]);
          }
        } catch (err) {
          failed += 1;
          if (!firstError) {
            firstError =
              err instanceof Error ? err.message : "Gagal mengunggah gambar.";
          }
        }
      }

      if (succeeded > 0) {
        router.refresh();
      }

      if (succeeded > 0 && failed === 0) {
        toast.success(
          `${succeeded} aset berhasil diunggah & langsung aktif di Galeri Aset global!`,
        );
        setBulkAssetModalOpen(false);
      } else if (succeeded > 0 && failed > 0) {
        toast.warning(
          `${succeeded} aset berhasil diunggah, ${failed} gagal (${firstError}).`,
        );
      } else {
        toast.error(firstError || "Gagal mengunggah aset secara bulk.");
      }
    } finally {
      setBulkAssetProgress(null);
    }
  }

  const filteredAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return assets.filter((a) => {
      if (assetCatFilter !== "all" && a.category !== assetCatFilter) return false;
      if (
        q &&
        !a.title.toLowerCase().includes(q) &&
        !a.biome.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [assets, assetCatFilter, assetSearch]);

  function openNewAssetModal() {
    setEditingAsset(null);
    setATitle("");
    setACategory(
      assetCatFilter !== "all"
        ? (assetCatFilter as GlobalAssetRow["category"])
        : "battle_map",
    );
    setABiome("Dungeon");
    setAImageUrl("");
    setATagsText("");
    setAssetModalOpen(true);
  }

  function openEditAssetModal(row: GlobalAssetRow) {
    setEditingAsset(row);
    setATitle(row.title);
    setACategory(row.category);
    setABiome(row.biome);
    setAImageUrl(row.image_url);
    setATagsText((row.tags ?? []).join(", "));
    setAssetModalOpen(true);
  }

  function handleSaveAsset(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await devUpsertGlobalAssetAction({
        id: editingAsset?.id,
        title: aTitle,
        category: aCategory as "battle_map" | "scene" | "world_map" | "token" | "item",
        biome: aBiome,
        imageUrl: aImageUrl,
        tags: aTagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menyimpan aset global.");
        return;
      }
      const saved = res.data;
      setAssets((prev) =>
        editingAsset
          ? prev.map((x) => (x.id === saved.id ? saved : x))
          : [saved, ...prev],
      );
      setAssetModalOpen(false);
      toast.success(`Aset "${saved.title}" langsung muncul di Galeri Aset semua DM!`);
      router.refresh();
    });
  }

  async function handleDeleteAsset(row: GlobalAssetRow) {
    const ok = await codexConfirm({
      title: `Hapus Aset "${row.title}"?`,
      message: "Aset ini akan dihapus dari Galeri Aset Global semua DM.",
      confirmLabel: "Hapus Aset",
      variant: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await devDeleteGlobalAssetAction(row.id);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menghapus aset.");
        return;
      }
      setAssets((prev) => prev.filter((x) => x.id !== row.id));
      toast.success(`Aset "${row.title}" dihapus.`);
      router.refresh();
    });
  }

  // =========================================================================
  // TAB 4: MONSTERS & SPELLS GLOBAL STATE
  // =========================================================================
  const [subTab4, setSubTab4] = useState<"monsters" | "spells">("monsters");
  const [monsters, setMonsters] = useState<MonsterRow[]>(initialData.monsters);
  const [spells, setSpells] = useState<SpellRow[]>(initialData.spells);
  const [catalogSearch, setCatalogSearch] = useState("");

  // Monster form
  const [monsterModalOpen, setMonsterModalOpen] = useState(false);
  const [editingMonster, setEditingMonster] = useState<MonsterRow | null>(null);
  const [mName, setMName] = useState("");
  const [mSize, setMSize] = useState("Medium");
  const [mType, setMType] = useState("Humanoid");
  const [mCr, setMCr] = useState("1");
  const [mXp, setMXp] = useState("200");
  const [mAc, setMAc] = useState("13");
  const [mHp, setMHp] = useState("24");
  const [mHitDice, setMHitDice] = useState("4d8+6");
  const [mSpeed, setMSpeed] = useState("30 ft.");
  const [mStr, setMStr] = useState("12");
  const [mDex, setMDex] = useState("12");
  const [mCon, setMCon] = useState("12");
  const [mInt, setMInt] = useState("10");
  const [mWis, setMWis] = useState("10");
  const [mCha, setMCha] = useState("10");
  const [mDesc, setMDesc] = useState("");
  const [mTokenUrl, setMTokenUrl] = useState("");

  // Spell form
  const [spellModalOpen, setSpellModalOpen] = useState(false);
  const [editingSpell, setEditingSpell] = useState<SpellRow | null>(null);
  const [sName, setSName] = useState("");
  const [sLevel, setSLevel] = useState("0");
  const [sSchool, setSSchool] = useState<SpellSchool>("Evocation");
  const [sCastTime, setSCastTime] = useState("1 Action");
  const [sRange, setSRange] = useState("60 feet");
  const [sComponents, setSComponents] = useState("V, S");
  const [sDuration, setSDuration] = useState("Instantaneous");
  const [sConc, setSConc] = useState(false);
  const [sRitual, setSRitual] = useState(false);
  const [sClasses, setSClasses] = useState("wizard, sorcerer");
  const [sDesc, setSDesc] = useState("");
  const [sHigher, setSHigher] = useState("");

  const filteredMonsters = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return monsters;
    return monsters.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.creature_type.toLowerCase().includes(q),
    );
  }, [monsters, catalogSearch]);

  const filteredSpells = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return spells;
    return spells.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.school.toLowerCase().includes(q) ||
        s.casting_time.toLowerCase().includes(q),
    );
  }, [spells, catalogSearch]);

  function openNewMonsterModal() {
    setEditingMonster(null);
    setMName("");
    setMSize("Medium");
    setMType("Humanoid");
    setMCr("1");
    setMXp("200");
    setMAc("13");
    setMHp("24");
    setMHitDice("4d8+6");
    setMSpeed("30 ft.");
    setMStr("12");
    setMDex("12");
    setMCon("12");
    setMInt("10");
    setMWis("10");
    setMCha("10");
    setMDesc("");
    setMTokenUrl("");
    setMonsterModalOpen(true);
  }

  function openEditMonsterModal(row: MonsterRow) {
    setEditingMonster(row);
    setMName(row.name);
    setMSize(row.size);
    setMType(row.creature_type);
    setMCr(String(row.challenge_rating));
    setMXp(String(row.xp));
    setMAc(String(row.armor_class));
    setMHp(String(row.hit_points));
    setMHitDice(row.hit_dice);
    setMSpeed(row.speed);
    setMStr(String(row.str));
    setMDex(String(row.dex));
    setMCon(String(row.con));
    setMInt(String(row.int));
    setMWis(String(row.wis));
    setMCha(String(row.cha));
    setMDesc(row.description);
    setMTokenUrl(row.token_image_url ?? "");
    setMonsterModalOpen(true);
  }

  function handleSaveMonster(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await devUpsertGlobalMonsterAction({
        id: editingMonster?.id,
        rulesetId: initialData.defaultRulesetId,
        name: mName,
        size: mSize,
        creatureType: mType,
        challengeRating: Number(mCr) || 0,
        xp: Number(mXp) || 0,
        armorClass: Number(mAc) || 10,
        hitPoints: Number(mHp) || 10,
        hitDice: mHitDice,
        speed: mSpeed,
        str: Number(mStr) || 10,
        dex: Number(mDex) || 10,
        con: Number(mCon) || 10,
        int: Number(mInt) || 10,
        wis: Number(mWis) || 10,
        cha: Number(mCha) || 10,
        description: mDesc,
        tokenImageUrl: mTokenUrl.trim() || null,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menyimpan monster.");
        return;
      }
      const saved = res.data;
      setMonsters((prev) =>
        editingMonster
          ? prev.map((x) => (x.id === saved.id ? saved : x))
          : [saved, ...prev],
      );
      setMonsterModalOpen(false);
      toast.success(`Monster global "${saved.name}" tersimpan!`);
      router.refresh();
    });
  }

  async function handleDeleteMonster(row: MonsterRow) {
    const ok = await codexConfirm({
      title: `Hapus Monster "${row.name}"?`,
      message: "Monster ini akan dihapus dari katalog Bestiary global.",
      confirmLabel: "Hapus Monster",
      variant: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await devDeleteGlobalMonsterAction(row.id);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menghapus monster.");
        return;
      }
      setMonsters((prev) => prev.filter((x) => x.id !== row.id));
      toast.success(`Monster "${row.name}" dihapus.`);
      router.refresh();
    });
  }

  function openNewSpellModal() {
    setEditingSpell(null);
    setSName("");
    setSLevel("0");
    setSSchool("Evocation");
    setSCastTime("1 Action");
    setSRange("60 feet");
    setSComponents("V, S");
    setSDuration("Instantaneous");
    setSConc(false);
    setSRitual(false);
    setSClasses("wizard, sorcerer");
    setSDesc("");
    setSHigher("");
    setSpellModalOpen(true);
  }

  function openEditSpellModal(row: SpellRow) {
    setEditingSpell(row);
    setSName(row.name);
    setSLevel(String(row.level));
    setSSchool(row.school);
    setSCastTime(row.casting_time);
    setSRange(row.range_text);
    setSComponents(row.components);
    setSDuration(row.duration);
    setSConc(Boolean(row.concentration));
    setSRitual(Boolean(row.ritual));
    setSClasses((row.classes ?? []).join(", "));
    setSDesc(row.description);
    setSHigher(row.higher_level ?? "");
    setSpellModalOpen(true);
  }

  function handleSaveSpell(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await devUpsertGlobalSpellAction({
        id: editingSpell?.id,
        rulesetId: initialData.defaultRulesetId,
        name: sName,
        level: Number(sLevel) || 0,
        school: sSchool,
        castingTime: sCastTime,
        rangeText: sRange,
        components: sComponents,
        duration: sDuration,
        concentration: sConc,
        ritual: sRitual,
        classes: sClasses
          .split(",")
          .map((c) => c.trim().toLowerCase())
          .filter(Boolean),
        description: sDesc,
        higherLevel: sHigher.trim() || null,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menyimpan spell.");
        return;
      }
      const saved = res.data;
      setSpells((prev) =>
        editingSpell
          ? prev.map((x) => (x.id === saved.id ? saved : x))
          : [saved, ...prev],
      );
      setSpellModalOpen(false);
      toast.success(`Spell global "${saved.name}" tersimpan!`);
      router.refresh();
    });
  }

  async function handleDeleteSpell(row: SpellRow) {
    const ok = await codexConfirm({
      title: `Hapus Spell "${row.name}"?`,
      message: "Spell ini akan dihapus dari SRD Spellbook global.",
      confirmLabel: "Hapus Spell",
      variant: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await devDeleteGlobalSpellAction(row.id);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menghapus spell.");
        return;
      }
      setSpells((prev) => prev.filter((x) => x.id !== row.id));
      toast.success(`Spell "${row.name}" dihapus.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Dev Studio Header */}
      <div className="panel-stone rounded-xl border border-gold/40 bg-gradient-to-r from-[#211a0e] via-obsidian to-[#161522] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-gold text-abyss font-bold text-[10px] uppercase tracking-wider">
                <Wrench className="mr-1 size-3" /> Dev Studio
              </Badge>
              <Badge
                variant="outline"
                className="border-emerald-400/50 bg-emerald-500/15 text-[10px] text-emerald-200"
              >
                <ShieldCheck className="mr-1 size-3" /> Akses Dev Terverifikasi
                {devEmail ? ` · ${devEmail}` : ""}
              </Badge>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-gold-bright">
              Pusat Pengelolaan Konten Global Real-Time
            </h1>
            <p className="text-xs text-ink-secondary">
              Semua perubahan disimpan ke PostgreSQL &amp; Supabase Storage dan langsung aktif lintas campaign tanpa deploy ulang.
            </p>
            <div className="pt-1">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setAnnounceOpen(true)}
                className="border-amber-400/55 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25 hover:text-amber-50 font-semibold"
              >
                <Megaphone className="size-3.5 text-amber-300" />
                Pengumuman Update / Maintenance
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
            <div className="rounded border border-border bg-abyss/80 px-2.5 py-1.5">
              <p className="font-mono text-sm font-bold text-gold-bright">{portraits.length}</p>
              <p className="text-[10px] text-ink-muted">Portrait DB</p>
            </div>
            <div className="rounded border border-border bg-abyss/80 px-2.5 py-1.5">
              <p className="font-mono text-sm font-bold text-emerald-300">{items.length}</p>
              <p className="text-[10px] text-ink-muted">Item Global</p>
            </div>
            <div className="rounded border border-border bg-abyss/80 px-2.5 py-1.5">
              <p className="font-mono text-sm font-bold text-sky-300">{assets.length}</p>
              <p className="text-[10px] text-ink-muted">Aset Galeri</p>
            </div>
            <div className="rounded border border-border bg-abyss/80 px-2.5 py-1.5">
              <p className="font-mono text-sm font-bold text-purple-300">
                {monsters.length + spells.length}
              </p>
              <p className="text-[10px] text-ink-muted">Monster+Spell</p>
            </div>
          </div>
        </div>
      </div>

      {/* 5 Main Tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-gold/30 bg-obsidian p-1 sm:grid-cols-5">
        {(
          [
            { key: "portraits", label: "Portrait Ras", icon: Users },
            { key: "items", label: "Ikon & Item", icon: Package },
            { key: "assets", label: "Galeri Aset", icon: ImageIcon },
            { key: "monsters_spells", label: "Monster & Spell", icon: Sparkles },
            { key: "dev_access", label: "Kelola Akses Dev", icon: ShieldCheck },
          ] as const
        ).map((t) => {
          const TabIcon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors",
                tab === t.key
                  ? "bg-gold text-abyss shadow"
                  : "text-ink-secondary hover:bg-surface hover:text-parchment",
              )}
            >
              <TabIcon className="size-4 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: PORTRAIT RAS                                               */}
      {/* ================================================================= */}
      {tab === "portraits" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPortraitSpeciesFilter("all")}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-medium",
                  portraitSpeciesFilter === "all"
                    ? "border-gold bg-gold text-abyss font-bold"
                    : "border-border bg-abyss text-ink-secondary hover:text-parchment",
                )}
              >
                Semua Ras ({portraits.length})
              </button>
              {speciesOptions.map((sp) => {
                const count = portraits.filter((p) => p.species_slug === sp.slug).length;
                return (
                  <button
                    key={sp.slug}
                    type="button"
                    onClick={() => setPortraitSpeciesFilter(sp.slug)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-medium capitalize",
                      portraitSpeciesFilter === sp.slug
                        ? "border-gold bg-gold text-abyss font-bold"
                        : "border-border bg-abyss text-ink-secondary hover:text-parchment",
                    )}
                  >
                    {sp.name} ({count})
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={handleSeedBuiltinPortraits}
                className="border-gold/45 bg-abyss text-gold-bright hover:bg-gold/15"
              >
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5 shrink-0" />} Muat Ulang Aset Bawaan
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={openNewPortraitModal}
                className="bg-gold text-abyss font-bold hover:bg-gold-bright"
              >
                <Plus className="size-3.5" /> Tambah Portrait Ras
              </Button>
            </div>
          </div>

          <p className="text-xs text-ink-muted">
            Catatan: Tanpa batas jumlah per ras. Mengganti gambar otomatis menyinkronkan semua karakter pemain (dengan cache-buster <code className="font-mono text-gold">?v=timestamp</code>). Menghapus portrait otomatis memindahkan karakter ke Portrait #1 ras tersebut (bawaan: {RPG_PORTRAIT_PRESETS.length} preset HD).
          </p>

          {filteredPortraits.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gold/35 bg-abyss/60 p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-parchment">
                Belum ada portrait dinamis di database untuk filter ini
              </p>
              <p className="text-xs text-ink-secondary">
                Character Creator saat ini memakai portrait bawaan. Klik &quot;Tambah Portrait Ras&quot; untuk menambahkan gambar custom tanpa batas!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {filteredPortraits.map((row) => (
                <div
                  key={row.id}
                  className="panel-stone rounded-lg overflow-hidden border border-border flex flex-col"
                >
                  <div className="relative aspect-square bg-abyss">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={row.image_url}
                      alt={row.label}
                      className="size-full object-cover"
                    />
                    <Badge className="absolute top-1.5 left-1.5 bg-obsidian/90 border border-gold/40 text-[9.5px] capitalize text-gold-bright">
                      {row.species_slug} · {row.gender === "feminine" ? "F" : row.gender === "androgynous" ? "A" : "M"}
                    </Badge>
                  </div>
                  <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                    <p className="text-xs font-semibold text-parchment truncate">
                      {row.label}
                    </p>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => openEditPortraitModal(row)}
                        className="border-border bg-surface text-parchment"
                      >
                        <Pencil className="size-3" /> Edit
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => handleDeletePortrait(row)}
                        className="text-crimson-soft hover:bg-crimson-rpg/20"
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 2: IKON & KATALOG ITEM GLOBAL                                 */}
      {/* ================================================================= */}
      {tab === "items" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-1 min-w-[220px] items-center gap-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-muted" />
                <Input
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="Cari item, senjata, ramuan…"
                  className="pl-8 bg-abyss border-border text-xs"
                />
              </div>
              <div className="w-44 shrink-0">
                <FantasySelect
                  size="sm"
                  aria-label="Filter kategori item"
                  value={itemCatFilter}
                  onValueChange={setItemCatFilter}
                  options={[
                    { value: "all", label: "Semua Kategori" },
                    ...ITEM_CATEGORIES.map((cat) => ({
                      value: cat,
                      label: cat.charAt(0).toUpperCase() + cat.slice(1),
                    })),
                  ]}
                />
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={openNewItemModal}
              className="bg-gold text-abyss font-bold hover:bg-gold-bright"
            >
              <Plus className="size-3.5" /> Tambah Item Global
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.slice(0, 120).map((it) => {
              const iconSrc =
                it.icon_url || resolveItemIconUrl(it.name, it.category);
              return (
                <div
                  key={it.id}
                  className="panel-stone rounded-lg p-3 flex items-start justify-between gap-2.5"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={iconSrc}
                      alt={it.name}
                      className="size-10 shrink-0 rounded border border-gold/30 bg-abyss object-contain p-0.5"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold text-xs text-parchment truncate">
                        {it.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-1 text-[10px]">
                        <Badge variant="outline" className="border-gold/35 text-gold px-1 py-0">
                          {it.category}
                        </Badge>
                        <span className="font-mono text-ink-muted">
                          {it.cost_gp} GP · {it.weight} lb
                        </span>
                        {it.damage_dice && (
                          <span className="font-mono text-crimson-soft">
                            {it.damage_dice} {it.damage_type ?? ""}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-ink-secondary line-clamp-2">
                        {it.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="outline"
                      onClick={() => openEditItemModal(it)}
                      className="border-border bg-surface text-parchment"
                    >
                      <Pencil className="size-3" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      onClick={() => handleDeleteItem(it)}
                      className="text-crimson-soft hover:bg-crimson-rpg/20"
                    >
                      <Trash2 className="size-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 3: GALERI ASET GLOBAL                                         */}
      {/* ================================================================= */}
      {tab === "assets" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAssetCatFilter("all")}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-medium",
                  assetCatFilter === "all"
                    ? "border-gold bg-gold text-abyss font-bold"
                    : "border-border bg-abyss text-ink-secondary hover:text-parchment",
                )}
              >
                Semua ({assets.length})
              </button>
              {ASSET_CATEGORIES.map((c) => {
                const cnt = assets.filter((a) => a.category === c.value).length;
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setAssetCatFilter(c.value)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-medium",
                      assetCatFilter === c.value
                        ? "border-gold bg-gold text-abyss font-bold"
                        : "border-border bg-abyss text-ink-secondary hover:text-parchment",
                    )}
                  >
                    {c.label} ({cnt})
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                placeholder="Cari aset…"
                className="w-40 bg-abyss border-border text-xs h-8"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={handleSeedBuiltinAssets}
                className="border-gold/45 bg-abyss text-gold-bright hover:bg-gold/15"
              >
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5 shrink-0" />} Muat Ulang Aset Bawaan
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending || bulkAssetProgress !== null}
                onClick={openBulkAssetModal}
                className="border-emerald-400/50 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25 font-semibold"
              >
                <FolderUp className="size-3.5 text-emerald-300" /> Upload Banyak Aset (Bulk)
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={openNewAssetModal}
                className="bg-gold text-abyss font-bold hover:bg-gold-bright"
              >
                <Plus className="size-3.5" /> Tambah Aset Global
              </Button>
            </div>
          </div>

          {filteredAssets.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gold/35 bg-abyss/60 p-8 text-center text-xs text-ink-secondary">
              Belum ada aset global custom pada kategori ini. Aset yang diunggah di sini langsung muncul di Galeri Aset semua DM!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredAssets.map((a) => (
                <div
                  key={a.id}
                  className="panel-stone rounded-lg overflow-hidden border border-border flex flex-col"
                >
                  <div className="relative aspect-[16/9] bg-abyss">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={a.image_url}
                      alt={a.title}
                      className={cn(
                        "size-full",
                        a.category === "token" || a.category === "item"
                          ? "object-contain p-2"
                          : "object-cover",
                      )}
                    />
                    <Badge className="absolute top-1.5 left-1.5 bg-obsidian/90 border border-gold/40 text-[9.5px] text-gold-bright">
                      {ASSET_CATEGORIES.find((c) => c.value === a.category)?.label ?? a.category}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="absolute top-1.5 right-1.5 bg-abyss/90 border-border text-[9.5px] text-ink-secondary"
                    >
                      {a.biome}
                    </Badge>
                  </div>
                  <div className="p-2.5 flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-parchment truncate">
                      {a.title}
                    </p>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => openEditAssetModal(a)}
                        className="border-border bg-surface text-parchment"
                      >
                        <Pencil className="size-3" /> Edit
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => handleDeleteAsset(a)}
                        className="text-crimson-soft hover:bg-crimson-rpg/20"
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 4: MONSTER & SPELL GLOBAL                                    */}
      {/* ================================================================= */}
      {tab === "monsters_spells" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-md border border-border bg-abyss p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSubTab4("monsters")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded px-3 py-1 font-semibold",
                    subTab4 === "monsters"
                      ? "bg-gold text-abyss"
                      : "text-ink-secondary hover:text-parchment",
                  )}
                >
                  <Skull className="size-3.5" /> Monster ({monsters.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab4("spells")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded px-3 py-1 font-semibold",
                    subTab4 === "spells"
                      ? "bg-gold text-abyss"
                      : "text-ink-secondary hover:text-parchment",
                  )}
                >
                  <BookOpen className="size-3.5" /> Spell ({spells.length})
                </button>
              </div>
              <Input
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder={
                  subTab4 === "monsters" ? "Cari monster…" : "Cari spell…"
                }
                className="w-48 bg-abyss border-border text-xs h-8"
              />
            </div>

            {subTab4 === "monsters" ? (
              <Button
                type="button"
                size="sm"
                onClick={openNewMonsterModal}
                className="bg-gold text-abyss font-bold hover:bg-gold-bright"
              >
                <Plus className="size-3.5" /> Tambah Monster Global
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={openNewSpellModal}
                className="bg-gold text-abyss font-bold hover:bg-gold-bright"
              >
                <Plus className="size-3.5" /> Tambah Spell Global
              </Button>
            )}
          </div>

          {subTab4 === "monsters" ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMonsters.slice(0, 120).map((m) => {
                const tokenImg =
                  m.token_image_url ||
                  resolveMonsterSprite(m.slug, m.name);
                return (
                  <div
                    key={m.id}
                    className="panel-stone rounded-lg p-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-11 shrink-0 rounded-full border border-crimson-soft/50 bg-abyss overflow-hidden flex items-center justify-center">
                        {tokenImg ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={tokenImg}
                            alt={m.name}
                            className="size-full object-contain p-0.5"
                          />
                        ) : (
                          <Skull className="size-5 text-crimson-soft" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-xs text-parchment truncate">
                          {m.name}
                        </p>
                        <p className="font-mono text-[10.5px] text-ink-muted">
                          CR {m.challenge_rating} · AC {m.armor_class} · HP {m.hit_points}
                        </p>
                        <p className="text-[10px] text-ink-secondary truncate">
                          {m.size} {m.creature_type}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="outline"
                        onClick={() => openEditMonsterModal(m)}
                        className="border-border bg-surface text-parchment"
                      >
                        <Pencil className="size-3" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        onClick={() => handleDeleteMonster(m)}
                        className="text-crimson-soft hover:bg-crimson-rpg/20"
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSpells.slice(0, 120).map((sp) => (
                <div
                  key={sp.id}
                  className="panel-stone rounded-lg p-3 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-semibold text-xs text-parchment truncate">
                        {sp.name}
                      </p>
                      <Badge variant="outline" className="border-gold/35 text-[9.5px] text-gold px-1 py-0">
                        {sp.level === 0 ? "Cantrip" : `Lv ${sp.level}`}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <SpellActionBadge
                        castingTime={sp.casting_time}
                        spellName={sp.name}
                      />
                      <GlossaryTerm
                        term={
                          sp.casting_time.toLowerCase().includes("bonus")
                            ? "bonus_action"
                            : sp.casting_time.toLowerCase().includes("reaction")
                              ? "reaction"
                              : sp.casting_time.toLowerCase().includes("action")
                                ? "action"
                                : "casting_time"
                        }
                        className="text-[10px] text-ink-secondary"
                      >
                        {sp.casting_time}
                      </GlossaryTerm>
                      {sp.concentration && (
                        <GlossaryTerm
                          term="concentration"
                          className="text-[10px] font-medium text-amber-300"
                        >
                          Concentration
                        </GlossaryTerm>
                      )}
                      {sp.ritual && (
                        <GlossaryTerm
                          term="ritual"
                          className="text-[10px] font-medium text-sky-300"
                        >
                          Ritual
                        </GlossaryTerm>
                      )}
                      <span className="font-mono text-[10px] text-ink-muted flex flex-wrap items-center gap-1">
                        <span>· {sp.range_text} ·</span>
                        <GlossaryTerm term={sp.school.toLowerCase()}>
                          {sp.school}
                        </GlossaryTerm>
                        {sp.components && (
                          <>
                            <span>·</span>
                            <GlossaryTerm term="vsm">{sp.components}</GlossaryTerm>
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-secondary line-clamp-2">
                      {sp.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="outline"
                      onClick={() => openEditSpellModal(sp)}
                      className="border-border bg-surface text-parchment"
                    >
                      <Pencil className="size-3" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      onClick={() => handleDeleteSpell(sp)}
                      className="text-crimson-soft hover:bg-crimson-rpg/20"
                    >
                      <Trash2 className="size-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 5: KELOLA AKSES DEV (profiles.is_dev + Master Dev Protection) */}
      {/* ================================================================= */}
      {tab === "dev_access" && (
        <section className="space-y-4">
          <div className="rounded-lg border border-gold/35 bg-obsidian/90 p-4 space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <h2 className="font-display text-base font-bold text-gold-bright flex items-center gap-2">
                  <ShieldCheck className="size-4 text-gold" />
                  Kelola Akses Dev Studio ({devUsers.filter((u) => u.isDev).length} Dev aktif / {devUsers.length} total akun)
                </h2>
                <p className="text-xs text-ink-secondary">
                  Berikan atau cabut role <code className="text-gold-bright">is_dev</code> pada akun pengguna secara langsung. Akun yang terdaftar di <code className="text-gold-bright">DEV_ADMIN_EMAILS</code> terkunci permanen sebagai <strong className="text-gold-bright">Master Dev</strong> dan tidak dapat dicabut oleh siapa pun.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-ink-muted" />
                <Input
                  value={devUserSearch}
                  onChange={(e) => setDevUserSearch(e.target.value)}
                  placeholder="Cari nama atau email akun…"
                  className="h-8 bg-abyss border-border pl-8 text-xs"
                />
              </div>
            </div>

            {filteredDevUsers.length === 0 ? (
              <p className="rounded border border-dashed border-border py-8 text-center text-xs text-ink-muted">
                Tidak ada akun yang cocok dengan pencarian.
              </p>
            ) : (
              <div className="divide-y divide-border/70 rounded-md border border-border bg-abyss/75">
                {filteredDevUsers.map((u) => {
                  const busyRow = togglingUserId === u.id;
                  return (
                    <div
                      key={u.id}
                      className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-sm text-parchment truncate">
                            {u.displayName}
                          </span>
                          {u.isMasterDev ? (
                            <Badge className="inline-flex items-center gap-1 border border-gold bg-gold/25 text-gold-bright text-[10px] font-bold">
                              <Crown className="size-3 shrink-0" /> Master Dev (Permanen)
                            </Badge>
                          ) : u.isDev ? (
                            <Badge className="inline-flex items-center gap-1 border border-emerald-400/55 bg-emerald-500/20 text-emerald-200 text-[10px] font-semibold">
                              <Wrench className="size-3 shrink-0" /> Dev Aktif
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-border text-[10px] text-ink-muted"
                            >
                              User Biasa
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-ink-muted truncate">
                          {u.email || u.id}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {u.isMasterDev ? (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled
                            title="Master Dev terkunci permanen melalui DEV_ADMIN_EMAILS dan tidak dapat dicabut."
                            className="border-gold/50 bg-gold/10 text-gold-bright opacity-85 cursor-not-allowed text-[11px]"
                          >
                            <Lock className="size-3 shrink-0" /> Terkunci Permanen
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="xs"
                            variant={u.isDev ? "outline" : "default"}
                            disabled={busyRow || isPending}
                            onClick={() => void handleToggleUserDevRole(u)}
                            className={cn(
                              "text-[11px] font-semibold",
                              u.isDev
                                ? "border-crimson-soft/60 bg-crimson-rpg/20 text-crimson-soft hover:bg-crimson-rpg hover:text-parchment"
                                : "bg-gold text-abyss hover:bg-gold-bright",
                            )}
                          >
                            {busyRow ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : u.isDev ? (
                              "Cabut Akses Dev"
                            ) : (
                              "Jadikan Dev"
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ==================== MODAL 1: PORTRAIT RAS ==================== */}
      <Dialog open={portraitModalOpen} onOpenChange={setPortraitModalOpen}>
        <DialogContent className="border-gold/50 bg-obsidian text-parchment sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-gold-bright">
              {editingPortrait ? "Edit / Ganti Portrait Ras" : "Tambah Portrait Ras"}
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Mengganti gambar akan langsung memperbarui semua karakter pemain yang memakainya.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSavePortrait} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Ras (Species)</label>
                <FantasySelect
                  size="sm"
                  value={pSpecies}
                  onValueChange={setPSpecies}
                  options={speciesOptions.map((sp) => ({
                    value: sp.slug,
                    label: sp.name,
                  }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Gender</label>
                <FantasySelect
                  size="sm"
                  value={pGender}
                  onValueChange={(v) =>
                    setPGender(v as "masculine" | "feminine" | "androgynous")
                  }
                  options={[
                    { value: "masculine", label: "Pria / Masculine" },
                    { value: "feminine", label: "Wanita / Feminine" },
                    { value: "androgynous", label: "Netral / Androgynous" },
                  ]}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2 space-y-1">
                <label className="text-[11px] text-ink-muted">Label Portrait</label>
                <Input
                  required
                  value={pLabel}
                  onChange={(e) => setPLabel(e.target.value)}
                  placeholder="Elf · Pengintai Bulan"
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Urutan</label>
                <Input
                  type="number"
                  min={0}
                  value={pSortOrder}
                  onChange={(e) => setPSortOrder(Number(e.target.value))}
                  className="bg-abyss border-border text-xs"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-ink-muted">URL / Gambar Portrait</label>
                <ImageUploadButton
                  folder="portraits"
                  label="Unggah / Timpa Gambar"
                  onUploaded={(url) => setPImageUrl(url)}
                />
              </div>
              <Input
                required
                value={pImageUrl}
                onChange={(e) => setPImageUrl(e.target.value)}
                placeholder="https://... atau /portraits/..."
                className="bg-abyss border-border text-xs font-mono"
              />
              {pImageUrl && (
                <div className="flex justify-center pt-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pImageUrl}
                    alt="Preview"
                    className="size-24 rounded-lg border border-gold/50 object-cover bg-abyss"
                  />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPortraitModalOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="bg-gold text-abyss font-bold"
              >
                {isPending ? "Menyimpan…" : "Simpan Portrait"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ==================== MODAL 2: ITEM GLOBAL ==================== */}
      <Dialog open={itemModalOpen} onOpenChange={setItemModalOpen}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto border-gold/50 bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-gold-bright">
              {editingItem ? `Edit Item: ${editingItem.name}` : "Tambah Item Global"}
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Ikon &amp; data item langsung aktif lintas seluruh campaign.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveItem} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2 space-y-1">
                <label className="text-[11px] text-ink-muted">Nama Item</label>
                <Input
                  required
                  value={iName}
                  onChange={(e) => setIName(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Kategori</label>
                <FantasySelect
                  size="sm"
                  value={iCategory}
                  onValueChange={(v) => setICategory(v as ItemCategory)}
                  options={ITEM_CATEGORIES.map((c) => ({
                    value: c,
                    label: c.charAt(0).toUpperCase() + c.slice(1),
                  }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Kelangkaan</label>
                <FantasySelect
                  size="sm"
                  value={iRarity}
                  onValueChange={(v) => setIRarity(v as ItemRarity)}
                  options={ITEM_RARITIES.map((r) => ({
                    value: r,
                    label: r.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()),
                  }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Harga (GP)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={iCostGp}
                  onChange={(e) => setICostGp(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Berat (lb)</label>
                <Input
                  type="number"
                  step="0.1"
                  value={iWeight}
                  onChange={(e) => setIWeight(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Damage Dice</label>
                <Input
                  value={iDamageDice}
                  onChange={(e) => setIDamageDice(e.target.value)}
                  placeholder="1d8"
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Tipe Damage</label>
                <Input
                  value={iDamageType}
                  onChange={(e) => setIDamageType(e.target.value)}
                  placeholder="slashing / piercing"
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">AC Base (Armor)</label>
                <Input
                  type="number"
                  value={iAcBase}
                  onChange={(e) => setIAcBase(e.target.value)}
                  placeholder="14"
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Magic Bonus</label>
                <Input
                  type="number"
                  value={iMagicBonus}
                  onChange={(e) => setIMagicBonus(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={iRanged}
                  onChange={(e) => setIRanged(e.target.checked)}
                />
                Senjata Ranged
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={iFinesse}
                  onChange={(e) => setIFinesse(e.target.checked)}
                />
                Finesse
              </label>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-ink-muted">Properti (pisahkan koma)</label>
              <Input
                value={iPropsText}
                onChange={(e) => setIPropsText(e.target.value)}
                placeholder="Light, Thrown (20/60)"
                className="bg-abyss border-border text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-ink-muted">Deskripsi / Efek</label>
              <Textarea
                rows={3}
                value={iDesc}
                onChange={(e) => setIDesc(e.target.value)}
                className="bg-abyss border-border text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-ink-muted">Ikon Item (URL / Upload)</label>
                <ImageUploadButton
                  folder="items"
                  label="Unggah Ikon"
                  onUploaded={(url) => setIIconUrl(url)}
                />
              </div>
              <Input
                value={iIconUrl}
                onChange={(e) => setIIconUrl(e.target.value)}
                placeholder="https://... atau /items/srd/..."
                className="bg-abyss border-border text-xs font-mono"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setItemModalOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="bg-gold text-abyss font-bold"
              >
                {isPending ? "Menyimpan…" : "Simpan Item"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ==================== MODAL 3: ASET GLOBAL ==================== */}
      <Dialog open={assetModalOpen} onOpenChange={setAssetModalOpen}>
        <DialogContent className="border-gold/50 bg-obsidian text-parchment sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-gold-bright">
              {editingAsset ? "Edit Aset Global" : "Tambah Aset Global"}
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Ubah nama, ganti gambar, atau pindah kategori — langsung muncul di Galeri Aset semua DM.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveAsset} className="space-y-3 text-xs">
            <div className="space-y-1">
              <label className="text-[11px] text-ink-muted">Judul Aset</label>
              <Input
                required
                value={aTitle}
                onChange={(e) => setATitle(e.target.value)}
                placeholder="Dungeon Makam Batu Top-Down"
                className="bg-abyss border-border text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Kategori</label>
                <FantasySelect
                  size="sm"
                  value={aCategory}
                  onValueChange={(v) =>
                    setACategory(v as GlobalAssetRow["category"])
                  }
                  options={ASSET_CATEGORIES.map((c) => ({
                    value: c.value,
                    label: c.label,
                  }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Bioma / Grup</label>
                <Input
                  value={aBiome}
                  onChange={(e) => setABiome(e.target.value)}
                  placeholder="Dungeon / Hutan / Kota"
                  className="bg-abyss border-border text-xs"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-ink-muted">Gambar Aset</label>
                <ImageUploadButton
                  folder="assets"
                  label="Unggah / Ganti Gambar"
                  onUploaded={(url) => setAImageUrl(url)}
                />
              </div>
              <Input
                required
                value={aImageUrl}
                onChange={(e) => setAImageUrl(e.target.value)}
                placeholder="https://..."
                className="bg-abyss border-border text-xs font-mono"
              />
              {aImageUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={aImageUrl}
                  alt="Preview"
                  className="mt-1 aspect-[16/9] w-full rounded border border-gold/40 bg-abyss object-cover"
                />
              )}
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-ink-muted">Tag (pisahkan koma)</label>
              <Input
                value={aTagsText}
                onChange={(e) => setATagsText(e.target.value)}
                placeholder="boss, api, jembatan"
                className="bg-abyss border-border text-xs"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAssetModalOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="bg-gold text-abyss font-bold"
              >
                {isPending ? "Menyimpan…" : "Simpan Aset"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ==================== MODAL 4A: MONSTER GLOBAL ==================== */}
      <Dialog open={monsterModalOpen} onOpenChange={setMonsterModalOpen}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto border-gold/50 bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-gold-bright">
              {editingMonster ? `Edit Monster: ${editingMonster.name}` : "Tambah Monster Global"}
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Monster &amp; gambar token langsung tersedia di seluruh campaign.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveMonster} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2 space-y-1">
                <label className="text-[11px] text-ink-muted">Nama Monster</label>
                <Input
                  required
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Ukuran</label>
                <Input
                  value={mSize}
                  onChange={(e) => setMSize(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Tipe Makhluk</label>
                <Input
                  value={mType}
                  onChange={(e) => setMType(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">CR</label>
                <Input
                  type="number"
                  step="0.125"
                  value={mCr}
                  onChange={(e) => setMCr(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">XP</label>
                <Input
                  type="number"
                  value={mXp}
                  onChange={(e) => setMXp(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">AC</label>
                <Input
                  type="number"
                  value={mAc}
                  onChange={(e) => setMAc(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">HP</label>
                <Input
                  type="number"
                  value={mHp}
                  onChange={(e) => setMHp(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Hit Dice</label>
                <Input
                  value={mHitDice}
                  onChange={(e) => setMHitDice(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Kecepatan (Speed)</label>
                <Input
                  value={mSpeed}
                  onChange={(e) => setMSpeed(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {(
                [
                  ["STR", mStr, setMStr],
                  ["DEX", mDex, setMDex],
                  ["CON", mCon, setMCon],
                  ["INT", mInt, setMInt],
                  ["WIS", mWis, setMWis],
                  ["CHA", mCha, setMCha],
                ] as const
              ).map(([lbl, val, setter]) => (
                <div key={lbl} className="space-y-0.5 text-center">
                  <label className="text-[10px] text-ink-muted">{lbl}</label>
                  <Input
                    type="number"
                    value={val}
                    onChange={(e) => setter(e.target.value)}
                    className="bg-abyss border-border text-xs text-center px-1"
                  />
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-ink-muted">Gambar Token Monster</label>
                <ImageUploadButton
                  folder="monsters"
                  label="Unggah Token"
                  onUploaded={(url) => setMTokenUrl(url)}
                />
              </div>
              <Input
                value={mTokenUrl}
                onChange={(e) => setMTokenUrl(e.target.value)}
                placeholder="https://... atau /sprites/monsters/..."
                className="bg-abyss border-border text-xs font-mono"
              />
            </div>
            <div className="space-y-1.5 rounded-md border border-gold/30 bg-abyss/60 p-2.5">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gold-bright">
                <Swords className="size-3.5 shrink-0 text-gold" /> Tambah Senjata Monster dari Katalog SRD
              </label>
              <FantasySelect
                size="sm"
                value=""
                onValueChange={(weaponId) => {
                  const picked = SRD_WEAPONS_CATALOG.find(
                    (w) => w.id === weaponId,
                  );
                  if (!picked) return;
                  const act = buildMonsterActionFromSrdWeapon(picked, 4, 2);
                  const line = `${act.name}: ${act.description}`;
                  setMDesc((prev) =>
                    prev.trim() ? `${prev.trim()}\n${line}` : line,
                  );
                  toast.success(`Senjata SRD "${picked.name}" ditambahkan ke deskripsi monster!`);
                }}
                placeholder="Pilih senjata SRD (Longbow 6 sq, Shortsword 1 sq, Scimitar…)"
                options={SRD_WEAPONS_CATALOG.map((w) => ({
                  value: w.id,
                  label: `${w.name} (${w.isRanged ? "Ranged" : "Melee"} · ${w.damageDice} · ${w.rangeSq} sq)`,
                }))}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-ink-muted">Deskripsi</label>
              <Textarea
                rows={3}
                value={mDesc}
                onChange={(e) => setMDesc(e.target.value)}
                className="bg-abyss border-border text-xs"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setMonsterModalOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="bg-gold text-abyss font-bold"
              >
                {isPending ? "Menyimpan…" : "Simpan Monster"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ==================== MODAL 4B: SPELL GLOBAL ==================== */}
      <Dialog open={spellModalOpen} onOpenChange={setSpellModalOpen}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto border-gold/50 bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-gold-bright">
              {editingSpell ? `Edit Spell: ${editingSpell.name}` : "Tambah Spell Global"}
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Perubahan langsung tersedia di Character Creator, Spellbook, dan Battle Map.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSpell} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2 space-y-1">
                <label className="text-[11px] text-ink-muted">Nama Spell</label>
                <Input
                  required
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Level (0 = Cantrip)</label>
                <Input
                  type="number"
                  min={0}
                  max={9}
                  value={sLevel}
                  onChange={(e) => setSLevel(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">School</label>
                <FantasySelect
                  size="sm"
                  value={sSchool}
                  onValueChange={(v) => setSSchool(v as SpellSchool)}
                  options={SPELL_SCHOOLS.map((sc) => ({
                    value: sc,
                    label: sc,
                  }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">
                  <GlossaryTerm term="casting_time">Casting Time</GlossaryTerm>
                </label>
                <FantasySelect
                  size="sm"
                  value={sCastTime}
                  onValueChange={setSCastTime}
                  options={[
                    ...CASTING_TIME_OPTIONS.map((ct) => ({
                      value: ct,
                      label: ct,
                    })),
                    ...(CASTING_TIME_OPTIONS.includes(
                      sCastTime as (typeof CASTING_TIME_OPTIONS)[number],
                    ) || !sCastTime.trim()
                      ? []
                      : [{ value: sCastTime, label: sCastTime }]),
                  ]}
                />
                <p className="text-[10px] text-ink-muted">
                  Ekonomi aksi:{" "}
                  <GlossaryTerm term="action">Action</GlossaryTerm> ·{" "}
                  <GlossaryTerm term="bonus_action">Bonus Action</GlossaryTerm> ·{" "}
                  <GlossaryTerm term="reaction">Reaction</GlossaryTerm>
                </p>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Jarak (Range)</label>
                <Input
                  value={sRange}
                  onChange={(e) => setSRange(e.target.value)}
                  placeholder="60 feet / Touch / Self"
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Komponen</label>
                <Input
                  value={sComponents}
                  onChange={(e) => setSComponents(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-ink-muted">Durasi</label>
                <Input
                  value={sDuration}
                  onChange={(e) => setSDuration(e.target.value)}
                  className="bg-abyss border-border text-xs"
                />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={sConc}
                  onChange={(e) => setSConc(e.target.checked)}
                />
                <GlossaryTerm term="concentration">Concentration</GlossaryTerm>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={sRitual}
                  onChange={(e) => setSRitual(e.target.checked)}
                />
                <GlossaryTerm term="ritual">Ritual</GlossaryTerm>
              </label>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-ink-muted">Kelas (pisahkan koma)</label>
              <Input
                value={sClasses}
                onChange={(e) => setSClasses(e.target.value)}
                placeholder="wizard, sorcerer, cleric"
                className="bg-abyss border-border text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-ink-muted">Deskripsi &amp; Efek</label>
              <Textarea
                required
                rows={4}
                value={sDesc}
                onChange={(e) => setSDesc(e.target.value)}
                className="bg-abyss border-border text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-ink-muted">At Higher Levels (opsional)</label>
              <Textarea
                rows={2}
                value={sHigher}
                onChange={(e) => setSHigher(e.target.value)}
                className="bg-abyss border-border text-xs"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSpellModalOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="bg-gold text-abyss font-bold"
              >
                {isPending ? "Menyimpan…" : "Simpan Spell"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================================================================= */}
      {/* MODAL: BROADCAST PENGUMUMAN UPDATE / MAINTENANCE GLOBAL           */}
      {/* ================================================================= */}
      <Dialog open={announceOpen} onOpenChange={setAnnounceOpen}>
        <DialogContent className="border-amber-400/45 bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-lg text-gold-bright flex items-center gap-2">
              <Megaphone className="size-4 text-amber-300" />
              Pengumuman Update / Maintenance Global
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Kirim banner notifikasi real-time ke seluruh pemain &amp; DM yang sedang membuka Codex Arcana (tanpa memaksa reload).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSendAnnouncement} className="space-y-3">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Template Cepat 1-Klik
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: "Update 1 Menit",
                    icon: AlertTriangle,
                    tone: "warning" as SystemAnnouncementTone,
                    msg: "Codex Arcana akan update dalam 1 menit — simpan aksimu!",
                  },
                  {
                    label: "Maintenance Singkat",
                    icon: Wrench,
                    tone: "warning" as SystemAnnouncementTone,
                    msg: "Maintenance singkat sedang berlangsung — mohon tunggu 1–2 menit sebelum menyimpan perubahan.",
                  },
                  {
                    label: "Update Sudah Live",
                    icon: Sparkles,
                    tone: "update" as SystemAnnouncementTone,
                    msg: "Versi baru Codex Arcana sudah aktif! Klik Muat Ulang untuk menikmati fitur terbaru.",
                  },
                ].map((preset) => {
                  const PresetIcon = preset.icon;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setAnnounceMessage(preset.msg);
                        setAnnounceTone(preset.tone);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-abyss px-2.5 py-1 text-[11px] text-parchment transition-colors hover:border-amber-400/60 hover:text-amber-200"
                    >
                      <PresetIcon className="size-3.5 shrink-0 text-gold" />
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-ink-muted">Gaya Banner</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { value: "warning", label: "Peringatan", icon: AlertTriangle },
                    { value: "update", label: "Update (+Reload)", icon: Sparkles },
                    { value: "info", label: "Info Umum", icon: Megaphone },
                  ] as const
                ).map((opt) => {
                  const OptIcon = opt.icon;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setAnnounceTone(opt.value)}
                      className={cn(
                        "inline-flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-semibold transition-colors",
                        announceTone === opt.value
                          ? "border-gold bg-gold text-abyss"
                          : "border-border bg-abyss text-ink-secondary hover:text-parchment",
                      )}
                    >
                      <OptIcon className="size-3.5 shrink-0" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-ink-muted">
                Pesan Banner ({announceMessage.length}/320)
              </label>
              <Textarea
                required
                maxLength={320}
                rows={3}
                value={announceMessage}
                onChange={(e) => setAnnounceMessage(e.target.value)}
                placeholder="Codex Arcana akan update dalam 1 menit — simpan aksimu!"
                className="bg-abyss border-border text-xs"
              />
            </div>

            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={handleClearAnnouncement}
                className="border-crimson-rpg/50 bg-abyss text-crimson-soft hover:bg-crimson-rpg/20"
              >
                <XCircle className="size-3.5" />
                Tutup Banner Aktif
              </Button>
              <div className="flex items-center gap-2 justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setAnnounceOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isPending || !announceMessage.trim()}
                  className="bg-amber-400 text-abyss font-bold hover:bg-amber-300"
                >
                  {isPending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Megaphone className="size-3.5" />
                  )}
                  Kirim ke Semua User
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================================================================= */}
      {/* MODAL: BULK UPLOAD BANYAK ASET SEKALIGUS (GALERI ASET GLOBAL)     */}
      {/* ================================================================= */}
      <Dialog
        open={bulkAssetModalOpen}
        onOpenChange={(next) => {
          if (!bulkAssetProgress) setBulkAssetModalOpen(next);
        }}
      >
        <DialogContent className="border-emerald-400/45 bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-lg text-gold-bright flex items-center gap-2">
              <FolderUp className="size-4 text-emerald-300" />
              Upload Banyak Aset Sekaligus (Bulk)
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Pilih kategori &amp; tema bioma, lalu pilih banyak gambar sekaligus. Setiap gambar dikompresi otomatis, diberi nama rapi dari nama file, dan langsung muncul di Galeri Aset.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-[11px] text-ink-muted">Kategori Aset</label>
              <FantasySelect
                size="sm"
                value={bulkAssetCategory}
                disabled={bulkAssetProgress !== null}
                onValueChange={(v) =>
                  setBulkAssetCategory(v as GlobalAssetRow["category"])
                }
                options={ASSET_CATEGORIES.map((c) => ({
                  value: c.value,
                  label: c.label,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] text-ink-muted">Tema / Bioma</label>
              <Input
                value={bulkAssetBiome}
                disabled={bulkAssetProgress !== null}
                onChange={(e) => setBulkAssetBiome(e.target.value)}
                placeholder="Dungeon, Hutan, Kota, Tavern…"
                className="bg-abyss border-border text-xs"
              />
              <div className="flex flex-wrap gap-1">
                {BULK_BIOME_PRESETS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    disabled={bulkAssetProgress !== null}
                    onClick={() => setBulkAssetBiome(b)}
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors",
                      bulkAssetBiome === b
                        ? "border-gold bg-gold/20 text-gold-bright font-semibold"
                        : "border-border bg-abyss text-ink-muted hover:text-parchment",
                    )}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>

            {bulkAssetProgress && (
              <div className="rounded-lg border border-gold/40 bg-abyss/90 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-gold-bright">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Loader2 className="size-3.5 animate-spin shrink-0" />
                    Mengunggah {bulkAssetProgress.current}/
                    {bulkAssetProgress.total}:{" "}
                    <strong className="truncate">
                      {bulkAssetProgress.currentName}
                    </strong>
                  </span>
                  <span className="font-mono text-[11px] shrink-0">
                    {Math.round(
                      (bulkAssetProgress.current / bulkAssetProgress.total) * 100,
                    )}
                    %
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-obsidian">
                  <div
                    className="h-full bg-gold transition-all duration-200"
                    style={{
                      width: `${Math.round(
                        (bulkAssetProgress.current / bulkAssetProgress.total) *
                          100,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <input
              ref={bulkAssetInputRef}
              type="file"
              multiple
              accept="image/*"
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => void handleDevBulkAssetFiles(e)}
              className="hidden"
            />

            <DialogFooter>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={bulkAssetProgress !== null}
                onClick={() => setBulkAssetModalOpen(false)}
              >
                Tutup
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={bulkAssetProgress !== null}
                onClick={() => bulkAssetInputRef.current?.click()}
                className="bg-gold text-abyss font-bold hover:bg-gold-bright"
              >
                {bulkAssetProgress ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Mengunggah {bulkAssetProgress.current}/{bulkAssetProgress.total}…
                  </>
                ) : (
                  <>
                    <Upload className="size-3.5" />
                    Pilih Banyak Gambar
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
