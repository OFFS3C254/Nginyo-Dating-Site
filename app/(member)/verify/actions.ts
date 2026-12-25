"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";

import { requireLiveMember } from "@/lib/auth/member";
import { BIOMETRIC_CONSENT_VERSION } from "@/lib/legal";
import { rateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { surnameSchema } from "@/lib/validation/profile";
import { getVerifier } from "@/lib/verification";
import {
  comparisonPhoto,
  recordResult,
  refreshPendingCheck,
  selfieImages,
} from "@/lib/verification/service";

export type SelfieResult = { error?: string; field?: "lastName" | "consent" };

export async function submitSelfie(_prev: SelfieResult, form: FormData): Promise<SelfieResult> {
  const member = await requireLiveMember();
  const t = await getTranslations("Selfie.errors");

  const lastName = surnameSchema.safeParse(form.get("lastName"));
  if (!lastName.success) return { error: t("lastName"), field: "lastName" };
  if (form.get("consent") !== "on") return { error: t("consent"), field: "consent" };

  const verifier = getVerifier();
  if (!verifier) return { error: t("unavailable") };

  const limit = await rateLimit(`selfie:user:${member.id}`, 10, 60 * 60);
  if (!limit.ok) return { error: t("unavailable") };

  const admin = createSupabaseAdminClient();
  const { data: blocker } = await admin.rpc("verification_blocker", { p_user_id: member.id });
  if (blocker) {
    refresh();
    return {};
  }

  const images = await selfieImages(
    String(form.get("selfie") ?? ""),
    form.getAll("liveness").map(String),
  );
  if (!images) return { error: t("unreadable") };

  const photo = await comparisonPhoto(admin, member.id);
  if (!photo) {
    refresh();
    return {};
  }

  let submitted;
  try {
    submitted = await verifier.submit({
      userId: member.id,
      selfie: images.selfie,
      liveness: images.liveness,
      comparison: photo.jpeg,
      givenNames: member.firstName ?? "",
      lastName: lastName.data,
      phone: member.phone,
    });
  } catch (error) {
    console.error("Sending a selfie failed:", (error as Error).message);
    return { error: t("sendFailed") };
  }

  const { error } = await admin.rpc("start_verification", {
    p_user_id: member.id,
    p_provider: verifier.name,
    p_job_id: submitted.jobId,
    p_photo_id: photo.id,
    p_consent_version: BIOMETRIC_CONSENT_VERSION,
  });
  if (error) {
    console.error("Recording a selfie check failed:", error.code);
    return { error: error.code === "NG009" ? t("limit") : t("sendFailed") };
  }
  if (submitted.result) {
    await recordResult(admin, verifier.name, submitted.jobId, submitted.result);
  }

  refresh();
  return {};
}

/** Polled by the "Checking your selfie" screen. */
export async function checkSelfie(): Promise<{ done: boolean }> {
  const member = await requireLiveMember();
  const limit = await rateLimit(`selfie-check:user:${member.id}`, 120, 60 * 60);
  if (!limit.ok) return { done: false };
  try {
    const status = await refreshPendingCheck(member.id);
    if (status && status !== "submitted") {
      refresh();
      return { done: true };
    }
  } catch (error) {
    console.error("Checking a selfie result failed:", (error as Error).message);
  }
  return { done: false };
}
