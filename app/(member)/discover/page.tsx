import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { Blossom } from "@/components/nginyo/brand-mark";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { requireMemberOn } from "@/lib/auth/member";

async function Guard({ children }: { children: React.ReactNode }) {
  // Sends anyone still onboarding (or blocked) to the right place.
  await requireMemberOn("/discover");
  return children;
}

/** Phase 1: an empty Discover. The card deck arrives in Phase 3. */
export default async function DiscoverPage() {
  const t = await getTranslations("Discover");
  return (
    <AppShell actions={<LogOutButton />}>
      <h1 className="sr-only">{t("title")}</h1>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <Guard>
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
            <Blossom className="size-16" petal="var(--jacaranda-mist)" centre="var(--jacaranda)" />
            <h2 className="font-display text-h2 font-semibold">{t("emptyTitle")}</h2>
            <p className="max-w-[32ch] text-ink-muted">{t("emptyBody")}</p>
          </div>
        </Guard>
      </Suspense>
    </AppShell>
  );
}
