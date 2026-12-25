import { NextResponse, type NextRequest } from "next/server";

import { callbackSchema, reasonFromCode } from "@/lib/payments/payhero";
import { refreshPayment } from "@/lib/payments/service";
import { rateLimit } from "@/lib/rate-limit";

/**
 * PayHero calls this when a payment finishes. Its callbacks aren't signed,
 * so anyone could send one: it only makes us ask PayHero ourselves, and
 * that answer decides. The answer here never says whether a payment exists.
 */
export async function POST(request: NextRequest) {
  const body = callbackSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return new NextResponse(null, { status: 400 });
  const { ExternalReference: paymentId, ResultCode: code } = body.data.response;

  const limit = await rateLimit(`payhero-callback:payment:${paymentId}`, 10, 60);
  if (!limit.ok) return new NextResponse(null, { status: 429 });
  try {
    await refreshPayment(paymentId, { waitSeconds: 0, hint: reasonFromCode(code) });
  } catch (error) {
    console.error("PayHero callback failed:", (error as Error).message);
    return new NextResponse(null, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
