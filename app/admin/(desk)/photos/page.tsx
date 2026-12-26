import { getTranslations } from "next-intl/server";

import { ReasonField, StaffForm } from "@/components/nginyo/admin/staff-form";
import { Done, Loading, MemberLink, Nothing, Panel, Stamp } from "@/components/nginyo/admin/ui";
import { PageHeading } from "@/components/nginyo/auth-shell";
import { decidePhoto } from "@/lib/admin/actions";
import { loadQueue } from "@/lib/admin/queue";
import { requireStaff } from "@/lib/admin/staff";
import { signPhotos } from "@/lib/photos/sign";

async function PhotosContent({ searchParams }: PageProps<"/admin/photos">) {
  await requireStaff();
  const t = await getTranslations("Admin.photos");
  const queue = await loadQueue("photo");
  const path = (p: { id: string; memberId: string | null }) => `${p.memberId}/${p.id}.webp`;
  const urls = await signPhotos(queue.map(path));

  return (
    <>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Done searchParams={searchParams} />
      {queue.length === 0 ? <Nothing>{t("empty")}</Nothing> : null}
      <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {queue.map((p) => (
          <li key={p.id}>
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <h2>
                  <MemberLink id={p.memberId}>{p.name}</MemberLink>
                </h2>
                <span className="text-small text-ink-muted">
                  <Stamp at={p.at} />
                </span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed links */}
              <img
                src={urls.get(path(p)) ?? ""}
                alt={t("alt", { name: p.name })}
                className="aspect-[3/4] w-full rounded-control bg-jacaranda-mist object-contain"
              />
              <StaffForm
                action={decidePhoto}
                submit={t("approve")}
                label={t("approveFor", { name: p.name })}
              >
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="approve" value="yes" />
              </StaffForm>
              <StaffForm
                action={decidePhoto}
                submit={t("remove")}
                label={t("removeFor", { name: p.name })}
              >
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="approve" value="no" />
                <ReasonField />
              </StaffForm>
            </Panel>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function PhotosPage(props: PageProps<"/admin/photos">) {
  return (
    <Loading>
      <PhotosContent {...props} />
    </Loading>
  );
}
