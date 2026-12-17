"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { requireLiveMember } from "@/lib/auth/member";
import { requestSmsCode } from "@/lib/auth/sms-code";
import { isLocalTestNumber, rateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type DeleteResult = { sent?: boolean; error?: string; field?: "code" };

/** Step 1: an SMS code to the member's own number (docs/04: confirm with an SMS code). */
export async function sendDeleteCode(_prev: DeleteResult, form: FormData): Promise<DeleteResult> {
  const member = await requireLiveMember();
  const failed = await requestSmsCode(member.phone, String(form.get("captchaToken") ?? ""), {
    createUser: false,
  });
  return failed ?? { sent: true };
}

/** Step 2: the right code hides the account at once and logs out everywhere. */
export async function confirmDelete(_prev: DeleteResult, form: FormData): Promise<DeleteResult> {
  const member = await requireLiveMember();
  const t = await getTranslations("DeleteAccount.errors");

  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (code.length !== 6) return { sent: true, error: t("code"), field: "code" };

  const attempt = isLocalTestNumber(member.phone)
    ? { ok: true }
    : await rateLimit(`delete-verify:user:${member.id}`, 5, 15 * 60);
  if (!attempt.ok) return { sent: true, error: t("tooMany") };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({
    phone: member.phone,
    token: code,
    type: "sms",
  });
  if (error || data.user?.id !== member.id) {
    return {
      sent: true,
      error: error?.code === "otp_expired" ? t("wrong") : t("expired"),
      field: "code",
    };
  }

  const { error: deleteError } = await createSupabaseAdminClient().rpc("request_account_deletion", {
    p_user_id: member.id,
  });
  if (deleteError) {
    console.error("Deleting an account failed:", deleteError.code);
    return { sent: true, error: t("unavailable") };
  }
  await supabase.auth.signOut({ scope: "global" });
  redirect("/blocked?reason=deleted");
}
