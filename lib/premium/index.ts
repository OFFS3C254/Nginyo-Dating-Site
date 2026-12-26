import "server-only";
import { cache } from "react";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type Premium = {
  active: boolean;
  /** When the last plan ends, or ended. Null if they never had one. */
  endsAt: string | null;
  /** Ended in the last 14 days: worth offering a renewal. */
  justEnded: boolean;
};

const RENEWAL_OFFER_MS = 14 * 86_400_000;

/**
 * The signed-in member's Premium, for deciding what to show. What it
 * unlocks is checked again in the database (is_premium()).
 */
export const loadPremium = cache(async (userId: string): Promise<Premium> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("subscriptions")
    .select("ends_at")
    .eq("user_id", userId)
    .order("ends_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not load Premium");
  // Plans follow each other without gaps, so the last end is enough.
  const left = data ? Date.parse(data.ends_at) - Date.now() : -Infinity;
  return {
    active: left > 0,
    endsAt: data?.ends_at ?? null,
    justEnded: left <= 0 && left > -RENEWAL_OFFER_MS,
  };
});
