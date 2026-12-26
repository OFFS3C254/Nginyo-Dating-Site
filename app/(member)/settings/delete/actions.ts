"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { requireLiveMember } from "@/lib/auth/member";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type DeleteResult = { error?: string; field?: "sure" };

/** Hides the account at once and logs out everywhere. It can be undone for 30 days. */
export async function deleteAccount(_prev: DeleteResult, form: FormData): Promise<DeleteResult> {
  const member = await requireLiveMember();
  const t = await getTranslations("DeleteAccount.errors");
  if (form.get("sure") !== "on") return { error: t("sure"), field: "sure" };

  const { error } = await createSupabaseAdminClient().rpc("request_account_deletion", {
    p_user_id: member.id,
  });
  if (error) {
    console.error("Deleting an account failed:", error.code);
    return { error: t("unavailable") };
  }
  await (await createSupabaseServerClient()).auth.signOut({ scope: "global" });
  redirect("/blocked?reason=deleted");
}
