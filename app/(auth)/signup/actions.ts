"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { nairobiToday, toIsoDate } from "@/lib/age";
import { requestSmsCode } from "@/lib/auth/sms-code";
import { normalizeKenyanPhone, phoneHash } from "@/lib/phone";
import { isLocalTestNumber, rateLimit } from "@/lib/rate-limit";
import { isProduction, requireEnv } from "@/lib/server-env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const PHONE_COOKIE = "nginyo_signup_phone";

export type FormResult = { error?: string; field?: string; notice?: string };

const minutes = (seconds: number) => Math.max(1, Math.ceil(seconds / 60));

const requestCode = (phone: string, captchaToken: string) =>
  requestSmsCode(phone, captchaToken, { createUser: true });

export async function sendCode(_prev: FormResult, form: FormData): Promise<FormResult> {
  const t = await getTranslations("Signup.errors");
  const phone = normalizeKenyanPhone(String(form.get("phone") ?? ""));
  if (!phone) return { error: t("phone"), field: "phone" };

  const failed = await requestCode(phone, String(form.get("captchaToken") ?? ""));
  if (failed) return failed;

  (await cookies()).set(PHONE_COOKIE, phone, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/signup",
    maxAge: 15 * 60,
  });
  redirect("/signup/verify");
}

export async function resendCode(_prev: FormResult, form: FormData): Promise<FormResult> {
  const t = await getTranslations("Verify");
  const phone = (await cookies()).get(PHONE_COOKIE)?.value;
  if (!phone) return { error: t("errors.noPhone") };
  const failed = await requestCode(phone, String(form.get("captchaToken") ?? ""));
  return failed ?? { notice: t("resent") };
}

export async function verifyCode(_prev: FormResult, form: FormData): Promise<FormResult> {
  const t = await getTranslations("Verify.errors");
  const cookieStore = await cookies();
  const phone = cookieStore.get(PHONE_COOKIE)?.value;
  if (!phone) return { error: t("noPhone") };

  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (code.length !== 6) return { error: t("code"), field: "code" };

  const hash = phoneHash(phone, requireEnv("PHONE_HASH_SECRET"));
  const attempt = isLocalTestNumber(phone)
    ? { ok: true, retryAfterSeconds: 0 }
    : await rateLimit(`verify:phone:${hash}`, 5, 15 * 60);
  if (!attempt.ok) return { error: t("tooMany", { minutes: minutes(attempt.retryAfterSeconds) }) };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({ phone, token: code, type: "sms" });
  if (error || !data.user) {
    if (error?.code === "otp_expired") return { error: t("wrong"), field: "code" };
    if (error?.code === "over_request_rate_limit") return { error: t("tooMany", { minutes: 5 }) };
    return { error: t("expired") };
  }

  cookieStore.delete({ name: PHONE_COOKIE, path: "/signup" });

  // A number blocked as under 18 can't make a new account until the day the
  // person turns 18. Checked only after the code, so the block is never
  // revealed to someone who doesn't hold the phone.
  const admin = createSupabaseAdminClient();
  const [{ data: block }, { data: profile }, { data: staff }] = await Promise.all([
    admin
      .from("signup_blocks")
      .select("reason")
      .eq("phone_hash", hash)
      .gt("blocked_until", toIsoDate(nairobiToday()))
      .maybeSingle(),
    admin.from("profiles").select("id").eq("id", data.user.id).maybeSingle(),
    admin.from("staff").select("user_id").eq("user_id", data.user.id).maybeSingle(),
  ]);
  // Staff without a member profile go to the dashboard, not to onboarding
  if (staff && !profile) redirect("/admin");
  if (block && !profile) {
    await supabase.auth.signOut({ scope: "local" });
    await admin.auth.admin.deleteUser(data.user.id);
    redirect(block.reason === "underage" ? "/blocked?reason=age" : "/blocked");
  }

  // /discover sends the member on to whichever step they have reached.
  redirect("/discover");
}
