import "server-only";

/** Reads a server-only setting. Values are never logged. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be set in .env.local`);
  return value;
}

export function optionalEnv(name: string): string | undefined {
  return process.env[name] || undefined;
}

/** True on Vercel and under `next start`; false under `next dev`. */
export const isProduction = process.env.NODE_ENV === "production";
