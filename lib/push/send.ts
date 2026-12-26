import "server-only";
import { getTranslations } from "next-intl/server";
import { sendNotification, WebPushError } from "web-push";

import { optionalEnv } from "@/lib/server-env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isPushEndpoint } from "./endpoint";

export type PushKind = "match" | "message" | "premium" | "reminder" | "selfie";

/** The public half of the key pair, for the browser, or null if push isn't set up. */
export function pushPublicKey(): string | null {
  return (optionalEnv("VAPID_PRIVATE_KEY") && optionalEnv("VAPID_PUBLIC_KEY")) || null;
}

/**
 * Notifies a member on every phone they turned notifications on for. The
 * wording never says who or what: phones are often shared. Call it from
 * after(), so nobody waits for it. It never throws.
 */
export async function pushToMember(userId: string, kind: PushKind, matchId?: string) {
  const publicKey = pushPublicKey();
  const privateKey = optionalEnv("VAPID_PRIVATE_KEY");
  if (!publicKey || !privateKey) return;
  try {
    const admin = createSupabaseAdminClient();
    const { data: devices, error } = await admin.rpc("push_devices", { p_user_id: userId });
    if (error) throw new Error(error.code);
    if (devices.length === 0) return;

    const t = await getTranslations("Push");
    const payload = JSON.stringify({
      title: t(`${kind}Title`),
      body: t(`${kind}Body`),
      url: matchId ? `/chats/${matchId}` : kind === "selfie" ? "/discover" : "/premium",
      // A later message in the same chat replaces the earlier notification
      tag: matchId ? `chat-${matchId}` : kind === "selfie" ? "selfie" : "premium",
    });
    const site = optionalEnv("NEXT_PUBLIC_SITE_URL");
    const subject = site?.startsWith("https://") ? site : "https://example.com";

    await Promise.all(
      devices.map(async ({ endpoint, p256dh, auth }) => {
        if (!isPushEndpoint(endpoint)) return;
        try {
          await sendNotification({ endpoint, keys: { p256dh, auth } }, payload, {
            vapidDetails: { subject, publicKey, privateKey },
            TTL: 24 * 60 * 60,
            timeout: 5000,
          });
        } catch (cause) {
          const status = cause instanceof WebPushError ? cause.statusCode : 0;
          if (status === 404 || status === 410) {
            // Turned off, logged out or uninstalled
            await admin.from("push_subscriptions").delete().eq("endpoint", endpoint);
          } else {
            console.error("A push notification failed:", status || "no answer");
          }
        }
      }),
    );
  } catch (cause) {
    console.error("Push notifications failed:", (cause as Error).message);
  }
}
