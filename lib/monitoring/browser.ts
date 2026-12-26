/**
 * Tells our server that a page broke in the browser. An error with a digest
 * happened on the server, which has reported it already.
 */
export function reportBrowserError(error: Error & { digest?: string }) {
  if (error.digest) return;
  const { name, message, stack } = error;
  navigator.sendBeacon?.(
    "/api/errors",
    JSON.stringify({
      name: name.slice(0, 100),
      message: message.slice(0, 1000),
      stack: stack?.slice(0, 4000),
    }),
  );
}
