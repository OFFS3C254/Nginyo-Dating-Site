import { describe, expect, it } from "vitest";

import { canOpen, nextPath } from "@/lib/onboarding/steps";
import { basicsSchema } from "@/lib/validation/onboarding";

describe("nextPath (saved progress)", () => {
  const base = {
    hasPhone: true,
    status: "onboarding" as const,
    deleted: false,
    hasDateOfBirth: true,
    usablePhotos: 0,
  };

  it("starts with the basics", () => {
    expect(
      nextPath({
        hasPhone: true,
        status: null,
        deleted: false,
        hasDateOfBirth: false,
        usablePhotos: 0,
      }),
    ).toBe("/onboarding/basics");
  });

  it("asks for a phone number first, whatever else is saved", () => {
    expect(nextPath({ ...base, hasPhone: false, status: null })).toBe("/signup/phone");
    expect(nextPath({ ...base, hasPhone: false, status: "active" })).toBe("/signup/phone");
    expect(nextPath({ ...base, hasPhone: false, status: "banned" })).toBe("/blocked");
    for (const page of ["/onboarding/basics", "/onboarding/rules", "/discover"] as const) {
      expect(canOpen("/signup/phone", page)).toBe(false);
    }
  });

  it("needs 2 photos before the rules", () => {
    expect(nextPath({ ...base, usablePhotos: 1 })).toBe("/onboarding/photos");
    expect(nextPath({ ...base, usablePhotos: 2 })).toBe("/onboarding/rules");
  });

  it("sends live members to Discover and blocked ones to /blocked", () => {
    expect(nextPath({ ...base, status: "active" })).toBe("/discover");
    expect(nextPath({ ...base, status: "paused" })).toBe("/discover");
    expect(nextPath({ ...base, status: "suspended" })).toBe("/blocked");
    expect(nextPath({ ...base, status: "banned" })).toBe("/blocked");
  });

  it("offers a deleted account the restore page, unless it is blocked", () => {
    expect(nextPath({ ...base, status: "active", deleted: true })).toBe("/restore");
    expect(nextPath({ ...base, status: "banned", deleted: true })).toBe("/blocked");
  });
});

describe("canOpen", () => {
  it("lets members go back but not skip ahead", () => {
    expect(canOpen("/onboarding/rules", "/onboarding/basics")).toBe(true);
    expect(canOpen("/onboarding/basics", "/onboarding/photos")).toBe(false);
    expect(canOpen("/discover", "/onboarding/basics")).toBe(false);
    expect(canOpen("/blocked", "/discover")).toBe(false);
    expect(canOpen("/restore", "/discover")).toBe(false);
  });
});

describe("basicsSchema", () => {
  const valid = {
    firstName: "Wanjiru",
    gender: "woman",
    showMe: ["man"],
    lookingFor: ["relationship", "friendship"],
    townId: "6f1c1a58-2b55-4c4e-9a43-1d2b6c1f0e11",
    consent: "on",
  };

  it("accepts a complete answer", () => {
    expect(basicsSchema.safeParse(valid).success).toBe(true);
  });

  it.each(["O'Brien", "Achieng", "Mary-Anne", "Jean Paul", "Zoë", "Ñjeri"])(
    "accepts the name %s",
    (firstName) => {
      expect(basicsSchema.safeParse({ ...valid, firstName }).success).toBe(true);
    },
  );

  it.each(["0712345678", "Call me 0712", "KES 500", "@wanjiru", "a", "Ann  Marie", "x".repeat(31)])(
    "rejects the name %s",
    (firstName) => {
      expect(basicsSchema.safeParse({ ...valid, firstName }).success).toBe(false);
    },
  );

  it("needs consent", () => {
    expect(basicsSchema.safeParse({ ...valid, consent: "" }).success).toBe(false);
  });

  it("needs words when the gender is self-described", () => {
    expect(basicsSchema.safeParse({ ...valid, gender: "self_described" }).success).toBe(false);
    const parsed = basicsSchema.parse({
      ...valid,
      gender: "self_described",
      genderSelfDescribed: " Genderfluid ",
    });
    expect(parsed.genderSelfDescribed).toBe("Genderfluid");
  });

  it("drops a self-description for any other gender", () => {
    expect(
      basicsSchema.parse({ ...valid, genderSelfDescribed: "Anything" }).genderSelfDescribed,
    ).toBeUndefined();
  });

  it("refuses 'self-described' as someone to show", () => {
    expect(basicsSchema.safeParse({ ...valid, showMe: ["self_described"] }).success).toBe(false);
  });
});

describe("typedText (SMS code boxes)", () => {
  it("keeps a whole pasted or autofilled code, even over a filled box", async () => {
    const { typedText } = await import("@/components/nginyo/code-input");
    expect(typedText("123456", "1")).toBe("123456");
    expect(typedText("123456", "")).toBe("123456");
  });

  it("keeps the new digit when typing over a filled box", async () => {
    const { typedText } = await import("@/components/nginyo/code-input");
    expect(typedText("47", "4")).toBe("7");
    expect(typedText("74", "4")).toBe("7");
    expect(typedText("5", "")).toBe("5");
  });
});
