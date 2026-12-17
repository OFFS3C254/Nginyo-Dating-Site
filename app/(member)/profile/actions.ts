"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { requireLiveMember } from "@/lib/auth/member";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { profileEditFromForm, profileEditSchema } from "@/lib/validation/profile";

export type ProfileEditResult = {
  formError?: string;
  fieldErrors?: Partial<Record<string, string>>;
};

export async function saveProfile(
  _prev: ProfileEditResult,
  form: FormData,
): Promise<ProfileEditResult> {
  const member = await requireLiveMember();
  const t = await getTranslations("EditProfile.errors");
  const basics = await getTranslations("Basics.errors");

  const parsed = profileEditSchema.safeParse(profileEditFromForm(form));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0]);
      const key = field === "townId" ? "town" : field;
      fieldErrors[key] ??= key === "bio" ? t("bioLength") : basics(key as "firstName");
    }
    return { formError: basics("summary"), fieldErrors };
  }

  const { data } = parsed;
  const admin = createSupabaseAdminClient();
  const { error } = await admin.rpc("update_profile", {
    p_user_id: member.id,
    p_first_name: data.firstName,
    p_bio: data.bio || null!,
    p_gender: data.gender,
    p_gender_self_described: data.genderSelfDescribed ?? null!,
    p_show_me: data.showMe,
    p_looking_for: data.lookingFor,
    p_town_id: data.townId,
  });
  if (error) {
    if (error.code === "NG013") {
      const kind = (["contact", "money", "sale"] as const).find((k) => k === error.details);
      return {
        formError: basics("summary"),
        fieldErrors: { bio: t(`bio.${kind ?? "sale"}`) },
      };
    }
    if (error.code === "NG004") {
      return { formError: basics("summary"), fieldErrors: { town: basics("town") } };
    }
    console.error("Saving a profile failed:", error.code);
    return { formError: t("unavailable") };
  }
  redirect("/profile?saved=1");
}
