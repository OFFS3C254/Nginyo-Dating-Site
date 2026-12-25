import "server-only";

import type { PaymentProvider, PaymentRequest, PaymentStatus, RequestResult } from "./types";

/**
 * Local stand-in for PayHero, used in development without keys. No money
 * moves. The number that "pays" decides what happens:
 *   0700 000 901 cancelled, 902 too little money, 903 no answer,
 *   904 refused at once, anything else is paid after 2 seconds.
 * The outcome is kept in the reference, so a restart doesn't lose it.
 */
const OUTCOMES: Record<string, string> = {
  "+254700000901": "cancelled",
  "+254700000902": "funds",
  "+254700000903": "silent",
};

export class DevPaymentProvider implements PaymentProvider {
  readonly name = "dev" as const;
  readonly checkEverySeconds = 1;

  async requestPayment({ paymentId, phone }: PaymentRequest): Promise<RequestResult> {
    if (phone === "+254700000904") return { status: "refused" };
    const outcome = OUTCOMES[phone] ?? "paid";
    return { status: "sent", reference: `${outcome}:${Date.now()}:${paymentId}` };
  }

  async fetchStatus(reference: string): Promise<PaymentStatus> {
    const [outcome, sentAt, paymentId] = reference.split(":");
    if (outcome === "silent" || Date.now() - Number(sentAt) < 2000) return { status: "pending" };
    if (outcome === "cancelled" || outcome === "funds") {
      return { status: "failed", reason: outcome };
    }
    return { status: "paid", receipt: `TEST${paymentId.slice(0, 8).toUpperCase()}` };
  }
}
