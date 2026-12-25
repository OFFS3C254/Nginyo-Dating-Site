import { describe, expect, it } from "vitest";

import { ageOn, birthdayAt, isAdult, nairobiToday, parseCalendarDate } from "@/lib/age";
import { dateOfBirthSchema } from "@/lib/validation/onboarding";

const d = (iso: string) => parseCalendarDate(iso)!;

describe("isAdult (the 18+ block)", () => {
  const today = d("2026-12-18");

  it("accepts someone who turns 18 today", () => {
    expect(isAdult(d("2008-12-18"), today)).toBe(true);
  });

  it("blocks someone who turns 18 tomorrow", () => {
    expect(isAdult(d("2008-12-19"), today)).toBe(false);
  });

  it("blocks a 17-year-old and accepts a 30-year-old", () => {
    expect(isAdult(d("2009-06-01"), today)).toBe(false);
    expect(isAdult(d("1996-06-01"), today)).toBe(true);
  });

  it("treats a 29 February birthday like Postgres does (28 February)", () => {
    expect(birthdayAt(d("2008-02-29"), 18)).toEqual(d("2026-02-28"));
    expect(isAdult(d("2008-02-29"), d("2026-02-27"))).toBe(false);
    expect(isAdult(d("2008-02-29"), d("2026-02-28"))).toBe(true);
  });
});

describe("ageOn", () => {
  it("counts whole years", () => {
    expect(ageOn(d("1997-03-04"), d("2026-03-03"))).toBe(28);
    expect(ageOn(d("1997-03-04"), d("2026-03-04"))).toBe(29);
  });
});

describe("nairobiToday", () => {
  it("uses Kenyan time, three hours ahead of UTC", () => {
    // 22:30 UTC on 17 December is already 18 December in Nairobi.
    expect(nairobiToday(new Date("2026-12-17T22:30:00Z"))).toEqual(d("2026-12-18"));
    expect(nairobiToday(new Date("2026-12-17T20:59:00Z"))).toEqual(d("2026-12-17"));
  });
});

describe("parseCalendarDate and the date-of-birth form", () => {
  it("rejects dates that don't exist", () => {
    expect(parseCalendarDate("2001-02-29")).toBeNull();
    expect(parseCalendarDate("2001-13-01")).toBeNull();
    expect(dateOfBirthSchema.safeParse({ day: "31", month: "4", year: "1990" }).success).toBe(
      false,
    );
  });

  it("turns day, month and year into an ISO date", () => {
    expect(dateOfBirthSchema.parse({ day: "4", month: "3", year: "1997" })).toBe("1997-03-04");
  });
});
