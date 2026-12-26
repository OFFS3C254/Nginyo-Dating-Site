import { getTranslations } from "next-intl/server";

import { DecisionForm } from "@/components/nginyo/admin/staff-form";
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
import { decide } from "@/lib/admin/actions";
import { loadQueue } from "@/lib/admin/queue";
import { requireStaff } from "@/lib/admin/staff";
import { evidenceSchema } from "@/lib/admin/types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

async function ReportsContent({ searchParams }: PageProps<"/admin/reports">) {
  const staff = await requireStaff();
  const t = await getTranslations("Admin.reports");
  const tReason = await getTranslations("Admin.decide.categories");
  const [queue, holds] = await Promise.all([loadQueue("report"), loadQueue("hold")]);
  const { data, error } = await createSupabaseAdminClient()
    .from("reports")
    .select("id, reported_id, reported_name, reported_bio, reason, details, evidence, created_at")
    .in(
      "id",
      queue.map((q) => q.id),
    );
  if (error) throw new Error(`Could not load reports (${error.code})`);
  const reports = queue.flatMap((q) => data.find((r) => r.id === q.id) ?? []);

  return (
    <>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Done searchParams={searchParams} />
      {holds.length > 0 ? (
        <Panel title={t("holds")}>
          <p className="text-ink-muted">{t("holdsBody")}</p>
          <ul className="divide-y divide-line">
            {holds.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-x-4">
                <MemberLink id={h.memberId}>{h.name}</MemberLink>
                <span className="text-small text-ink-muted">
                  <Stamp at={h.at} />
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
      {reports.length === 0 && holds.length === 0 ? <Nothing>{t("empty")}</Nothing> : null}
      <ul className="flex flex-col gap-6">
        {reports.map((r) => {
          const evidence = evidenceSchema.parse(r.evidence);
          const minor = r.reason === "under_18";
          return (
            <li key={r.id}>
              <Panel>
                <div className="flex flex-wrap items-center justify-between gap-x-4">
                  <h2>
                    <MemberLink id={r.reported_id}>{r.reported_name}</MemberLink>
                  </h2>
                  <span className="text-small text-ink-muted">
                    <Stamp at={r.created_at} />
                  </span>
                </div>
                <Status tone={minor ? "bad" : "waiting"}>{tReason(r.reason)}</Status>
                {r.details ? (
                  <div>
                    <h3 className="font-semibold">{t("details")}</h3>
                    <p className="break-words whitespace-pre-wrap">{r.details}</p>
                  </div>
                ) : null}
                {r.reported_bio ? (
                  <div>
                    <h3 className="font-semibold">{t("bio")}</h3>
                    <p className="break-words">{r.reported_bio}</p>
                  </div>
                ) : null}
                {evidence.length > 0 ? (
                  <details>
                    <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-jacaranda">
                      {t("messages", { count: evidence.length })}
                    </summary>
                    <ol className="flex flex-col gap-2">
                      {evidence.map((m, i) => (
                        <li key={i} className="break-words">
                          <span className="font-semibold">
                            {m.from === "reported" ? r.reported_name : t("reporter")}
                          </span>{" "}
                          <span className="text-small text-ink-muted">
                            <Stamp at={m.sent_at} />
                          </span>
                          <br />
                          {m.body}
                        </li>
                      ))}
                    </ol>
                  </details>
                ) : (
                  <p className="text-small text-ink-muted">{t("noMessages")}</p>
                )}
                {minor && staff.role !== "owner" ? (
                  <p className="font-semibold">{t("ownerDecides")}</p>
                ) : (
                  <DecisionForm
                    action={decide}
                    kind="report"
                    id={r.id}
                    category={r.reason}
                    choices={
                      !r.reported_id
                        ? ["dismiss"]
                        : minor
                          ? ["dismiss", "ban"]
                          : ["dismiss", "warn", "suspend", "ban"]
                    }
                    label={t("decideOn", { name: r.reported_name })}
                  />
                )}
              </Panel>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function ReportsPage(props: PageProps<"/admin/reports">) {
  return (
    <Loading>
      <ReportsContent {...props} />
    </Loading>
  );
}
