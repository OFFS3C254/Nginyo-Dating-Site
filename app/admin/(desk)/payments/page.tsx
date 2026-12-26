import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { ReasonField, StaffForm, TextField } from "@/components/nginyo/admin/staff-form";
import {
  Done,
  Loading,
  MemberLink,
  Nothing,
  Panel,
  Stamp,
  Status,
} from "@/components/nginyo/admin/ui";
import { PageHeading } from "@/components/nginyo/auth-shell";
import { inputClass } from "@/components/nginyo/form";
import { Button } from "@/components/ui/button";
import { checkPayment, matchPayment, refundPayment } from "@/lib/admin/actions";
import { requireStaff } from "@/lib/admin/staff";
import { formatKenyanPhone, normalizeKenyanPhone } from "@/lib/phone";
import { formatDate, formatKes } from "@/lib/premium/format";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

const STATUSES = ["paid", "pending", "unconfirmed", "failed"] as const;
const TONE = { paid: "good", pending: "waiting", unconfirmed: "waiting", failed: "bad" } as const;

/** Newest first. Searches by M-Pesa code or by the phone that paid. */
async function loadPayments(status: string | undefined, q: string) {
  let query = createSupabaseAdminClient()
    .from("payments")
    .select(
      "id, user_id, plan_name, amount_kes, phone, status, failure_reason, provider_reference, receipt, refunded_at, refund_receipt, created_at, profiles (first_name)",
    )
    .order("created_at", { ascending: false })
    .limit(50);
  const wanted = STATUSES.find((s) => s === status);
  if (wanted) query = query.eq("status", wanted);
  const phone = normalizeKenyanPhone(q);
  if (phone) query = query.eq("phone", phone);
  else if (q) query = query.eq("receipt", q.toUpperCase());
  const { data, error } = await query;
  if (error) throw new Error(`Could not load payments (${error.code})`);
  return data;
}

async function PaymentsContent({ searchParams }: PageProps<"/admin/payments">) {
  await requireStaff("admin");
  const t = await getTranslations("Admin.payments");
  const tStatus = await getTranslations("Admin.status");
  const { status, q: raw } = await searchParams;
  const q = typeof raw === "string" ? raw.trim().slice(0, 20) : "";
  const current = STATUSES.find((s) => s === status);
  const payments = await loadPayments(current, q);

  return (
    <>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Done searchParams={searchParams} />
      <form role="search" className="flex flex-col gap-2">
        <label htmlFor="q" className="font-semibold">
          {t("search")}
        </label>
        <div className="flex gap-2">
          <input id="q" name="q" type="search" defaultValue={q} className={inputClass} />
          <Button type="submit">{t("submit")}</Button>
        </div>
      </form>
      <ul className="flex flex-wrap gap-2" aria-label={t("filter")}>
        {[undefined, ...STATUSES].map((s) => (
          <li key={s ?? "all"}>
            <Link
              href={s ? `/admin/payments?status=${s}` : "/admin/payments"}
              aria-current={s === current ? "true" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-full border border-line bg-surface px-4",
                s === current &&
                  "border-transparent bg-jacaranda-mist font-semibold text-jacaranda",
              )}
            >
              {s ? tStatus(s) : t("all")}
            </Link>
          </li>
        ))}
      </ul>
      {payments.length === 0 ? <Nothing>{t("empty")}</Nothing> : null}
      <ul className="grid gap-4 xl:grid-cols-2">
        {payments.map((p) => {
          const name = p.profiles?.first_name ?? t("erased");
          const waiting = p.status !== "paid";
          return (
            <li key={p.id}>
              <Panel>
                <div className="flex flex-wrap items-center justify-between gap-x-4 tabular-nums">
                  <h2>
                    <MemberLink id={p.user_id}>{name}</MemberLink>
                  </h2>
                  <Status tone={p.refunded_at ? "off" : TONE[p.status]}>
                    {tStatus(p.refunded_at ? "refunded" : p.status)}
                  </Status>
                </div>
                <p className="tabular-nums">
                  {t("line", {
                    amount: formatKes(p.amount_kes),
                    plan: p.plan_name,
                    phone: formatKenyanPhone(p.phone),
                  })}
                  <br />
                  <Stamp at={p.created_at} />
                  {p.receipt ? (
                    <>
                      <br />
                      {t("code", { code: p.receipt })}
                    </>
                  ) : null}
                  {p.refunded_at ? (
                    <>
                      <br />
                      {t("refundedOn", {
                        date: formatDate(p.refunded_at),
                        code: p.refund_receipt ?? "",
                      })}
                    </>
                  ) : null}
                </p>
                {waiting && p.provider_reference ? (
                  <StaffForm
                    action={checkPayment}
                    submit={t("check")}
                    label={t("checkFor", { name })}
                  >
                    <input type="hidden" name="id" value={p.id} />
                  </StaffForm>
                ) : null}
                {(p.status === "pending" || p.status === "unconfirmed") && !p.provider_reference ? (
                  <details>
                    <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-jacaranda">
                      {t("match")}
                    </summary>
                    <p className="mb-4 text-small text-ink-muted">{t("matchHint")}</p>
                    <StaffForm
                      action={matchPayment}
                      submit={t("matchSubmit")}
                      label={t("matchFor", { name })}
                    >
                      <input type="hidden" name="id" value={p.id} />
                      <TextField
                        label={t("codeLabel")}
                        name="receipt"
                        maxLength={10}
                        autoComplete="off"
                        autoCapitalize="characters"
                      />
                      <ReasonField />
                    </StaffForm>
                  </details>
                ) : null}
                {p.status === "paid" && !p.refunded_at ? (
                  <details>
                    <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-jacaranda">
                      {t("refund")}
                    </summary>
                    <p className="mb-4 text-small text-ink-muted">{t("refundHint")}</p>
                    <StaffForm
                      action={refundPayment}
                      submit={t("refundSubmit")}
                      label={t("refundFor", { name })}
                    >
                      <input type="hidden" name="id" value={p.id} />
                      <TextField
                        label={t("refundCode")}
                        name="receipt"
                        maxLength={10}
                        autoComplete="off"
                        autoCapitalize="characters"
                      />
                      <ReasonField />
                    </StaffForm>
                  </details>
                ) : null}
              </Panel>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function PaymentsPage(props: PageProps<"/admin/payments">) {
  return (
    <Loading>
      <PaymentsContent {...props} />
    </Loading>
  );
}
