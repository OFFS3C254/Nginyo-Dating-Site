import "server-only";
import { randomUUID } from "node:crypto";

import type { SelfieJob, VerificationResult, Verifier } from "./types";

/**
 * Local stand-in for Smile ID, used in development without keys. The result
 * depends on the test number, so every outcome can be tried:
 *   0700 000 005 refused, 006 needs review, 007 error, anything else passes.
 */
export function devResultFor(phone: string): VerificationResult {
  switch (phone.slice(-2)) {
    case "05":
      return { status: "refused", reason: "face_verification_failed" };
    case "06":
      return { status: "review", reason: "medium_risk" };
    case "07":
      return { status: "error", reason: "internal_error" };
    default:
      return { status: "passed", reason: null };
  }
}

export class DevVerifier implements Verifier {
  readonly name = "dev" as const;
  readonly camera = "simple" as const;
  private readonly results = new Map<string, VerificationResult>();

  async submit(job: SelfieJob) {
    const jobId = `dev_${randomUUID()}`;
    const result = devResultFor(job.phone);
    this.results.set(jobId, result);
    return { jobId, result };
  }

  async fetchResult(jobId: string) {
    return this.results.get(jobId) ?? null;
  }
}
