"use server";

import { z } from "zod";

import { requireLiveMember } from "@/lib/auth/member";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Marks one match, or all of them, as seen, which clears the dot on Chats. */
export async function markMatchesSeen(matchId?: string) {
  const member = await requireLiveMember();
  const id = z.uuid().optional().safeParse(matchId);
  if (!id.success) return;
  const { error } = await createSupabaseAdminClient().rpc("mark_matches_seen", {
    p_user_id: member.id,
    p_match_id: id.data,
  });
  if (error) console.error("Marking matches as seen failed:", error.code);
}
