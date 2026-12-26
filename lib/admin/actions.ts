"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { requireStaff, type Access, type Staff } from "@/lib/admin/staff";
import {
  decisionSchema,
  grantSchema,
  photoSchema,
  planFormSchema,
  reasonSchema,
  receiptSchema,
  selfieSchema,
  settingsSchema,
  STAFF_ROLES,
  termSchema,
} from "@/lib/admin/types";
import { refreshPayment } from "@/lib/payments/service";
import { sendReceipt } from "@/lib/premium/notices";
import { pushToMember } from "@/lib/push/send";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { deleteDecidedSelfies } from "@/lib/verification/service";

export type StaffResult = { error?: string };
type Admin = ReturnType<typeof createSupabaseAdminClient>;
type DbError = { code: string } | null;

const uuid = reasonSchema.shape.id;

async function explain(code: string): Promise<StaffResult> {
  const t = await getTranslations("Admin.errors");
  switch (code) {
    case "NG030":
      return { error: t("role") };
    case "NG031":
      return { error: t("ownerDecides") };
    case "NG032":
      return { error: t("noWarning") };
    case "NG033":
      return { error: t("staffAccount") };
    case "NG034":
      return { error: t("nothing") };
    case "NG035":
      return { error: t("lastOwner") };
    case "23505":
      return { error: t("codeUsed") };
    case "23514":
      return { error: t("form") };
    default:
      console.error("A staff action failed:", code);
      return { error: t("failed") };
  }
}

/** Checks the session and the form, runs the change, then shows the page again. */
async function run<S extends z.ZodType>(
  access: Access,
  schema: S,
  form: FormData,
  change: (db: Admin, staff: Staff, input: z.output<S>) => PromiseLike<{ error: DbError }>,
  next: (input: z.output<S>) => string,
): Promise<StaffResult> {
  const staff = await requireStaff(access);
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const t = await getTranslations("Admin.errors");
    const fields = parsed.error.issues.map((i) => i.path[0]);
    if (fields.includes("warning")) return { error: t("noWarning") };
    if (fields.includes("reason")) return { error: t("reason") };
    if (fields.includes("category")) return { error: t("category") };
    if (fields.includes("receipt")) return { error: t("receipt") };
    return { error: t("form") };
  }
  const { error } = await change(createSupabaseAdminClient(), staff, parsed.data);
  if (error) return explain(error.code);
  redirect(next(parsed.data));
}

export async function decide(_prev: StaffResult, form: FormData) {
  return run(
    "staff",
    decisionSchema,
    form,
    (db, staff, d) =>
      d.kind === "member"
        ? db.rpc("staff_moderate", {
            p_staff_id: staff.id,
            p_member_id: d.id,
            p_action: d.action,
            p_category: d.category ?? null!,
            p_reason: d.reason,
          })
        : db.rpc("staff_decide_case", {
            p_staff_id: staff.id,
            p_kind: d.kind,
            p_case_id: d.id,
            p_action: d.action,
            p_category: d.category ?? null!,
            p_reason: d.reason,
          }),
    (d) =>
      d.kind === "member"
        ? `/admin/members/${d.id}?done=${d.action}`
        : `/admin/${d.kind === "report" ? "reports" : "messages"}?done=${d.action}`,
  );
}

export async function decidePhoto(_prev: StaffResult, form: FormData) {
  return run(
    "staff",
    photoSchema,
    form,
    async (db, staff, d) => {
      const { data: path, error } = await db.rpc("staff_decide_photo", {
        p_staff_id: staff.id,
        p_photo_id: d.id,
        p_approve: d.approve === "yes",
        p_reason: d.approve === "no" ? d.reason : null!,
      });
      if (path) {
        const removed = await db.storage.from("photos").remove([path]);
        if (removed.error) console.error("A removed photo's file is left:", removed.error.message);
      }
      return { error };
    },
    (d) => `/admin/photos?done=${d.approve === "yes" ? "approve_photo" : "remove_photo"}`,
  );
}

export async function decideSelfie(_prev: StaffResult, form: FormData) {
  return run(
    "staff",
    selfieSchema,
    form,
    async (db, staff, d) => {
      const { data: check } = await db
        .from("verifications")
        .select("user_id")
        .eq("id", d.id)
        .maybeSingle();
      const { error } = await db.rpc("staff_decide_selfie", {
        p_staff_id: staff.id,
        p_verification_id: d.id,
        p_pass: d.pass === "yes",
        p_reason: d.pass === "yes" ? "Matches their photos" : d.reason,
      });
      if (!error) {
        // The images go as soon as there is a decision. If this fails, the
        // hourly job tries again.
        await deleteDecidedSelfies().catch((cause: Error) => console.error(cause.message));
        if (check) after(() => pushToMember(check.user_id, "selfie"));
      }
      return { error };
    },
    (d) => `/admin/selfies?done=${d.pass === "yes" ? "verify" : "refuse_selfie"}`,
  );
}

export async function removeBio(_prev: StaffResult, form: FormData) {
  return run(
    "staff",
    reasonSchema,
    form,
    (db, staff, d) =>
      db.rpc("staff_remove_bio", {
        p_staff_id: staff.id,
        p_member_id: d.id,
        p_reason: d.reason,
      }),
    (d) => `/admin/members/${d.id}?done=remove_bio`,
  );
}

export async function grantPremium(_prev: StaffResult, form: FormData) {
  return run(
    "admin",
    grantSchema,
    form,
    (db, staff, d) =>
      db.rpc("staff_grant_premium", {
        p_staff_id: staff.id,
        p_member_id: d.id,
        p_days: d.days,
        p_reason: d.reason,
      }),
    (d) => `/admin/members/${d.id}?done=grant_premium`,
  );
}

