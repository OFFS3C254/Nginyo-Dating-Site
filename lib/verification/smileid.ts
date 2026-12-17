import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

import type { SelfieJob, VerificationResult, Verifier } from "./types";

/**
 * Smile ID SmartSelfie Compare (v3 API): a live selfie, with liveness
 * frames from Smile ID's camera, compared with a photo we supply.
 * Docs: https://docs.usesmileid.com/api-reference/products/smartselfie-compare
 */
export type SmileIdConfig = {
  partnerId: string;
  apiKey: string;
  environment: "sandbox" | "production";
  callbackUrl?: string; // https only
  privacyPolicyUrl: string;
};

export const SMILE_ID_BASE_URL = {
  sandbox: "https://testapi.smileidentity.com",
  production: "https://api.smileidentity.com",
} as const;

/** Smile ID's job status, as our outcome. */
export function resultFromSmileStatus(
  status: string,
  reason: string | null = null,
): VerificationResult | null {
  switch (status) {
    case "clear":
      return { status: "passed", reason };
    case "attention":
      return { status: "review", reason };
    case "block":
      return { status: "refused", reason };
    case "error":
    case "not_found":
      return { status: "error", reason: reason ?? status };
    default:
      return null; // processing
  }
}

/**
 * Checks a callback's Response-Signature: base64 HMAC-SHA256 of the
 * timestamp, our partner ID and the literal "sid_request", keyed with the
 * API key, and no more than 5 minutes old.
 */
export function isValidSmileSignature(
  config: Pick<SmileIdConfig, "partnerId" | "apiKey">,
  signature: string | null,
  timestamp: string | null,
  now = Date.now(),
): boolean {
  if (!signature || !timestamp) return false;
  const numeric = Number(timestamp);
  const sentAt = Number.isFinite(numeric)
    ? numeric < 1e12
      ? numeric * 1000
      : numeric
    : Date.parse(timestamp);
  if (!Number.isFinite(sentAt) || Math.abs(now - sentAt) > 5 * 60 * 1000) return false;

  const expected = createHmac("sha256", config.apiKey)
    .update(timestamp + config.partnerId + "sid_request")
    .digest();
  const given = Buffer.from(signature, "base64");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export class SmileIdVerifier implements Verifier {
  readonly name = "smileid" as const;
  readonly camera = "smileid" as const;
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly config: SmileIdConfig,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private get baseUrl() {
    return SMILE_ID_BASE_URL[this.config.environment];
  }

  private async authToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now()) return this.token.value;
    const body = new FormData();
    body.set("product", "smart_selfie_compare");
    const response = await this.fetchImpl(`${this.baseUrl}/v3/token`, {
      method: "POST",
      headers: {
        "smileid-partner-id": this.config.partnerId,
        "smileid-api-key": this.config.apiKey,
        Accept: "application/json",
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Smile ID token request failed (${response.status})`);
    const { token } = (await response.json()) as { token?: string };
    if (!token) throw new Error("Smile ID returned no token");
    // Tokens last 15 minutes; renew a little early.
    this.token = { value: token, expiresAt: Date.now() + 13 * 60 * 1000 };
    return token;
  }

  private async headers() {
    return {
      "SmileID-Token": await this.authToken(),
      "SmileID-Partner-ID": this.config.partnerId,
      Accept: "application/json",
    };
  }

  async submit(job: SelfieJob): Promise<{ jobId: string }> {
    const jpeg = (data: Buffer, name: string) =>
      new File([new Uint8Array(data)], name, { type: "image/jpeg" });

    const sandbox = this.config.environment === "sandbox";
    const body = new FormData();
    body.set("selfie_image", jpeg(job.selfie, "selfie.jpg"));
    body.set("comparison_image", jpeg(job.comparison, "portrait.jpg"));
    body.set("comparison_image_type", "PORTRAIT");
    body.set(
      "consent",
      JSON.stringify({
        granted: true,
        granted_at: new Date().toISOString(),
        notice_language: "EN",
        notice_privacy_policy_url: this.config.privacyPolicyUrl,
      }),
    );
    body.set(
      "user_details",
      JSON.stringify({
        given_names: job.givenNames,
        last_name: job.lastName,
        // The sandbox only knows its test identities, which are matched on
        // name and email (docs: testing in sandbox).
        ...(sandbox
          ? {
              email: `${job.givenNames}.${job.lastName}@example.com`
                .toLowerCase()
                .replace(/\s+/g, "."),
            }
          : { phone_number: job.phone }),
      }),
    );
    if (job.liveness.length >= 6) {
      for (const [i, frame] of job.liveness.slice(0, 8).entries()) {
        body.append("liveness_images", jpeg(frame, `liveness-${i + 1}.jpg`));
      }
    }
    body.set("partner_params", JSON.stringify({ member: job.userId }));
    if (this.config.callbackUrl?.startsWith("https://")) {
      body.set("callback_url", this.config.callbackUrl);
    }

    const response = await this.fetchImpl(`${this.baseUrl}/v3/compare`, {
      method: "POST",
      headers: await this.headers(),
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status !== 202 && !response.ok) {
      throw new Error(`Smile ID compare failed (${response.status})`);
    }
    const { job_id: jobId } = (await response.json()) as { job_id?: string };
    if (!jobId) throw new Error("Smile ID returned no job ID");
    return { jobId };
  }

  async fetchResult(jobId: string): Promise<VerificationResult | null> {
    if (!/^job_[0-9a-z]{26}$/.test(jobId)) throw new Error("Not a Smile ID job ID");
    const response = await this.fetchImpl(`${this.baseUrl}/v3/status/${jobId}`, {
      headers: await this.headers(),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 202) return null;
    if (response.status === 404) return { status: "error", reason: "not_found" };
    if (!response.ok) throw new Error(`Smile ID status failed (${response.status})`);
    const { status } = (await response.json()) as { status?: string };
    return resultFromSmileStatus(status ?? "");
  }
}
