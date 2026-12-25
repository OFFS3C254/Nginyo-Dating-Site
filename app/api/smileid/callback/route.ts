import { NextResponse, type NextRequest } from "next/server";

import { rateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getVerifier, smileIdConfig } from "@/lib/verification";
import { recordResult } from "@/lib/verification/service";
import { isValidSmileSignature, resultFromSmileStatus } from "@/lib/verification/smileid";

/**
 * Smile ID calls this when a selfie check finishes. The signature covers
 * only a timestamp, not the body, so the body is never trusted for the
 * result: we ask Smile ID for the job's status ourselves and save that.
 * The reason (for the member's message) is taken from the body only when it
 * agrees with the fetched status.
 */
export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limit = await rateLimit(`smileid-callback:ip:${ip}`, 120, 60);
  if (!limit.ok) return new NextResponse(null, { status: 429 });

  const config = smileIdConfig();
  const verifier = getVerifier();
  if (!config || verifier?.name !== "smileid") return new NextResponse(null, { status: 404 });

  if (
    !isValidSmileSignature(
      config,
      request.headers.get("response-signature"),
      request.headers.get("response-timestamp"),
    )
  ) {
    return new NextResponse(null, { status: 401 });
  }

  let body: { job_id?: unknown; status?: unknown; reason?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const jobId = request.headers.get("smileid-job-id") ?? body.job_id;
  if (typeof jobId !== "string") return new NextResponse(null, { status: 400 });

  const admin = createSupabaseAdminClient();
  const { data: row } = await admin
    .from("verifications")
    .select("status")
    .eq("provider", "smileid")
    .eq("job_id", jobId)
    .maybeSingle();
  // Not ours, or already settled: acknowledge so Smile ID stops retrying.
  if (!row || (row.status !== "submitted" && row.status !== "review")) {
    return NextResponse.json({ ok: true });
  }

  try {
    const fetched = await verifier.fetchResult(jobId);
    if (!fetched) return NextResponse.json({ ok: true }); // still processing
    const claimed = resultFromSmileStatus(String(body.status ?? ""));
    const reason =
      claimed?.status === fetched.status && typeof body.reason === "string"
        ? body.reason.slice(0, 60)
        : fetched.reason;
    await recordResult(admin, "smileid", jobId, { status: fetched.status, reason });
  } catch (error) {
    console.error("Smile ID callback failed:", (error as Error).message);
    return new NextResponse(null, { status: 500 }); // Smile ID retries
  }
  return NextResponse.json({ ok: true });
}
