import { z } from "zod";

import { checkSelfDescribed, cleanSelfDescribed, profileShape } from "@/lib/validation/onboarding";

export const BIO_MAX = 300;

/**
 * The edit-profile form. The bio is also checked against the banned terms
 * in the database (public.text_rule_break), which has the final word.
 */
export const profileEditSchema = z
  .object({
    ...profileShape,
    bio: z
      .string()
      .trim()
      .max(BIO_MAX)
      .transform((bio) => bio.replace(/\s+\n/g, "\n").replace(/\n{3,}/g, "\n\n")),
  })
  .superRefine(checkSelfDescribed)
  .transform(cleanSelfDescribed);

export function profileEditFromForm(form: FormData) {
  return {
    firstName: form.get("firstName") ?? "",
    bio: form.get("bio") ?? "",
    gender: form.get("gender") ?? "",
    genderSelfDescribed: form.get("genderSelfDescribed") ?? undefined,
    showMe: form.getAll("showMe"),
    lookingFor: form.getAll("lookingFor"),
    townId: form.get("townId") ?? "",
  };
}