export async function refundPayment(_prev: StaffResult, form: FormData) {
  return run(
    "admin",
    receiptSchema,
    form,
    (db, staff, d) =>
      db.rpc("staff_refund", {
        p_staff_id: staff.id,
        p_payment_id: d.id,
        p_refund_receipt: d.receipt,
        p_reason: d.reason,
      }),
    () => "/admin/payments?done=refund",
  );
}

export async function matchPayment(_prev: StaffResult, form: FormData) {
  return run(
    "admin",
    receiptSchema,
    form,
    async (db, staff, d) => {
      const { data: started, error } = await db.rpc("staff_match_payment", {
        p_staff_id: staff.id,
        p_payment_id: d.id,
        p_receipt: d.receipt,
        p_reason: d.reason,
      });
      if (started) after(() => sendReceipt(d.id));
      return { error };
    },
    () => "/admin/payments?done=match_payment",
  );
}

/** Asks PayHero again. Only its answer can turn the payment into paid. */
export async function checkPayment(_prev: StaffResult, form: FormData): Promise<StaffResult> {
  const staff = await requireStaff("admin");
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return explain("23514");
  const db = createSupabaseAdminClient();
  const logged = await db.rpc("staff_log_payment_check", {
    p_staff_id: staff.id,
    p_payment_id: id.data,
  });
  if (logged.error) return explain(logged.error.code);
  try {
    await refreshPayment(id.data, { waitSeconds: 0 });
  } catch (cause) {
    console.error("Checking a payment failed:", (cause as Error).message);
    const t = await getTranslations("Admin.errors");
    return { error: t("provider") };
  }
  redirect("/admin/payments?done=check_payment");
}

export async function savePlan(_prev: StaffResult, form: FormData) {
  return run(
    "admin",
    planFormSchema,
    form,
    (db, staff, d) =>
      db.rpc("staff_save_plan", {
        p_staff_id: staff.id,
        p_plan_id: d.id ?? null!,
        p_name: d.name,
        p_days: d.days,
        p_price: d.price,
        p_active: d.active === "on",
        p_sort: d.sort,
      }),
    () => "/admin/plans?done=change_plan",
  );
}

export async function saveSettings(_prev: StaffResult, form: FormData) {
  return run(
    "admin",
    settingsSchema,
    form,
    (db, staff, d) =>
      db.rpc("staff_save_settings", {
        p_staff_id: staff.id,
        p_free_daily_likes: d.likes,
        p_reminder_days: d.reminders.sort((a, b) => b - a),
        p_invite_code: d.invite,
      }),
    () => "/admin/plans?done=change_settings",
  );
}

export async function saveTerm(_prev: StaffResult, form: FormData) {
  return run(
    "admin",
    termSchema,
    form,
    (db, staff, d) =>
      db.rpc("staff_save_term", {
        p_staff_id: staff.id,
        p_term: d.term,
        p_kind: d.kind,
        p_active: d.active === "yes",
      }),
    (d) => `/admin/rules?done=${d.active === "yes" ? "ban_term" : "allow_term"}`,
  );
}

/** Adds someone who has already logged in once with their own Google account. */
export async function addStaff(_prev: StaffResult, form: FormData): Promise<StaffResult> {
  const staff = await requireStaff("owner");
  const t = await getTranslations("Admin.errors");
  const email = z.email().safeParse(String(form.get("email") ?? "").trim());
  const name = String(form.get("name") ?? "").trim();
  const role = STAFF_ROLES.find((r) => r === form.get("role"));
  if (!email.success || name.length < 2 || name.length > 60 || !role) return { error: t("form") };
  const db = createSupabaseAdminClient();
  const { data: userId, error } = await db.rpc("login_by_email", { p_email: email.data });
  if (error) return explain(error.code);
  if (!userId) return { error: t("noLogin") };
  const saved = await db.rpc("staff_save_team", {
    p_staff_id: staff.id,
    p_user_id: userId,
    p_name: name,
    p_role: role,
  });
  if (saved.error) return explain(saved.error.code);
  redirect("/admin/team?done=save_staff");
}

export async function removeStaff(_prev: StaffResult, form: FormData): Promise<StaffResult> {
  const staff = await requireStaff("owner");
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return explain("23514");
  const { error } = await createSupabaseAdminClient().rpc("staff_save_team", {
    p_staff_id: staff.id,
    p_user_id: id.data,
    p_name: null!,
    p_role: null!,
  });
  if (error) return explain(error.code);
  redirect("/admin/team?done=remove_staff");
}

/** For a lost phone: they set up a new authenticator at their next login. */
export async function resetAuthenticator(_prev: StaffResult, form: FormData): Promise<StaffResult> {
  const staff = await requireStaff("owner");
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return explain("23514");
  const db = createSupabaseAdminClient();
  const logged = await db.rpc("staff_log_code_reset", {
    p_staff_id: staff.id,
    p_user_id: id.data,
  });
  if (logged.error) return explain(logged.error.code);
  const { data, error } = await db.auth.admin.mfa.listFactors({ userId: id.data });
  if (error) return explain(error.code ?? "mfa");
  for (const factor of data.factors) {
    const removed = await db.auth.admin.mfa.deleteFactor({ userId: id.data, id: factor.id });
    if (removed.error) return explain(removed.error.code ?? "mfa");
  }
  redirect("/admin/team?done=reset_authenticator");
}
