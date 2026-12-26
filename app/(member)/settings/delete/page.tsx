import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { requireLiveMember } from "@/lib/auth/member";
import { formatKenyanPhone } from "@/lib/phone";
import { DeleteForm } from "./delete-form";

async function Form() {
  const member = await requireLiveMember();
  return (
    <DeleteForm
      siteKey={process.env.TURNSTILE_SITE_KEY ?? ""}
      // Non-breaking spaces keep the number on one line
      phone={formatKenyanPhone(member.phone).replaceAll(" ", "\u00a0")}
    />
  );
}

export default async function DeleteAccountPage() {
  const t = await getTranslations("DeleteAccount");
  return (
    <AppShell tabs>
      <PageHeading title={t("title")} />
      <ul className="mb-8 flex list-disc flex-col gap-2 pl-5">
        <li>{t("points.hidden")}</li>
        <li>{t("points.erased")}</li>
        <li>{t("points.restore")}</li>
        <li>{t("points.premium")}</li>
        <li>{t("points.payments")}</li>
      </ul>
      <Suspense fallback={<div className="h-48" aria-busy="true" />}>
        <Form />
      </Suspense>
    </AppShell>
  );
}
