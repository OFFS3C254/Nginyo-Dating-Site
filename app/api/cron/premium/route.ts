import { NextResponse, type NextRequest } from "next/server";

import { isCronRequest } from "@/lib/cron";
import { checkWaitingPayments } from "@/lib/payments/service";
import { sendExpiryReminders } from "@/lib/premium/notices";

/**
 * Hourly (vercel.json): payments whose callback never came, and reminders
 * before Premium ends. Premium itself ends on time without this job.
 */
export async function GET(request: NextRequest) {
  if (!isCronRequest(request)) return new NextResponse(null, { status: 401 });
  const [payments, reminders] = await Promise.allSettled([
    checkWaitingPayments(),
    sendExpiryReminders(),
  ]);
  for (const job of [payments, reminders]) {
    if (job.status === "rejected") console.error("Premium job:", (job.reason as Error).message);
  }
  const ok = [payments, reminders].every((j) => j.status === "fulfilled" && j.value.failed === 0);
  return NextResponse.json(
    {
      payments: payments.status === "fulfilled" ? payments.value : null,
      reminders: reminders.status === "fulfilled" ? reminders.value : null,
    },
    { status: ok ? 200 : 500 },
  );
}
