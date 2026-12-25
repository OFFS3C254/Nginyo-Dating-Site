"use server";

import { refresh } from "next/cache";

import { requireLiveMember } from "@/lib/auth/member";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function setPaused(form: FormData) {
  const member = await requireLiveMember();
  const { error } = await createSupabaseAdminClient().rpc("set_paused", {
    p_user_id: member.id,
    p_paused: form.get("value") === "on",
  });
  if (error) throw new Error(`Pausing failed (${error.code})`);
  refresh();
}

export async function setHideDistance(form: FormData) {
  const member = await requireLiveMember();
  const { error } = await createSupabaseAdminClient().rpc("set_hide_distance", {
    p_user_id: member.id,
    p_hide: form.get("value") === "on",
  });
  if (error) throw new Error(`Saving a setting failed (${error.code})`);
  refresh();
}
