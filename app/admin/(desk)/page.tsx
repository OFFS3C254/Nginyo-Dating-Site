import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { PageHeading } from "@/components/nginyo/auth-shell";
import { Loading, Panel } from "@/components/nginyo/admin/ui";
import { requireStaff } from "@/lib/admin/staff";
import { overviewSchema } from "@/lib/admin/types";
import { formatKes } from "@/lib/premium/format";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-1">
      <dt className="text-small text-ink-muted">{label}</dt>
      <dd className="text-h2 font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

async function OverviewContent() {
  const staff = await requireStaff();
  const t = await getTranslations("Admin.overview");
  const { data, error } = await createSupabaseAdminClient().rpc("staff_overview", {
    p_staff_id: staff.id,
  });
  if (error) throw new Error(`Could not load the overview (${error.code})`);
  const o = overviewSchema.parse(data);
  const waiting = (kind: string) => o.waiting[kind] ?? 0;
  const queues = [
    ["reports", "/admin/reports", waiting("report") + waiting("hold")],
    ["messages", "/admin/messages", waiting("message")],
    ["photos", "/admin/photos", waiting("photo")],
    ["selfies", "/admin/selfies", waiting("selfie")],
  ] as const;

  return (
    <>
      <PageHeading title={t("title")} />
      <Panel title={t("waiting")}>
        <ul className="divide-y divide-line">
          {queues.map(([key, href, count]) => (
            <li key={key}>
              <Link
                href={href}
                className="flex min-h-11 items-center justify-between gap-3 font-semibold"
              >
                {t(key)}
                <span
                  className={count > 0 ? "text-flame tabular-nums" : "text-ink-muted tabular-nums"}
                >
                  {count}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title={t("members")}>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Figure label={t("signupsToday")} value={formatKes(o.signups_today)} />
          <Figure label={t("activeMembers")} value={formatKes(o.members)} />
          <Figure label={t("verified")} value={formatKes(o.verified)} />
          <Figure label={t("premium")} value={formatKes(o.premium)} />
        </dl>
      </Panel>
      {o.revenue_today !== undefined ? (
        <Panel title={t("money")}>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Figure
              label={t("revenueToday")}
              value={t("kes", { amount: formatKes(o.revenue_today) })}
            />
            <Figure
              label={t("revenue30")}
              value={t("kes", { amount: formatKes(o.revenue_30_days ?? 0) })}
            />
            <Figure label={t("unclear")} value={formatKes(o.unclear_payments ?? 0)} />
          </dl>
        </Panel>
      ) : null}
    </>
  );
}

export default function OverviewPage() {
  return (
    <Loading>
      <OverviewContent />
    </Loading>
  );
}
