"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { useLiveSignals } from "@/lib/chats/live";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

/** Flame dot on the Chats tab for a new match or unread message; it appears live. */
export function ChatsDot({ memberId, newMatch }: { memberId: string; newMatch: boolean }) {
  const t = useTranslations("Tabs");
  const [unread, setUnread] = useState(false);
  useLiveSignals(memberId, async (signal) => {
    if (signal.type === "read") return;
    const { data } = await createSupabaseBrowserClient()
      .from("messages")
      .select("id")
      .neq("sender_id", memberId)
      .is("read_at", null)
      .limit(1);
    if (data) setUnread(data.length > 0);
  });
  if (!newMatch && !unread) return null;
  return (
    <span className="absolute -top-0.5 -right-1 size-2.5 rounded-full bg-flame">
      <span className="sr-only">{t("newInChats")}</span>
    </span>
  );
}
