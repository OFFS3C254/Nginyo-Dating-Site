import "server-only";
import { after } from "next/server";

import { sendReceipt } from "@/lib/premium/notices";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getPaymentProvider } from "./index";
import type { FailureReason } from "./types";

/**
 * Asks the provider what happened to a payment and saves the answer. This is
 * the only way Premium starts: a callback or the waiting screen can only
 * prompt it. `hint` is a reason for the member's message, used only when the
 * provider itself says the payment failed.
 */
export async function refreshPayment(
  paymentId: string,
  { waitSeconds, hint = null }: { waitSeconds?: number; hint?: FailureReason | null } = {},
): Promise<void> {
  const provider = getPaymentProvider();
  if (!provider) return;
  const admin = createSupabaseAdminClient();
  const claimed = await admin.rpc("claim_payment_check", {
    p_payment_id: paymentId,
    p_seconds: waitSeconds ?? provider.checkEverySeconds,
  });
  if (claimed.error) throw new Error(`Claiming a payment check failed (${claimed.error.code})`);
  const payment = claimed.data.at(0);
  if (!payment?.provider_reference || payment.provider !== provider.name) return;

  const answer = await provider.fetchStatus(payment.provider_reference);
  if (answer.status === "pending") return;
  const paid = answer.status === "paid";
  const { data: started, error } = await admin.rpc("settle_payment", {
    p_payment_id: paymentId,
    p_paid: paid,
    p_receipt: paid ? answer.receipt : undefined,
    p_reason: paid ? undefined : (answer.reason ?? hint ?? undefined),
  });
  if (error) throw new Error(`Saving a payment result failed (${error.code})`);
  if (started) after(() => sendReceipt(paymentId));
}

/** For the hourly job: payments whose callback never came. */
export async function checkWaitingPayments(): Promise<{ checked: number; failed: number }> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("payments")
    .select("id")
    .eq("status", "pending")
    .not("provider_reference", "is", null)
    .lt("created_at", new Date(Date.now() - 2 * 60_000).toISOString())
    .order("created_at")
    .limit(100);
  if (error) throw new Error(`Listing waiting payments failed (${error.code})`);
  let failed = 0;
  for (const { id } of data) {
    await refreshPayment(id).catch((cause: Error) => {
      failed++;
      console.error("Checking a payment failed:", cause.message);
    });
  }
  const gaveUp = await admin.rpc("give_up_on_payments");
  if (gaveUp.error) throw new Error(`Closing old payments failed (${gaveUp.error.code})`);
  return { checked: data.length, failed };
}
