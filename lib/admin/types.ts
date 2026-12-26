import { z } from "zod";

import { REPORT_REASONS } from "@/lib/safety/reasons";

export const STAFF_ROLES = ["owner", "admin", "moderator"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** What a decision is about: the report reasons, plus contact details. */
export const CATEGORIES = [
  "under_18",
  "selling",
  "scam",
  "threats",
  "harassment",
  "explicit",
  "contact",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];
/** docs/07, moderator handbook: these never end in just a warning. */
export const NO_WARNING: readonly string[] = ["under_18", "selling", "scam", "threats"];

export const TERM_KINDS = ["contact", "money", "sale"] as const;

const reason = z.string().trim().min(5).max(500);
const receipt = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{10}$/);
const whole = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

export const decisionSchema = z
  .object({
    kind: z.enum(["report", "message", "member"]),
    id: z.uuid(),
    action: z.enum(["dismiss", "warn", "suspend", "ban", "lift"]),
    category: z.enum(CATEGORIES).nullish(),
    reason,
  })
  .refine((d) => d.action === "dismiss" || d.action === "lift" || d.category, {
    path: ["category"],
  })
  .refine((d) => d.action !== "warn" || !NO_WARNING.includes(d.category ?? ""), {
    path: ["warning"],
  });
export const photoSchema = z.union([
  z.object({ id: z.uuid(), approve: z.literal("yes") }),
  z.object({ id: z.uuid(), approve: z.literal("no"), reason }),
]);
export const selfieSchema = z.union([
  z.object({ id: z.uuid(), pass: z.literal("yes") }),
  z.object({ id: z.uuid(), pass: z.literal("no"), reason }),
]);
export const reasonSchema = z.object({ id: z.uuid(), reason });
export const grantSchema = z.object({ id: z.uuid(), days: whole(1, 366), reason });
export const receiptSchema = z.object({ id: z.uuid(), receipt, reason });
export const planFormSchema = z.object({
  id: z.uuid().nullish(),
  name: z.string().trim().min(1).max(60),
  days: whole(1, 366),
  price: whole(1, 150_000),
  sort: whole(0, 1000),
  active: z.literal("on").nullish(),
});
export const settingsSchema = z.object({
  /** Empty: anyone can join */
  invite: z
    .string()
    .trim()
    .regex(/^([a-z0-9]{6,20})?$/i),
  likes: whole(0, 1000),
  /** "3, 1": days before the end */
  reminders: z
    .string()
    .transform((s) => [
      ...new Set(
        s
          .split(/[\s,]+/)
          .filter(Boolean)
          .map(Number),
      ),
    ])
    .pipe(z.array(z.number().int().min(1).max(30)).min(1).max(5)),
});
export const termSchema = z.object({
  term: z.string().trim().min(2).max(60),
  kind: z.enum(TERM_KINDS),
  active: z.enum(["yes", "no"]),
});

const when = z.string();
export const evidenceSchema = z.array(
  z.object({ from: z.enum(["reporter", "reported"]), body: z.string(), sent_at: when }),
);
export const overviewSchema = z.object({
  signups_today: z.number(),
  members: z.number(),
  verified: z.number(),
  premium: z.number(),
  waiting: z.record(z.string(), z.number()),
  revenue_today: z.number().optional(),
  revenue_30_days: z.number().optional(),
  unclear_payments: z.number().optional(),
});
export const recordSchema = z.object({
  id: z.string(),
  first_name: z.string(),
  status: z.enum(["onboarding", "active", "paused", "suspended", "banned"]),
  is_verified: z.boolean(),
  age: z.number().nullable(),
  gender: z.enum(["woman", "man", "trans_woman", "trans_man", "non_binary", "self_described"]),
  gender_self_described: z.string().nullable(),
  looking_for: z.array(z.enum(["relationship", "casual_dating", "friendship"])),
  bio: z.string().nullable(),
  town: z.string(),
  joined_at: when,
  last_active_at: when.nullable(),
  deleted_at: when.nullable(),
  email: z.string().nullable(),
  is_staff: z.boolean(),
  hold: z.object({ category: z.enum(CATEGORIES), until: when.nullable() }).nullable(),
  premium_until: when.nullable(),
  photos: z.array(
    z.object({
      id: z.string(),
      path: z.string(),
      status: z.enum(["pending", "approved", "rejected"]),
    }),
  ),
  selfies: z.array(
    z.object({
      id: z.string(),
      status: z.enum(["submitted", "passed", "review", "refused", "error"]),
      reason: z.string().nullable(),
      created_at: when,
    }),
  ),
  reports: z.array(
    z.object({
      id: z.string(),
      reason: z.enum(REPORT_REASONS),
      status: z.enum(["open", "closed"]),
      created_at: when,
    }),
  ),
  flags: z.number(),
  reports_made: z.number(),
  actions: z.array(
    z.object({
      action: z.enum([
        "warn",
        "suspend",
        "ban",
        "lift",
        "remove_bio",
        "remove_photo",
        "verify",
        "refuse_selfie",
      ]),
      category: z.enum(CATEGORIES).nullable(),
      reason: z.string(),
      staff_name: z.string(),
      created_at: when,
    }),
  ),
  payments: z
    .array(
      z.object({
        id: z.string(),
        plan_name: z.string(),
        amount_kes: z.number(),
        status: z.enum(["pending", "paid", "failed", "unconfirmed"]),
        receipt: z.string().nullable(),
        refunded_at: when.nullable(),
        created_at: when,
      }),
    )
    .optional(),
  grants: z
    .array(
      z.object({ days: z.number(), reason: z.string(), staff_name: z.string(), created_at: when }),
    )
    .optional(),
});
export type MemberRecord = z.infer<typeof recordSchema>;
