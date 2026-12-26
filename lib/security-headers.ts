/**
 * Sent with every page (next.config.ts). Pages are built ahead of time, so
 * scripts can't carry a one-time code (nonce): inline scripts are allowed and
 * the rest is held to our own address and our database's.
 */
export function securityHeaders(supabaseUrl: string | undefined, dev: boolean) {
  const db = supabaseUrl ? new URL(supabaseUrl).origin : "";
  const live = db.replace(/^http/, "ws");
  const policy = {
    "default-src": "'self'",
    "script-src": `'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src": "'self' 'unsafe-inline'",
    "img-src": `'self' data: blob: ${db}`,
    "media-src": "'self' blob:",
    "font-src": "'self'",
    "connect-src": `'self' ${db} ${live}${dev ? " ws:" : ""}`,
    "worker-src": "'self'",
    "object-src": "'none'",
    "base-uri": "'none'",
    "frame-ancestors": "'none'",
    "frame-src": "'none'",
    // Logging in is a form that goes on to Google through our auth server
    "form-action": `'self' ${db} https://accounts.google.com`,
  };
  const headers = [
    {
      key: "Content-Security-Policy",
      value: Object.entries(policy)
        .map(([name, value]) => `${name} ${value.trim()}`)
        .join("; "),
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()",
    },
  ];
  if (!dev) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains",
    });
  }
  return headers;
}
