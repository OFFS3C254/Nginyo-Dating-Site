import "server-only";

import { isProduction, optionalEnv } from "@/lib/server-env";

import { DevVerifier } from "./dev";
import { SmileIdVerifier, type SmileIdConfig } from "./smileid";
import type { Verifier } from "./types";

export type { VerificationOutcome, VerificationResult, Verifier } from "./types";

export function smileIdConfig(): SmileIdConfig | null {
  const partnerId = optionalEnv("SMILEID_PARTNER_ID");
  const apiKey = optionalEnv("SMILEID_API_KEY");
  if (!partnerId || !apiKey) return null;
  const site = optionalEnv("NEXT_PUBLIC_SITE_URL") ?? "https://nginyo.co.ke";
  return {
    partnerId,
    apiKey,
    environment: optionalEnv("SMILEID_ENVIRONMENT") === "production" ? "production" : "sandbox",
    callbackUrl: `${site}/api/smileid/callback`,
    privacyPolicyUrl: `${site.replace(/^http:/, "https:")}/privacy`,
  };
}

let verifier: Verifier | null | undefined;

/**
 * Smile ID when its keys are set; the local stand-in in development; none
 * in production without keys (the selfie screen then says it's unavailable).
 */
export function getVerifier(): Verifier | null {
  if (verifier !== undefined) return verifier;
  const config = smileIdConfig();
  verifier = config ? new SmileIdVerifier(config) : isProduction ? null : new DevVerifier();
  return verifier;
}
