import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronLeft } from "lucide-react";

import { PageHeading } from "@/components/nginyo/auth-shell";

export async function StepHeader({
  step,
  title,
  intro,
  backHref,
}: {
  step: 1 | 2 | 3;
  title: string;
  intro?: string;
  backHref?: string;
}) {
  const t = await getTranslations("Onboarding");
  return (
    <>
      {backHref ? (
        <Link
          href={backHref}
          className="mb-2 -ml-2 flex min-h-11 items-center gap-1 self-start rounded-control px-2 font-semibold text-jacaranda"
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
          {t("back")}
        </Link>
      ) : null}
      <div
        className="mb-4 flex gap-1"
        role="progressbar"
        aria-label={t("step", { current: step, total: 3 })}
        aria-valuemin={1}
        aria-valuemax={3}
        aria-valuenow={step}
      >
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={`h-1 flex-1 rounded-full ${n <= step ? "bg-jacaranda" : "bg-jacaranda-mist"}`}
          />
        ))}
      </div>
      <PageHeading eyebrow={t("step", { current: step, total: 3 })} title={title} intro={intro} />
    </>
  );
}
