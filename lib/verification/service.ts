import "server-only";
import sharp from "sharp";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireEnv } from "@/lib/server-env";
import { poseFor, type Pose } from "./pose";

type Admin = ReturnType<typeof createSupabaseAdminClient>;

/** The two images of one check: the face, then the face with the pose. */
export const selfiePaths = (userId: string, jobId: string) =>
  [`${userId}/${jobId}/face.jpg`, `${userId}/${jobId}/pose.jpg`] as const;

export async function nextPose(admin: Admin, userId: string): Promise<Pose> {
  const { count, error } = await admin
    .from("verifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (error) throw new Error(`Counting selfie checks failed (${error.code})`);
  return poseFor(userId, count ?? 0, requireEnv("HASH_SECRET"));
}

/** The member's main approved photo, which staff compare the selfie with. */
export async function mainPhotoId(admin: Admin, userId: string): Promise<string | null> {
  const { data, error } = await admin
    .from("photos")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "approved")
    .order("position")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Finding the main photo failed (${error.code})`);
  return data?.id ?? null;
}

const MAX_BYTES = 3 * 1024 * 1024;

/**
 * Turns an image from the browser into a clean JPEG (no metadata), or null if
 * it isn't a readable image.
 */
export async function selfieImage(value: FormDataEntryValue | null): Promise<Buffer | null> {
  if (typeof value !== "string") return null;
  const data = Buffer.from(value.replace(/^data:image\/\w+;base64,/, ""), "base64");
  if (data.length === 0 || data.length > MAX_BYTES) return null;
  try {
    return await sharp(data, { limitInputPixels: 4096 * 4096 })
      .rotate()
      .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch {
    return null;
  }
}

/** Saves the images, then the check. Leaves no images behind if either fails. */
export async function startCheck(
  admin: Admin,
  check: { userId: string; photoId: string; pose: Pose; consent: string; images: Buffer[] },
): Promise<{ error: string | null }> {
  const jobId = crypto.randomUUID();
  const paths = selfiePaths(check.userId, jobId);
  const bucket = admin.storage.from("selfies");
  const saved = await Promise.all(
    paths.map((path, i) => bucket.upload(path, check.images[i], { contentType: "image/jpeg" })),
  );
  let error = saved.some((s) => s.error) ? "storage" : null;
  if (!error) {
    const started = await admin.rpc("start_staff_check", {
      p_user_id: check.userId,
      p_job_id: jobId,
      p_photo_id: check.photoId,
      p_pose: check.pose,
      p_consent_version: check.consent,
    });
    error = started.error?.code ?? null;
  }
  if (error) await bucket.remove([...paths]);
  return { error };
}

/**
 * Deletes the images of every check that is decided or no longer needed.
 * Runs right after each decision, and hourly in case that failed.
 */
export async function deleteDecidedSelfies(): Promise<{ deleted: number; failed: number }> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("selfies_to_delete", { p_limit: 100 });
  if (error) throw new Error(`Listing selfies to delete failed (${error.code})`);
  let failed = 0;
  for (const check of data) {
    const removed = await admin.storage
      .from("selfies")
      .remove([...selfiePaths(check.user_id, check.job_id)]);
    const marked = removed.error
      ? null
      : await admin
          .from("verifications")
          .update({ images_deleted_at: new Date().toISOString() })
          .eq("id", check.id);
    if (removed.error || marked?.error) {
      failed++;
      console.error("Deleting a selfie failed:", removed.error?.message ?? marked?.error?.code);
    }
  }
  return { deleted: data.length - failed, failed };
}

/** Every selfie of one member, before their account is erased. */
export async function deleteAllSelfies(admin: Admin, userId: string) {
  const { data, error } = await admin.from("verifications").select("job_id").eq("user_id", userId);
  if (error) throw error;
  const paths = data.flatMap((v) => [...selfiePaths(userId, v.job_id)]);
  if (paths.length === 0) return;
  const removed = await admin.storage.from("selfies").remove(paths);
  if (removed.error) throw removed.error;
}
