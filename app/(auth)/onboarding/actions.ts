"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { isAdult, parseCalendarDate } from "@/lib/age";
import { requireMemberOn } from "@/lib/auth/member";
import { COMMUNITY_RULES_VERSION, SENSITIVE_DATA_CONSENT_VERSION } from "@/lib/legal";
import { getPhotoChecker } from "@/lib/moderation/photo-check";
import { phoneHash } from "@/lib/phone";
import { processPhoto } from "@/lib/photos/process";
import { rateLimit } from "@/lib/rate-limit";
import { requireEnv } from "@/lib/server-env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { basicsFromForm, basicsSchema, dateOfBirthSchema } from "@/lib/validation/onboarding";

export type BasicsResult = {
  status?: "error" | "confirm";
  formError?: string;
  fieldErrors?: Partial<Record<string, string>>;
  confirmDate?: string; // ISO date waiting for "Yes, continue"
};

export async function saveBasics(_prev: BasicsResult, form: FormData): Promise<BasicsResult> {
  const member = await requireMemberOn("/onboarding/basics");
  const t = await getTranslations("Basics");
  const fieldErrors: Record<string, string> = {};

  const basics = basicsSchema.safeParse(basicsFromForm(form));
  if (!basics.success) {
    for (const issue of basics.error.issues) {
      const field = String(issue.path[0]);
      const key = field === "townId" ? "town" : field;
      fieldErrors[key] ??= t(`errors.${key as "firstName"}`);
    }
  }

  // The date of birth is asked once. After that the stored one is used.
  let dateOfBirth: string | null = null;
  if (!member.progress.hasDateOfBirth) {
    const dob = dateOfBirthSchema.safeParse({
      day: form.get("day"),
      month: form.get("month"),
      year: form.get("year"),
    });
    if (dob.success) dateOfBirth = dob.data;
    else fieldErrors.dateOfBirth = t("errors.dateOfBirth");
  }

  if (!basics.success || Object.keys(fieldErrors).length > 0) {
    return { status: "error", formError: t("errors.summary"), fieldErrors };
  }

  if (dateOfBirth) {
    const parsed = parseCalendarDate(dateOfBirth)!;
    const tooOld = parsed.year < new Date().getUTCFullYear() - 100;
    if (tooOld) {
      return {
        status: "error",
        formError: t("errors.summary"),
        fieldErrors: { dateOfBirth: t("errors.dateOfBirth") },
      };
    }

    // Everyone confirms their date first: it catches typos and doesn't hint
    // at the age limit.
    if (form.get("confirmedDate") !== dateOfBirth) {
      return { status: "confirm", confirmDate: dateOfBirth };
    }

    if (!isAdult(parsed)) {
      const admin = createSupabaseAdminClient();
      const { error } = await admin.rpc("block_underage_signup", {
        p_user_id: member.id,
        p_phone_hash: phoneHash(member.phone, requireEnv("PHONE_HASH_SECRET")),
        p_date_of_birth: dateOfBirth,
      });
      if (error) {
        console.error("Under-18 block failed:", error.code);
        return { status: "error", formError: t("errors.unavailable") };
      }
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut({ scope: "local" });
      redirect("/blocked?reason=age");
    }
  }

  const admin = createSupabaseAdminClient();
  const { data } = basics;
  const { error } = await admin.rpc("save_basics", {
    p_user_id: member.id,
    p_first_name: data.firstName,
    // Ignored by the database when a date of birth is already stored.
    p_date_of_birth: dateOfBirth ?? "1900-01-01",
    p_gender: data.gender,
    p_gender_self_described: data.genderSelfDescribed ?? null!,
    p_show_me: data.showMe,
    p_looking_for: data.lookingFor,
    p_town_id: data.townId,
    p_consent_version: SENSITIVE_DATA_CONSENT_VERSION,
  });
  if (error) {
    console.error("Saving basics failed:", error.code);
    if (error.code === "NG004") {
      return {
        status: "error",
        formError: t("errors.summary"),
        fieldErrors: { town: t("errors.town") },
      };
    }
    if (error.code === "NG001") redirect("/blocked?reason=age"); // can't happen past isAdult
    return { status: "error", formError: t("errors.unavailable") };
  }

  redirect("/onboarding/photos");
}

// --- Photos ------------------------------------------------------------------

export type PhotoResult = { error?: string; notice?: string };

export async function uploadPhoto(_prev: PhotoResult, form: FormData): Promise<PhotoResult> {
  const member = await requireMemberOn("/onboarding/photos");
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
  const member = await requireMemberOn("/onboarding/photos");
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
  const member = await requireMemberOn("/onboarding/photos");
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

// --- Rules -------------------------------------------------------------------

export type RulesResult = { error?: string; field?: string };

export async function acceptRules(_prev: RulesResult, form: FormData): Promise<RulesResult> {
  const member = await requireMemberOn("/onboarding/rules");
  const t = await getTranslations("Rules.errors");
  if (form.get("agree") !== "on") return { error: t("agree"), field: "agree" };

  const admin = createSupabaseAdminClient();
  const { error } = await admin.rpc("finish_onboarding", {
    p_user_id: member.id,
    p_rules_version: COMMUNITY_RULES_VERSION,
  });
  if (error) {
    console.error("Finishing onboarding failed:", error.code);
    if (error.code === "NG008") redirect("/onboarding/photos");
    return { error: t("unavailable") };
  }
  // Next: the selfie check, which can be skipped for now (docs/04).
  redirect("/verify");
}
