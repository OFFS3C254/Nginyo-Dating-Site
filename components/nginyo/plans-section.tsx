import { getTranslations } from "next-intl/server";

import { getActivePlans } from "@/lib/plans";
import { pricePerDay } from "@/lib/pricing";
import { cn } from "@/lib/utils";

const kes = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });

/** Plan cards with prices read live from the database. */
export async function PlanCards() {
  const t = await getTranslations("Plans");
  const plans = await getActivePlans();

  if (!plans) {
    return (
      <p role="status" className="rounded-control border border-line bg-surface p-4 text-ink-muted">
        {t("unavailable")}
      </p>
    );
  }

  const withRate = plans.map((plan) => ({
    ...plan,
    perDay: pricePerDay(plan.price_kes, plan.duration_days),
  }));
  const bestRate = withRate.length > 1 ? Math.min(...withRate.map((p) => p.perDay)) : null;

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <li className="flex flex-col gap-1 rounded-control border border-line bg-surface p-5">
        <span className="font-display text-h3 font-semibold">{t("freeName")}</span>
        <span className="font-display text-h1 font-bold">{t("freePrice")}</span>
        <span className="text-small text-ink-muted">{t("freeBody")}</span>
      </li>
      {withRate.map((plan) => {
        const isBest = plan.perDay === bestRate;
        return (
          <li
            key={plan.id}
            className={cn(
              "flex flex-col gap-1 rounded-control bg-surface",
              isBest ? "border-2 border-jacaranda p-[19px]" : "border border-line p-5",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="font-display text-h3 font-semibold">
                <span className="sr-only">{t("premium")}, </span>
                {plan.name}
              </span>
              {isBest ? (
                <span className="rounded-full bg-jacaranda-mist px-2 py-0.5 text-tiny font-semibold text-jacaranda">
                  {t("bestRate")}
                </span>
              ) : null}
            </span>
            <span className="font-display text-h1 font-bold">
              {t("price", { price: kes.format(plan.price_kes) })}
            </span>
            <span className="text-small text-ink-muted">
              {t("perDay", { perDay: kes.format(plan.perDay) })}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** "from KES 150 a week" in the hero, from the cheapest active plan. */
export async function FromPrice() {
  const t = await getTranslations("Hero");
  const plans = await getActivePlans();
  if (!plans || plans.length === 0) return <>{t("priceFallback")}</>;
  const cheapest = plans.reduce((a, b) => (b.price_kes < a.price_kes ? b : a));
  const price = kes.format(cheapest.price_kes);
  return <>{cheapest.duration_days === 7 ? t("price", { price }) : t("priceFrom", { price })}</>;
}

export function PlanCardsSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-[118px] rounded-control border border-line bg-surface" />
      ))}
    </div>
  );
}
