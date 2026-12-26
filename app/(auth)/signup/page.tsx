import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { GoogleButton } from "@/components/nginyo/google-button";
import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { FormAlert } from "@/components/nginyo/form";
import { startGoogle } from "@/lib/auth/google-actions";
import { googleIsOn } from "@/lib/auth/google";
import { SignupForm } from "./signup-form";

async function GoogleProblem({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  const { google } = await searchParams;
  const t = await getTranslations("Google");
  if (google !== "cancelled" && google !== "failed") return null;
  return (
    <div className="mb-6">
      <FormAlert>{t(google)}</FormAlert>
    </div>
  );
}

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const t = await getTranslations("Signup");
  const tGoogle = await getTranslations("Google");
  return (
    <AppShell>
      <PageHeading title={t("loginTitle")} intro={t("intro")} />
      <Suspense fallback={null}>
        <GoogleProblem searchParams={searchParams} />
      </Suspense>
      {googleIsOn() ? (
        <div className="mb-6 flex flex-col gap-6">
          <form action={startGoogle}>
            <GoogleButton label={tGoogle("continue")} />
          </form>
          <p className="flex items-center gap-3 text-small text-ink-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
            {tGoogle("or")}
          </p>
        </div>
      ) : null}
      <SignupForm siteKey={process.env.TURNSTILE_SITE_KEY ?? ""} />
      <div className="mt-8 flex flex-col gap-1 text-small text-ink-muted">
        <p>{t("adultsOnly")}</p>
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
