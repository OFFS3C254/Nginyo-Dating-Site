"use server";

import { z } from "zod";

import { requireLiveMember } from "@/lib/auth/member";
import { rateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isPushEndpoint } from "./endpoint";

const base64url = z.string().regex(/^[A-Za-z0-9_-]+=*$/);
const deviceSchema = z.object({
  endpoint: z.string().max(1000).refine(isPushEndpoint),
  p256dh: base64url.min(80).max(100),
  auth: base64url.min(16).max(40),
});

export async function savePushDevice(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
}): Promise<{ ok: boolean }> {
  const member = await requireLiveMember();
  const parsed = deviceSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  if (!(await rateLimit(`push:user:${member.id}`, 20, 60 * 60)).ok) return { ok: false };
  const { error } = await createSupabaseAdminClient().rpc("save_push_subscription", {
    p_user_id: member.id,
    p_endpoint: parsed.data.endpoint,
    p_p256dh: parsed.data.p256dh,
    p_auth: parsed.data.auth,
  });
  if (error) console.error("Saving a push device failed:", error.code);
  return { ok: !error };
}

export async function removePushDevice(endpoint: string) {
  const member = await requireLiveMember();
  const { error } = await createSupabaseAdminClient()
    .from("push_subscriptions")
    .delete()
    .eq("user_id", member.id)
    .eq("endpoint", String(endpoint));
  if (error) console.error("Removing a push device failed:", error.code);
}
