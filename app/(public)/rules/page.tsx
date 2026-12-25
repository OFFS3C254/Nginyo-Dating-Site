import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { RulesList } from "@/components/nginyo/rules-list";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Rules");
  return { title: `${t("pageTitle")} | Nginyo` };
}

export default async function RulesPage() {
  const t = await getTranslations("Rules");
  return (
    <AppShell>
      <PageHeading title={t("pageTitle")} intro={t("pageIntro")} />
      <RulesList />
    </AppShell>
  );
}
