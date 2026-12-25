/** Why a payment didn't go through, as far as M-Pesa tells us. */
export const FAILURE_REASONS = ["cancelled", "timeout", "funds", "pin", "refused"] as const;
export type FailureReason = (typeof FAILURE_REASONS)[number];

export type PaymentRequest = {
  /** Our payment's ID; comes back in the provider's callback. */
  paymentId: string;
  amountKes: number;
  phone: string; // E.164
};

export type RequestResult =
  | { status: "sent"; reference: string }
  | { status: "refused" }
  /** No clear answer: the prompt may have reached the phone all the same. */
  | { status: "unknown" };

export type PaymentStatus =
  | { status: "pending" }
  | { status: "paid"; receipt: string }
  | { status: "failed"; reason: FailureReason | null };

/** A payment gateway (docs/02). Changing gateway means writing one of these. */
export interface PaymentProvider {
  readonly name: "payhero" | "dev";
  /** How often the waiting screen may ask the provider for the status. */
  readonly checkEverySeconds: number;
  requestPayment(request: PaymentRequest): Promise<RequestResult>;
  /** The provider's own answer: the only thing that can start Premium. */
  fetchStatus(reference: string): Promise<PaymentStatus>;
}
