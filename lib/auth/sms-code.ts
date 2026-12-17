import "server-only";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";

import { phoneHash } from "@/lib/phone";
import { isLocalTestNumber, rateLimit } from "@/lib/rate-limit";
import { requireEnv } from "@/lib/server-env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

const minutes = (seconds: number) => Math.max(1, Math.ceil(seconds / 60));

/**
 * Asks Supabase Auth to send a code, with our rate limits on top. Used by
 * sign-up ("Send code", "Send a new code") and to confirm deleting an account.
 * Returns an error to show, or null once the code is on its way.
 */
export async function requestSmsCode(
  phone: string,
  captchaToken: string,
  { createUser }: { createUser: boolean },
): Promise<{ error: string } | null> {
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
    options: { captchaToken, shouldCreateUser: createUser, channel: "sms" },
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
