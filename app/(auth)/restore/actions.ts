"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { requireMemberOn } from "@/lib/auth/member";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function restoreAccount(): Promise<{ error?: string }> {
  const member = await requireMemberOn("/restore");
  const { error } = await createSupabaseAdminClient().rpc("restore_account", {
    p_user_id: member.id,
  });
  if (error) {
    console.error("Restoring an account failed:", error.code);
    return { error: (await getTranslations("Restore"))("unavailable") };
  }
  redirect("/discover");
}
