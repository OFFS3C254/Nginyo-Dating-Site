import "server-only";
import { z } from "zod";

import { getMember } from "@/lib/auth/member";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const noticeSchema = z.object({
  id: z.uuid(),
  kind: z.enum([
    "warning",
    "photo_removed",
    "bio_removed",
    "report_reviewed",
    "scam_match",
    "selfie_refused",
    "selfie_approved",
    "premium_ending",
  ]),
  category: z.string().nullable(),
  about_name: z.string().nullable(),
});

/** The member's oldest notice they haven't dismissed, read under row-level security. */
export async function loadNotice() {
  const member = await getMember();
  if (!member) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("member_notices")
    .select("id, kind, category, about_name")
    .eq("user_id", member.id)
    .is("seen_at", null)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) {
    // Never in the way of the page itself
    console.error("Loading a notice failed:", error.code);
    return null;
  }
  return data ? noticeSchema.parse(data) : null;
}
