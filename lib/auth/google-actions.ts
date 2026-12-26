"use server";

import { redirect } from "next/navigation";

import { callbackUrl, googleIsOn, loadGoogle } from "@/lib/auth/google";
import { requireLiveMember } from "@/lib/auth/member";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Google returns name, email and photo address by default; we use none of
// them. select_account: phones are often shared.
const options = { queryParams: { prompt: "select_account" } };

export async function startGoogle() {
  if (!googleIsOn()) redirect("/signup?google=failed");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { ...options, redirectTo: callbackUrl("login") },
  });
  if (error || !data.url) redirect("/signup?google=failed");
  redirect(data.url);
}

export async function connectGoogle() {
  await requireLiveMember();
  if (!googleIsOn()) redirect("/settings?google=failed");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: { ...options, redirectTo: callbackUrl("connect") },
  });
  if (error || !data?.url) {
    console.error("Connecting Google failed:", error?.code);
    redirect("/settings?google=failed");
  }
  redirect(data.url);
}

export async function disconnectGoogle() {
  const member = await requireLiveMember();
  // The phone number is what they log in with afterwards
  if (!member.progress.hasPhone) redirect("/settings?google=failed");
  const google = await loadGoogle();
  if (google) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.unlinkIdentity(google.identity);
    if (error) {
      console.error("Disconnecting Google failed:", error.code);
      redirect("/settings?google=failed");
    }
  }
  redirect("/settings?google=disconnected");
}
