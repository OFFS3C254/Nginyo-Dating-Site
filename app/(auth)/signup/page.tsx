import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { FormAlert } from "@/components/nginyo/form";
import { GoogleButton } from "@/components/nginyo/google-button";
import { startGoogle } from "@/lib/auth/google-actions";
import { googleIsOn } from "@/lib/auth/google";

async function GoogleProblem({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  const { google } = await searchParams;
  const t = await getTranslations("Signup");
  if (google !== "cancelled" && google !== "failed") return null;
  return (
    <div className="mb-6">
      <FormAlert>{t(google)}</FormAlert>
    </div>
  );
}

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const t = await getTranslations("Signup");
  return (
    <AppShell>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Suspense fallback={null}>
        <GoogleProblem searchParams={searchParams} />
      </Suspense>
      {googleIsOn() ? (
        <form action={startGoogle}>
          <GoogleButton label={t("google")} />
        </form>
      ) : (
        <FormAlert>{t("unavailable")}</FormAlert>
      )}
      <div className="mt-8 flex flex-col gap-3 text-small text-ink-muted">
        <p>{t("privacy")}</p>
        <p>{t("browser")}</p>
        <p>{t("adultsOnly")}</p>
        <p>
          {t.rich("agree", {
            terms: (chunks) => (
              <Link href="/terms" className="font-semibold text-jacaranda underline">
                {chunks}
              </Link>
            ),
            privacy: (chunks) => (
              <Link href="/privacy" className="font-semibold text-jacaranda underline">
                {chunks}
              </Link>
            ),
          })}
        </p>
        <Link
          href="/rules"
          className="flex min-h-11 items-center self-start font-semibold text-jacaranda underline-offset-4 hover:underline"
        >
          {t("rulesLink")}
        </Link>
      </div>
    </AppShell>
  );
}
