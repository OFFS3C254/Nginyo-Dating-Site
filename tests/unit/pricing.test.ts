import { describe, expect, it } from "vitest";

import { pricePerDay } from "@/lib/pricing";

describe("pricePerDay", () => {
  it("matches the launch plans in docs/01-prd.md", () => {
    expect(pricePerDay(150, 7)).toBe(21);
    expect(pricePerDay(450, 30)).toBe(15);
    expect(pricePerDay(1100, 90)).toBe(12);
  });

  it("rounds to the nearest shilling", () => {
    expect(pricePerDay(100, 3)).toBe(33);
    expect(pricePerDay(100, 8)).toBe(13);
  });

  it("rejects impossible plans", () => {
    expect(() => pricePerDay(150, 0)).toThrow(RangeError);
    expect(() => pricePerDay(150, 1.5)).toThrow(RangeError);
    expect(() => pricePerDay(-1, 7)).toThrow(RangeError);
    expect(() => pricePerDay(Number.NaN, 7)).toThrow(RangeError);
  });
});
