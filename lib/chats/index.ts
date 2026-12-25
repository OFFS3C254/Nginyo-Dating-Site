import "server-only";
import { cache } from "react";

import { signPhotos } from "@/lib/photos/sign";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MESSAGE_COLUMNS, MESSAGES_PER_PAGE, type ChatListItem, type ChatMessage } from "./types";

const loadRows = cache(async (userId: string) => {
  const { data, error } = await createSupabaseAdminClient().rpc("member_chats", {
    p_user_id: userId,
  });
  if (error) throw new Error(`Could not load chats (${error.code})`);
  return data;
});

type Row = Awaited<ReturnType<typeof loadRows>>[number];

const toItem = (r: Row, links: Map<string | null, string | null>): ChatListItem => ({
  matchId: r.match_id,
  memberId: r.member_id,
  firstName: r.first_name,
  isVerified: r.is_verified,
  photo: links.get(r.photo_path) || null,
  isNew: r.is_new,
  // Null while there are no messages, which the generated types don't say
  last: r.last_at ? { body: r.last_body, at: r.last_at, isMine: r.last_is_mine } : null,
  unread: r.unread,
});

export async function loadChats(userId: string): Promise<ChatListItem[]> {
  const rows = await loadRows(userId);
  const links = await signPhotos(rows.flatMap((r) => r.photo_path || []));
  return rows.map((r) => toItem(r, links));
}

/** The open chat with this member, if they are matched. */
export async function openChatWith(userId: string, memberId: string): Promise<string | null> {
  return (await loadRows(userId)).find((r) => r.member_id === memberId)?.match_id ?? null;
}

/** One open chat and its latest messages, or null if it is closed or not theirs. */
export async function loadChat(
  userId: string,
  matchId: string,
): Promise<{ chat: ChatListItem; messages: ChatMessage[] } | null> {
  const row = (await loadRows(userId)).find((r) => r.match_id === matchId);
  if (!row) return null;

  const supabase = await createSupabaseServerClient(); // row-level security applies
  const [links, messages] = await Promise.all([
    signPhotos(row.photo_path ? [row.photo_path] : []),
    supabase
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("match_id", matchId)
      .order("id", { ascending: false })
      .limit(MESSAGES_PER_PAGE),
  ]);
  if (messages.error) throw new Error("Could not load messages");
  return { chat: toItem(row, links), messages: messages.data.reverse() };
}
