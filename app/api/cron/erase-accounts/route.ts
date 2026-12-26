import { NextResponse, type NextRequest } from "next/server";

import { eraseDueAccounts, eraseUnfinishedLogins } from "@/lib/account/erase";
import { isCronRequest } from "@/lib/cron";
import { reportError } from "@/lib/monitoring/report";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Daily clean-up: erases accounts deleted 30 days ago, and reports and message
 * copies whose case closed 90 days ago, and logins that never became
 * a member. Run by Vercel Cron (vercel.json), which sends the CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  if (!isCronRequest(request)) return new NextResponse(null, { status: 401 });
  const cases = await createSupabaseAdminClient().rpc("purge_closed_cases");
  if (cases.error) console.error("Removing closed cases failed:", cases.error.code);
  const accounts = await eraseDueAccounts();
  const unfinished = await eraseUnfinishedLogins();
  const failed = accounts.failed > 0 || unfinished.failed > 0 || cases.error !== null;
  if (failed) await reportError(new Error("The daily clean-up failed"), "/api/cron/erase-accounts");
  return NextResponse.json(
    { ...accounts, cases: cases.data, unfinished: unfinished.erased },
    { status: failed ? 500 : 200 },
  );
}
