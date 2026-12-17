import { afterEach, describe, expect, it, vi } from "vitest";

import { isLocalTestNumber, rateLimit } from "@/lib/rate-limit";

describe("rateLimit (in memory, development)", () => {
  afterEach(() => vi.useRealTimers());

  it("allows up to the limit, then refuses until the window ends", async () => {
    vi.useFakeTimers();
    const key = `test:${Math.random()}`;
    for (let i = 0; i < 4; i++) expect((await rateLimit(key, 4, 900)).ok).toBe(true);
    const refused = await rateLimit(key, 4, 900);
    expect(refused.ok).toBe(false);
    expect(refused.retryAfterSeconds).toBeGreaterThan(890);

    vi.advanceTimersByTime(901_000);
    expect((await rateLimit(key, 4, 900)).ok).toBe(true);
  });

  it("keeps keys apart", async () => {
    const a = `a:${Math.random()}`;
    const b = `b:${Math.random()}`;
    expect((await rateLimit(a, 1, 60)).ok).toBe(true);
    expect((await rateLimit(a, 1, 60)).ok).toBe(false);
    expect((await rateLimit(b, 1, 60)).ok).toBe(true);
  });
});

describe("isLocalTestNumber", () => {
  it("matches only the fixed local test numbers", () => {
    expect(isLocalTestNumber("+254700000001")).toBe(true);
    expect(isLocalTestNumber("+254712345678")).toBe(false);
    expect(isLocalTestNumber("+2547000000011")).toBe(false);
  });
});
