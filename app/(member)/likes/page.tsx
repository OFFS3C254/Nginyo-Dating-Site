import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { EmptyState } from "@/components/nginyo/empty-state";
import { requireLiveMember } from "@/lib/auth/member";

async function Guard({ children }: { children: React.ReactNode }) {
  await requireLiveMember();
  return children;
}

/** Arrives in Phase 3 (likes) and Phase 4 (chats). Empty for now. */
export default async function Page() {
  const t = await getTranslations("Likes");
  return (
    <AppShell tabs>
      <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <Guard>
          <EmptyState title={t("emptyTitle")} body={t("emptyBody")} />
        </Guard>
      </Suspense>
    </AppShell>
  );
}
