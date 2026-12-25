"use server";

import { after } from "next/server";
import { z } from "zod";

import { requireLiveMember } from "@/lib/auth/member";
import { MESSAGE_MAX, type ChatMessage } from "@/lib/chats/types";
import { pushToMember } from "@/lib/push/send";
import { rateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type SendResult =
  | { status: "sent"; message: ChatMessage }
  | { status: "closed" }
  | { status: "unverified" }
  | { status: "failed" };

/** Long enough for someone with the chat open to have read the message. */
const PUSH_DELAY_MS = 3000;

const messageSchema = z.object({
  matchId: z.uuid(),
  clientId: z.uuid(),
  body: z.string().trim().min(1).max(MESSAGE_MAX),
});

/**
 * Sends a message. The database decides whether the chat is open and the
 * sender verified, and copies anything that breaks the rules to the
 * moderators. The sender isn't told about that.
 */
export async function sendMessage(input: {
  matchId: string;
  clientId: string;
  body: string;
}): Promise<SendResult> {
  const member = await requireLiveMember();
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) return { status: "failed" };
  if (!(await rateLimit(`message:user:${member.id}`, 60, 60)).ok) return { status: "failed" };

  const { matchId, clientId, body } = parsed.data;
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("send_message", {
    p_sender_id: member.id,
    p_match_id: matchId,
    p_client_id: clientId,
    p_body: body,
  });
  if (error) {
    if (error.code === "NG019") return { status: "closed" };
    if (error.code === "NG020") return { status: "unverified" };
    console.error("Sending a message failed:", error.code);
    return { status: "failed" };
  }

  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, PUSH_DELAY_MS));
    const now = await admin.from("messages").select("read_at").eq("id", data.id).maybeSingle();
    if (!now.data || now.data.read_at) return; // read already, or the chat was closed
    const partner = await admin.rpc("chat_partner", { p_user_id: member.id, p_match_id: matchId });
    if (partner.data) await pushToMember(partner.data, "message", matchId);
  });
  const { id, sender_id, client_id, sent_at, read_at } = data;
  return {
    status: "sent",
    message: { id, sender_id, client_id, body: data.body, sent_at, read_at },
  };
}

export async function markChatRead(matchId: string) {
  const member = await requireLiveMember();
  const id = z.uuid().safeParse(matchId);
  if (!id.success) return;
  const { error } = await createSupabaseAdminClient().rpc("mark_chat_read", {
    p_user_id: member.id,
    p_match_id: id.data,
  });
  if (error) console.error("Marking a chat as read failed:", error.code);
}
