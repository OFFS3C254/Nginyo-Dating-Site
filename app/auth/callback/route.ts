import type { NextRequest } from "next/server";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Where Google sends people back. The code only works together with a cookie
 * set in the browser that started, so a link from someone else logs nobody in.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const connecting = params.get("for") === "connect";
  const back = connecting ? "/settings" : "/signup";

  const code = params.get("code");
  if (!code) {
    const reason = params.get("error_code") ?? params.get("error");
    if (reason === "identity_already_exists") redirect(`${back}?google=taken`);
    if (reason === "access_denied") redirect(`${back}?google=cancelled`);
    console.error("Google sign-in came back with:", String(reason).slice(0, 60));
    redirect(`${back}?google=failed`);
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("Finishing Google sign-in failed:", error.code);
    redirect(`${back}?google=failed`);
  }
  // /discover sends each person to the step they have reached, which for
  // someone new is confirming a phone number.
  redirect(connecting ? "/settings?google=done" : "/discover");
}
