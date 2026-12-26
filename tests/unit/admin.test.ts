import { describe, expect, it } from "vitest";

import { mayOpen } from "@/lib/admin/staff";
import {
  decisionSchema,
  photoSchema,
  planFormSchema,
  receiptSchema,
  settingsSchema,
} from "@/lib/admin/types";
import messages from "@/messages/en.json";

const id = "3f0c2f0e-6a2b-4a55-9d4f-0c7f5b1f7a11";
const reason = "Broke the rules";

describe("who may open what", () => {
  it("keeps money and settings from moderators, and the team from admins", () => {
    expect(mayOpen("moderator", "staff")).toBe(true);
    expect(mayOpen("moderator", "admin")).toBe(false);
    expect(mayOpen("admin", "admin")).toBe(true);
    expect(mayOpen("admin", "owner")).toBe(false);
    expect(mayOpen("owner", "owner")).toBe(true);
  });
});

describe("decisions", () => {
  const decision = { kind: "report", id, action: "warn", category: "harassment", reason };
  const ok = (change: object) => decisionSchema.safeParse({ ...decision, ...change }).success;

  it("needs a written reason and a category", () => {
    expect(ok({})).toBe(true);
    expect(ok({ reason: "  ok " })).toBe(false);
    expect(ok({ category: undefined })).toBe(false);
    expect(ok({ action: "dismiss", category: undefined })).toBe(true);
  });

  it("never lets selling, scams, threats or possible minors off with a warning", () => {
    for (const category of ["selling", "scam", "threats", "under_18"]) {
      expect(ok({ category })).toBe(false);
      expect(ok({ category, action: "ban" })).toBe(true);
    }
  });

  it("needs a reason to remove a photo, not to approve one", () => {
    expect(photoSchema.safeParse({ id, approve: "yes" }).success).toBe(true);
    expect(photoSchema.safeParse({ id, approve: "no" }).success).toBe(false);
    expect(photoSchema.safeParse({ id, approve: "no", reason }).success).toBe(true);
  });
});

describe("money and settings", () => {
  it("tidies an M-Pesa code and refuses anything else", () => {
    expect(receiptSchema.parse({ id, reason, receipt: " tlq4abc123 " }).receipt).toBe("TLQ4ABC123");
    expect(receiptSchema.safeParse({ id, reason, receipt: "TLQ4" }).success).toBe(false);
  });

  it("takes whole shillings only, from 1", () => {
    const plan = { name: "1 week", days: "7", sort: "1" };
    expect(planFormSchema.parse({ ...plan, price: "150" }).price).toBe(150);
    for (const price of ["", "0", "-5", "12.5", "free"]) {
      expect(planFormSchema.safeParse({ ...plan, price }).success).toBe(false);
    }
  });

  it("reads reminder days however they are typed", () => {
    expect(settingsSchema.parse({ invite: "", likes: "25", reminders: "3,1 3" }).reminders).toEqual(
      [3, 1],
    );
    for (const reminders of ["", "0", "31", "soon"]) {
      expect(settingsSchema.safeParse({ invite: "", likes: "25", reminders }).success).toBe(false);
    }
  });
});

it("gives members a warning text for each kind that can be warned about", () => {
  expect(Object.keys(messages.Notices.warnings).sort()).toEqual([
    "contact",
    "explicit",
    "harassment",
    "other",
  ]);
});
