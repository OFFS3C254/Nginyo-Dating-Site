import { describe, expect, it } from "vitest";

import {
  filtersFromForm,
  filtersSchema,
  MAX_AGE,
  MAX_AGE_CHOICES,
  MIN_AGE_CHOICES,
} from "@/lib/validation/filters";

const valid = {
  showMe: ["woman"],
  minAge: "18",
  maxAge: "100",
  county: "mine",
  verifiedOnly: false,
  maxDistanceKm: null,
  lookingFor: [],
  activeRecently: false,
};

describe("filtersSchema", () => {
  it("accepts the defaults, a county and all counties", () => {
    for (const county of ["mine", "all", "47"]) {
      expect(filtersSchema.safeParse({ ...valid, county }).success).toBe(true);
    }
  });

  it("never goes below 18", () => {
    expect(filtersSchema.safeParse({ ...valid, minAge: "17" }).success).toBe(false);
    expect(Math.min(...MIN_AGE_CHOICES, ...MAX_AGE_CHOICES)).toBe(18);
  });

  it("refuses an upside-down age range, naming the field", () => {
    const result = filtersSchema.safeParse({ ...valid, minAge: "40", maxAge: "30" });
    expect(result.error?.issues[0].path).toEqual(["maxAge"]);
  });

  it("needs at least one choice of who to see", () => {
    expect(filtersSchema.safeParse({ ...valid, showMe: [] }).success).toBe(false);
  });

  it("offers only the listed distances", () => {
    expect(filtersSchema.safeParse({ ...valid, maxDistanceKm: "10" }).success).toBe(true);
    expect(filtersSchema.safeParse({ ...valid, maxDistanceKm: "1" }).success).toBe(false);
  });

  it("refuses anything else as a county", () => {
    expect(filtersSchema.safeParse({ ...valid, county: "everywhere" }).success).toBe(false);
  });
});

it("reads the form, with the top age meaning no upper limit", () => {
  const form = new FormData();
  form.append("showMe", "woman");
  form.append("showMe", "non_binary");
  form.set("minAge", "25");
  form.set("maxAge", String(MAX_AGE_CHOICES.at(-1)));
  form.set("county", "all");
  form.set("verifiedOnly", "on");
  form.set("maxDistanceKm", "25");
  form.append("lookingFor", "friendship");
  expect(filtersSchema.parse(filtersFromForm(form))).toEqual({
    showMe: ["woman", "non_binary"],
    minAge: 25,
    maxAge: MAX_AGE,
    county: "all",
    verifiedOnly: true,
    maxDistanceKm: 25,
    lookingFor: ["friendship"],
    activeRecently: false,
  });
});
