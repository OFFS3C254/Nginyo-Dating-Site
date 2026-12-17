// Supabase Auth "Send SMS" hook: delivers sign-in codes by Africa's Talking.
// Never log the phone number or the code.
import { Webhook } from "npm:standardwebhooks@1.0.0";

import { sendSms } from "../_shared/africastalking.ts";

type HookPayload = { user: { phone: string }; sms: { otp: string } };

function reply(status: number, message?: string) {
  const body = message ? { error: { http_code: status, message } } : {};
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("SEND_SMS_HOOK_SECRET")?.replace("v1,whsec_", "");
  if (!secret) {
    console.error("SEND_SMS_HOOK_SECRET is not set");
    return reply(500, "SMS is not set up");
  }

  let payload: HookPayload;
  try {
    const raw = await req.text();
    payload = new Webhook(secret).verify(raw, Object.fromEntries(req.headers)) as HookPayload;
  } catch {
    return reply(401, "Invalid signature");
  }

  const username = Deno.env.get("AT_USERNAME");
  const apiKey = Deno.env.get("AT_API_KEY");
  if (!username || !apiKey) {
    console.error("AT_USERNAME and AT_API_KEY are not set: use a local test number instead");
    return reply(500, "SMS is not set up");
  }

  const phone = payload.user.phone.startsWith("+") ? payload.user.phone : `+${payload.user.phone}`;
  try {
    await sendSms(
      { username, apiKey, senderId: Deno.env.get("AT_SENDER_ID") || undefined },
      phone,
      `${payload.sms.otp} is your Nginyo code. It works for 10 minutes. Never share it with anyone.`,
    );
    return reply(200);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "SMS failed");
    return reply(502, "SMS could not be sent");
  }
});
