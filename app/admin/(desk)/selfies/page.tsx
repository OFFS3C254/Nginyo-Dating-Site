import { getTranslations } from "next-intl/server";

import { ReasonField, StaffForm } from "@/components/nginyo/admin/staff-form";
import { Done, Loading, MemberLink, Nothing, Panel, Stamp } from "@/components/nginyo/admin/ui";
import { PageHeading } from "@/components/nginyo/auth-shell";
import { decideSelfie } from "@/lib/admin/actions";
import { loadQueue } from "@/lib/admin/queue";
import { requireStaff } from "@/lib/admin/staff";
import { ageOn, nairobiToday, parseCalendarDate } from "@/lib/age";
import { signPhotos } from "@/lib/photos/sign";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { POSES } from "@/lib/verification/pose";
import { selfiePaths } from "@/lib/verification/service";

async function loadChecks(ids: string[], memberIds: string[]) {
  const admin = createSupabaseAdminClient();
  const [checks, photos, dates] = await Promise.all([
    admin.from("verifications").select("id, user_id, job_id, pose").in("id", ids),
    admin
      .from("photos")
      .select("user_id, storage_path")
      .in("user_id", memberIds)
      .eq("status", "approved")
      .order("position"),
    admin.from("profile_private").select("user_id, date_of_birth").in("user_id", memberIds),
  ]);
  const error = checks.error ?? photos.error ?? dates.error;
  if (error) throw new Error(`Could not load selfie checks (${error.code})`);
  const [selfieUrls, photoUrls] = await Promise.all([
    signPhotos(
      checks.data!.flatMap((c) => [...selfiePaths(c.user_id, c.job_id)]),
      "selfies",
    ),
    signPhotos(photos.data!.map((p) => p.storage_path)),
  ]);
  const today = nairobiToday();
  return new Map(
    checks.data!.map((c) => {
      const born = parseCalendarDate(
        dates.data!.find((d) => d.user_id === c.user_id)?.date_of_birth ?? "",
      );
      return [
        c.id,
        {
          selfies: selfiePaths(c.user_id, c.job_id).map((path) => selfieUrls.get(path) ?? ""),
          photos: photos
            .data!.filter((p) => p.user_id === c.user_id)
            .map((p) => photoUrls.get(p.storage_path) ?? ""),
          pose: POSES.find((p) => p === c.pose),
          age: born ? ageOn(born, today) : null, // staff see an age, never the date
        },
      ];
    }),
  );
}

function Pictures({ title, urls, alt }: { title: string; urls: string[]; alt: string }) {
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="font-semibold">{title}</figcaption>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {urls.map((url, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed links
          <img
            key={i}
            src={url}
            alt={`${alt} ${i + 1}`}
            className="aspect-[3/4] w-full rounded-control bg-jacaranda-mist object-contain"
          />
        ))}
      </div>
    </figure>
  );
}

/** Staff compare each selfie with the member's photos. Deciding deletes the selfie. */
async function SelfiesContent({ searchParams }: PageProps<"/admin/selfies">) {
  await requireStaff();
  const t = await getTranslations("Admin.selfies");
  const tPose = await getTranslations("Selfie.poses");
  const queue = await loadQueue("selfie");
  const checks = await loadChecks(
    queue.map((q) => q.id),
    queue.map((q) => q.memberId!),
  );

  return (
    <>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Done searchParams={searchParams} />
      {queue.length === 0 ? (
        <Nothing>{t("empty")}</Nothing>
      ) : (
        <ul className="mb-6 flex list-disc flex-col gap-1 pl-5">
          <li>{t("look.same")}</li>
          <li>{t("look.pose")}</li>
          <li>{t("look.adult")}</li>
        </ul>
      )}
      <ul className="flex flex-col gap-6">
        {queue.map((q) => {
          const check = checks.get(q.id);
          if (!check) return null; // decided a moment ago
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
                <p>
                  {check.age === null ? null : t("age", { age: check.age })}{" "}
                  {check.pose ? t("pose", { pose: tPose(check.pose) }) : null}
                </p>
                <div className="grid gap-6 lg:grid-cols-2">
                  <Pictures
                    title={t("selfies")}
                    urls={check.selfies}
                    alt={t("selfieAlt", { name: q.name })}
                  />
                  <Pictures
                    title={t("photos")}
                    urls={check.photos}
                    alt={t("photoAlt", { name: q.name })}
                  />
                </div>
                <StaffForm
                  action={decideSelfie}
                  submit={t("approve")}
                  label={t("approveFor", { name: q.name })}
                >
                  <input type="hidden" name="id" value={q.id} />
                  <input type="hidden" name="pass" value="yes" />
                </StaffForm>
                <StaffForm
                  action={decideSelfie}
                  submit={t("refuse")}
                  label={t("refuseFor", { name: q.name })}
                >
                  <input type="hidden" name="id" value={q.id} />
                  <input type="hidden" name="pass" value="no" />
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
