"use server";

import { redirect } from "next/navigation";

import { callbackUrl, googleIsOn } from "@/lib/auth/google";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function startGoogle() {
  if (!googleIsOn()) redirect("/signup?google=failed");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    // Google also sends a name and photo; we use neither. select_account:
    // phones are often shared.
    options: { redirectTo: callbackUrl(), queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) redirect("/signup?google=failed");
  redirect(data.url);
}
