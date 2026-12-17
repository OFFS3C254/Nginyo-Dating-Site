import "server-only";
import { createClient } from "@supabase/supabase-js";

import { requireEnv } from "@/lib/server-env";
import type { Database } from "./database.types";
import { supabasePublicEnv } from "./env";

/**
 * Service-role client: bypasses row-level security. Server only, and only
 * after the caller's session has been checked. Never pass it to a client.
 */
export function createSupabaseAdminClient() {
  const { url } = supabasePublicEnv();
  return createClient<Database>(url, requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
