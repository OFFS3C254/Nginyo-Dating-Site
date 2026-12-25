"use client";

import { useRouter } from "next/navigation";

import { useLiveSignals } from "@/lib/chats/live";

/** Reloads the chat list when something changes in any chat. */
export function LiveList({ memberId }: { memberId: string }) {
  const router = useRouter();
  useLiveSignals(memberId, (signal) => {
    if (signal.type !== "read") router.refresh();
  });
  return null;
}
