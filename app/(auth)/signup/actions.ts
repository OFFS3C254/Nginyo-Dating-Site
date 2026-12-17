"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { nairobiToday, toIsoDate } from "@/lib/age";
import { normalizeKenyanPhone, phoneHash } from "@/lib/phone";
import { isLocalTestNumber, rateLimit } from "@/lib/rate-limit";
import { isProduction, requireEnv } from "@/lib/server-env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const PHONE_COOKIE = "nginyo_signup_phone";

export type FormResult = { error?: string; field?: string; notice?: string };

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

const minutes = (seconds: number) => Math.max(1, Math.ceil(seconds / 60));

/** Asks Supabase Auth to send a code. Shared by "Send code" and "Send a new code". */
async function requestCode(phone: string, captchaToken: string): Promise<FormResult | null> {
  const t = await getTranslations("Signup.errors");
  const hash = phoneHash(phone, requireEnv("PHONE_HASH_SECRET"));

  // Kenyan mobile networks share IP addresses widely, so the per-IP limit is loose.
  const skip = isLocalTestNumber(phone);
  const [byPhone, byIp] = skip
    ? [
        { ok: true, retryAfterSeconds: 0 },
        { ok: true, retryAfterSeconds: 0 },
      ]
    : await Promise.all([
        rateLimit(`otp:phone:${hash}`, 4, 15 * 60),
        rateLimit(`otp:ip:${await clientIp()}`, 30, 60 * 60),
      ]);
  if (!byPhone.ok || !byIp.ok) {
    return {
      error: t("tooMany", {
        minutes: minutes(
          Math.max(
            byPhone.ok ? 0 : byPhone.retryAfterSeconds,
            byIp.ok ? 0 : byIp.retryAfterSeconds,
          ),
        ),
      }),
    };
  }

  if (!captchaToken) return { error: t("botCheck") };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: { captchaToken, shouldCreateUser: true, channel: "sms" },
  });
  if (!error) return null;

  console.error("Sending a code failed:", error.code ?? error.status);
  switch (error.code) {
    case "captcha_failed":
      return { error: t("botCheck") };
    case "over_sms_send_rate_limit":
    case "over_request_rate_limit":
      return { error: t("tooMany", { minutes: 1 }) };
    case "sms_send_failed":
    case "hook_timeout":
    case "hook_timeout_after_retry":
    case "unexpected_failure":
      return { error: t("smsFailed") };
    default:
      return { error: t("unavailable") };
  }
}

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
  const [{ data: block }, { data: profile }] = await Promise.all([
    admin
      .from("signup_blocks")
      .select("blocked_until")
      .eq("phone_hash", hash)
      .gt("blocked_until", toIsoDate(nairobiToday()))
      .maybeSingle(),
    admin.from("profiles").select("id").eq("id", data.user.id).maybeSingle(),
  ]);
  if (block && !profile) {
    await supabase.auth.signOut({ scope: "local" });
    await admin.auth.admin.deleteUser(data.user.id);
    redirect("/blocked?reason=age");
  }

  // /discover sends the member on to whichever step they have reached.
  redirect("/discover");
}
