import { getTranslations } from "next-intl/server";

import { StaffForm, TextField } from "@/components/nginyo/admin/staff-form";
import { Done, Loading, Panel } from "@/components/nginyo/admin/ui";
import { PageHeading } from "@/components/nginyo/auth-shell";
import { Chip } from "@/components/nginyo/form";
import { saveTerm } from "@/lib/admin/actions";
import { requireStaff } from "@/lib/admin/staff";
import { TERM_KINDS } from "@/lib/admin/types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

async function RulesContent({ searchParams }: PageProps<"/admin/rules">) {
  await requireStaff("admin");
  const t = await getTranslations("Admin.rules");
  const { data, error } = await createSupabaseAdminClient()
    .from("banned_terms")
    .select("term, kind, is_active")
    .order("term");
  if (error) throw new Error(`Could not load banned words (${error.code})`);

  return (
    <>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Done searchParams={searchParams} />
      <Panel title={t("add")}>
        {/* A new list is a new form, so the box is empty again */}
        <StaffForm key={data.length} action={saveTerm} submit={t("addSubmit")} label={t("add")}>
          <input type="hidden" name="active" value="yes" />
          <TextField label={t("term")} hint={t("termHint")} name="term" maxLength={60} />
          <fieldset>
            <legend className="mb-2 font-semibold">{t("kind")}</legend>
            <div className="flex flex-wrap gap-2">
              {TERM_KINDS.map((k) => (
                <Chip key={k} type="radio" name="kind" value={k} label={t(`kinds.${k}`)} />
              ))}
            </div>
          </fieldset>
        </StaffForm>
      </Panel>
      {TERM_KINDS.map((kind) => (
        <Panel key={kind} title={t(`kinds.${kind}`)}>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {data
              .filter((row) => row.kind === kind)
              .map((row) => (
                <li
                  key={row.term}
                  className="flex items-center justify-between gap-3 border-b border-line py-1"
                >
                  <span className={row.is_active ? "break-words" : "break-words text-ink-muted"}>
                    {row.is_active ? row.term : t("off", { term: row.term })}
                  </span>
                  <StaffForm
                    action={saveTerm}
                    submit={t(row.is_active ? "switchOff" : "switchOn")}
                    label={t(row.is_active ? "switchOffTerm" : "switchOnTerm", { term: row.term })}
                    variant="ghost"
                    className="gap-0"
                  >
                    <input type="hidden" name="term" value={row.term} />
                    <input type="hidden" name="kind" value={row.kind} />
                    <input type="hidden" name="active" value={row.is_active ? "no" : "yes"} />
                  </StaffForm>
                </li>
              ))}
          </ul>
        </Panel>
      ))}
    </>
  );
}

export default function RulesPage(props: PageProps<"/admin/rules">) {
  return (
    <Loading>
      <RulesContent {...props} />
    </Loading>
  );
}
