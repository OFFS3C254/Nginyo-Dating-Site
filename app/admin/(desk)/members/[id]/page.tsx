import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import {
  DecisionForm,
  ReasonField,
  StaffForm,
  TextField,
} from "@/components/nginyo/admin/staff-form";
import {
  Done,
  Loading,
  MEMBER_TONE,
  Nothing,
  Panel,
  Stamp,
  Status,
  Table,
} from "@/components/nginyo/admin/ui";
import { PageHeading } from "@/components/nginyo/auth-shell";
import { decide, decidePhoto, grantPremium, removeBio } from "@/lib/admin/actions";
import { requireStaff } from "@/lib/admin/staff";
import { recordSchema, type MemberRecord } from "@/lib/admin/types";
import { formatKenyanPhone } from "@/lib/phone";
import { signPhotos } from "@/lib/photos/sign";
import { formatDate, formatKes } from "@/lib/premium/format";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

async function loadRecord(staffId: string, id: string): Promise<MemberRecord> {
  if (!z.uuid().safeParse(id).success) notFound();
  const { data, error } = await createSupabaseAdminClient().rpc("staff_member_record", {
    p_staff_id: staffId,
    p_member_id: id,
  });
  if (error?.code === "NG034") notFound();
  if (error) throw new Error(`Could not load a member (${error.code})`);
  return recordSchema.parse(data);
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-small text-ink-muted">{label}</dt>
      <dd className="break-words [&_time]:whitespace-normal">{children}</dd>
    </div>
  );
}

