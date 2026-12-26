import { createHmac } from "node:crypto";

/**
 * Keyed hash, for remembering a login or phone number without storing it.
 * Kenyan numbers and email addresses can be guessed and hashed by anyone, so
 * a secret key goes in. Hex, 64 characters.
 */
export function keyedHash(value: string, secret: string): string {
  if (secret.length < 32) throw new Error("HASH_SECRET must be at least 32 characters");
  return createHmac("sha256", secret).update(value).digest("hex");
}
