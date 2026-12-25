import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { EmptyState } from "@/components/nginyo/empty-state";
import { Button } from "@/components/ui/button";
import { requireLiveMember } from "@/lib/auth/member";
import { unblockMember } from "@/lib/safety/actions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

async function BlockedList() {
  const member = await requireLiveMember();
  const t = await getTranslations("BlockedPeople");
  const { data, error } = await createSupabaseAdminClient().rpc("blocked_members", {
    p_user_id: member.id,
  });
  if (error) throw new Error(`Could not load blocked people (${error.code})`);
  if (data.length === 0) return <EmptyState title={t("emptyTitle")} body={t("emptyBody")} />;
  return (
    <ul className="divide-y divide-line">
      {data.map((person) => (
        <li key={person.member_id} className="flex items-center justify-between gap-3 py-3">
          <span className="font-semibold">{person.first_name}</span>
          <form action={unblockMember}>
            <input type="hidden" name="memberId" value={person.member_id} />
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              aria-label={t("unblockName", { name: person.first_name })}
            >
              {t("unblock")}
            </Button>
          </form>
        </li>
      ))}
    </ul>
  );
}

export default async function BlockedPeoplePage() {
  const t = await getTranslations("BlockedPeople");
  return (
    <AppShell tabs>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <BlockedList />
      </Suspense>
    </AppShell>
  );
}
