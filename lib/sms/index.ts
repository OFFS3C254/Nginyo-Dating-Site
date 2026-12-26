import "server-only";

import { optionalEnv } from "@/lib/server-env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendSms } from "@/supabase/functions/_shared/africastalking";

/**
 * Sends an SMS to the number a member logs in with. Returns false when SMS
 * isn't set up (development). Neither the number nor the text is logged.
 */
export async function smsToMember(userId: string, text: string): Promise<boolean> {
  const username = optionalEnv("AT_USERNAME");
  const apiKey = optionalEnv("AT_API_KEY");
  if (!username || !apiKey) return false;
  const { data, error } = await createSupabaseAdminClient().auth.admin.getUserById(userId);
  if (error || !data.user.phone) throw new Error("Could not read the member's number");
  const to = `+${data.user.phone.replace(/^\+/, "")}`;
  await sendSms({ username, apiKey, senderId: optionalEnv("AT_SENDER_ID") }, to, text);
  return true;
}
