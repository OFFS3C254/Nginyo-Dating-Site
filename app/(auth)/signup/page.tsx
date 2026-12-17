import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { SignupForm } from "./signup-form";

export default async function SignupPage() {
  const t = await getTranslations("Signup");
  return (
    <AppShell>
      <PageHeading title={t("loginTitle")} intro={t("intro")} />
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
