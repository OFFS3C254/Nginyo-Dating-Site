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
import { createSupabasePublicClient, createSupabaseServerClient } from "@/lib/supabase/server";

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

async function codeError(code: string | undefined): Promise<FormResult> {
  const t = await getTranslations("Verify.errors");
  if (code === "otp_expired") return { error: t("wrong"), field: "code" };
  if (code === "over_request_rate_limit") return { error: t("tooMany", { minutes: 5 }) };
  return { error: t("expired") };
}

/** Whether a number is blocked, and what its login is used for. */
async function whoHas(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  userId: string,
  hash: string,
) {
  const [block, profile, staff] = await Promise.all([
    admin
      .from("signup_blocks")
      .select("reason")
      .eq("phone_hash", hash)
      .gt("blocked_until", toIsoDate(nairobiToday()))
      .maybeSingle(),
    admin.from("profiles").select("id").eq("id", userId).maybeSingle(),
    admin.from("staff").select("user_id").eq("user_id", userId).maybeSingle(),
  ]);
  // Never let a failed lookup read as "not blocked"
  const error = block.error ?? profile.error ?? staff.error;
  if (error) throw new Error(`Checking a login failed (${error.code})`);
  return { block: block.data, profile: profile.data, staff: staff.data };
}

/**
 * Someone who came from Google proves they hold a phone number. The code is
 * checked as a login of its own, away from their Google session:
 *   - the number is blocked: neither login is kept;
 *   - it already has an account: they are logged in to that one;
 *   - it is new: the number moves to their Google login.
 * They only learn which after the code, so nobody can find out whether
 * someone else's number is on Nginyo.
 */
async function joinWithGoogle(
  googleId: string,
  phone: string,
  code: string,
  hash: string,
): Promise<FormResult> {
  const phoneClient = createSupabasePublicClient();
  const { data, error } = await phoneClient.auth.verifyOtp({ phone, token: code, type: "sms" });
  if (error || !data.user || !data.session) return codeError(error?.code);
  const phoneId = data.user.id;

  const admin = createSupabaseAdminClient();
  const supabase = await createSupabaseServerClient();
  const { block, profile, staff } = await whoHas(admin, phoneId, hash);
  const remove = async (userId: string) => {
    const removed = await admin.auth.admin.deleteUser(userId);
    if (removed.error) throw new Error(`Removing a login failed (${removed.error.code})`);
  };

  if (profile || staff) {
    // The Google login has nothing in it yet (no profile without a phone).
    // Removing it lets them connect the same Google account in Settings.
    await remove(googleId);
    const { error: switchError } = await supabase.auth.setSession(data.session);
    if (switchError) redirect("/signup");
    (await cookies()).delete({ name: PHONE_COOKIE, path: "/signup" });
    redirect(profile ? "/settings?google=existing" : "/admin");
  }
  if (block) {
    await supabase.auth.signOut({ scope: "local" });
    await Promise.all([remove(googleId), remove(phoneId)]);
    redirect(block.reason === "underage" ? "/blocked?reason=age" : "/blocked");
  }

  await remove(phoneId);
  const moved = await admin.auth.admin.updateUserById(googleId, { phone, phone_confirm: true });
  if (moved.error) {
    console.error("Adding a phone to a Google login failed:", moved.error.code);
    const t = await getTranslations("Verify.errors");
    return { error: t("expired") };
  }
  (await cookies()).delete({ name: PHONE_COOKIE, path: "/signup" });
  redirect("/discover");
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
  const {
    data: { user: current },
  } = await supabase.auth.getUser();
  if (current && !current.phone) return joinWithGoogle(current.id, phone, code, hash);
  const { data, error } = await supabase.auth.verifyOtp({ phone, token: code, type: "sms" });
  if (error || !data.user) return codeError(error?.code);

  cookieStore.delete({ name: PHONE_COOKIE, path: "/signup" });

  // A number blocked as under 18 can't make a new account until the day the
  // person turns 18. Checked only after the code, so the block is never
  // revealed to someone who doesn't hold the phone.
  const admin = createSupabaseAdminClient();
  const { block, profile, staff } = await whoHas(admin, data.user.id, hash);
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
