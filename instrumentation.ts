import type { Instrumentation } from "next";

/** Every error on the server ends up here, pages and actions alike. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("@/lib/monitoring/report");
  await reportError(error, context.routePath);
};
