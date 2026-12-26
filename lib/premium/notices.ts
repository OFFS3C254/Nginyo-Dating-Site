import "server-only";

import { pushToMember } from "@/lib/push/send";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isDaytime } from "./format";

/**
 * Notification for a payment just confirmed. M-Pesa sends the SMS receipt
 * itself, and the Premium page shows the code and the end date. Never throws.
 */
export async function sendReceipt(paymentId: string) {
  const { data, error } = await createSupabaseAdminClient()
    .from("payments")
    .select("user_id")
    .eq("id", paymentId)
    .single();
  if (error) console.error("Announcing a payment failed:", error.code);
  else if (data.user_id) await pushToMember(data.user_id, "premium");
}

/** For the hourly job: a notice in the app and a notification, 3 days and 1 day before (set by admins). */
export async function sendExpiryReminders(now = new Date()) {
  if (!isDaytime(now)) return { sent: 0, failed: 0 };
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("claim_expiry_reminders", { p_limit: 100 });
  if (error) throw new Error(`Listing reminders failed (${error.code})`);
  let failed = 0;
  for (const due of data) {
    try {
      const noted = await admin.rpc("remind_premium_ending", { p_user_id: due.user_id });
      if (noted.error) throw new Error(noted.error.code);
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
