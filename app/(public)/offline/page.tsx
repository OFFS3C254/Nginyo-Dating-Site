import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { robots: "noindex" };

/** Kept on the phone by the service worker and shown when there's no connection. */
export default async function OfflinePage() {
  const t = await getTranslations("Offline");
  return (
    <AppShell>
      <PageHeading title={t("title")} intro={t("body")} />
      {/* An empty address loads the page they wanted again, without scripts */}
      <a href="" className={buttonVariants()}>
        {t("retry")}
      </a>
    </AppShell>
  );
}
