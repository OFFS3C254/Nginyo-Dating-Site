import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { eraseDueAccounts } from "@/lib/account/erase";

/** Run daily by Vercel Cron (vercel.json), which sends the CRON_SECRET. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return new NextResponse(null, { status: 401 });
  }
  const result = await eraseDueAccounts();
  return NextResponse.json(result, { status: result.failed > 0 ? 500 : 200 });
}
