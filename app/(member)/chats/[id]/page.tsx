import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { ChevronLeft } from "lucide-react";

import { EmptyState } from "@/components/nginyo/empty-state";
import { SafetyMenu } from "@/components/nginyo/safety-menu";
import { VerifiedSeal } from "@/components/nginyo/verified-seal";
import { requireLiveMember } from "@/lib/auth/member";
import { loadChat } from "@/lib/chats";
import { Chat } from "./chat";

async function ChatScreen({ params }: { params: Promise<{ id: string }> }) {
  const member = await requireLiveMember();
  const { id } = await params;
  const t = await getTranslations("Chat");
  const seal = await getTranslations("Seal");
  const loaded = z.uuid().safeParse(id).success ? await loadChat(member.id, id) : null;

  const back = (
    <Link
      href="/chats"
      aria-label={t("back")}
      className="grid size-11 shrink-0 place-items-center rounded-control text-ink hover:bg-jacaranda-mist"
    >
      <ChevronLeft aria-hidden="true" className="size-6" strokeWidth={1.75} />
    </Link>
  );

  // Unmatched, blocked, deleted or never theirs: all look the same.
  if (!loaded) {
    return (
      <>
        <header className="flex h-16 items-center px-2">{back}</header>
        <main className="flex flex-1 flex-col px-4 pb-12">
          <h1 className="sr-only">{t("title")}</h1>
          <EmptyState
            title={t("closedTitle")}
            body={t("closedBody")}
            action={
              <Link
                href="/settings/past-matches"
                className="flex min-h-11 items-center font-semibold text-jacaranda underline"
              >
                {t("closedReport")}
              </Link>
            }
          />
        </main>
      </>
    );
  }

  const { chat, messages } = loaded;
  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-1 border-b border-line bg-surface px-2">
        {back}
        <Link
          href={`/u/${chat.memberId}`}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-control"
        >
          <span className="size-10 shrink-0 overflow-hidden rounded-full bg-jacaranda-mist">
            {chat.photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- short-lived signed links
              <img src={chat.photo} alt="" className="size-full object-cover" />
            ) : null}
          </span>
          <h1 className="truncate font-display text-h3 font-semibold">{chat.firstName}</h1>
          {chat.isVerified ? <VerifiedSeal label={seal("label")} className="size-5" /> : null}
        </Link>
        <SafetyMenu
          variant="icon"
          memberId={chat.memberId}
          name={chat.firstName}
          matchId={chat.matchId}
          leaveTo="/chats"
        />
      </header>
      <main className="flex min-h-0 flex-1 flex-col">
        <Chat
          key={chat.matchId}
          matchId={chat.matchId}
          memberId={member.id}
          name={chat.firstName}
          canSend={member.isVerified}
          initial={messages}
        />
      </main>
    </>
  );
}

export default function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto flex h-dvh w-full max-w-[480px] flex-col">
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <ChatScreen params={params} />
      </Suspense>
    </div>
  );
}
