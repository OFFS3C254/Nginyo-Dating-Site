import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { RulesList } from "@/components/nginyo/rules-list";
import { requireMemberOn } from "@/lib/auth/member";
import { StepHeader } from "../step-header";
import { RulesForm } from "./rules-form";

async function Guard() {
  await requireMemberOn("/onboarding/rules");
  return <RulesForm />;
}

export default async function OnboardingRulesPage() {
  const t = await getTranslations("Rules");
  return (
    <AppShell actions={<LogOutButton />}>
      <StepHeader step={3} title={t("title")} intro={t("intro")} backHref="/onboarding/photos" />
      <RulesList />
      <div className="mt-8">
        <Suspense fallback={<div className="h-32" aria-busy="true" />}>
          <Guard />
        </Suspense>
      </div>
    </AppShell>
  );
}
