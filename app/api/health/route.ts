import { NextResponse } from "next/server";
import { connection } from "next/server";

import { reportError } from "@/lib/monitoring/report";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** For an uptime monitor: 200 when the site and its database work, otherwise 503. */
export async function GET() {
  await connection();
  const { error } = await createSupabaseAdminClient()
    .from("app_settings")
    .select("id")
    .abortSignal(AbortSignal.timeout(5000))
    .single();
  if (error) await reportError(new Error(`Database unreachable (${error.code})`), "/api/health");
  return NextResponse.json(
    { ok: !error },
    { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
