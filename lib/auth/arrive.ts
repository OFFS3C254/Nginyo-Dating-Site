import "server-only";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";

import { blockedPath, joinBlock } from "@/lib/auth/blocks";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Where someone goes right after logging in. */
export async function arrive(user: User): Promise<never> {
  const admin = createSupabaseAdminClient();
  const [profile, staff] = await Promise.all([
    admin.from("profiles").select("id").eq("id", user.id).maybeSingle(),
    admin.from("staff").select("user_id").eq("user_id", user.id).maybeSingle(),
  ]);
  const error = profile.error ?? staff.error;
  if (error) throw new Error(`Checking a login failed (${error.code})`);

  if (!profile.data) {
    // Staff without a member profile go to the dashboard, not to onboarding
    if (staff.data) redirect("/admin");
    const block = await joinBlock(user);
    if (block) {
      await (await createSupabaseServerClient()).auth.signOut({ scope: "local" });
      await admin.auth.admin.deleteUser(user.id);
      redirect(blockedPath(block));
    }
    redirect("/onboarding/basics");
  }
  // Sends each member on to whichever step they have reached
  redirect("/discover");
}
