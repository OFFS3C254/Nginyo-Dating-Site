import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { requireMemberOn } from "@/lib/auth/member";
import { SignupForm } from "../signup-form";

async function PhoneForm() {
  await requireMemberOn("/signup/phone");
  return <SignupForm siteKey={process.env.TURNSTILE_SITE_KEY ?? ""} />;
}

/** After "Continue with Google", once: bans and under-18 blocks go by phone number. */
export default async function GooglePhonePage() {
  const t = await getTranslations("Google");
  return (
    <AppShell actions={<LogOutButton />}>
      <PageHeading title={t("phoneTitle")} intro={t("phoneIntro")} />
      <Suspense fallback={<div className="h-60" aria-busy="true" />}>
        <PhoneForm />
      </Suspense>
      <p className="mt-8 text-small text-ink-muted">{t("phoneWhy")}</p>
    </AppShell>
  );
}
