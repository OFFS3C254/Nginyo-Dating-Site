import type { NextRequest } from "next/server";
import { redirect } from "next/navigation";

import { arrive } from "@/lib/auth/arrive";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Where Google sends people back. The code only works together with a cookie
 * set in the browser that started, so a link from someone else logs nobody in.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  if (!code) {
    const reason = params.get("error_code") ?? params.get("error");
    if (reason === "access_denied") redirect("/signup?google=cancelled");
    console.error("Google sign-in came back with:", String(reason).slice(0, 60));
    redirect("/signup?google=failed");
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("Finishing Google sign-in failed:", error.code);
    redirect("/signup?google=failed");
  }
  return arrive(data.user);
}
