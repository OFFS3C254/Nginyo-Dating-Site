import "server-only";
import { cache } from "react";
import { connection } from "next/server";

import { createSupabasePublicClient } from "@/lib/supabase/server";
import { planSchema, type Plan } from "@/lib/validation/plans";

/**
 * Active plans, cheapest first by sort order. Read fresh on every request
 * so a price changed in the database shows up straight away.
 * Returns null when the database can't be reached.
 */
export const getActivePlans = cache(async (): Promise<Plan[] | null> => {
  await connection();
  try {
    const supabase = createSupabasePublicClient();
    const { data, error } = await supabase
      .from("plans")
      .select("id, slug, name, duration_days, price_kes, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      console.error("Could not load plans:", error.message);
      return null;
    }
    return planSchema.array().parse(data);
  } catch (err) {
    console.error("Could not load plans:", err instanceof Error ? err.message : err);
    return null;
  }
});
