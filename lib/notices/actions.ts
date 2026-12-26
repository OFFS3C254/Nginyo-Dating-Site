"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { requireLiveMember } from "@/lib/auth/member";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function dismissNotice(form: FormData) {
  const member = await requireLiveMember();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return;
  const { error } = await createSupabaseAdminClient().rpc("mark_notices_seen", {
    p_user_id: member.id,
    p_ids: [id.data],
  });
  if (error) throw new Error(`Dismissing a notice failed (${error.code})`);
  refresh();
}
