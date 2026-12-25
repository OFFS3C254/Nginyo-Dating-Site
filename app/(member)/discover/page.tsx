import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { EmptyState } from "@/components/nginyo/empty-state";
import { requireLiveMember } from "@/lib/auth/member";

async function Notices() {
  const member = await requireLiveMember();
  const t = await getTranslations("Discover");
  return (
    <div className="flex flex-col gap-3">
      {member.progress.status === "paused" ? (
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface p-3">
          <span>{t("pausedBanner")}</span>
          <Link
            href="/settings"
            className="flex min-h-11 items-center font-semibold text-jacaranda"
          >
            {t("pausedAction")}
          </Link>
        </p>
      ) : null}
      {member.isVerified ? null : (
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface p-3">
          <span>{t("verifyBanner")}</span>
          <Link href="/verify" className="flex min-h-11 items-center font-semibold text-jacaranda">
            {t("verifyAction")}
          </Link>
        </p>
      )}
    </div>
  );
}

/** Phase 2: still an empty Discover. The card deck arrives in Phase 3. */
export default async function DiscoverPage() {
  const t = await getTranslations("Discover");
  return (
    <AppShell tabs>
      <h1 className="sr-only">{t("title")}</h1>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <Notices />
        <EmptyState title={t("emptyTitle")} body={t("emptyBody")} />
      </Suspense>
    </AppShell>
  );
}
