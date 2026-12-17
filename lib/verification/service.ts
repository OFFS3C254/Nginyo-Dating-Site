import "server-only";
import sharp from "sharp";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

import { getVerifier } from "./index";
import type { VerificationResult } from "./types";

type Admin = ReturnType<typeof createSupabaseAdminClient>;

/** Saves a result from the provider. Safe to call more than once. */
export async function recordResult(
  admin: Admin,
  provider: string,
  jobId: string,
  result: VerificationResult,
) {
  const { error } = await admin.rpc("record_verification_result", {
    p_provider: provider,
    p_job_id: jobId,
    p_status: result.status,
    p_reason: result.reason ?? null!,
  });
  if (error) throw new Error(`Recording a verification result failed (${error.code})`);
}

/**
 * Asks the provider about a member's check that is still waiting and saves
 * the answer. Returns the status now stored.
 */
export async function refreshPendingCheck(userId: string) {
  const admin = createSupabaseAdminClient();
  const { data: row } = await admin
    .from("verifications")
    .select("provider, job_id, status")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!row || row.status !== "submitted") return row?.status ?? null;

  const verifier = getVerifier();
  if (!verifier || verifier.name !== row.provider) return row.status;
  const result = await verifier.fetchResult(row.job_id);
  if (!result) return row.status;
  await recordResult(admin, row.provider, row.job_id, result);
  return result.status;
}

/** The member's comparison photo: their first approved photo, as JPEG. */
export async function comparisonPhoto(
  admin: Admin,
  userId: string,
): Promise<{ id: string; jpeg: Buffer } | null> {
  const { data: photo } = await admin
    .from("photos")
    .select("id, storage_path")
    .eq("user_id", userId)
    .eq("status", "approved")
    .order("position")
    .limit(1)
    .maybeSingle();
  if (!photo) return null;
  const { data: file, error } = await admin.storage.from("photos").download(photo.storage_path);
  if (error || !file) throw new Error("Could not read the comparison photo");
  const jpeg = await sharp(Buffer.from(await file.arrayBuffer()))
    .jpeg({ quality: 90 })
    .toBuffer();
  return { id: photo.id, jpeg };
}

const MAX_SELFIE_BYTES = 3 * 1024 * 1024;
const MAX_FRAME_BYTES = 1024 * 1024;

/**
 * Turns base64 images from the browser into clean JPEGs (no metadata).
 * Returns null if anything isn't a readable image.
 */
export async function selfieImages(
  selfieBase64: string,
  framesBase64: string[],
): Promise<{ selfie: Buffer; liveness: Buffer[] } | null> {
  const decode = (value: string, max: number) => {
    const data = Buffer.from(value.replace(/^data:image\/\w+;base64,/, ""), "base64");
    return data.length > 0 && data.length <= max ? data : null;
  };
  const toJpeg = (data: Buffer) =>
    sharp(data, { limitInputPixels: 4096 * 4096 })
      .rotate()
      .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 90 })
      .toBuffer();

  const selfie = decode(selfieBase64, MAX_SELFIE_BYTES);
  if (!selfie || framesBase64.length > 8) return null;
  const frames = framesBase64.map((f) => decode(f, MAX_FRAME_BYTES));
  if (frames.some((f) => f === null)) return null;
  try {
    return {
      selfie: await toJpeg(selfie),
      liveness: await Promise.all((frames as Buffer[]).map(toJpeg)),
    };
  } catch {
    return null;
  }
}
