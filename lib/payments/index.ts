import "server-only";

import { isProduction, optionalEnv } from "@/lib/server-env";
import { DevPaymentProvider } from "./dev";
import { PayHeroProvider, type PayHeroConfig } from "./payhero";
import type { PaymentProvider } from "./types";

function payHeroConfig(): PayHeroConfig | null {
  const username = optionalEnv("PAYHERO_API_USERNAME");
  const password = optionalEnv("PAYHERO_API_PASSWORD");
  const channelId = Number(optionalEnv("PAYHERO_CHANNEL_ID"));
  const callbackUrl = optionalEnv("PAYHERO_CALLBACK_URL");
  if (!username || !password || !Number.isInteger(channelId) || !callbackUrl) return null;
  return { username, password, channelId, callbackUrl };
}

let provider: PaymentProvider | null | undefined;

/**
 * PayHero when its keys are set; the local stand-in in development; none in
 * production without keys (the Premium page then says so).
 */
export function getPaymentProvider(): PaymentProvider | null {
  if (provider !== undefined) return provider;
  const config = payHeroConfig();
  provider = config ? new PayHeroProvider(config) : isProduction ? null : new DevPaymentProvider();
  return provider;
}
