import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { reportError } from "@/lib/monitoring/report";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().max(100),
  message: z.string().max(1000),
  stack: z.string().max(4000).optional(),
});

/** Errors from people's browsers (lib/monitoring/browser.ts), a few a minute at most. */
export async function POST(request: NextRequest) {
  const done = new NextResponse(null, { status: 204 });
  // Only our own pages, and small: anyone can call this
  if (request.headers.get("sec-fetch-site") !== "same-origin") return done;
  if (Number(request.headers.get("content-length") ?? Infinity) > 12_000) return done;
  if (!(await rateLimit("browser-errors", 30, 60)).ok) return done;
  const body = schema.safeParse(await request.json().catch(() => null));
  if (body.success) {
    const error = Object.assign(new Error(body.data.message), { stack: body.data.stack });
    error.name = body.data.name;
    await reportError(error, "browser", "browser");
  }
  return done;
}
