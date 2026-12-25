import { z } from "zod";

export const REPORT_REASONS = [
  "under_18",
  "selling",
  "scam",
  "threats",
  "harassment",
  "explicit",
  "other",
] as const;

export const reportSchema = z.object({
  memberId: z.uuid(),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(1000),
  block: z.boolean(),
});
export type ReportInput = z.input<typeof reportSchema>;
