import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { Blossom } from "@/components/nginyo/brand-mark";
import { LogOutButton } from "@/components/nginyo/log-out-button";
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
    <AppShell actions={<LogOutButton />}>
      <h1 className="sr-only">{t("title")}</h1>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <Notices />
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <Blossom className="size-16" petal="var(--jacaranda-mist)" centre="var(--jacaranda)" />
          <h2 className="font-display text-h2 font-semibold">{t("emptyTitle")}</h2>
          <p className="max-w-[32ch] text-ink-muted">{t("emptyBody")}</p>
        </div>
      </Suspense>
    </AppShell>
  );
}
