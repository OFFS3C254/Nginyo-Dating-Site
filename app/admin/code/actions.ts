"use server";

import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { getStaff } from "@/lib/admin/staff";
import { rateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SetupResult = { error?: string; factorId?: string; qr?: string; secret?: string };

/** Starts setting up an authenticator app: a QR code, and the key to type. */
export async function startSetup(): Promise<SetupResult> {
  const staff = await getStaff();
  if (!staff) notFound();
  if (staff.enrolled) redirect("/admin/code");
  const t = await getTranslations("Admin.code");
  const supabase = await createSupabaseServerClient();
  // Left over from a set-up that was never finished
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const factor of factors?.all ?? []) {
    if (factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }
  // Supabase names the entry in the app after the account's email, and refuses
  // without one. Ours are phone-only, so staff get an address that can never
  // receive mail (.invalid). Email sign-in is off, so it can't log anyone in.
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user?.email) {
    const named = await createSupabaseAdminClient().auth.admin.updateUserById(staff.id, {
      email: `staff-${staff.id.slice(0, 8)}@nginyo.invalid`,
      email_confirm: true,
    });
    if (named.error) {
      console.error("Naming a staff login failed:", named.error.code);
      return { error: t("unavailable") };
    }
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", issuer: "Nginyo" });
  if (error) {
    console.error("Setting up an authenticator failed:", error.code ?? error.message);
    return { error: t("unavailable") };
  }
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export async function confirmCode(
  _prev: { error?: string },
  form: FormData,
): Promise<{ error?: string }> {
  const staff = await getStaff();
  if (!staff) notFound();
  const t = await getTranslations("Admin.code");
  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (code.length !== 6) return { error: t("sixDigits") };
  const attempt = await rateLimit(`staff-code:${staff.id}`, 5, 5 * 60);
  if (!attempt.ok) return { error: t("tooMany") };

  const supabase = await createSupabaseServerClient();
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) return { error: t("unavailable") };
  // While setting up there is only an unverified one. Once one is verified,
  // no other can be used to get in.
  const factor =
    factors.totp.at(0) ?? factors.all.find((f) => f.factor_type === "totp" && !staff.enrolled);
  if (!factor) return { error: t("unavailable") };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) return { error: t("wrong") };
  redirect("/admin");
}
