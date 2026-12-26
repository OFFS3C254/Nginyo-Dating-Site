import { getTranslations } from "next-intl/server";
import { z } from "zod";

import {
  Loading,
  MEMBER_TONE,
  MemberLink,
  Nothing,
  Stamp,
  Status,
  Table,
} from "@/components/nginyo/admin/ui";
import { PageHeading } from "@/components/nginyo/auth-shell";
import { inputClass } from "@/components/nginyo/form";
import { Button } from "@/components/ui/button";
import { requireStaff } from "@/lib/admin/staff";
import { normalizeKenyanPhone } from "@/lib/phone";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

async function findMembers(staffId: string, q: string) {
  const id = z.uuid().safeParse(q);
  const phone = normalizeKenyanPhone(q);
  const { data, error } = await createSupabaseAdminClient().rpc("staff_find_members", {
    p_staff_id: staffId,
    p_id: id.success ? id.data : null!,
    p_phone: phone ?? null!,
    p_name: id.success || phone ? null! : q,
  });
  if (error) throw new Error(`Could not search members (${error.code})`);
  return data;
}

async function MembersContent({ searchParams }: PageProps<"/admin/members">) {
  const staff = await requireStaff();
  const t = await getTranslations("Admin.members");
  const tStatus = await getTranslations("Admin.status");
  const { q: raw } = await searchParams;
  const q = typeof raw === "string" ? raw.trim().slice(0, 60) : "";
  const members = q ? await findMembers(staff.id, q) : null;

  return (
    <>
      <PageHeading title={t("title")} />
      <form role="search" className="flex flex-col gap-2">
        <label htmlFor="q" className="font-semibold">
          {t("search")}
        </label>
        <p id="q-hint" className="text-small text-ink-muted">
          {t("searchHint")}
        </p>
        <div className="flex gap-2">
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            aria-describedby="q-hint"
            className={inputClass}
          />
          <Button type="submit">{t("submit")}</Button>
        </div>
      </form>
      {members?.length === 0 ? <Nothing>{t("empty")}</Nothing> : null}
      {members?.length ? (
        <Table
          label={t("results")}
          head={[t("name"), t("status"), t("phone"), t("town"), t("joined")]}
        >
          {members.map((m) => (
            <tr key={m.id}>
              <td>
                <MemberLink id={m.id}>{m.first_name}</MemberLink>
              </td>
              <td>
                <Status tone={m.deleted ? "off" : MEMBER_TONE[m.status]}>
                  {tStatus(m.deleted ? "deleted" : m.status)}
                </Status>
              </td>
              <td className="whitespace-nowrap">{m.phone}</td>
              <td>{m.town}</td>
              <td>
                <Stamp at={m.joined_at} />
              </td>
            </tr>
          ))}
        </Table>
      ) : null}
    </>
  );
}

export default function MembersPage(props: PageProps<"/admin/members">) {
  return (
    <Loading>
      <MembersContent {...props} />
    </Loading>
  );
}
