"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";

import { requirePhotoEditor } from "@/lib/auth/member";
import { getPhotoChecker } from "@/lib/moderation/photo-check";
import { processPhoto } from "@/lib/photos/process";
import { rateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

// Used by onboarding (step 2) and by live members editing their photos.
export type PhotoResult = { error?: string; notice?: string };

export async function uploadPhoto(_prev: PhotoResult, form: FormData): Promise<PhotoResult> {
  const member = await requirePhotoEditor();
  const t = await getTranslations("Photos");

  const limit = await rateLimit(`photo:user:${member.id}`, 30, 60 * 60);
  if (!limit.ok) {
    return { error: t("errors.tooMany", { minutes: Math.ceil(limit.retryAfterSeconds / 60) }) };
  }

  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: t("errors.unreadable") };

  const processed = await processPhoto(Buffer.from(await file.arrayBuffer()));
  if (!processed.ok) return { error: t(`errors.${processed.reason}`) };

  const verdict = await getPhotoChecker().check(processed.webp);
  if (verdict.status === "rejected") return { error: t(`errors.${verdict.reason}`) };

  const admin = createSupabaseAdminClient();
  const photoId = randomUUID();
  const path = `${member.id}/${photoId}.webp`;
  const upload = await admin.storage
    .from("photos")
    .upload(path, processed.webp, { contentType: "image/webp", upsert: false });
  if (upload.error) {
    console.error("Photo upload failed:", upload.error.message);
    return { error: t("errors.unavailable") };
  }

  const { error } = await admin.rpc("add_photo", {
    p_user_id: member.id,
    p_photo_id: photoId,
    p_status: verdict.status,
  });
  if (error) {
    await admin.storage.from("photos").remove([path]);
    return { error: error.code === "NG007" ? t("errors.limit") : t("errors.unavailable") };
  }

  refresh();
  return { notice: t("uploaded") };
}

export async function deletePhoto(photoId: string): Promise<PhotoResult> {
  const member = await requirePhotoEditor();
  const t = await getTranslations("Photos");
  const admin = createSupabaseAdminClient();
  const { data: path, error } = await admin.rpc("delete_photo", {
    p_user_id: member.id,
    p_photo_id: String(photoId),
  });
  if (error)
    return { error: error.code === "NG008" ? t("errors.keepTwo") : t("errors.unavailable") };
  if (path) await admin.storage.from("photos").remove([path]);
  refresh();
  return { notice: t("deleted") };
}

export async function movePhotoEarlier(photoId: string): Promise<PhotoResult> {
  const member = await requirePhotoEditor();
  const t = await getTranslations("Photos");
  const admin = createSupabaseAdminClient();
  const { error } = await admin.rpc("move_photo_earlier", {
    p_user_id: member.id,
    p_photo_id: String(photoId),
  });
  if (error) return { error: t("errors.unavailable") };
  refresh();
  return {};
}
