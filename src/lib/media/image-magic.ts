export interface DetectedSafeImage {
  ext: "png" | "jpg" | "webp" | "gif" | "avif";
  contentType:
    | "image/png"
    | "image/jpeg"
    | "image/webp"
    | "image/gif"
    | "image/avif";
}

/**
 * Verifies raw file bytes against safe raster image magic signatures (PNG, JPEG, WEBP, GIF, AVIF).
 * Rejects empty/forged MIME types, SVG/HTML/XML scripts, and arbitrary binary uploads.
 */
export function detectSafeImageMagicBytes(
  bytes: Uint8Array,
): DetectedSafeImage | null {
  if (!bytes || bytes.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: "png", contentType: "image/png" };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", contentType: "image/jpeg" };
  }

  // GIF: "GIF87a" or "GIF89a"
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { ext: "gif", contentType: "image/gif" };
  }

  // WEBP: "RIFF" + 4 bytes + "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: "webp", contentType: "image/webp" };
  }

  // AVIF: ISO BMFF box "ftyp" at offset 4, followed by "avif" or "avis" (major or compatible brand)
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const headerSlice = bytes.subarray(8, Math.min(bytes.length, 64));
    const headerAscii = String.fromCharCode(...headerSlice);
    if (headerAscii.includes("avif") || headerAscii.includes("avis")) {
      return { ext: "avif", contentType: "image/avif" };
    }
  }

  return null;
}
