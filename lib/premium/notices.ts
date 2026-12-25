import "server-only";
import { getTranslations } from "next-intl/server";

import { pushToMember } from "@/lib/push/send";
import { optionalEnv } from "@/lib/server-env";
import { smsToMember } from "@/lib/sms";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatKes, isDaytime } from "./format";

/** SMS receipt and notification for a payment just confirmed. Never throws. */
export async function sendReceipt(paymentId: string) {
  try {
    const { data, error } = await createSupabaseAdminClient()
      .from("payments")
      .select("user_id, amount_kes, receipt, subscriptions (ends_at)")
      .eq("id", paymentId)
      .single();
    if (error) throw new Error(error.code);
    const endsAt = data.subscriptions?.ends_at;
    if (!data.user_id || !endsAt) return;
    const t = await getTranslations("PremiumSms");
    const text = t("receipt", {
      amount: formatKes(data.amount_kes),
      receipt: data.receipt ?? "",
      date: formatDate(endsAt),
    });
    await Promise.all([
      pushToMember(data.user_id, "premium"),
      smsToMember(data.user_id, text).catch((cause: Error) =>
        console.error("A receipt SMS failed:", cause.message),
      ),
    ]);
  } catch (cause) {
    console.error("Sending a receipt failed:", (cause as Error).message);
  }
}

/** For the hourly job: reminders 3 days and 1 day before (set by admins). */
export async function sendExpiryReminders(now = new Date()) {
  if (!isDaytime(now)) return { sent: 0, failed: 0 };
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("claim_expiry_reminders", { p_limit: 100 });
  if (error) throw new Error(`Listing reminders failed (${error.code})`);
  const t = await getTranslations("PremiumSms");
  const site = (optionalEnv("NEXT_PUBLIC_SITE_URL") ?? "").replace(/\/$/, "");
  let failed = 0;
  for (const due of data) {
    try {
      await smsToMember(
        due.user_id,
        t("reminder", { date: formatDate(due.ends_at), link: `${site}/premium` }),
      );
      await pushToMember(due.user_id, "reminder");
    } catch (cause) {
      failed++;
      console.error("A reminder failed:", (cause as Error).message);
      // Tried again in an hour
      await admin
        .from("subscriptions")
        .update({ reminded_days: due.previous_days })
        .eq("id", due.subscription_id);
    }
  }
  return { sent: data.length - failed, failed };
}
