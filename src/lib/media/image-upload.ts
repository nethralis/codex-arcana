import type { AssetGalleryTabKey } from "@/game/adventures/asset-catalog";
import type { GlobalAssetRow } from "@/types/database";

export const BULK_BIOME_PRESETS = [
  "Dungeon",
  "Hutan",
  "Kota",
  "Tavern",
  "Gunung & Lava",
  "Pesisir",
  "Kastil",
  "Rawa",
  "Salju",
  "Gua",
  "Umum",
] as const;

/**
 * Turns a raw image filename into a neat human-readable gallery title.
 * Example: "hutan_berkabut-01_topdown.png" -> "Hutan Berkabut 01 Topdown"
 */
export function formatAssetTitleFromFilename(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, "");
  const spaced = withoutExt
    .replace(/[_\-.]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();

  if (!spaced) return "Aset Kustom";

  return spaced
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
    .slice(0, 110);
}

/**
 * Lightweight client-side image resize + WebP/JPEG compression before upload.
 * Keeps uploads fast (< 2s) and NEVER hangs thanks to a hard decode timeout.
 */
export async function compressImageForUpload(
  file: File,
  options?: {
    maxDimension?: number;
    quality?: number;
    timeoutMs?: number;
  },
): Promise<File> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return file;
  }

  // Skip animated GIFs or already-tiny images (<= 160 KB)
  if (file.type === "image/gif" || file.size <= 160 * 1024) {
    return file;
  }

  const maxDimension = options?.maxDimension ?? 1600;
  const quality = options?.quality ?? 0.82;
  const timeoutMs = options?.timeoutMs ?? 8000;

  return new Promise<File>((resolve) => {
    let settled = false;
    const objectUrl = URL.createObjectURL(file);

    const finish = (result: File) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(file), timeoutMs);

    const img = new window.Image();
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width || 1;
        const naturalH = img.naturalHeight || img.height || 1;
        const scale = Math.min(1, maxDimension / Math.max(naturalW, naturalH));
        const targetW = Math.max(1, Math.round(naturalW * scale));
        const targetH = Math.max(1, Math.round(naturalH * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          finish(file);
          return;
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Prefer WebP (preserves alpha for tokens/portraits & shrinks size dramatically)
        const targetMime =
          file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
        const targetExt = targetMime === "image/jpeg" ? "jpg" : "webp";

        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size === 0 || blob.size >= file.size) {
              finish(file);
              return;
            }
            const base = file.name.replace(/\.[^.]+$/, "") || "asset";
            const compressed = new File([blob], `${base}.${targetExt}`, {
              type: targetMime,
              lastModified: Date.now(),
            });
            finish(compressed);
          },
          targetMime,
          quality,
        );
      } catch {
        finish(file);
      }
    };

    img.onerror = () => finish(file);
    img.src = objectUrl;
  });
}

export interface UploadAssetResult {
  url: string;
  bucket: string;
  path: string;
  asset?: GlobalAssetRow;
}

/**
 * Compresses & uploads a single image through `/api/upload-asset` with a strict
 * AbortController timeout so upload buttons can never get stuck spinning.
 */
export async function uploadAssetFileWithTimeout(params: {
  file: File;
  folder: string;
  isWide?: boolean;
  scope?: "campaign" | "dev";
  registerInGallery?: {
    title?: string;
    category: AssetGalleryTabKey;
    biome: string;
    bestEffort?: boolean;
  };
  timeoutMs?: number;
}): Promise<UploadAssetResult> {
  const maxBytes = params.isWide ? 10 * 1024 * 1024 : 8 * 1024 * 1024;
  if (params.file.size > maxBytes) {
    throw new Error(
      `Ukuran gambar maksimal ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    );
  }

  const compressed = await compressImageForUpload(params.file, {
    maxDimension: params.isWide ? 1600 : 768,
    quality: params.isWide ? 0.82 : 0.85,
  });

  const formData = new FormData();
  formData.append("file", compressed);
  formData.append("folder", params.folder);
  formData.append("scope", params.scope ?? "campaign");

  if (params.registerInGallery) {
    formData.append("registerGallery", "1");
    if (params.registerInGallery.bestEffort) {
      formData.append("bestEffortGallery", "1");
    }
    formData.append("category", params.registerInGallery.category);
    formData.append("biome", params.registerInGallery.biome.trim() || "Umum");
    formData.append(
      "title",
      params.registerInGallery.title?.trim() ||
        formatAssetTitleFromFilename(params.file.name),
    );
  }

  const controller = new AbortController();
  const timeoutMs = params.timeoutMs ?? 25_000;
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch("/api/upload-asset", {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });

    const payload = (await res.json().catch(() => null)) as {
      ok?: boolean;
      error?: string;
      url?: string;
      bucket?: string;
      path?: string;
      asset?: GlobalAssetRow;
    } | null;

    if (!res.ok || !payload?.ok || !payload.url) {
      throw new Error(
        payload?.error || `Upload gagal (HTTP ${res.status}). Silakan coba lagi.`,
      );
    }

    return {
      url: payload.url,
      bucket: payload.bucket ?? "campaign-assets",
      path: payload.path ?? "",
      asset: payload.asset,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(
        "Upload melebihi batas waktu (timeout). Periksa koneksi internet lalu coba lagi.",
      );
    }
    throw err instanceof Error
      ? err
      : new Error("Terjadi kesalahan saat mengunggah gambar.");
  } finally {
    window.clearTimeout(timer);
  }
}
