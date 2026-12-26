import { getTranslations } from "next-intl/server";

import { StaffForm, TextField } from "@/components/nginyo/admin/staff-form";
import { Done, Loading, Panel } from "@/components/nginyo/admin/ui";
import { PageHeading } from "@/components/nginyo/auth-shell";
import { Chip } from "@/components/nginyo/form";
import { addStaff, removeStaff, resetAuthenticator } from "@/lib/admin/actions";
import { requireStaff } from "@/lib/admin/staff";
import { STAFF_ROLES } from "@/lib/admin/types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

async function TeamContent({ searchParams }: PageProps<"/admin/team">) {
  const me = await requireStaff("owner");
  const t = await getTranslations("Admin.team");
  const tRole = await getTranslations("Admin.roles");
  const { data, error } = await createSupabaseAdminClient()
    .from("staff")
    .select("user_id, name, role")
    .order("created_at");
  if (error) throw new Error(`Could not load the team (${error.code})`);

  return (
    <>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Done searchParams={searchParams} />
      <Panel title={t("people")}>
        <ul className="divide-y divide-line">
          {data.map((s) => (
            <li
              key={s.user_id}
              className="flex flex-wrap items-center justify-between gap-x-4 py-2"
            >
              <span>
                <span className="font-semibold">{s.name}</span>
                <br />
                <span className="text-small text-ink-muted">{tRole(s.role)}</span>
              </span>
              {s.user_id === me.id ? (
                <span className="text-ink-muted">{t("you")}</span>
              ) : (
                <span className="flex flex-wrap">
                  <StaffForm
                    action={resetAuthenticator}
                    submit={t("reset")}
                    label={t("resetFor", { name: s.name })}
                    variant="ghost"
                    className="gap-0"
                  >
                    <input type="hidden" name="id" value={s.user_id} />
                  </StaffForm>
                  <StaffForm
                    action={removeStaff}
                    submit={t("remove")}
                    label={t("removeFor", { name: s.name })}
                    variant="ghost"
                    className="gap-0"
                  >
                    <input type="hidden" name="id" value={s.user_id} />
                  </StaffForm>
                </span>
              )}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title={t("add")}>
        <p className="text-ink-muted">{t("addHint")}</p>
        <StaffForm key={data.length} action={addStaff} submit={t("addSubmit")} label={t("add")}>
          <TextField label={t("name")} name="name" maxLength={60} autoComplete="off" />
          <TextField label={t("email")} name="email" type="email" autoComplete="off" />
          <fieldset>
            <legend className="mb-2 font-semibold">{t("role")}</legend>
            <div className="flex flex-wrap gap-2">
              {STAFF_ROLES.map((r) => (
                <Chip key={r} type="radio" name="role" value={r} label={tRole(r)} />
              ))}
            </div>
          </fieldset>
        </StaffForm>
      </Panel>
    </>
  );
}

export default function TeamPage(props: PageProps<"/admin/team">) {
  return (
    <Loading>
      <TeamContent {...props} />
    </Loading>
  );
}
