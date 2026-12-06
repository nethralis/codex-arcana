"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Compass,
  FolderUp,
  Gem,
  Grid2x2,
  Image as ImageIcon,
  Loader2,
  Mountain,
  Search,
  Upload,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getCatalogAssetsForTab,
  groupAssetsByBiomeAlphabetical,
  resolveDefaultGalleryTabForKind,
  type AssetBiome,
  type AssetGalleryTabKey,
  type CatalogAssetEntry,
} from "@/game/adventures/asset-catalog";
import type { GlobalAssetRow } from "@/types/database";
import {
  BULK_BIOME_PRESETS,
  formatAssetTitleFromFilename,
  uploadAssetFileWithTimeout,
} from "@/lib/media/image-upload";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type StoryAssetKind =
  | "scene"
  | "map"
  | "battle_map"
  | "portrait"
  | "monster"
  | "item";

interface StoryAssetPickerProps {
  kind: StoryAssetKind;
  value: string;
  onChange: (nextUrl: string) => void;
  userId?: string;
  label?: string;
  compact?: boolean;
}

const PICKER_TABS: Array<{
  key: AssetGalleryTabKey;
  label: string;
  shortDesc: string;
  icon: typeof Grid2x2;
}> = [
  {
    key: "battle_map",
    label: "Battle Map (Top-Down)",
    shortDesc: "Peta tampak atas khusus grid combat agar token jelas terlihat.",
    icon: Grid2x2,
  },
  {
    key: "scene",
    label: "Ilustrasi Lokasi (Scenery)",
    shortDesc: "Suasana lokasi untuk Panduan Cerita & Handout pemain.",
    icon: Mountain,
  },
  {
    key: "world_map",
    label: "Peta Dunia",
    shortDesc: "Peta wilayah & atlas kampanye.",
    icon: Compass,
  },
  {
    key: "token",
    label: "Token",
    shortDesc: "Sprite monster & potret NPC siap pakai.",
    icon: Users,
  },
  {
    key: "item",
    label: "Item & Loot",
    shortDesc: "Ikon senjata, ramuan, & harta karun SRD.",
    icon: Gem,
  },
];

