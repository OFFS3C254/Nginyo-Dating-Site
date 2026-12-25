/**
 * A selfie check compares a live selfie with the member's main approved
 * photo (docs/01, Verification). The result only ever comes from the
 * provider, fetched by our server: never from the browser.
 */
export type VerificationOutcome = "passed" | "review" | "refused" | "error";

export type VerificationResult = { status: VerificationOutcome; reason: string | null };

export type SelfieJob = {
  userId: string;
  selfie: Buffer; // JPEG
  liveness: Buffer[]; // JPEG frames from the provider's camera, may be empty
  comparison: Buffer; // JPEG of the member's main approved photo
  givenNames: string;
  lastName: string;
  phone: string; // E.164
};

export interface Verifier {
  readonly name: "smileid" | "dev";
  /** Which camera the browser should use. */
  readonly camera: "smileid" | "simple";
  submit(job: SelfieJob): Promise<{ jobId: string; result?: VerificationResult }>;
  /** The finished result, or null while the provider is still working. */
  fetchResult(jobId: string): Promise<VerificationResult | null>;
}
