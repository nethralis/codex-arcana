import { NextResponse } from "next/server";
import { checkServerDevAdmin } from "@/lib/auth/dev-admin";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import type { GlobalAssetRow } from "@/types/database";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
]);

const VALID_GALLERY_CATEGORIES = new Set<GlobalAssetRow["category"]>([
  "battle_map",
  "scene",
  "world_map",
  "token",
  "item",
]);

function slugifySegment(raw: string): string {
  return (
    raw
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || `asset-${Date.now()}`
  );
}

function appendCacheBuster(url: string): string {
  const clean = url.replace(/[?&]v=\d+/g, "").replace(/\?$/, "");
  const sep = clean.includes("?") ? "&" : "?";
  return `${clean}${sep}v=${Date.now()}`;
}

/**
 * Reliable authenticated image upload endpoint for both DM StoryAssetPicker
 * and Dev Studio Bulk Upload. Uses consistent public buckets (`campaign-assets`
 * / `dev-assets` with automatic bucket ensure & safe fallbacks) so uploads never
 * fail on missing client Storage RLS or hang indefinitely.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Silakan masuk terlebih dahulu sebelum mengunggah gambar." },
        { status: 401 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const scope = String(formData.get("scope") ?? "campaign");
    const folder = String(formData.get("folder") ?? "general")
      .replace(/[^a-z0-9_-]/gi, "")
      .toLowerCase() || "general";
    const registerGallery = String(formData.get("registerGallery") ?? "") === "1";
    const bestEffortGallery =
      String(formData.get("bestEffortGallery") ?? "") === "1";

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { ok: false, error: "File gambar tidak ditemukan atau kosong." },
        { status: 400 },
      );
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: "Ukuran file maksimal 10 MB." },
        { status: 413 },
      );
    }

    if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { ok: false, error: "Format gambar harus PNG, JPG, WEBP, GIF, atau AVIF." },
        { status: 400 },
      );
    }

    const devCheck = await checkServerDevAdmin();
    const userIsDev = devCheck.isDev;
    if (scope === "dev" && !userIsDev) {
      return NextResponse.json(
        { ok: false, error: "Akses ditolak. Hanya akun Dev yang dapat mengunggah aset Dev Studio." },
        { status: 403 },
      );
    }

    const admin = createAdminSupabaseClient();

    // If registering into Galeri Aset (bulk or DM single upload), ensure caller is a Dev or Campaign DM
    let canWriteGallery = userIsDev;
    if (registerGallery && !userIsDev) {
      const [ownedCampaignsRes, dmMemberRes] = await Promise.all([
        admin
          .from("campaigns")
          .select("id")
          .eq("owner_id", user.id)
          .limit(1),
        admin
          .from("campaign_members")
          .select("id")
          .eq("user_id", user.id)
          .eq("role", "dm")
          .limit(1),
      ]);
      const isDm =
        (ownedCampaignsRes.data?.length ?? 0) > 0 ||
        (dmMemberRes.data?.length ?? 0) > 0;
      canWriteGallery = isDm;
      if (!isDm && !bestEffortGallery) {
        return NextResponse.json(
          { ok: false, error: "Hanya DM atau Dev yang dapat menambahkan aset ke Galeri Aset." },
          { status: 403 },
        );
      }
    }

    const rawExt = (file.name.split(".").pop() || "webp")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    const ext =
      rawExt === "jpg" ||
      rawExt === "jpeg" ||
      rawExt === "webp" ||
      rawExt === "png" ||
      rawExt === "gif" ||
      rawExt === "avif"
        ? rawExt
        : "webp";

    const contentType =
      file.type && ALLOWED_MIME_TYPES.has(file.type)
        ? file.type
        : ext === "jpg" || ext === "jpeg"
          ? "image/jpeg"
          : ext === "png"
            ? "image/png"
            : ext === "gif"
              ? "image/gif"
              : ext === "avif"
                ? "image/avif"
                : "image/webp";

    const baseName = slugifySegment(file.name.replace(/\.[^.]+$/, ""));
    const prefix = scope === "dev" ? "dev-studio" : user.id;
    const storagePath = `${prefix}/${folder}/${Date.now()}-${baseName}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    // Consistent public Storage buckets (`campaign-assets` / `dev-assets`), auto-created if missing
    const candidateBuckets =
      scope === "dev"
        ? (["dev-assets", "campaign-assets", "world-maps", "portraits"] as const)
        : (["campaign-assets", "dev-assets", "world-maps", "portraits"] as const);

    let uploadedUrl: string | null = null;
    let usedBucket: string = candidateBuckets[0];
    let lastError = "Gagal mengunggah gambar ke Supabase Storage.";

    for (const bucket of candidateBuckets) {
      if (bucket === "campaign-assets" || bucket === "dev-assets") {
        await admin.storage
          .createBucket(bucket, { public: true })
          .catch(() => null);
      }

      const { error } = await admin.storage
        .from(bucket)
        .upload(storagePath, buffer, {
          contentType,
          upsert: true,
          cacheControl: "3600",
        });

      if (!error) {
        const { data: pub } = admin.storage.from(bucket).getPublicUrl(storagePath);
        uploadedUrl = appendCacheBuster(pub.publicUrl);
        usedBucket = bucket;
        break;
      }

      lastError = error.message;
    }

    if (!uploadedUrl) {
      return NextResponse.json(
        { ok: false, error: `Gagal mengunggah ke Storage: ${lastError}` },
        { status: 502 },
      );
    }

    let createdAsset: GlobalAssetRow | undefined;
    if (registerGallery && canWriteGallery) {
      const rawCategory = String(formData.get("category") ?? "scene") as GlobalAssetRow["category"];
      const category: GlobalAssetRow["category"] = VALID_GALLERY_CATEGORIES.has(
        rawCategory,
      )
        ? rawCategory
        : "scene";
      const biome =
        String(formData.get("biome") ?? "Umum").trim().slice(0, 60) || "Umum";
      const title =
        String(formData.get("title") ?? "").trim().slice(0, 120) ||
        baseName.replace(/-/g, " ");

      const { data: assetRow, error: assetErr } = await admin
        .from("global_assets")
        .insert({
          title,
          category,
          biome,
          image_url: uploadedUrl,
          tags: [biome.toLowerCase(), category],
          created_by: user.id,
        })
        .select("*")
        .single();

      if (assetErr && !bestEffortGallery) {
        return NextResponse.json(
          {
            ok: false,
            error: `Gambar terunggah tetapi gagal masuk Galeri Aset: ${assetErr.message}`,
          },
          { status: 500 },
        );
      }

      if (assetRow) {
        createdAsset = assetRow;
      }
    }

    return NextResponse.json(
      {
        ok: true,
        url: uploadedUrl,
        bucket: usedBucket,
        path: storagePath,
        ...(createdAsset ? { asset: createdAsset } : {}),
      },
      { status: 200 },
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan server saat mengunggah gambar.",
      },
      { status: 500 },
    );
  }
}
