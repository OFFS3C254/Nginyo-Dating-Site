import { describe, expect, it } from "vitest";

import { formatKenyanPhone, normalizeKenyanPhone, phoneHash } from "@/lib/phone";

describe("normalizeKenyanPhone", () => {
  it.each([
    ["0712345678", "+254712345678"],
    ["712345678", "+254712345678"],
    ["712 345 678", "+254712345678"],
    ["0712-345-678", "+254712345678"],
    ["+254712345678", "+254712345678"],
    ["254712345678", "+254712345678"],
    ["+254 712 345 678", "+254712345678"],
    ["0110123456", "+254110123456"],
    ["110123456", "+254110123456"],
  ])("accepts %s", (input, expected) => {
    expect(normalizeKenyanPhone(input)).toBe(expected);
  });

  it.each([
    "",
    "07123",
    "07123456789", // one digit too many
    "0212345678", // landline
    "+255712345678", // Tanzania
    "0712345abc",
    "+1 415 212 7777",
  ])("rejects %s", (input) => {
    expect(normalizeKenyanPhone(input)).toBeNull();
  });
});

describe("formatKenyanPhone", () => {
  it("spaces the number for reading", () => {
    expect(formatKenyanPhone("+254712345678")).toBe("+254 712 345 678");
  });
});

describe("phoneHash", () => {
  const secret = "a".repeat(64);

  it("is stable, hex and depends on the secret", () => {
    const hash = phoneHash("+254712345678", secret);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(phoneHash("+254712345678", secret)).toBe(hash);
    expect(phoneHash("+254712345678", "b".repeat(64))).not.toBe(hash);
    expect(phoneHash("+254712345679", secret)).not.toBe(hash);
  });

  it("refuses a short secret", () => {
    expect(() => phoneHash("+254712345678", "short")).toThrow();
  });
});
