"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";

import { requireLiveMember } from "@/lib/auth/member";
import { BIOMETRIC_CONSENT_VERSION } from "@/lib/legal";
import { rateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { mainPhotoId, nextPose, selfieImage, startCheck } from "@/lib/verification/service";

export type SelfieResult = { error?: string; field?: "consent" };

export async function submitSelfie(_prev: SelfieResult, form: FormData): Promise<SelfieResult> {
  const member = await requireLiveMember();
  const t = await getTranslations("Selfie.errors");
  if (form.get("consent") !== "on") return { error: t("consent"), field: "consent" };

  const limit = await rateLimit(`selfie:user:${member.id}`, 10, 60 * 60);
  if (!limit.ok) return { error: t("sendFailed") };

  const images = await Promise.all([selfieImage(form.get("face")), selfieImage(form.get("pose"))]);
  if (!images[0] || !images[1]) return { error: t("unreadable") };

  const admin = createSupabaseAdminClient();
  const [photoId, pose] = await Promise.all([
    mainPhotoId(admin, member.id),
    nextPose(admin, member.id),
  ]);
  if (photoId) {
    const { error } = await startCheck(admin, {
      userId: member.id,
      photoId,
      pose,
      consent: BIOMETRIC_CONSENT_VERSION,
      images: [images[0], images[1]],
    });
    // NG010, NG011: already approved, or one is waiting. The page shows which.
    if (error === "NG009") return { error: t("limit") };
    if (error && error !== "NG010" && error !== "NG011") {
      console.error("Sending a selfie failed:", error);
      return { error: t("sendFailed") };
    }
  }
  refresh();
  return {};
}
