// Africa's Talking bulk SMS client. Uses fetch only, so it runs in Edge
// Functions (Deno) and in Node tests.

export type AfricasTalkingConfig = {
  username: string;
  apiKey: string;
  senderId?: string;
};

type SendResponse = {
  SMSMessageData?: {
    Message?: string;
    Recipients?: { statusCode: number; status: string }[];
  };
};

// 100 processed, 101 sent, 102 queued
const ACCEPTED = new Set([100, 101, 102]);

/** Sends one SMS. Errors never include the phone number or the message. */
export async function sendSms(
  config: AfricasTalkingConfig,
  to: string,
  message: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const host =
    config.username === "sandbox"
      ? "https://api.sandbox.africastalking.com"
      : "https://api.africastalking.com";

  const body = new URLSearchParams({ username: config.username, to, message });
  if (config.senderId) body.set("from", config.senderId);

  const response = await fetchImpl(`${host}/version1/messaging`, {
    method: "POST",
    headers: {
      apiKey: config.apiKey,
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
    signal: AbortSignal.timeout(4000),
  });

  if (!response.ok) {
    throw new Error(`Africa's Talking answered with HTTP ${response.status}`);
  }
  const result = (await response.json()) as SendResponse;
  const recipient = result.SMSMessageData?.Recipients?.[0];
  if (!recipient || !ACCEPTED.has(recipient.statusCode)) {
    throw new Error(`Africa's Talking refused the SMS: ${recipient?.status ?? "no recipient"}`);
  }
}
