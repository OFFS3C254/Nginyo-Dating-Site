import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/nginyo/empty-state";
import { requireLiveMember } from "@/lib/auth/member";
import { loadDeck } from "@/lib/discovery/deck";
import { loadFilters } from "@/lib/discovery/filters";
import { loadMatchMoment } from "@/lib/matches";
import { loadPremium } from "@/lib/premium";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Deck } from "./deck";
import { FiltersButton } from "./filters-button";

function Banner({ text, href, action }: { text: string; href: string; action: string }) {
  return (
    <p className="mb-3 flex items-center justify-between gap-3 rounded-control border border-line bg-surface px-3 py-1 text-small">
      <span>{text}</span>
      <Link
        href={href}
        className="flex min-h-11 shrink-0 items-center font-semibold text-jacaranda"
      >
        {action}
      </Link>
    </p>
  );
}

/** Until staff approve the selfie, a member sees no one and no one sees them. */
async function NotApproved() {
  const t = await getTranslations("Discover");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("verifications")
    .select("status")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not load the selfie check (${error.code})`);
  return data?.status === "review" ? (
    <EmptyState title={t("waitingTitle")} body={t("waitingBody")} />
  ) : (
    <EmptyState
      title={t("selfieTitle")}
      body={t("selfieBody")}
      action={
        <Link href="/verify" className={buttonVariants()}>
          {t("selfieAction")}
        </Link>
      }
    />
  );
}

async function HeaderFilters() {
  const member = await requireLiveMember();
  if (member.progress.status === "paused" || !member.isVerified) return null;
  return <FiltersButton variant="icon" filters={await loadFilters(member.id)} />;
}

async function DiscoverContent() {
  const member = await requireLiveMember();
  const t = await getTranslations("Discover");
  if (!member.isVerified) return <NotApproved />;

  // Hidden from others, so no cards either: a like nobody can see helps no one.
  if (member.progress.status === "paused") {
    return (
      <>
        <Banner text={t("pausedBanner")} href="/settings" action={t("pausedAction")} />
        <EmptyState title={t("pausedTitle")} body={t("pausedBody")} />
      </>
    );
  }

  const [filters, cards, newMatch, premium] = await Promise.all([
    loadFilters(member.id),
    loadDeck(member.id),
    loadMatchMoment(member.id),
    loadPremium(member.id),
  ]);
  return (
    <>
      {premium.justEnded ? (
        <Banner text={t("premiumEnded")} href="/premium" action={t("renew")} />
      ) : null}
      <Deck
        // Different filters are a different deck
        key={JSON.stringify([filters.values, filters.ownCounty, filters.premium])}
        initialCards={cards}
        newMatch={newMatch}
        premium={premium.active}
        changeFilters={<FiltersButton variant="button" filters={filters} />}
      />
    </>
  );
}

export default async function DiscoverPage() {
  const t = await getTranslations("Discover");
  return (
    <AppShell
      tabs
      actions={
        <Suspense fallback={null}>
          <HeaderFilters />
        </Suspense>
      }
    >
      <h1 className="sr-only">{t("title")}</h1>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <DiscoverContent />
      </Suspense>
    </AppShell>
  );
}
