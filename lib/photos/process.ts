import "server-only";
import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_EDGE = 1600;
const MIN_EDGE = 320;

export type ProcessedPhoto =
  | { ok: true; webp: Buffer; width: number; height: number }
  | { ok: false; reason: "unreadable" | "too_small" | "too_large" };

/**
 * Re-encodes an upload as WebP: turned upright, at most 1600 px on its long
 * side, with all metadata removed (no GPS location, no camera details).
 */
export async function processPhoto(input: Buffer): Promise<ProcessedPhoto> {
  if (input.byteLength > MAX_UPLOAD_BYTES) return { ok: false, reason: "too_large" };
  try {
    const image = sharp(input, { limitInputPixels: 50_000_000, failOn: "error" }).rotate();
    const meta = await image.metadata();
    const width = meta.autoOrient?.width ?? meta.width;
    const height = meta.autoOrient?.height ?? meta.height;
    if (!width || !height) return { ok: false, reason: "unreadable" };
    if (Math.min(width, height) < MIN_EDGE) return { ok: false, reason: "too_small" };

    const { data, info } = await image
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    return { ok: true, webp: data, width: info.width, height: info.height };
  } catch {
    return { ok: false, reason: "unreadable" };
  }
}
