"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CircleAlert, SendHorizontal } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { formatDay, formatTime } from "@/lib/chats/format";
import { useLiveSignals } from "@/lib/chats/live";
import { mergeLatest, mergeMessages } from "@/lib/chats/merge";
import {
  MESSAGE_COLUMNS,
  MESSAGE_MAX,
  MESSAGES_PER_PAGE,
  type ChatMessage,
} from "@/lib/chats/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";
import { markChatRead, sendMessage } from "../actions";

type Outgoing = { clientId: string; body: string; failed: boolean };

/**
 * One conversation. Messages are read straight from Supabase, where
 * row-level security decides what this member may see; sending goes through
 * the server. A message that couldn't be sent stays, with "Try again".
 */
export function Chat({
  matchId,
  memberId,
  name,
  canSend,
  initial,
}: {
  matchId: string;
  memberId: string;
  name: string;
  canSend: boolean;
  initial: ChatMessage[];
}) {
  const t = useTranslations("Chat");
  const router = useRouter();
  const [messages, setMessages] = useState(initial);
  const [outgoing, setOutgoing] = useState<Outgoing[]>([]);
  const [draft, setDraft] = useState("");
  const [hasOlder, setHasOlder] = useState(initial.length >= MESSAGES_PER_PAGE);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const atBottom = useRef(true);
  const heightBefore = useRef<number | null>(null);

  const latest = () =>
    createSupabaseBrowserClient()
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("match_id", matchId)
      .order("id", { ascending: false })
      .limit(MESSAGES_PER_PAGE);

  async function catchUp() {
    const { data } = await latest();
    if (data?.length) setMessages((shown) => mergeLatest(shown, data));
  }

  useLiveSignals(memberId, (signal) => {
    if (signal.type === "online") void catchUp();
    else if (signal.matchId !== matchId) return;
    else if (signal.type === "closed") {
      // Not under an open sheet: someone reporting must be able to finish
      // when the other person unmatches, and to read the confirmation.
      if (!document.querySelector("dialog[open]")) router.refresh();
    } else void catchUp();
  });

  async function loadOlder() {
    const oldest = messages.at(0);
    if (!oldest || !hasOlder || loadingOlder) return;
    setLoadingOlder(true);
    const { data } = await createSupabaseBrowserClient()
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("match_id", matchId)
      .lt("id", oldest.id)
      .order("id", { ascending: false })
      .limit(MESSAGES_PER_PAGE);
    setLoadingOlder(false);
    if (!data) return;
    heightBefore.current = list.current?.scrollHeight ?? null;
    setMessages((shown) => mergeMessages(shown, data));
    setHasOlder(data.length >= MESSAGES_PER_PAGE);
  }

  // Stay at the newest message, unless the member scrolled up to read; keep
  // the same message in view when older ones are added above it.
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    if (heightBefore.current !== null) {
      element.scrollTop += element.scrollHeight - heightBefore.current;
      heightBefore.current = null;
    } else if (atBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages, outgoing]);

  // Marked as read, and a new match as seen, once it is really on screen
  const lastUnread = messages.findLast((m) => m.sender_id !== memberId && !m.read_at)?.id;
  useEffect(() => {
    const read = () => {
      if (document.visibilityState === "visible") void markChatRead(matchId).catch(() => {});
    };
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [lastUnread, matchId]);

  async function deliver(message: { clientId: string; body: string }) {
    const { clientId, body } = message;
    const result = await sendMessage({ matchId, clientId, body }).catch(() => ({
      status: "failed" as const,
    }));
    if (result.status === "sent") {
      setMessages((shown) => mergeMessages(shown, [result.message]));
      setOutgoing((all) => all.filter((o) => o.clientId !== clientId));
      return;
    }
    setOutgoing((all) => all.map((o) => (o.clientId === clientId ? { ...o, failed: true } : o)));
    if (result.status !== "failed") router.refresh(); // closed, or no longer verified
  }

  function send() {
    const body = draft.trim();
    if (!body) return;
    const message = { clientId: crypto.randomUUID(), body, failed: false };
    atBottom.current = true;
    setOutgoing((all) => [...all, message]);
    setDraft("");
    input.current?.focus();
    void deliver(message);
  }

  function retry(message: Outgoing) {
    setOutgoing((all) =>
      all.map((o) => (o.clientId === message.clientId ? { ...o, failed: false } : o)),
    );
    void deliver(message);
  }

  const delivered = new Set(messages.map((m) => m.client_id));
  const waiting = outgoing.filter((o) => !delivered.has(o.clientId));
  const lastRead = messages.findLast((m) => m.sender_id === memberId && m.read_at)?.id;
  const bubble = "max-w-[80%] rounded-[20px] px-4 py-2 break-words whitespace-pre-wrap";
  const mineLook = "self-end rounded-br-md bg-jacaranda text-on-jacaranda";

  return (
    <>
      <div
        ref={list}
        tabIndex={0}
        role="log"
        aria-label={t("messages", { name })}
        onScroll={(e) => {
          const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
          atBottom.current = scrollHeight - scrollTop - clientHeight < 80;
          if (scrollTop < 80 && hasOlder) void loadOlder();
        }}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 py-4 focus-visible:outline-offset-[-2px]"
      >
        <p className="mb-2 rounded-control bg-jacaranda-mist p-3 text-small">
          {t("safety")}{" "}
          <Link href="/safety" className="font-semibold text-jacaranda underline">
            {t("safetyLink")}
          </Link>
        </p>
        {hasOlder ? (
          <button
            type="button"
            onClick={loadOlder}
            aria-busy={loadingOlder || undefined}
            className="min-h-11 self-center font-semibold text-jacaranda"
          >
            {t("older")}
          </button>
        ) : null}
        {messages.length === 0 && waiting.length === 0 ? (
          <p className="my-auto text-center text-ink-muted">{t("empty", { name })}</p>
        ) : null}

        <ul className="flex flex-col gap-2">
          {messages.map((m, i) => {
            const mine = m.sender_id === memberId;
            const day = formatDay(m.sent_at);
            const newDay = i === 0 || formatDay(messages[i - 1].sent_at) !== day;
            return (
              <li key={m.id} className="flex flex-col">
                {newDay ? (
                  <span className="my-2 self-center text-small text-ink-muted">{day}</span>
                ) : null}
                <div
                  className={cn(
                    bubble,
                    mine ? mineLook : "self-start rounded-bl-md border border-line bg-surface",
                  )}
                >
                  <span className="sr-only">{mine ? t("youSaid") : t("theySaid", { name })} </span>
                  {m.body}
                </div>
                <span
                  className={cn("mt-1 text-small text-ink-muted", mine ? "self-end" : "self-start")}
                >
                  <time dateTime={m.sent_at}>{formatTime(m.sent_at)}</time>
                  {m.id === lastRead ? ` · ${t("read")}` : null}
                </span>
              </li>
            );
          })}
          {waiting.map((o) => (
            <li key={o.clientId} className="flex flex-col">
              <div className={cn(bubble, mineLook)}>
                <span className="sr-only">{t("youSaid")} </span>
                {o.body}
              </div>
              {o.failed ? (
                <span className="flex items-center gap-2 self-end text-small text-flame">
                  <CircleAlert aria-hidden="true" className="size-[18px]" />
                  {t("notSent")}
                  <button
                    type="button"
                    onClick={() => retry(o)}
                    className="min-h-11 font-semibold text-jacaranda"
                  >
                    {t("tryAgain")}
                  </button>
                </span>
              ) : (
                <span className="mt-1 self-end text-small text-ink-muted">{t("sending")}</span>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-line bg-surface px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {canSend ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-end gap-2"
          >
            <label htmlFor="message" className="sr-only">
              {t("label", { name })}
            </label>
            <textarea
              ref={input}
              id="message"
              rows={1}
              maxLength={MESSAGE_MAX}
              value={draft}
              placeholder={t("placeholder")}
              enterKeyHint="send"
              onChange={(e) => setDraft(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
              className="field-sizing-content max-h-32 min-h-12 flex-1 resize-none rounded-control bg-jacaranda-mist px-3.5 py-3 text-ink placeholder:text-ink-muted"
            />
            <button
              type="submit"
              aria-label={t("send")}
              className="grid size-12 shrink-0 place-items-center rounded-control bg-jacaranda text-on-jacaranda active:bg-jacaranda/80"
            >
              <SendHorizontal aria-hidden="true" className="size-6" strokeWidth={1.75} />
            </button>
          </form>
        ) : (
          <div className="flex flex-col gap-3">
            <p>{t("verify")}</p>
            <Link href="/verify" className={buttonVariants()}>
              {t("verifyAction")}
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
