import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Heart, SlidersHorizontal, Undo2, UsersRound } from "lucide-react";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { requireLiveMember } from "@/lib/auth/member";
import { getPaymentProvider } from "@/lib/payments";
import { getActivePlans } from "@/lib/plans";
import { loadPremium } from "@/lib/premium";
import { formatDate, formatKes } from "@/lib/premium/format";
import { pricePerDay } from "@/lib/pricing";
import { PayForm } from "./pay-form";

const BENEFITS = [
  { key: "likes", Icon: Heart },
  { key: "likedYou", Icon: UsersRound },
  { key: "filters", Icon: SlidersHorizontal },
  { key: "undo", Icon: Undo2 },
] as const;

async function Checkout({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const member = await requireLiveMember();
  const t = await getTranslations("Premium");
  const [{ plan: chosen }, premium, plans] = await Promise.all([
    searchParams,
    loadPremium(member.id),
    getActivePlans(),
  ]);
  const perDay = (plans ?? []).map((p) => pricePerDay(p.price_kes, p.duration_days));
  const best = perDay.length > 1 ? Math.min(...perDay) : null;

  return (
    <div className="flex flex-col gap-6">
      {premium.active && premium.endsAt ? (
        <div className="flex flex-col gap-1 rounded-control border border-line bg-surface p-4">
          <p className="font-semibold">{t("activeUntil", { date: formatDate(premium.endsAt) })}</p>
          <p className="text-small text-ink-muted">{t("renewEarly")}</p>
        </div>
      ) : null}
      {!member.isVerified ? (
        <p role="status" className="rounded-control border border-line bg-surface p-4">
          {t("errors.notApproved")}
        </p>
      ) : !plans?.length || !getPaymentProvider() ? (
        <p role="status" className="rounded-control border border-line bg-surface p-4">
          {t("errors.unavailable")}
        </p>
      ) : (
        <PayForm
          key={chosen} // the page is kept between visits, with its old choice
          chosen={chosen}
          plans={plans.map((p, i) => ({
            id: p.id,
            name: p.name,
            price: p.price_kes,
            priceText: t("price", { price: formatKes(p.price_kes) }),
            perDayText: t("perDay", { perDay: formatKes(perDay[i]) }),
            bestRate: perDay[i] === best,
          }))}
        />
      )}
    </div>
  );
}

export default async function PremiumPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const t = await getTranslations("Premium");
  return (
    <AppShell tabs>
      <PageHeading title={t("title")} intro={t("intro")} />
      <ul className="mb-8 flex flex-col gap-3">
        {BENEFITS.map(({ key, Icon }) => (
          <li key={key} className="flex items-start gap-3">
            <Icon
              aria-hidden="true"
              className="size-6 shrink-0 text-jacaranda"
              strokeWidth={1.75}
            />
            {t(`benefits.${key}`)}
          </li>
        ))}
      </ul>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <Checkout searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}