export function StoryAssetPicker({
  kind,
  value,
  onChange,
  label,
  compact = false,
}: StoryAssetPickerProps) {
  const defaultTab = resolveDefaultGalleryTabForKind(kind);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AssetGalleryTabKey>(defaultTab);
  const [biomeFilter, setBiomeFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const [devAssets, setDevAssets] = useState<GlobalAssetRow[]>([]);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const bulkFileRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);

  // Bulk Upload state inside Galeri Aset
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkCategory, setBulkCategory] =
    useState<AssetGalleryTabKey>(defaultTab);
  const [bulkBiome, setBulkBiome] = useState<string>("Dungeon");
  const [bulkProgress, setBulkProgress] = useState<{
    current: number;
    total: number;
    currentName: string;
  } | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!galleryOpen) return;
    let cancelled = false;
    fetch("/api/global-catalog", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload: { assets?: GlobalAssetRow[] } | null) => {
        if (!cancelled && Array.isArray(payload?.assets)) {
          setDevAssets(payload.assets);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [galleryOpen]);

  const isWideUpload =
    kind === "scene" || kind === "map" || kind === "battle_map";

  const visibleTabs = useMemo(() => {
    if (kind === "item") return PICKER_TABS;
    return PICKER_TABS.filter((t) => t.key !== "item");
  }, [kind]);

  const tabAssets = useMemo(() => {
    const builtin = getCatalogAssetsForTab(activeTab);
    const dynamic: CatalogAssetEntry[] = devAssets
      .filter((a) => a.category === activeTab)
      .map((a) => ({
        label: a.title,
        url: a.image_url,
        category: activeTab,
        biome: (a.biome || "Dungeon") as AssetBiome,
        isPixel: a.category === "token" || a.category === "item",
      }));

    // Once DB catalog is populated (>= 10 assets total), treat DB as authoritative so
    // Dev Studio renames, category moves, replacements, & deletions reflect with zero duplicates!
    if (devAssets.length >= 10) {
      return dynamic;
    }

    if (dynamic.length === 0) return builtin;

    const seenUrls = new Set(
      dynamic.map((d) => d.url.replace(/[?&]v=\d+/g, "").toLowerCase()),
    );
    const nonDupBuiltin = builtin.filter(
      (b) => !seenUrls.has(b.url.replace(/[?&]v=\d+/g, "").toLowerCase()),
    );
    return [...dynamic, ...nonDupBuiltin];
  }, [activeTab, devAssets]);

  const availableBiomes = useMemo(() => {
    const set = new Set(tabAssets.map((a) => a.biome));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [tabAssets]);

  const groupedAssets = useMemo(
    () =>
      groupAssetsByBiomeAlphabetical(tabAssets, {
        biomeFilter,
        searchQuery,
      }),
    [tabAssets, biomeFilter, searchQuery],
  );

  const activeTabMeta =
    PICKER_TABS.find((t) => t.key === activeTab) ?? PICKER_TABS[0]!;
  const isWidePreview =
    activeTab === "battle_map" ||
    activeTab === "scene" ||
    activeTab === "world_map";

  function handleOpenGallery() {
    const resolved = resolveDefaultGalleryTabForKind(kind);
    setActiveTab(resolved);
    setBulkCategory(resolved);
    setBiomeFilter("ALL");
    setSearchQuery("");
    setBulkOpen(false);
    setGalleryOpen(true);
  }

  function getTabAssetCount(tabKey: AssetGalleryTabKey): number {
    const dynamicCount = devAssets.filter((a) => a.category === tabKey).length;
    if (devAssets.length >= 10) return dynamicCount;
    if (dynamicCount === 0) return getCatalogAssetsForTab(tabKey).length;
    const builtin = getCatalogAssetsForTab(tabKey);
    const seen = new Set(
      devAssets
        .filter((a) => a.category === tabKey)
        .map((a) => a.image_url.replace(/[?&]v=\d+/g, "").toLowerCase()),
    );
    const nonDupBuiltin = builtin.filter(
      (b) => !seen.has(b.url.replace(/[?&]v=\d+/g, "").toLowerCase()),
    );
    return dynamicCount + nonDupBuiltin.length;
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    e.stopPropagation();
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    try {
      const targetGalleryCategory = resolveDefaultGalleryTabForKind(kind);
      const result = await uploadAssetFileWithTimeout({
        file,
        folder: kind,
        isWide: isWideUpload,
        scope: "campaign",
        registerInGallery: {
          title: formatAssetTitleFromFilename(file.name),
          category: targetGalleryCategory,
          biome: "Umum",
          bestEffort: true,
        },
        timeoutMs: 25_000,
      });

      if (mountedRef.current) {
        onChange(result.url);
        if (result.asset) {
          setDevAssets((prev) => [result.asset!, ...prev]);
        }
        toast.success(
          result.asset
            ? "Gambar berhasil diunggah & otomatis tersimpan di Galeri Aset!"
            : "Gambar berhasil diunggah!",
        );
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal mengunggah gambar. Silakan coba lagi.",
      );
    } finally {
      if (mountedRef.current) {
        setUploading(false);
      }
    }
  }

  async function handleBulkFilesSelected(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    e.stopPropagation();
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    const targetCategory = bulkCategory;
    const targetBiome = bulkBiome.trim() || "Umum";
    const wideBulk =
      targetCategory === "battle_map" ||
      targetCategory === "scene" ||
      targetCategory === "world_map";

    let succeeded = 0;
    let failed = 0;
    let firstError = "";
    const uploadedRows: GlobalAssetRow[] = [];

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]!;
        const cleanTitle = formatAssetTitleFromFilename(file.name);
        if (mountedRef.current) {
          setBulkProgress({
            current: i + 1,
            total: files.length,
            currentName: cleanTitle,
          });
        }

        try {
          const result = await uploadAssetFileWithTimeout({
            file,
            folder: targetCategory,
            isWide: wideBulk,
            scope: "campaign",
            registerInGallery: {
              title: cleanTitle,
              category: targetCategory,
              biome: targetBiome,
            },
            timeoutMs: 25_000,
          });
          succeeded += 1;
          if (result.asset) {
            uploadedRows.push(result.asset);
            if (mountedRef.current) {
              setDevAssets((prev) => [result.asset!, ...prev]);
            }
          }
        } catch (err) {
          failed += 1;
          if (!firstError) {
            firstError =
              err instanceof Error ? err.message : "Gagal mengunggah file.";
          }
        }
      }

      if (mountedRef.current && uploadedRows.length > 0) {
        setActiveTab(targetCategory);
        setBiomeFilter("ALL");
      }

      if (succeeded > 0 && failed === 0) {
        toast.success(
          `${succeeded} aset berhasil diunggah & langsung tersedia di Galeri Aset!`,
        );
        if (mountedRef.current) setBulkOpen(false);
      } else if (succeeded > 0 && failed > 0) {
        toast.warning(
          `${succeeded} aset berhasil, ${failed} gagal (${firstError}).`,
        );
      } else {
        toast.error(firstError || "Semua unggahan bulk gagal. Silakan coba lagi.");
      }
    } finally {
      if (mountedRef.current) {
        setBulkProgress(null);
      }
    }
  }

  return (
    <div className="space-y-1.5">
      {label && (
        <p className="text-[11px] font-medium text-ink-secondary">{label}</p>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={uploading}
          onClick={(e) => {
            e.stopPropagation();
            fileRef.current?.click();
          }}
          className="border-gold/45 bg-abyss text-gold-bright hover:bg-gold/15"
        >
          {uploading ? (
            <Loader2 className="size-3 animate-spin" />
          ) : (
            <Upload className="size-3" />
          )}
          Upload PNG/JPG
        </Button>

        <Button
          type="button"
          size="xs"
          variant="outline"
          onClick={handleOpenGallery}
          className="border-border bg-abyss text-parchment hover:border-gold/40"
        >
          <ImageIcon className="size-3 text-gold" />
          Pilih Galeri
        </Button>

        {!compact && (
          <Input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/battle-maps/... atau URL gambar"
            className="h-7 flex-1 min-w-[160px] bg-abyss border-border text-xs"
          />
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => void handleFileUpload(e)}
          className="hidden"
        />
      </div>

      <Dialog open={galleryOpen} onOpenChange={setGalleryOpen}>
        <DialogContent className="!flex !flex-col !overflow-hidden w-[95vw] max-w-3xl h-[84dvh] max-h-[680px] border-gold/45 bg-obsidian !p-0 !gap-0 text-parchment">
          <DialogHeader className="shrink-0 border-b border-border bg-gradient-to-r from-[#231b0e] via-obsidian to-[#131822] px-4 py-3 text-left space-y-2.5 pr-10">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <DialogTitle className="font-display text-base sm:text-lg text-gold-bright flex items-center gap-2">
                  <ImageIcon className="size-4 text-gold" />
                  Galeri Aset Codex Arcana
                </DialogTitle>
                <DialogDescription className="text-[11px] text-ink-secondary">
                  {activeTabMeta.shortDesc} Diurutkan rapi berdasarkan Tema/Bioma + A–Z.
                </DialogDescription>
              </div>
              <Button
                type="button"
                size="xs"
                variant={bulkOpen ? "default" : "outline"}
                disabled={bulkProgress !== null}
                onClick={() => {
                  setBulkCategory(activeTab);
                  setBulkOpen((prev) => !prev);
                }}
                className={cn(
                  "shrink-0 font-semibold",
                  bulkOpen
                    ? "bg-gold text-abyss hover:bg-gold-bright"
                    : "border-gold/50 bg-abyss text-gold-bright hover:bg-gold/15",
                )}
              >
                <FolderUp className="size-3.5" />
                📤 Upload Banyak Aset (Bulk)
              </Button>
            </div>

            {/* Bulk Upload Inline Panel inside Galeri Aset */}
            {bulkOpen && (
              <div className="rounded-lg border border-gold/45 bg-abyss/95 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-gold-bright">
                    Upload Banyak Aset Sekaligus ke Galeri Aset
                  </p>
                  {!bulkProgress && (
                    <button
                      type="button"
                      onClick={() => setBulkOpen(false)}
                      className="text-ink-muted hover:text-parchment"
                      aria-label="Tutup panel bulk upload"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label className="text-[10px] text-ink-muted">Kategori</label>
                    <FantasySelect
                      size="sm"
                      value={bulkCategory}
                      disabled={bulkProgress !== null}
                      onValueChange={(v) =>
                        setBulkCategory(v as AssetGalleryTabKey)
                      }
                      options={PICKER_TABS.map((t) => ({
                        value: t.key,
                        label: t.label,
                      }))}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-ink-muted">
                      Tema / Bioma
                    </label>
                    <Input
                      value={bulkBiome}
                      disabled={bulkProgress !== null}
                      onChange={(e) => setBulkBiome(e.target.value)}
                      list="story-bulk-biome-presets"
                      placeholder="Dungeon, Hutan, Kota…"
                      className="h-8 bg-obsidian border-border text-[11px]"
                    />
                    <datalist id="story-bulk-biome-presets">
                      {BULK_BIOME_PRESETS.map((b) => (
                        <option key={b} value={b} />
                      ))}
                    </datalist>
                  </div>

                  <div className="flex items-end">
                    <Button
                      type="button"
                      size="sm"
                      disabled={bulkProgress !== null}
                      onClick={(e) => {
                        e.stopPropagation();
                        bulkFileRef.current?.click();
                      }}
                      className="h-8 w-full bg-gold text-abyss font-bold hover:bg-gold-bright text-[11px]"
                    >
                      {bulkProgress ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          Mengunggah {bulkProgress.current}/{bulkProgress.total}…
                        </>
                      ) : (
                        <>
                          <Upload className="size-3.5" />
                          Pilih Banyak Gambar
                        </>
                      )}
                    </Button>
                    <input
                      ref={bulkFileRef}
                      type="file"
                      multiple
                      accept="image/*"
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => void handleBulkFilesSelected(e)}
                      className="hidden"
                    />
                  </div>
                </div>

                {bulkProgress ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10.5px] text-gold-bright">
                      <span className="truncate">
                        Mengunggah {bulkProgress.current}/{bulkProgress.total}:{" "}
                        <strong>{bulkProgress.currentName}</strong>
                      </span>
                      <span className="font-mono">
                        {Math.round(
                          (bulkProgress.current / bulkProgress.total) * 100,
                        )}
                        %
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-obsidian">
                      <div
                        className="h-full bg-gold transition-all duration-200"
                        style={{
                          width: `${Math.round(
                            (bulkProgress.current / bulkProgress.total) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-[10px] text-ink-muted">
                    Nama aset dibuat otomatis dari nama file, dikompresi ringan agar cepat, dan langsung muncul di Galeri Aset untuk 1-klik pilih.
                  </p>
                )}
              </div>
            )}

            {/* Category Tabs: Battle Map (Top-Down) | Ilustrasi Lokasi (Scenery) | Peta Dunia | Token */}
            <div className="flex flex-wrap items-center gap-1.5">
              {visibleTabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.key;
                const count = getTabAssetCount(t.key);
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setActiveTab(t.key);
                      setBiomeFilter("ALL");
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      active
                        ? "border-gold bg-gold text-abyss font-bold"
                        : "border-border bg-abyss/90 text-ink-secondary hover:border-gold/45 hover:text-parchment",
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span>{t.label}</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0 font-mono text-[9.5px]",
                        active
                          ? "bg-abyss/20 text-abyss"
                          : "bg-obsidian text-ink-muted",
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search + Biome/Tema Quick Filter Pills */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-ink-muted" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama peta, bioma, atau token…"
                  className="h-8 bg-abyss border-border pl-8 text-xs"
                />
              </div>
              {availableBiomes.length > 1 && (
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setBiomeFilter("ALL")}
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors",
                      biomeFilter === "ALL"
                        ? "border-gold bg-gold/20 text-gold-bright font-semibold"
                        : "border-border bg-abyss text-ink-muted hover:text-parchment",
                    )}
                  >
                    Semua
                  </button>
                  {availableBiomes.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBiomeFilter(b)}
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors",
                        biomeFilter === b
                          ? "border-gold bg-gold/20 text-gold-bright font-semibold"
                          : "border-border bg-abyss text-ink-muted hover:text-parchment",
                      )}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </DialogHeader>

          {/* Scrollable Biome-Grouped A–Z Asset Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-3.5 sm:p-4 space-y-4">
            {groupedAssets.length === 0 ? (
              <p className="py-10 text-center text-xs text-ink-muted">
                Tidak ada aset yang cocok dengan filter pencarian.
              </p>
            ) : (
              groupedAssets.map((group) => (
                <div key={group.biome} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gold-bright">
                      {group.biome}
                    </span>
                    <span className="font-mono text-[10px] text-ink-muted">
                      {group.items.length} aset · A–Z
                    </span>
                  </div>

                  <div
                    className={cn(
                      "grid gap-2.5",
                      isWidePreview
                        ? "grid-cols-2 sm:grid-cols-3"
                        : "grid-cols-3 sm:grid-cols-4 md:grid-cols-5",
                    )}
                  >
                    {group.items.map((asset) => {
                      const selected = value === asset.url;
                      const isPixel = Boolean(asset.isPixel);
                      return (
                        <button
                          key={asset.url}
                          type="button"
                          onClick={() => {
                            onChange(asset.url);
                            setGalleryOpen(false);
                          }}
                          className={cn(
                            "group overflow-hidden rounded-md border text-left transition-all",
                            selected
                              ? "border-gold ring-2 ring-gold/45 bg-gold/10"
                              : "border-border bg-abyss hover:border-gold/55",
                          )}
                        >
                          <div
                            className={cn(
                              "relative w-full overflow-hidden bg-abyss flex items-center justify-center",
                              isWidePreview ? "aspect-[16/9]" : "aspect-square",
                              isPixel && "p-2",
                            )}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={asset.url}
                              alt={asset.label}
                              className={cn(
                                "size-full transition-transform duration-200 group-hover:scale-105",
                                isPixel
                                  ? "object-contain [image-rendering:pixelated]"
                                  : "object-cover",
                              )}
                            />
                            {asset.category === "battle_map" && (
                              <Badge className="absolute top-1 left-1 bg-abyss/85 border border-gold/50 text-gold-bright text-[8.5px] px-1 py-0">
                                Top-Down
                              </Badge>
                            )}
                          </div>
                          <p className="truncate px-2 py-1.5 text-[10.5px] font-medium text-parchment">
                            {asset.label}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
