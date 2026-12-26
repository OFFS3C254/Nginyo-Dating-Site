"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { requireLiveMember } from "@/lib/auth/member";
import { keyedHash } from "@/lib/hash";
import { getPaymentProvider } from "@/lib/payments";
import { refreshPayment } from "@/lib/payments/service";
import { normalizeKenyanPhone } from "@/lib/phone";
import { rateLimit } from "@/lib/rate-limit";
import { requireEnv } from "@/lib/server-env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type PayResult = { formError?: string; phoneError?: string; planError?: string };

const paySchema = z.object({
  planId: z.uuid(),
  price: z.coerce.number().int().positive(),
});

/**
 * Saves the payment as pending, then asks M-Pesa to show its prompt. The
 * price is read in the database; the one the member saw only has to match.
 */
export async function startPayment(_prev: PayResult, form: FormData): Promise<PayResult> {
  const member = await requireLiveMember();
  const t = await getTranslations("Premium.errors");
  // "<plan id>:<price shown>"
  const [planId, price] = String(form.get("plan") ?? "").split(":");
  const plan = paySchema.safeParse({ planId, price });
  if (!plan.success) return { planError: t("plan") };
  const phone = normalizeKenyanPhone(String(form.get("phone") ?? ""));
  if (!phone) return { phoneError: t("phone") };

  const provider = getPaymentProvider();
  if (!provider) return { formError: t("unavailable") };
  // Each try makes a phone ring, perhaps someone else's.
  const hash = keyedHash(phone, requireEnv("HASH_SECRET"));
  const limits = await Promise.all([
    rateLimit(`pay:user:${member.id}`, 6, 60 * 60),
    rateLimit(`pay:phone:${hash}`, provider.name === "dev" ? 1000 : 6, 60 * 60),
  ]);
  if (limits.some((l) => !l.ok)) return { formError: t("tooMany") };

  const admin = createSupabaseAdminClient();
  const { data: paymentId, error } = await admin.rpc("start_payment", {
    p_user_id: member.id,
    p_plan_id: plan.data.planId,
    p_shown_price: plan.data.price,
    p_phone: phone,
    p_provider: provider.name,
  });
  if (error) {
    if (error.code === "NG020") return { formError: t("notApproved") };
    if (error.code === "NG021") return { formError: t("waiting") };
    if (error.code === "NG022") return { formError: t("changed") };
    console.error("Starting a payment failed:", error.code);
    return { formError: t("unavailable") };
  }

  const result = await provider.requestPayment({
    paymentId,
    amountKes: plan.data.price, // the same as the plan's: checked by start_payment
    phone,
  });
  if (result.status === "sent") {
    const saved = await admin
      .from("payments")
      .update({ provider_reference: result.reference })
      .eq("id", paymentId);
    if (saved.error) console.error("Saving a payment reference failed:", saved.error.code);
  } else if (result.status === "refused") {
    await admin.rpc("settle_payment", {
      p_payment_id: paymentId,
      p_paid: false,
      p_reason: "refused",
    });
  }
  redirect(`/premium/payment/${paymentId}`);
}

/** For the waiting screen: true once the payment is settled. */
export async function checkPayment(paymentId: string): Promise<{ done: boolean }> {
  const member = await requireLiveMember();
  if (!z.uuid().safeParse(paymentId).success) return { done: false };
  const admin = createSupabaseAdminClient();
  const read = () =>
    admin
      .from("payments")
      .select("status")
      .eq("id", paymentId)
      .eq("user_id", member.id)
      .maybeSingle();
  const { data } = await read();
  if (!data) return { done: false };
  if (data.status !== "pending") return { done: true };
  await refreshPayment(paymentId).catch((error: Error) =>
    console.error("Checking a payment failed:", error.message),
  );
  return { done: (await read()).data?.status !== "pending" };
}
