import { getTranslations } from "next-intl/server";

import { ReasonField, StaffForm } from "@/components/nginyo/admin/staff-form";
import { Done, Loading, MemberLink, Nothing, Panel, Stamp } from "@/components/nginyo/admin/ui";
import { Chip } from "@/components/nginyo/form";
import { PageHeading } from "@/components/nginyo/auth-shell";
import { decideSelfie } from "@/lib/admin/actions";
import { loadQueue } from "@/lib/admin/queue";
import { requireStaff } from "@/lib/admin/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Nginyo keeps no selfies: staff look the job up in Smile ID's own portal. */
async function SelfiesContent({ searchParams }: PageProps<"/admin/selfies">) {
  await requireStaff();
  const t = await getTranslations("Admin.selfies");
  const queue = await loadQueue("selfie");
  const { data, error } = await createSupabaseAdminClient()
    .from("verifications")
    .select("id, job_id, reason")
    .in(
      "id",
      queue.map((q) => q.id),
    );
  if (error) throw new Error(`Could not load selfie checks (${error.code})`);

  return (
    <>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Done searchParams={searchParams} />
      {queue.length === 0 ? <Nothing>{t("empty")}</Nothing> : null}
      <ul className="flex flex-col gap-6">
        {queue.map((q) => {
          const check = data.find((v) => v.id === q.id);
          return (
            <li key={q.id}>
              <Panel>
                <div className="flex flex-wrap items-center justify-between gap-x-4">
                  <h2>
                    <MemberLink id={q.memberId}>{q.name}</MemberLink>
                  </h2>
                  <span className="text-small text-ink-muted">
                    <Stamp at={q.at} />
                  </span>
                </div>
                <p className="break-all">{t("job", { id: check?.job_id ?? "" })}</p>
                {check?.reason ? <p>{t("reason", { reason: check.reason })}</p> : null}
                <StaffForm
                  action={decideSelfie}
                  submit={t("submit")}
                  label={t("decideOn", { name: q.name })}
                >
                  <input type="hidden" name="id" value={q.id} />
                  <fieldset>
                    <legend className="mb-2 font-semibold">{t("question")}</legend>
                    <div className="flex flex-wrap gap-2">
                      <Chip type="radio" name="pass" value="yes" label={t("pass")} />
                      <Chip type="radio" name="pass" value="no" label={t("refuse")} />
                    </div>
                  </fieldset>
                  <ReasonField />
                </StaffForm>
              </Panel>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function SelfiesPage(props: PageProps<"/admin/selfies">) {
  return (
    <Loading>
      <SelfiesContent {...props} />
    </Loading>
  );
}
