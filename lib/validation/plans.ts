import { z } from "zod";

/** One row of `public.plans` as the app reads it. */
export const planSchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  duration_days: z.number().int().positive(),
  price_kes: z.number().int().nonnegative(),
  sort_order: z.number().int(),
});

export type Plan = z.infer<typeof planSchema>;
