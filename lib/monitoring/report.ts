import "server-only";

import { optionalEnv } from "@/lib/server-env";
import { scrub } from "./scrub";

/** https://<key>@<host>/<project>, from Sentry's project settings. */
function endpoint(dsn: string) {
  const url = new URL(dsn);
  return `${url.origin}/api${url.pathname}/envelope/?sentry_version=7&sentry_key=${url.username}`;
}

/** "at name (file:line:column)" lines, newest call last as Sentry wants them. */
export function stackFrames(stack = "") {
  return [...stack.matchAll(/^\s+at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/gm)]
    .slice(0, 30)
    .map(([, name, file, line, column]) => ({
      function: name ?? "?",
      filename: scrub(file.replace(/^.*?(?=\.next|node_modules)/, "")),
      lineno: Number(line),
      colno: Number(column),
    }))
    .reverse();
}

/**
 * Sends an error to Sentry, if it is set up. Only what is listed here goes:
 * no member, address, IP, cookies or form contents. `where` is the route's
 * pattern (/u/[id]) or a job's name, never the real address. Never throws.
 */
export async function reportError(error: unknown, where: string, side = "server"): Promise<void> {
  const dsn = optionalEnv("SENTRY_DSN");
  if (!dsn) return;
  try {
    const e = error instanceof Error ? error : new Error(String(error));
    const event = {
      event_id: crypto.randomUUID().replaceAll("-", ""),
      timestamp: new Date().toISOString(),
      platform: side === "server" ? "node" : "javascript",
      level: "error",
      environment: optionalEnv("VERCEL_ENV") ?? "development",
      release: optionalEnv("VERCEL_GIT_COMMIT_SHA"),
      transaction: where,
      tags: { side, digest: (e as { digest?: string }).digest },
      exception: {
        values: [
          { type: e.name, value: scrub(e.message), stacktrace: { frames: stackFrames(e.stack) } },
        ],
      },
    };
    const sent = await fetch(endpoint(dsn), {
      method: "POST",
      headers: { "Content-Type": "application/x-sentry-envelope" },
      body: [{ event_id: event.event_id }, { type: "event" }, event]
        .map((part) => JSON.stringify(part))
        .join("\n"),
      signal: AbortSignal.timeout(3000),
    });
    if (!sent.ok) console.error("Sentry refused an error report:", sent.status);
  } catch (cause) {
    console.error("Reporting an error failed:", (cause as Error).name);
  }
}
