import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Settings } from "lucide-react";

import { AppShell } from "@/components/nginyo/auth-shell";
import { FormStatus } from "@/components/nginyo/form";
import { ProfileView } from "@/components/nginyo/profile-view";
import { buttonVariants } from "@/components/ui/button";
import { requireLiveMember } from "@/lib/auth/member";
import { loadPremium } from "@/lib/premium";
import { formatDate } from "@/lib/premium/format";
import { loadOwnProfile } from "@/lib/profile/own";

async function OwnProfile({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const member = await requireLiveMember();
  const { saved } = await searchParams;
  const t = await getTranslations("Profile");
  const [{ view }, premium] = await Promise.all([
    loadOwnProfile(member.id),
    loadPremium(member.id),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <FormStatus>{saved ? t("saved") : undefined}</FormStatus>
      <p className="text-small text-ink-muted">{t("preview")}</p>
      <ProfileView profile={view} />
      {view.isVerified ? null : (
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface p-3">
          <span>{t("notVerified")}</span>
          <Link href="/verify" className="flex min-h-11 items-center font-semibold text-jacaranda">
            {t("verify")}
          </Link>
        </p>
      )}
      <p className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface p-3">
        <span>
          {premium.active && premium.endsAt
            ? t("premiumUntil", { date: formatDate(premium.endsAt) })
            : t("premiumOffer")}
        </span>
        <Link href="/premium" className="flex min-h-11 items-center font-semibold text-jacaranda">
          {t(premium.active ? "premiumRenew" : "premiumSee")}
        </Link>
      </p>
      <div className="flex flex-col gap-3">
        <Link href="/profile/edit" className={buttonVariants()}>
          {t("edit")}
        </Link>
        <Link href="/profile/photos" className={buttonVariants({ variant: "secondary" })}>
          {t("photos")}
        </Link>
      </div>
    </div>
  );
}

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const t = await getTranslations("Profile");
  return (
    <AppShell
      tabs
      actions={
        <Link
          href="/settings"
          aria-label={t("settings")}
          className="grid size-11 place-items-center rounded-control text-jacaranda hover:bg-jacaranda-mist"
        >
          <Settings aria-hidden="true" className="size-6" />
        </Link>
      }
    >
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <OwnProfile searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}
