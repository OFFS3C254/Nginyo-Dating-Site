import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { EmptyState } from "@/components/nginyo/empty-state";
import { VerifiedSeal } from "@/components/nginyo/verified-seal";
import { requireLiveMember } from "@/lib/auth/member";
import { loadMatches } from "@/lib/matches";
import { MarkSeen } from "./mark-seen";

/** The member's matches. Messages arrive in Phase 4. */
async function Matches() {
  const member = await requireLiveMember();
  const t = await getTranslations("Chats");
  const seal = await getTranslations("Seal");
  const matches = await loadMatches(member.id);
  if (matches.length === 0) return <EmptyState title={t("emptyTitle")} body={t("emptyBody")} />;

  return (
    <div className="flex flex-col gap-4 pt-4">
      {matches.some((m) => m.isNew) ? <MarkSeen /> : null}
      <p className="text-ink-muted">{t("soon")}</p>
      <ul className="grid grid-cols-3 gap-3" aria-label={t("matches")}>
        {matches.map((m) => (
          <li key={m.matchId}>
            <Link href={`/u/${m.memberId}`} className="flex flex-col gap-2 rounded-card">
              <span className="block aspect-[3/4] overflow-hidden rounded-card bg-jacaranda-mist">
                {m.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed links
                  <img src={m.photo} alt="" className="size-full object-cover" />
                ) : null}
              </span>
              <span className="flex items-center gap-1">
                <span className="truncate font-semibold">{m.firstName}</span>
                {m.isVerified ? <VerifiedSeal label={seal("label")} className="size-4" /> : null}
              </span>
              {m.isNew ? (
                <span className="-mt-2 text-small font-semibold text-flame">{t("new")}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function ChatsPage() {
  const t = await getTranslations("Chats");
  return (
    <AppShell tabs>
      <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <Matches />
      </Suspense>
    </AppShell>
  );
}
