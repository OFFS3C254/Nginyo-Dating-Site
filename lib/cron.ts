import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Whether a request comes from our scheduler, which sends CRON_SECRET. */
export function isCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return Boolean(secret) && given.length === expected.length && timingSafeEqual(given, expected);
}
