import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { buttonVariants } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations("Errors");
  return (
    <AppShell>
      <PageHeading title={t("notFoundTitle")} intro={t("notFoundBody")} />
      <Link href="/" className={buttonVariants()}>
        {t("home")}
      </Link>
    </AppShell>
  );
}
