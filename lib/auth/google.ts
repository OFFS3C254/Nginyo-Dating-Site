import "server-only";

import { optionalEnv, requireEnv } from "@/lib/server-env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** The button shows only once the Google keys are set. */
export const googleIsOn = () => Boolean(optionalEnv("GOOGLE_CLIENT_ID"));

/** Where Google sends people back to. Built from our own address, never from the request. */
export const callbackUrl = (purpose: "login" | "connect") =>
  `${requireEnv("NEXT_PUBLIC_SITE_URL").replace(/\/$/, "")}/auth/callback?for=${purpose}`;

/** The Google account connected to this login, or null. */
export async function loadGoogle() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  const identity = data.user?.identities?.find((i) => i.provider === "google");
  return identity ? { identity, email: String(identity.identity_data?.email ?? "") } : null;
}
