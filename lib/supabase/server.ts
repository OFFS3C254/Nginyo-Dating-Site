import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { supabasePublicEnv } from "./env";

/** Signed-in member's client for Server Components, Actions and Route Handlers. RLS applies. */
export async function createSupabaseServerClient() {
  const { url, anonKey } = supabasePublicEnv();
  const cookieStore = await cookies();
  // The Auth client reads the clock to check token expiry: tell Next.js this
  // is request-time work, so it never lands in a prerendered shell.
  await io();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: cookies are read-only there.
        }
      },
    },
  });
}

/**
 * Anonymous client with no cookies, for public data such as active plans.
 * RLS applies exactly as it does for a logged-out visitor.
 */
export function createSupabasePublicClient() {
  const { url, anonKey } = supabasePublicEnv();
  return createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
