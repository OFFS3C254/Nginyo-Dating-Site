import { createBrowserClient } from "@supabase/ssr";

import { supabasePublicEnv } from "./env";

/** Client for Client Components (for example Realtime chat later). RLS applies. */
export function createSupabaseBrowserClient() {
  const { url, anonKey } = supabasePublicEnv();
  return createBrowserClient(url, anonKey);
}
