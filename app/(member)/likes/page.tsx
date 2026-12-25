import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { UserRound } from "lucide-react";

import { AppShell } from "@/components/nginyo/auth-shell";
import { EmptyState } from "@/components/nginyo/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { requireLiveMember } from "@/lib/auth/member";
import { countWaitingLikes, loadLikers } from "@/lib/matches";
import { loadPremium } from "@/lib/premium";
import { Likers } from "./likers";

/**
 * Free members see how many people like them, not who. The tiles are only
 * drawings: no one's photo, blurred or not, is sent to the browser. Premium
 * members get the list.
 */
async function LikesContent() {
  const member = await requireLiveMember();
  const t = await getTranslations("Likes");
  if ((await loadPremium(member.id)).active) {
    const likers = await loadLikers(member.id);
    return <Likers people={likers} />;
  }
  const count = await countWaitingLikes(member.id);
  if (count === 0) return <EmptyState title={t("emptyTitle")} body={t("emptyBody")} />;

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div className="flex flex-col gap-2">
        <h2 className="font-display text-h2 font-semibold">{t("count", { count })}</h2>
        <p className="text-ink-muted">{t("countBody")}</p>
      </div>
      <ul aria-hidden="true" className="grid grid-cols-3 gap-3">
        {Array.from({ length: Math.min(count, 6) }, (_, i) => (
          <li
            key={i}
            className="grid aspect-[3/4] place-items-center rounded-card bg-jacaranda-mist text-jacaranda"
          >
            <UserRound className="size-12 opacity-40 blur-[3px]" fill="currentColor" />
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-3">
        <p>{t("premiumBody")}</p>
        <Link href="/premium" className={buttonVariants()}>
          {t("seePremium")}
        </Link>
      </div>
      <Link href="/discover" className={buttonVariants({ variant: "secondary" })}>
        {t("goToDiscover")}
      </Link>
    </div>
  );
}

export default async function LikesPage() {
  const t = await getTranslations("Likes");
  return (
    <AppShell tabs>
      <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <LikesContent />
      </Suspense>
    </AppShell>
  );
}
