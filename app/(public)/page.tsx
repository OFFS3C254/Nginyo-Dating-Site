import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BadgeCheck, Ban, Cake, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Blossom } from "@/components/nginyo/brand-mark";
import { DemoCard } from "@/components/nginyo/demo-card";
import { FromPrice, PlanCards, PlanCardsSkeleton } from "@/components/nginyo/plans-section";

export default async function LandingPage() {
  const [header, hero, how, safety, plans, footer] = await Promise.all([
    getTranslations("Header"),
    getTranslations("Hero"),
    getTranslations("HowItWorks"),
    getTranslations("Safety"),
    getTranslations("Plans"),
    getTranslations("Footer"),
  ]);

  const steps = [
    { title: how("step1Title"), body: how("step1Body") },
    { title: how("step2Title"), body: how("step2Body") },
    { title: how("step3Title"), body: how("step3Body") },
  ];

  const rules = [
    { icon: Cake, title: safety("adultsTitle"), body: safety("adultsBody") },
    { icon: BadgeCheck, title: safety("realTitle"), body: safety("realBody") },
    { icon: Ban, title: safety("notForSaleTitle"), body: safety("notForSaleBody") },
    { icon: ShieldCheck, title: safety("controlTitle"), body: safety("controlBody") },
  ];

  return (
    <>
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 lg:px-8">
        <Link
          href="/"
          aria-label={header("home")}
          className="flex min-h-11 items-center gap-2 rounded-control font-display text-h3 font-bold text-jacaranda"
        >
          <Blossom className="size-7" petal="var(--jacaranda)" centre="var(--jacaranda-mist)" />
          {header("brand")}
        </Link>
        {/* Logging in uses the same phone-and-code flow as joining. */}
        <Link
          href="/signup"
          className="flex min-h-11 items-center rounded-control px-3 font-semibold text-jacaranda underline-offset-4 hover:underline"
        >
          {header("logIn")}
        </Link>
      </header>

      <main className="flex-1">
        <section
          aria-labelledby="hero-title"
          className="mx-auto grid w-full max-w-6xl gap-8 px-4 pt-6 pb-12 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center lg:gap-16 lg:px-8 lg:pt-12 lg:pb-16"
        >
          <div className="flex max-w-[34rem] flex-col gap-6">
            <h1
              id="hero-title"
              className="font-display text-display font-bold tracking-[-0.01em] text-balance"
            >
              {hero("headline")}
            </h1>
            <p className="text-ink-muted">
              {hero("intro")}{" "}
              <Suspense fallback={hero("priceFallback")}>
                <FromPrice />
              </Suspense>
            </p>
            <div className="flex flex-col gap-3">
              <Button asChild className="w-full sm:w-auto sm:self-start">
                <Link href="/signup">{hero("join")}</Link>
              </Button>
              <p className="text-small text-ink-muted">{hero("adultsOnly")}</p>
            </div>
          </div>
          <DemoCard />
        </section>

        <section
          aria-labelledby="how-title"
          className="mx-auto w-full max-w-6xl px-4 py-12 lg:px-8 lg:py-16"
        >
          <h2 id="how-title" className="font-display text-h2 font-semibold">
            {how("title")}
          </h2>
          <ol className="mt-6 grid gap-6 lg:grid-cols-3 lg:gap-8">
            {steps.map((step, i) => (
              <li key={step.title} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-jacaranda-mist font-display text-h3 font-semibold text-jacaranda"
                >
                  {i + 1}
                </span>
                <div className="flex max-w-[65ch] flex-col gap-1">
                  <h3 className="font-display text-h3 font-semibold">{step.title}</h3>
                  <p className="text-ink-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="safety-title" className="border-y border-line bg-surface">
          <div className="mx-auto w-full max-w-6xl px-4 py-12 lg:px-8 lg:py-16">
            <h2 id="safety-title" className="font-display text-h2 font-semibold">
              {safety("title")}
            </h2>
            <p className="mt-2 max-w-[65ch] text-ink-muted">{safety("intro")}</p>
            <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:gap-8">
              {rules.map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex gap-4">
                  <Icon
                    aria-hidden="true"
                    className="mt-0.5 size-6 shrink-0 text-jacaranda"
                    strokeWidth={1.75}
                  />
                  <div className="flex max-w-[65ch] flex-col gap-1">
                    <h3 className="font-display text-h3 font-semibold">{title}</h3>
                    <p className="text-ink-muted">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          aria-labelledby="plans-title"
          className="mx-auto w-full max-w-6xl px-4 py-12 lg:px-8 lg:py-16"
        >
          <h2 id="plans-title" className="font-display text-h2 font-semibold">
            {plans("title")}
          </h2>
          <p className="mt-2 mb-6 max-w-[65ch] text-ink-muted">{plans("intro")}</p>
          <Suspense fallback={<PlanCardsSkeleton label={plans("loading")} />}>
            <PlanCards />
          </Suspense>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-8 text-small text-ink-muted lg:px-8">
          <span className="font-semibold text-ink">{footer("rights")}</span>
          <span>{footer("adults")}</span>
          <Link
            href="/rules"
            className="flex min-h-11 items-center self-start font-semibold text-jacaranda underline-offset-4 hover:underline"
          >
            {footer("rules")}
          </Link>
          <Link
            href="/safety"
            className="flex min-h-11 items-center self-start font-semibold text-jacaranda underline-offset-4 hover:underline"
          >
            {footer("safety")}
          </Link>
        </div>
      </footer>
    </>
  );
}
