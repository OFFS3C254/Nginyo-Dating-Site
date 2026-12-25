import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { EmptyState } from "@/components/nginyo/empty-state";
import { PushPrompt } from "@/components/nginyo/push";
import { VerifiedSeal } from "@/components/nginyo/verified-seal";
import { requireLiveMember } from "@/lib/auth/member";
import { loadChats } from "@/lib/chats";
import { formatWhen } from "@/lib/chats/format";
import { pushPublicKey } from "@/lib/push/send";
import { cn } from "@/lib/utils";
import { LiveList } from "./live-list";
import { MarkSeen } from "./mark-seen";

function Face({ url, className }: { url: string | null; className: string }) {
  return (
    <span className={cn("block shrink-0 overflow-hidden bg-jacaranda-mist", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed links
        <img src={url} alt="" className="size-full object-cover" />
      ) : null}
    </span>
  );
}

/** New matches first, as faces; then conversations, latest first. */
async function ChatList() {
  const member = await requireLiveMember();
  const t = await getTranslations("Chats");
  const seal = await getTranslations("Seal");
  const chats = await loadChats(member.id);
  const matches = chats.filter((c) => !c.last);
  const talking = chats.flatMap((c) => (c.last ? [{ ...c, last: c.last }] : []));
  const verified = <VerifiedSeal label={seal("label")} className="size-4" />;

  return (
    <>
      <LiveList memberId={member.id} />
      {chats.length === 0 ? <EmptyState title={t("emptyTitle")} body={t("emptyBody")} /> : null}
      {chats.some((c) => c.isNew) ? <MarkSeen /> : null}
      <div className="flex flex-col gap-8 pt-4">
        {chats.length > 0 ? <PushPrompt publicKey={pushPublicKey()} /> : null}

        {matches.length > 0 ? (
          <section aria-labelledby="matches" className="flex flex-col gap-3">
            <h2 id="matches" className="font-display text-h3 font-semibold">
              {t("matches")}
            </h2>
            <ul className="grid grid-cols-3 gap-3" aria-labelledby="matches">
              {matches.map((m) => (
                <li key={m.matchId}>
                  <Link href={`/chats/${m.matchId}`} className="flex flex-col gap-1 rounded-card">
                    <Face url={m.photo} className="mb-1 aspect-[3/4] rounded-card" />
                    <span className="flex items-center gap-1">
                      <span className="truncate font-semibold">{m.firstName}</span>
                      {m.isVerified ? verified : null}
                    </span>
                    {m.isNew ? (
                      <span className="text-small font-semibold text-flame">{t("new")}</span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {talking.length > 0 ? (
          <section aria-labelledby="messages" className="flex flex-col gap-1">
            <h2 id="messages" className="font-display text-h3 font-semibold">
              {t("messages")}
            </h2>
            <ul aria-labelledby="messages" className="divide-y divide-line">
              {talking.map((c) => (
                <li key={c.matchId}>
                  <Link
                    href={`/chats/${c.matchId}`}
                    className="flex items-center gap-3 rounded-control py-3"
                  >
                    <Face url={c.photo} className="size-14 rounded-full" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-1">
                        <span className="truncate font-semibold">{c.firstName}</span>
                        {c.isVerified ? verified : null}
                        <span className="ml-auto shrink-0 pl-2 text-small text-ink-muted">
                          {formatWhen(c.last.at)}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            "truncate text-small",
                            c.unread ? "font-semibold" : "text-ink-muted",
                          )}
                        >
                          {c.last.isMine ? t("you", { text: c.last.body }) : c.last.body}
                        </span>
                        {c.unread ? (
                          <span className="ml-auto size-2.5 shrink-0 rounded-full bg-flame">
                            <span className="sr-only">{t("unread", { count: c.unread })}</span>
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}

export default async function ChatsPage() {
  const t = await getTranslations("Chats");
  return (
    <AppShell tabs>
      <h1 className="font-display text-h1 font-bold">{t("title")}</h1>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <ChatList />
      </Suspense>
    </AppShell>
  );
}
