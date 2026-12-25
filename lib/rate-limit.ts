import "server-only";

import { isProduction, optionalEnv } from "@/lib/server-env";

/**
 * Fixed-window rate limits. Upstash Redis when it is set up; otherwise an
 * in-memory counter in development. In production without Upstash every
 * limited action is refused, so abuse can't go unchecked.
 */
export type RateLimitResult = { ok: boolean; retryAfterSeconds: number };

type Window = { count: number; resetAt: number };
const memory = new Map<string, Window>();

async function hitUpstash(
  url: string,
  token: string,
  key: string,
  windowSeconds: number,
): Promise<{ count: number; ttl: number }> {
  const response = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify([
      ["INCR", key],
      ["EXPIRE", key, String(windowSeconds), "NX"],
      ["TTL", key],
    ]),
    cache: "no-store",
    signal: AbortSignal.timeout(2000),
  });
  if (!response.ok) throw new Error(`Upstash answered with HTTP ${response.status}`);
  const [incr, , ttl] = (await response.json()) as { result: number }[];
  return { count: incr.result, ttl: ttl.result };
}

/**
 * Counts one attempt against `key` and says whether it is allowed.
 * `key` must not contain personal data in clear: hash phone numbers first.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const url = optionalEnv("UPSTASH_REDIS_REST_URL");
  const token = optionalEnv("UPSTASH_REDIS_REST_TOKEN");
  const fullKey = `nginyo:rl:${key}`;

  if (url && token) {
    try {
      const { count, ttl } = await hitUpstash(url, token, fullKey, windowSeconds);
      return { ok: count <= limit, retryAfterSeconds: Math.max(ttl, 1) };
    } catch (error) {
      console.error("Rate limit check failed:", error instanceof Error ? error.message : error);
      return { ok: false, retryAfterSeconds: 60 };
    }
  }

  if (isProduction) {
    console.error("Rate limits need UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN");
    return { ok: false, retryAfterSeconds: 60 };
  }

  const now = Date.now();
  const current = memory.get(fullKey);
  const window =
    current && current.resetAt > now ? current : { count: 0, resetAt: now + windowSeconds * 1000 };
  window.count += 1;
  memory.set(fullKey, window);
  return {
    ok: window.count <= limit,
    retryAfterSeconds: Math.ceil((window.resetAt - now) / 1000),
  };
}

/**
 * The fixed local test numbers (supabase/config.jsonc, test_otp) skip phone
 * limits in development, so repeated test runs against one dev server work.
 * They don't exist on hosted projects, and this is off in production.
 */
export function isLocalTestNumber(e164: string): boolean {
  return !isProduction && /^\+2547000000\d\d$/.test(e164);
}
