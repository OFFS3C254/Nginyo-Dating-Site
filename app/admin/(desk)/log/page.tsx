import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Loading, MemberLink, Nothing, Stamp, Table } from "@/components/nginyo/admin/ui";
import { PageHeading } from "@/components/nginyo/auth-shell";
import { requireStaff } from "@/lib/admin/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type messages from "@/messages/en.json";

type Messages = typeof messages;
const PAGE = 100;

/** "price kes: 150 to 200", for whatever a change recorded. */
function summary(detail: unknown): string {
  const d = (detail ?? {}) as Record<string, unknown>;
  const show = (v: unknown) => (Array.isArray(v) ? v.join(", ") : String(v));
  const before = d.before as Record<string, unknown> | string | null | undefined;
  const after = d.after as Record<string, unknown> | string | null | undefined;
  if (after && typeof after === "object") {
    return Object.entries(after)
      .filter(([k, v]) => !before || show((before as Record<string, unknown>)[k]) !== show(v))
      .map(([k, v]) => {
        const old = before ? `${show((before as Record<string, unknown>)[k])} → ` : "";
        return `${k.replaceAll("_", " ")}: ${old}${show(v)}`;
      })
      .join("; ");
  }
  return Object.entries(d)
    .filter(([k, v]) => v !== null && k !== "member_id")
    .map(([k, v]) => `${k}: ${show(v)}`)
    .join("; ");
}

async function LogContent({ searchParams }: PageProps<"/admin/log">) {
  await requireStaff("owner");
  const t = await getTranslations("Admin.log");
  const { before } = await searchParams;
  let query = createSupabaseAdminClient()
    .from("audit_log")
    .select("id, staff_name, action, target_kind, target_id, reason, detail, created_at")
    .order("id", { ascending: false })
    .limit(PAGE);
  if (typeof before === "string" && /^\d{1,15}$/.test(before))
    query = query.lt("id", Number(before));
  const { data, error } = await query;
  if (error) throw new Error(`Could not load the audit log (${error.code})`);

  return (
    <>
      <PageHeading title={t("title")} intro={t("intro")} />
      {data.length === 0 ? (
        <Nothing>{t("empty")}</Nothing>
      ) : (
        <Table label={t("title")} head={[t("when"), t("who"), t("what"), t("about"), t("why")]}>
          {data.map((row) => {
            const member =
              row.target_kind === "member"
                ? row.target_id
                : ((row.detail as { member_id?: string } | null)?.member_id ?? null);
            return (
              <tr key={row.id}>
                <td>
                  <Stamp at={row.created_at} />
                </td>
                <td>{row.staff_name}</td>
                <td>{t(`actions.${row.action as keyof Messages["Admin"]["log"]["actions"]}`)}</td>
                <td className="min-w-48">
                  {member ? (
                    <MemberLink id={member}>{t("openMember")}</MemberLink>
                  ) : row.target_kind === "term" ? (
                    row.target_id
                  ) : null}
                  <span className="block break-words">{summary(row.detail)}</span>
                </td>
                <td className="min-w-48 break-words">{row.reason}</td>
              </tr>
            );
          })}
        </Table>
      )}
      {data.length === PAGE ? (
        <Link
          href={`/admin/log?before=${data[data.length - 1].id}`}
          className="flex min-h-11 items-center self-start font-semibold text-jacaranda"
        >
          {t("older")}
        </Link>
      ) : null}
    </>
  );
}

export default function LogPage(props: PageProps<"/admin/log">) {
  return (
    <Loading>
      <LogContent {...props} />
    </Loading>
  );
}
