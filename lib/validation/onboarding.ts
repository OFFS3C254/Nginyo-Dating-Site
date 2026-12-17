import { z } from "zod";

import { parseCalendarDate } from "@/lib/age";

// Same rule as public.is_plain_name: letters, single spaces, hyphens and
// apostrophes. No digits, so no phone numbers or prices in names.
export const plainName = z
  .string()
  .trim()
  .min(2)
  .max(30)
  .regex(/^\p{L}+(?:[ '’-]\p{L}+)*$/u);

export const GENDERS = [
  "woman",
  "man",
  "trans_woman",
  "trans_man",
  "non_binary",
  "self_described",
] as const;
export const LOOKING_FOR = ["relationship", "casual_dating", "friendship"] as const;

/** Genders a member can ask to see. "Self-described" isn't a choice there. */
export const SHOW_ME = GENDERS.filter((g) => g !== "self_described");

export const dateOfBirthSchema = z
  .object({
    day: z.coerce.number().int().min(1).max(31),
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(1900).max(2100),
  })
  .transform(({ day, month, year }, ctx) => {
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (!parseCalendarDate(iso)) {
      ctx.addIssue({ code: "custom", message: "invalid_date" });
      return z.NEVER;
    }
    return iso;
  });

/** Fields shared by the onboarding basics and the edit-profile form. */
export const profileShape = {
  firstName: plainName,
  gender: z.enum(GENDERS),
  genderSelfDescribed: z.string().trim().optional(),
  showMe: z.array(z.enum(SHOW_ME)).min(1).max(5),
  lookingFor: z.array(z.enum(LOOKING_FOR)).min(1).max(3),
  townId: z.uuid(),
};

type GenderFields = { gender: string; genderSelfDescribed?: string };

export function checkSelfDescribed(value: GenderFields, ctx: z.RefinementCtx) {
  if (
    value.gender === "self_described" &&
    !plainName.safeParse(value.genderSelfDescribed).success
  ) {
    ctx.addIssue({ code: "custom", path: ["genderSelfDescribed"], message: "required" });
  }
}

export function cleanSelfDescribed<T extends GenderFields>(value: T): T {
  return {
    ...value,
    genderSelfDescribed:
      value.gender === "self_described" ? value.genderSelfDescribed?.trim() : undefined,
  };
}

export const basicsSchema = z
  .object({ ...profileShape, consent: z.literal("on") })
  .superRefine(checkSelfDescribed)
  .transform(cleanSelfDescribed);

export type Basics = z.infer<typeof basicsSchema>;

/** FormData → plain object for the schemas above. */
export function basicsFromForm(form: FormData) {
  return {
    firstName: form.get("firstName") ?? "",
    gender: form.get("gender") ?? "",
    genderSelfDescribed: form.get("genderSelfDescribed") ?? undefined,
    showMe: form.getAll("showMe"),
    lookingFor: form.getAll("lookingFor"),
    townId: form.get("townId") ?? "",
    consent: form.get("consent") ?? "",
  };
}
