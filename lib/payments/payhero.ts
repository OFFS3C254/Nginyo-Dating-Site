import "server-only";
import { z } from "zod";

import type {
  FailureReason,
  PaymentProvider,
  PaymentRequest,
  PaymentStatus,
  RequestResult,
} from "./types";

export type PayHeroConfig = {
  username: string;
  password: string;
  channelId: number;
  callbackUrl: string;
};

const API = "https://backend.payhero.co.ke/api/v2";

const sentSchema = z.object({ success: z.literal(true), reference: z.string().min(1).max(200) });
const statusSchema = z.object({
  status: z.string(),
  success: z.boolean().optional(),
  provider_reference: z.string().nullish(),
});

/** What PayHero posts to the callback address. Not signed, so never trusted. */
export const callbackSchema = z.object({
  response: z.object({
    ExternalReference: z.uuid(),
    ResultCode: z.coerce.number().optional(),
  }),
});

/** M-Pesa's own result codes, for the message shown to the member. */
export function reasonFromCode(code: number | undefined): FailureReason | null {
  switch (code) {
    case 1:
      return "funds";
    case 1019:
    case 1037:
      return "timeout";
    case 1032:
      return "cancelled";
    case 2001:
      return "pin";
    default:
      return null;
  }
}

export class PayHeroProvider implements PaymentProvider {
  readonly name = "payhero" as const;
  readonly checkEverySeconds = 20;

  constructor(
    private readonly config: PayHeroConfig,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private headers() {
    const { username, password } = this.config;
    return {
      Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`,
      "Content-Type": "application/json",
    };
  }

  async requestPayment({ paymentId, amountKes, phone }: PaymentRequest): Promise<RequestResult> {
    try {
      const response = await this.fetchImpl(`${API}/payments`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({
          amount: amountKes,
          phone_number: phone.replace(/^\+254/, "0"),
          channel_id: this.config.channelId,
          provider: "m-pesa",
          external_reference: paymentId,
          callback_url: this.config.callbackUrl,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
      if (response.status >= 400 && response.status < 500) {
        console.error("PayHero refused a payment request: HTTP", response.status);
        return { status: "refused" };
      }
      const body = sentSchema.safeParse(await response.json());
      return response.ok && body.success
        ? { status: "sent", reference: body.data.reference }
        : { status: "unknown" };
    } catch (error) {
      console.error("PayHero gave no answer to a payment request:", (error as Error).name);
      return { status: "unknown" };
    }
  }

  async fetchStatus(reference: string): Promise<PaymentStatus> {
    const url = `${API}/transaction-status?reference=${encodeURIComponent(reference)}`;
    const response = await this.fetchImpl(url, {
      headers: this.headers(),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 404) return { status: "pending" }; // not known there yet
    if (!response.ok) throw new Error(`PayHero answered with HTTP ${response.status}`);
    const body = statusSchema.parse(await response.json());
    const status = body.status.toUpperCase();
    if (status === "SUCCESS" && body.success !== false && body.provider_reference) {
      return { status: "paid", receipt: body.provider_reference };
    }
    return status === "FAILED" ? { status: "failed", reason: null } : { status: "pending" };
  }
}
