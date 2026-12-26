import "server-only";
import type { User } from "@supabase/supabase-js";

import { nairobiToday, toIsoDate } from "@/lib/age";
import { keyedHash } from "@/lib/hash";
import { requireEnv } from "@/lib/server-env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * What a banned or under-18 login is remembered by: the Google account's ID,
 * which never changes, and its email address, in case the account is deleted
 * and made again. Only keyed hashes are stored.
 */
export function loginHashes(user: User): string[] {
  const secret = requireEnv("HASH_SECRET");
  const google = user.identities?.find((i) => i.provider === "google");
  return [google && `google:${google.id}`, user.email && `email:${user.email.toLowerCase()}`]
    .filter((v): v is string => Boolean(v))
    .map((v) => keyedHash(v, secret));
}

/** Why this login may not join, or null. Throws rather than guess "not blocked". */
export async function joinBlock(user: User): Promise<"underage" | "banned" | null> {
  const { data, error } = await createSupabaseAdminClient()
    .from("signup_blocks")
    .select("reason")
    .in("login_hash", loginHashes(user))
    .gt("blocked_until", toIsoDate(nairobiToday()));
  if (error) throw new Error(`Checking sign-up blocks failed (${error.code})`);
  if (data.length === 0) return null;
  return data.some((b) => b.reason === "banned") ? "banned" : "underage";
}

export const blockedPath = (reason: "underage" | "banned") =>
  reason === "underage" ? "/blocked?reason=age" : "/blocked";
