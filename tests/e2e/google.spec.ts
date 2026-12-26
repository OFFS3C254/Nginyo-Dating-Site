import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

import {
  admin,
  arriveFromGoogle,
  expectNoA11yViolations,
  seedLiveMember,
  signIn,
  TEST_CODE,
  testNumber,
} from "./support";

test.use({ actionTimeout: 20_000 });
const db = admin();
const login = async (id: string) => (await db.auth.admin.getUserById(id)).data.user;
const loginOf = async (n: number) =>
  (await db.rpc("login_by_phone", { p_phone: `+254${testNumber(n).slice(1)}` })).data;

async function confirmPhone(page: Page, n: number) {
  await page.getByLabel("Phone number").fill(testNumber(n));
  const send = page.getByRole("button", { name: "Send code" });
  await expect(send).toBeEnabled({ timeout: 20_000 });
  await send.click();
  await expect(page).toHaveURL(/\/signup\/verify$/);
  await page.getByLabel("Digit 1 of 6").fill(TEST_CODE);
  await page.getByRole("button", { name: "Continue" }).click();
}

test("someone new from Google confirms a phone number before anything else", async ({ page }) => {
  const id = await arriveFromGoogle(page, "google-new@example.com");
  for (const path of ["/discover", "/onboarding/basics", "/profile", "/premium"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/signup\/phone$/);
  }
  await expect(page.getByRole("heading", { name: "Confirm your phone number" })).toBeVisible();
  await expectNoA11yViolations(page);

  await confirmPhone(page, 34);
  await expect(page).toHaveURL(/\/onboarding\/basics$/);
  // One login, with both
  expect(await loginOf(34)).toBe(id);
  expect((await login(id))!.email).toBe("google-new@example.com");
});

test("a number that already has an account opens that account", async ({ page }) => {
  const member = await seedLiveMember(35, { firstName: "Halima", age: 95 });
  const google = await arriveFromGoogle(page, "google-second@example.com");
  await page.goto("/discover");
  await confirmPhone(page, 35);
  await expect(page).toHaveURL(/\/settings\?google=existing$/);
  await expect(page.getByText("This phone number already has an account")).toBeVisible();
  await expect(page.getByText("Logged in as +254 700 000 035")).toBeVisible();
  await expectNoA11yViolations(page);
  expect(await loginOf(35)).toBe(member);
  expect(await login(google)).toBeNull(); // no second account left behind
});

test("a blocked number stays blocked after a Google login", async ({ page }) => {
  const google = await arriveFromGoogle(page, "google-blocked@example.com");
  const hash = createHmac("sha256", process.env.PHONE_HASH_SECRET!)
    .update(`+254${testNumber(36).slice(1)}`)
    .digest("hex");
  const { error } = await db
    .from("signup_blocks")
    .upsert({ phone_hash: hash, blocked_until: "9999-12-31", reason: "banned" });
  expect(error).toBeNull();

  await page.goto("/discover");
  await confirmPhone(page, 36);
  await expect(page).toHaveURL(/\/blocked$/);
  expect(await loginOf(36)).toBeNull();
  expect(await login(google)).toBeNull();
  await page.goto("/discover");
  await expect(page).toHaveURL(/\/signup$/);
});

test("the Google buttons go to Google, and coming back without a login is explained", async ({
  page,
}) => {
  await seedLiveMember(37, { firstName: "Naserian", age: 96 });
  // Nothing reaches Google: caught at our own auth server, or just before Google
  let asked: URL | undefined;
  await page.route(/\/auth\/v1\/authorize|^https:\/\/accounts\.google\.com/, async (route) => {
    asked = new URL(route.request().url());
    await route.fulfill({ contentType: "text/html", body: "<title>Google</title>" });
  });

  await page.goto("/signup");
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveTitle("Google");
  expect(asked!.searchParams.get("provider")).toBe("google");
  expect(asked!.searchParams.get("redirect_to")).toMatch(/\/auth\/callback\?for=login$/);
  expect(asked!.searchParams.get("code_challenge")).toBeTruthy();

  await page.goto("/auth/callback?for=login&error=access_denied");
  await expect(page).toHaveURL(/\/signup\?google=cancelled$/);
  await expect(page.getByText("Google sign-in was cancelled.")).toBeVisible();
  // A code from somebody else's browser logs nobody in
  await page.goto("/auth/callback?for=login&code=00000000-0000-0000-0000-000000000000");
  await expect(page).toHaveURL(/\/signup\?google=failed$/);

  await signIn(page, 37);
  await page.goto("/settings");
  asked = undefined;
  await page.getByRole("button", { name: "Connect Google" }).click();
  await expect(page).toHaveTitle("Google");
  expect(asked!.host).toBe("accounts.google.com");
  expect(asked!.searchParams.get("redirect_uri")).toMatch(/\/auth\/v1\/callback$/);
  await page.goto("/auth/callback?for=connect&error_code=identity_already_exists");
  await expect(page.getByText("That Google account belongs to another")).toBeVisible();
});
