import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { EmptyState } from "@/components/nginyo/empty-state";
import { SafetyMenu } from "@/components/nginyo/safety-menu";
import { requireLiveMember } from "@/lib/auth/member";
import { formatDate } from "@/lib/premium/format";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** So that unmatching first is no way to avoid a report. */
async function PastMatches() {
  const member = await requireLiveMember();
  const t = await getTranslations("PastMatches");
  const { data, error } = await createSupabaseAdminClient().rpc("past_matches", {
    p_user_id: member.id,
  });
  if (error) throw new Error(`Could not load past matches (${error.code})`);
  if (data.length === 0) return <EmptyState title={t("emptyTitle")} body={t("emptyBody")} />;
  return (
    <ul className="divide-y divide-line">
      {data.map((person) => (
        <li key={person.member_id} className="flex items-center justify-between gap-3 py-3">
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">{person.first_name}</span>
            <span className="text-small text-ink-muted">
              {t(person.reported ? "reported" : "ended", { date: formatDate(person.ended_at) })}
            </span>
          </span>
          <SafetyMenu
            variant="icon"
            memberId={person.member_id}
            name={person.first_name}
            leaveTo="/settings/past-matches"
          />
        </li>
      ))}
    </ul>
  );
}

export default async function PastMatchesPage() {
  const t = await getTranslations("PastMatches");
  return (
    <AppShell tabs>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <PastMatches />
      </Suspense>
    </AppShell>
  );
}
