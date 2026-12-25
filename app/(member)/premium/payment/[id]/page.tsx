import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { CircleAlert, CircleCheck } from "lucide-react";

import { AppShell } from "@/components/nginyo/auth-shell";
import { EmptyState } from "@/components/nginyo/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { requireLiveMember } from "@/lib/auth/member";
import { loadPremium } from "@/lib/premium";
import { formatDate, formatKes } from "@/lib/premium/format";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Waiting } from "./waiting";

/** One payment: waiting, confirmed, or not gone through with the reason. */
async function PaymentStatus({ params }: { params: Promise<{ id: string }> }) {
  const member = await requireLiveMember();
  const { id } = await params;
  const t = await getTranslations("Payment");
  const supabase = await createSupabaseServerClient(); // row-level security: own payments only
  const { data: payment, error } = z.uuid().safeParse(id).success
    ? await supabase
        .from("payments")
        .select("plan_id, amount_kes, status, failure_reason, receipt, created_at")
        .eq("id", id)
        .maybeSingle()
    : { data: null, error: null };
  if (error) throw new Error("Could not load the payment");

  const plans = (label: string, planId?: string) => (
    <Link href={planId ? `/premium?plan=${planId}` : "/premium"} className={buttonVariants()}>
      {label}
    </Link>
  );
  if (!payment) {
    return (
      <EmptyState title={t("missingTitle")} body={t("missingBody")} action={plans(t("back"))} />
    );
  }

  if (payment.status === "pending") {
    return <Waiting paymentId={id} startedAt={payment.created_at} />;
  }
  if (payment.status === "paid") {
    const { endsAt } = await loadPremium(member.id);
    return (
      <div className="flex flex-col gap-4">
        <CircleCheck aria-hidden="true" className="size-12 text-acacia" strokeWidth={1.75} />
        <h1 className="font-display text-h1 font-bold">{t("paidTitle")}</h1>
        {endsAt ? <p>{t("paidBody", { date: formatDate(endsAt) })}</p> : null}
        <p className="text-ink-muted">
          {t("receipt", {
            amount: formatKes(payment.amount_kes),
            receipt: payment.receipt ?? "",
          })}
        </p>
        <Link href="/discover" className={buttonVariants()}>
          {t("toDiscover")}
        </Link>
        <Link href="/likes" className={buttonVariants({ variant: "secondary" })}>
          {t("toLikes")}
        </Link>
      </div>
    );
  }
  const unconfirmed = payment.status === "unconfirmed";
  const reason = (payment.failure_reason ?? "unknown") as
    "cancelled" | "timeout" | "funds" | "pin" | "refused" | "unknown";
  return (
    <div className="flex flex-col gap-4">
      <CircleAlert aria-hidden="true" className="size-12 text-flame" strokeWidth={1.75} />
      <h1 className="font-display text-h1 font-bold">
        {t(unconfirmed ? "unconfirmedTitle" : "failedTitle")}
      </h1>
      <p>{unconfirmed ? t("unconfirmedBody") : t(`reasons.${reason}`)}</p>
      {plans(t("tryAgain"), payment.plan_id)}
    </div>
  );
}

export default function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AppShell tabs>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <PaymentStatus params={params} />
      </Suspense>
    </AppShell>
  );
}
