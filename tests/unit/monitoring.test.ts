// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { reportError, stackFrames } from "@/lib/monitoring/report";
import { scrub } from "@/lib/monitoring/scrub";
import { securityHeaders } from "@/lib/security-headers";

describe("scrub", () => {
  it.each([
    ["Key (email)=(wanjiru.k@example.co.ke) exists", "Key (email)=([email]) exists"],
    ["paid from +254 712 345 678", "paid from [number]"],
    ["0712345678 failed", "[number] failed"],
    ["born 1995-03-04", "born [date]"],
    ["user 7d444840-9dc0-11d1-b245-5ffdce74fad2", "user [id]"],
    ["GET /auth/callback?code=abc123&x=1", "GET /auth/callback?code=[value]&x=[value]"],
    ["Bearer eyJhbGciOiJI.eyJzdWIi.SflKxw", "Bearer [token]"],
  ])("%s", (before, after) => expect(scrub(before)).toBe(after));
  it("keeps what helps", () => {
    const text = "Saving basics failed (NG036)";
    expect(scrub(text)).toBe(text);
  });
});

describe("reportError", () => {
  const send = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", send);
    vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockReset().mockResolvedValue({ ok: true });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("does nothing until Sentry is set up", async () => {
    vi.stubEnv("SENTRY_DSN", "");
    await reportError(new Error("x"), "/u/[id]");
    expect(send).not.toHaveBeenCalled();
  });
  it("sends the error without personal details", async () => {
    vi.stubEnv("SENTRY_DSN", "https://key@o1.ingest.example.com/42");
    await reportError(new Error("no login for a@example.com"), "/u/[id]");
    const [url, { body }] = send.mock.calls[0];
    expect(url).toBe(
      "https://o1.ingest.example.com/api/42/envelope/?sentry_version=7&sentry_key=key",
    );
    const event = JSON.parse(body.split("\n")[2]);
    expect(event.transaction).toBe("/u/[id]");
    expect(event.exception.values[0].value).toBe("no login for [email]");
    expect(event.exception.values[0].stacktrace.frames.length).toBeGreaterThan(0);
    expect(body).not.toContain("a@example.com");
  });
  it("never throws", async () => {
    vi.stubEnv("SENTRY_DSN", "https://key@o1.ingest.example.com/42");
    send.mockRejectedValue(new Error("offline"));
    await expect(reportError("text", "job")).resolves.toBeUndefined();
  });
  it("reads a stack, newest call last", () => {
    expect(
      stackFrames("Error: x\n    at inner (/a/.next/b.js:1:2)\n    at /a/.next/c.js:3:4"),
    ).toEqual([
      { function: "?", filename: ".next/c.js", lineno: 3, colno: 4 },
      { function: "inner", filename: ".next/b.js", lineno: 1, colno: 2 },
    ]);
  });
});

describe("securityHeaders", () => {
  const csp = (dev: boolean) =>
    securityHeaders("https://abc.supabase.co", dev).find(
      (h) => h.key === "Content-Security-Policy",
    )!.value;
  it("allows only us and our database", () => {
    expect(csp(false)).toContain(
      "connect-src 'self' https://abc.supabase.co wss://abc.supabase.co;",
    );
    expect(csp(false)).toContain("frame-ancestors 'none'");
    expect(csp(false)).not.toContain("unsafe-eval");
    expect(csp(false)).not.toMatch(/\*|http:/);
  });
  it("asks for https only in production", () => {
    const has = (dev: boolean) =>
      securityHeaders(undefined, dev).some((h) => h.key === "Strict-Transport-Security");
    expect([has(true), has(false)]).toEqual([false, true]);
  });
});
