import { NextResponse, type NextRequest } from "next/server";

import { isCronRequest } from "@/lib/cron";
import { reportError } from "@/lib/monitoring/report";
import { checkWaitingPayments } from "@/lib/payments/service";
import { sendExpiryReminders } from "@/lib/premium/notices";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { deleteDecidedSelfies } from "@/lib/verification/service";

/** Suspended members come back when their 7 days are up. */
async function endSuspensions() {
  const { data, error } = await createSupabaseAdminClient().rpc("lift_due_suspensions");
  if (error) throw new Error(`Ending suspensions failed (${error.code})`);
  return { ended: data, failed: 0 };
}

/**
 * Hourly (vercel.json): payments whose callback never came, and reminders
 * before Premium ends; also ends suspensions that are over and deletes selfies
 * that are no longer needed. Premium itself ends on time without this job.
 */
export async function GET(request: NextRequest) {
  if (!isCronRequest(request)) return new NextResponse(null, { status: 401 });
  const [payments, reminders, suspensions, selfies] = await Promise.allSettled([
    checkWaitingPayments(),
    sendExpiryReminders(),
    endSuspensions(),
    deleteDecidedSelfies(),
  ]);
  const jobs = [payments, reminders, suspensions, selfies];
  for (const job of jobs) {
    if (job.status === "rejected") {
      console.error("Hourly job:", (job.reason as Error).message);
      await reportError(job.reason, "/api/cron/premium");
    } else if (job.value.failed > 0) {
      await reportError(
        new Error(`${job.value.failed} failed in an hourly job`),
        "/api/cron/premium",
      );
    }
  }
  const ok = jobs.every((j) => j.status === "fulfilled" && j.value.failed === 0);
  return NextResponse.json(
    {
      payments: payments.status === "fulfilled" ? payments.value : null,
      reminders: reminders.status === "fulfilled" ? reminders.value : null,
      suspensions: suspensions.status === "fulfilled" ? suspensions.value : null,
      selfies: selfies.status === "fulfilled" ? selfies.value : null,
    },
    { status: ok ? 200 : 500 },
  );
}
