import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { getMember } from "@/lib/auth/member";
import { formatDate } from "@/lib/premium/format";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** When a suspension ends, or null while staff are still deciding. */
async function suspendedUntil(memberId: string): Promise<string | null> {
  const { data } = await createSupabaseAdminClient()
    .from("member_holds")
    .select("until")
    .eq("user_id", memberId)
    .maybeSingle();
  return data?.until ?? null;
}

async function Notice({ searchParams }: { searchParams: PageProps<"/blocked">["searchParams"] }) {
  const t = await getTranslations("Blocked");
  const { reason } = await searchParams;
  const member = reason === "age" || reason === "deleted" ? null : await getMember();
  const status = member?.progress.status;
  const until = member && status === "suspended" ? await suspendedUntil(member.id) : null;

  const [title, body] =
    reason === "age"
      ? [t("ageTitle"), t("ageBody")]
      : reason === "deleted"
        ? [t("deletedTitle"), t("deletedBody")]
        : status === "suspended"
          ? [
              t("suspendedTitle"),
              until ? t("suspendedUntilBody", { date: formatDate(until) }) : t("suspendedBody"),
            ]
          : status === "banned"
            ? [t("bannedTitle"), t("bannedBody")]
            : [t("title"), t("otherBody")];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-h1 font-bold">{title}</h1>
        <p className="max-w-[65ch] text-ink-muted">{body}</p>
      </div>
      {member ? (
        <LogOutButton variant="secondary" />
      ) : (
        <Link
          href="/"
          className="flex min-h-11 items-center self-start font-semibold text-jacaranda underline-offset-4 hover:underline"
        >
          {t("home")}
        </Link>
      )}
    </div>
  );
}

export default function BlockedPage({ searchParams }: PageProps<"/blocked">) {
  return (
    <AppShell>
      <Suspense fallback={<div className="h-40" aria-busy="true" />}>
        <Notice searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}
