"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { requireLiveMember } from "@/lib/auth/member";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { reportSchema, type ReportInput } from "./reasons";

const uuid = z.uuid();
export type SafetyResult = { status: "done" | "limit" | "failed" };

export async function unmatch(matchId: string): Promise<SafetyResult> {
  const member = await requireLiveMember();
  if (!uuid.safeParse(matchId).success) return { status: "failed" };
  const { error } = await createSupabaseAdminClient().rpc("unmatch", {
    p_user_id: member.id,
    p_match_id: matchId,
  });
  if (error) console.error("Unmatching failed:", error.code);
  return { status: error ? "failed" : "done" };
}

export async function blockMember(memberId: string): Promise<SafetyResult> {
  const member = await requireLiveMember();
  if (!uuid.safeParse(memberId).success) return { status: "failed" };
  const { error } = await createSupabaseAdminClient().rpc("block_member", {
    p_user_id: member.id,
    p_member_id: memberId,
  });
  if (error) console.error("Blocking failed:", error.code);
  return { status: error ? "failed" : "done" };
}

export async function unblockMember(form: FormData) {
  const member = await requireLiveMember();
  const id = uuid.safeParse(form.get("memberId"));
  if (!id.success) return;
  const { error } = await createSupabaseAdminClient().rpc("unblock_member", {
    p_user_id: member.id,
    p_member_id: id.data,
  });
  if (error) throw new Error(`Unblocking failed (${error.code})`);
  refresh();
}

/** Saves a report for the moderators, and blocks in the same step if asked. */
export async function reportMember(input: ReportInput): Promise<SafetyResult> {
  const member = await requireLiveMember();
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return { status: "failed" };
  const { error } = await createSupabaseAdminClient().rpc("report_member", {
    p_user_id: member.id,
    p_member_id: parsed.data.memberId,
    p_reason: parsed.data.reason,
    p_details: parsed.data.details,
    p_block: parsed.data.block,
  });
  if (error?.code === "NG018") return { status: "limit" };
  if (error) console.error("Saving a report failed:", error.code);
  return { status: error ? "failed" : "done" };
}
