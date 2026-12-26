import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { getMember } from "@/lib/auth/member";
import { formatKenyanPhone } from "@/lib/phone";
import { VerifyForm } from "./verify-form";

/** "Change number" goes back to the screen they came from. */
async function Form() {
  const member = await getMember();
  return (
    <VerifyForm
      siteKey={process.env.TURNSTILE_SITE_KEY ?? ""}
      changeHref={member && !member.progress.hasPhone ? "/signup/phone" : "/signup"}
    />
  );
}

async function Intro() {
  const t = await getTranslations("Verify");
  const phone = (await cookies()).get("nginyo_signup_phone")?.value;
  if (!phone) redirect("/signup");
  return <p className="text-ink-muted">{t("intro", { phone: formatKenyanPhone(phone) })}</p>;
}

export default async function VerifyPage() {
  const t = await getTranslations("Verify");
  return (
    <AppShell>
      <div className="mb-6 flex flex-col gap-2">
        <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
        <Suspense fallback={<p className="h-6" />}>
          <Intro />
        </Suspense>
      </div>
      <Suspense fallback={<div className="h-60" aria-busy="true" />}>
        <Form />
      </Suspense>
    </AppShell>
  );
}