async function MemberContent({ params, searchParams }: PageProps<"/admin/members/[id]">) {
  const staff = await requireStaff();
  const { id } = await params;
  const m = await loadRecord(staff.id, id);
  const [t, tStatus, tCategory, tDone, tBasics, urls] = await Promise.all([
    getTranslations("Admin.member"),
    getTranslations("Admin.status"),
    getTranslations("Admin.decide.categories"),
    getTranslations("Admin.log.actions"),
    getTranslations("Basics"),
    signPhotos(m.photos.map((p) => p.path)),
  ]);

  const owner = staff.role === "owner";
  const minor = m.hold?.category === "under_18";
  const held = m.status === "suspended" || m.status === "banned";
  const locked =
    m.id === staff.id || (!owner && (m.is_staff || minor))
      ? t(m.id === staff.id || m.is_staff ? "staffAccount" : "ownerDecides")
      : null;
  const choices = held
    ? ([
        ...(m.status === "suspended" ? ["ban"] : []),
        ...(m.status === "banned" && staff.role === "moderator" ? [] : ["lift"]),
      ] as ("ban" | "lift")[])
    : (["warn", "suspend", "ban"] as const).slice();

  return (
    <>
      <PageHeading
        title={m.age ? t("titleAge", { name: m.first_name, age: m.age }) : m.first_name}
      />
      <Done searchParams={searchParams} />

      <Panel title={t("about")}>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Fact label={t("status")}>
            <Status tone={m.deleted_at ? "off" : MEMBER_TONE[m.status]}>
              {tStatus(m.deleted_at ? "deleted" : m.status)}
            </Status>
          </Fact>
          {m.hold ? (
            <Fact label={t("hold")}>
              {tCategory(m.hold.category)}
              {m.hold.until ? `, ${t("until", { date: formatDate(m.hold.until) })}` : null}
            </Fact>
          ) : null}
          <Fact label={t("verified")}>{t(m.is_verified ? "yes" : "no")}</Fact>
          <Fact label={t("phone")}>
            {!m.phone
              ? t("none")
              : staff.role === "moderator"
                ? m.phone
                : formatKenyanPhone(m.phone)}
          </Fact>
          <Fact label={t("gender")}>
            {m.gender_self_described ?? tBasics(`genders.${m.gender}`)}
          </Fact>
          <Fact label={t("lookingFor")}>
            {m.looking_for.map((l) => tBasics(`lookingForOptions.${l}`)).join(", ")}
          </Fact>
          <Fact label={t("town")}>{m.town}</Fact>
          <Fact label={t("joined")}>
            <Stamp at={m.joined_at} />
          </Fact>
          <Fact label={t("lastActive")}>
            {m.last_active_at ? <Stamp at={m.last_active_at} /> : t("none")}
          </Fact>
          <Fact label={t("premium")}>
            {m.premium_until ? t("until", { date: formatDate(m.premium_until) }) : t("no")}
          </Fact>
          <Fact label={t("reportsMade")}>{m.reports_made}</Fact>
          <Fact label={t("flags")}>{m.flags}</Fact>
        </dl>
        <p className="text-small break-all text-ink-muted">{t("id", { id: m.id })}</p>
      </Panel>

      <Panel title={t("decide")}>
        {locked ? (
          <p>{locked}</p>
        ) : choices.length === 0 ? (
          <p>{t("adminLifts")}</p>
        ) : (
          <DecisionForm
            key={m.status}
            action={decide}
            kind="member"
            id={m.id}
            category={m.hold?.category}
            choices={choices}
            label={t("decide")}
          />
        )}
      </Panel>

      <Panel title={t("record")}>
        {m.actions.length === 0 ? <Nothing>{t("noActions")}</Nothing> : null}
        <ul className="divide-y divide-line">
          {m.actions.map((a, i) => (
            <li key={i} className="py-2">
              <p className="font-semibold">
                {tDone(a.action)}
                {a.category ? `: ${tCategory(a.category)}` : null}
              </p>
              <p className="break-words">{a.reason}</p>
              <p className="text-small text-ink-muted">
                {a.staff_name}, <Stamp at={a.created_at} />
              </p>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={t("reports")}>
        {m.reports.length === 0 ? <Nothing>{t("noReports")}</Nothing> : null}
        <ul className="divide-y divide-line">
          {m.reports.map((r) => (
            <li key={r.id} className="flex flex-wrap justify-between gap-x-4 py-2">
              <Status tone={r.status === "open" ? "waiting" : "off"}>
                {t(r.status === "open" ? "openReport" : "closedReport", {
                  reason: tCategory(r.reason),
                })}
              </Status>
              <span className="text-small text-ink-muted">
                <Stamp at={r.created_at} />
              </span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={t("bio")}>
        {m.bio ? (
          <>
            <p className="break-words">{m.bio}</p>
            <StaffForm action={removeBio} submit={t("removeBio")} label={t("removeBio")}>
              <input type="hidden" name="id" value={m.id} />
              <ReasonField />
            </StaffForm>
          </>
        ) : (
          <Nothing>{t("noBio")}</Nothing>
        )}
      </Panel>

      <Panel title={t("photos")}>
        {m.photos.length === 0 ? <Nothing>{t("noPhotos")}</Nothing> : null}
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {m.photos.map((p, i) => (
            <li key={p.id} className="flex flex-col gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed links */}
              <img
                src={urls.get(p.path) ?? ""}
                alt={t("photoAlt", { name: m.first_name, n: i + 1 })}
                className="aspect-[3/4] w-full rounded-control bg-jacaranda-mist object-cover"
              />
              <Status tone={p.status === "approved" ? "good" : "waiting"}>
                {t(p.status === "approved" ? "photoApproved" : "photoWaiting")}
              </Status>
              <details>
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-jacaranda">
                  {t("removePhoto", { n: i + 1 })}
                </summary>
                <StaffForm
                  action={decidePhoto}
                  submit={t("removePhotoSubmit")}
                  label={t("removePhoto", { n: i + 1 })}
                >
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="approve" value="no" />
                  <ReasonField />
                </StaffForm>
              </details>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={t("selfies")}>
        {m.selfies.length === 0 ? <Nothing>{t("noSelfies")}</Nothing> : null}
        <ul className="divide-y divide-line">
          {m.selfies.map((s) => (
            <li key={s.id} className="flex flex-wrap justify-between gap-x-4 py-2">
              <span>{t(`selfie.${s.status}`)}</span>
              <span className="text-small text-ink-muted">
                <Stamp at={s.created_at} />
              </span>
            </li>
          ))}
        </ul>
      </Panel>

      {m.payments && m.grants ? (
        <Panel title={t("payments")}>
          {m.payments.length === 0 ? (
            <Nothing>{t("noPayments")}</Nothing>
          ) : (
            <Table
              label={t("payments")}
              head={[t("plan"), t("amount"), t("status"), t("receipt"), t("date")]}
            >
              {m.payments.map((p) => (
                <tr key={p.id}>
                  <td>{p.plan_name}</td>
                  <td>{formatKes(p.amount_kes)}</td>
                  <td>{tStatus(p.refunded_at ? "refunded" : p.status)}</td>
                  <td>{p.receipt ?? t("none")}</td>
                  <td>
                    <Stamp at={p.created_at} />
                  </td>
                </tr>
              ))}
            </Table>
          )}
          {m.grants.map((g, i) => (
            <p key={i} className="break-words">
              {t("grant", { days: g.days, name: g.staff_name, date: formatDate(g.created_at) })}{" "}
              {g.reason}
            </p>
          ))}
          {m.id === staff.id ? null : (
            <StaffForm action={grantPremium} submit={t("grantSubmit")} label={t("grantSubmit")}>
              <input type="hidden" name="id" value={m.id} />
              <TextField
                label={t("grantDays")}
                hint={t("grantHint")}
                name="days"
                inputMode="numeric"
                autoComplete="off"
              />
              <ReasonField />
            </StaffForm>
          )}
        </Panel>
      ) : null}
    </>
  );
}

export default function MemberPage(props: PageProps<"/admin/members/[id]">) {
  return (
    <Loading>
      <MemberContent {...props} />
    </Loading>
  );
}
