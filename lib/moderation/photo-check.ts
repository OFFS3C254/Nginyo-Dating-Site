import "server-only";
import sharp from "sharp";

import { isProduction, optionalEnv } from "@/lib/server-env";

/**
 * Every uploaded photo is checked before anyone else can see it.
 *   approved: shown to others
 *   pending:  kept, but waits for a moderator (unsure, or the check was down)
 *   rejected: not stored; the member is told why
 */
export type PhotoVerdict =
  | { status: "approved" }
  | { status: "pending" }
  | { status: "rejected"; reason: "explicit" | "no_face" };

export interface PhotoChecker {
  check(webp: Buffer): Promise<PhotoVerdict>;
}

// --- Sightengine -----------------------------------------------------------

type SightengineResult = {
  status: "success" | "failure";
  nudity?: Record<string, number | unknown>;
  faces?: { attributes?: { age?: { minor?: number } } }[];
  error?: { type: string; code: number };
};

const score = (nudity: Record<string, unknown>, key: string) =>
  typeof nudity[key] === "number" ? (nudity[key] as number) : 0;

/** Turns a Sightengine answer into a verdict. Exported for tests. */
export function verdictFromSightengine(result: SightengineResult): PhotoVerdict {
  if (result.status !== "success" || !result.nudity || !result.faces) {
    return { status: "pending" };
  }
  const n = result.nudity;
  const explicit = Math.max(
    score(n, "sexual_activity"),
    score(n, "sexual_display"),
    score(n, "erotica"),
  );
  if (explicit >= 0.5) return { status: "rejected", reason: "explicit" };
  if (result.faces.length === 0) return { status: "rejected", reason: "no_face" };

  const unsure = explicit >= 0.2 || score(n, "very_suggestive") >= 0.5;
  // A face that may belong to someone under 18 always goes to a moderator.
  const possibleMinor = result.faces.some((f) => (f.attributes?.age?.minor ?? 0) >= 0.3);
  if (unsure || possibleMinor) return { status: "pending" };
  return { status: "approved" };
}

class SightengineChecker implements PhotoChecker {
  constructor(
    private readonly apiUser: string,
    private readonly apiSecret: string,
  ) {}

  async check(webp: Buffer): Promise<PhotoVerdict> {
    const form = new FormData();
    form.set("media", new Blob([new Uint8Array(webp)], { type: "image/webp" }), "photo.webp");
    form.set("models", "nudity-2.1,face-age");
    form.set("api_user", this.apiUser);
    form.set("api_secret", this.apiSecret);
    try {
      const response = await fetch("https://api.sightengine.com/1.0/check.json", {
        method: "POST",
        body: form,
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      const result = (await response.json()) as SightengineResult;
      if (result.status !== "success") {
        console.error("Photo check failed:", result.error?.type, result.error?.code);
      }
      return verdictFromSightengine(result);
    } catch (error) {
      console.error("Photo check failed:", error instanceof Error ? error.message : error);
      return { status: "pending" };
    }
  }
}

// --- Stand-in for local development -----------------------------------------

/**
 * Used only in development when Sightengine isn't set up. It decides by the
 * photo's main colour so tests can produce each result:
 *   mostly red → rejected (explicit), mostly blue → rejected (no face),
 *   mostly green → pending, anything else → approved.
 */
export class DevPhotoChecker implements PhotoChecker {
  async check(webp: Buffer): Promise<PhotoVerdict> {
    const { channels } = await sharp(webp).stats();
    const [r, g, b] = channels.map((c) => c.mean);
    const dominant = (x: number, y: number, z: number) => x > 150 && x > y + 80 && x > z + 80;
    if (dominant(r, g, b)) return { status: "rejected", reason: "explicit" };
    if (dominant(b, r, g)) return { status: "rejected", reason: "no_face" };
    if (dominant(g, r, b)) return { status: "pending" };
    return { status: "approved" };
  }
}

/** With no checker available in production, photos wait for a moderator. */
class HoldForModeratorChecker implements PhotoChecker {
  async check(): Promise<PhotoVerdict> {
    return { status: "pending" };
  }
}

export function getPhotoChecker(): PhotoChecker {
  const apiUser = optionalEnv("SIGHTENGINE_API_USER");
  const apiSecret = optionalEnv("SIGHTENGINE_API_SECRET");
  if (apiUser && apiSecret) return new SightengineChecker(apiUser, apiSecret);
  if (!isProduction) return new DevPhotoChecker();
  console.error("Sightengine is not set up: every photo waits for a moderator");
  return new HoldForModeratorChecker();
}
