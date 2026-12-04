"use client";

import { useRef, useState } from "react";
import { Image as ImageIcon, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { BUILTIN_ASSETS } from "@/game/adventures/custom-story";
import { MONSTER_SPRITE_GALLERY } from "@/components/monsters/monster-sprites";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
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

export function StoryAssetPicker({
  kind,
  value,
  onChange,
  userId,
  label,
  compact = false,
}: StoryAssetPickerProps) {
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const galleryList =
    kind === "scene"
      ? BUILTIN_ASSETS.scenes
      : kind === "map"
        ? BUILTIN_ASSETS.maps
        : kind === "battle_map"
          ? [...BUILTIN_ASSETS.scenes, ...BUILTIN_ASSETS.maps]
          : kind === "monster"
            ? MONSTER_SPRITE_GALLERY
            : kind === "portrait"
              ? BUILTIN_ASSETS.portraits
              : BUILTIN_ASSETS.items;

  const isWideAsset =
    kind === "scene" || kind === "map" || kind === "battle_map";

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const maxBytes = isWideAsset ? 8 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(`Ukuran gambar maksimal ${Math.round(maxBytes / (1024 * 1024))} MB.`);
      return;
    }

    setUploading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const ownerPrefix = userId || user?.id;

      if (ownerPrefix) {
        const bucket = isWideAsset ? "world-maps" : "portraits";
        const ext = file.name.split(".").pop()?.toLowerCase() || "png";
        const filePath = `${ownerPrefix}/story-${kind}-${Date.now()}.${ext}`;

        const { error } = await supabase.storage
          .from(bucket)
          .upload(filePath, file, { upsert: true });

        if (!error) {
          const { data: pub } = supabase.storage
            .from(bucket)
            .getPublicUrl(filePath);
          onChange(pub.publicUrl);
          toast.success("Gambar berhasil diunggah!");
          return;
        }
      }

      // Safe fallback: read small image as data URL so DM never gets blocked
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          onChange(reader.result);
          toast.success("Gambar lokal diterapkan (fallback aman).");
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setUploading(false);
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
          onClick={() => fileRef.current?.click()}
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
          onClick={() => setGalleryOpen(true)}
          className="border-border bg-abyss text-parchment hover:border-gold/40"
        >
          <ImageIcon className="size-3 text-gold" />
          Pilih Galeri
        </Button>

        {!compact && (
          <Input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/scenes/... atau URL gambar"
            className="h-7 flex-1 min-w-[160px] bg-abyss border-border text-xs"
          />
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => void handleFileUpload(e)}
          className="hidden"
        />
      </div>

      <Dialog open={galleryOpen} onOpenChange={setGalleryOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-lg text-gold-bright">
              Pilih dari Galeri Aset Codex Arcana
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Klik salah satu ilustrasi bawaan untuk langsung menerapkannya, atau tutup dan unggah file sendiri.
            </DialogDescription>
          </DialogHeader>

          <div
            className={cn(
              "grid gap-2.5",
              isWideAsset
                ? "grid-cols-2 sm:grid-cols-3"
                : "grid-cols-3 sm:grid-cols-4",
            )}
          >
            {galleryList.map((asset) => {
              const selected = value === asset.url;
              const isPixel = asset.url.startsWith("/sprites/");
              return (
                <button
                  key={asset.url}
                  type="button"
                  onClick={() => {
                    onChange(asset.url);
                    setGalleryOpen(false);
                  }}
                  className={cn(
                    "overflow-hidden rounded-md border text-left transition-all",
                    selected
                      ? "border-gold ring-2 ring-gold/40 bg-gold/10"
                      : "border-border bg-abyss hover:border-gold/50",
                  )}
                >
                  <div
                    className={cn(
                      "w-full overflow-hidden bg-abyss flex items-center justify-center",
                      isWideAsset ? "aspect-[16/9]" : "aspect-square",
                      isPixel && "p-2",
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={asset.url}
                      alt={asset.label}
                      className={cn(
                        "size-full",
                        isPixel
                          ? "object-contain [image-rendering:pixelated]"
                          : "object-cover",
                      )}
                    />
                  </div>
                  <p className="truncate px-2 py-1.5 text-[10.5px] font-medium text-parchment">
                    {asset.label}
                  </p>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
