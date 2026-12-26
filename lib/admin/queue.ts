import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Open cases of one kind, urgent first, then oldest (up to 50 at a time). */
export async function loadQueue(kind: "report" | "message" | "photo" | "selfie" | "hold") {
  const { data, error } = await createSupabaseAdminClient()
    .from("moderation_queue")
    .select("id, member_id, member_name, reason, created_at")
    .eq("kind", kind)
    .order("urgent", { ascending: false })
    .order("created_at")
    .limit(50);
  if (error) throw new Error(`Could not load the queue (${error.code})`);
  return data.map((row) => ({
    id: row.id!,
    memberId: row.member_id,
    name: row.member_name ?? "",
    reason: row.reason,
    at: row.created_at!,
  }));
}
