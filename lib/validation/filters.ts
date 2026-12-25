import { z } from "zod";

import { LOOKING_FOR, SHOW_ME } from "@/lib/validation/onboarding";

export const MIN_AGE = 18;
/** Stored as "no upper limit" in practice; shown as "65 and over". */
export const MAX_AGE = 100;
export const LAST_AGE_CHOICE = 65;

/** Ages to choose from: 18 to 64, then everyone from 65. */
export const MIN_AGE_CHOICES = Array.from(
  { length: LAST_AGE_CHOICE - MIN_AGE + 1 },
  (_, i) => MIN_AGE + i,
);
export const MAX_AGE_CHOICES = [...MIN_AGE_CHOICES.slice(0, -1), MAX_AGE];

/** Premium: only people within this many kilometres. */
export const DISTANCES_KM = [5, 10, 25, 50, 100];

export type FilterValues = {
  showMe: string[];
  minAge: number;
  maxAge: number;
  county: string; // "mine", "all" or a county code
  verifiedOnly: boolean;
  // Premium
  maxDistanceKm: number | null;
  lookingFor: string[];
  activeRecently: boolean;
};

export type FiltersData = {
  values: FilterValues;
  /** Whether the Premium filters count and can be changed. */
  premium: boolean;
  ownCounty: string;
  otherCounties: { code: string; name: string }[];
};

/**
 * All filters. The database checks the ages and the county again, and saves
 * the last three only for Premium members.
 */
export const filtersSchema = z
  .object({
    showMe: z.array(z.enum(SHOW_ME)).min(1).max(SHOW_ME.length),
    minAge: z.coerce.number().int().min(MIN_AGE).max(MAX_AGE),
    maxAge: z.coerce.number().int().min(MIN_AGE).max(MAX_AGE),
    county: z.union([z.literal("mine"), z.literal("all"), z.string().regex(/^\d{1,2}$/)]),
    verifiedOnly: z.boolean(),
    maxDistanceKm: z.coerce
      .number()
      .refine((km) => DISTANCES_KM.includes(km))
      .nullable(),
    lookingFor: z.array(z.enum(LOOKING_FOR)),
    activeRecently: z.boolean(),
  })
  .refine((f) => f.minAge <= f.maxAge, { path: ["maxAge"], message: "order" });

export function filtersFromForm(form: FormData) {
  return {
    showMe: form.getAll("showMe"),
    minAge: form.get("minAge") ?? "",
    maxAge: form.get("maxAge") ?? "",
    county: form.get("county") ?? "",
    verifiedOnly: form.get("verifiedOnly") === "on",
    maxDistanceKm: form.get("maxDistanceKm") || null,
    lookingFor: form.getAll("lookingFor"),
    activeRecently: form.get("activeRecently") === "on",
  };
}
