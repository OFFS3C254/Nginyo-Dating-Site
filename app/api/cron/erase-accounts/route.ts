import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { eraseDueAccounts } from "@/lib/account/erase";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Daily clean-up: erases accounts deleted 30 days ago, and reports and message
 * copies whose case closed 90 days ago. Run by Vercel Cron (vercel.json),
 * which sends the CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return new NextResponse(null, { status: 401 });
  }
  const cases = await createSupabaseAdminClient().rpc("purge_closed_cases");
  if (cases.error) console.error("Removing closed cases failed:", cases.error.code);
  const accounts = await eraseDueAccounts();
  const failed = accounts.failed > 0 || cases.error !== null;
  return NextResponse.json({ ...accounts, cases: cases.data }, { status: failed ? 500 : 200 });
}
