import { createHmac } from "node:crypto";
import { expect, type Page } from "@playwright/test";

import { admin, createLogin, signIn } from "./support";

export async function seedStaff(n: number, name: string, role: string) {
  const id = await createLogin(n);
  const { error } = await admin().from("staff").insert({ user_id: id, name, role });
  if (error) throw error;
  return id;
}

/** What an authenticator app shows for a key (RFC 6238). */
export function totp(key: string) {
  const bits = [...key.replace(/=+$/, "")]
    .map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0"))
    .join("");
  const secret = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", secret).update(step).digest();
  const at = hash[19] & 15;
  return String((hash.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export async function enterCode(page: Page, code: string) {
  await page.getByLabel("Digit 1 of 6").filter({ visible: true }).fill(code);
  await page.getByRole("button", { name: "Continue" }).click();
}

/** Logs in, sets up the authenticator and lands on the overview. Returns the key. */
export async function staffSignIn(page: Page, n: number) {
  await signIn(page, n);
  await expect(page).toHaveURL(/\/admin\/code$/);
  await page.getByRole("button", { name: "Show my QR code" }).click();
  const key = (await page.getByTestId("authenticator-key").textContent())!.trim();
  await enterCode(page, totp(key));
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  return key;
}
