import { createHmac } from "node:crypto";

/**
 * Kenyan mobile numbers: 07XX XXX XXX and 01XX XXX XXX, typed with or
 * without the leading 0, or with +254 / 254. Returns +2547XXXXXXXX
 * (E.164), or null when it isn't a Kenyan mobile number.
 */
export function normalizeKenyanPhone(input: string): string | null {
  let digits = input.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;

  if (digits.startsWith("254")) digits = digits.slice(3);
  else if (digits.startsWith("0")) digits = digits.slice(1);

  return /^[17]\d{8}$/.test(digits) ? `+254${digits}` : null;
}

/** +254712345678 → "+254 712 345 678" */
export function formatKenyanPhone(e164: string): string {
  const local = e164.replace(/^\+?254/, "");
  return `+254 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

/**
 * Keyed hash of a phone number. Kenyan numbers are too few to hash plainly
 * (anyone could hash them all), so a secret key goes in. Hex, 64 characters.
 */
export function phoneHash(e164: string, secret: string): string {
  if (secret.length < 32) throw new Error("PHONE_HASH_SECRET must be at least 32 characters");
  return createHmac("sha256", secret).update(e164).digest("hex");
}
