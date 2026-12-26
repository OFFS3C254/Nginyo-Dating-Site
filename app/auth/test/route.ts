import type { NextRequest } from "next/server";
import { notFound, redirect } from "next/navigation";

import { arrive } from "@/lib/auth/arrive";
import { isProduction } from "@/lib/server-env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Stand-in for coming back from Google, for tests and for trying the app as
 * several people (pnpm login:test). It isn't there in a production build, and
 * its one-time tokens can only be made with the service role key.
 */
export async function GET(request: NextRequest) {
  if (isProduction) notFound();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: request.nextUrl.searchParams.get("token") ?? "",
    type: "magiclink",
  });
  if (error || !data.user) redirect("/signup?google=failed");
  // The one-time token marks the login as "email", which the database refuses
  const marked = await createSupabaseAdminClient().auth.admin.updateUserById(data.user.id, {
    app_metadata: { provider: "google", providers: ["google"] },
  });
  if (marked.error) throw marked.error;
  return arrive(data.user);
}
