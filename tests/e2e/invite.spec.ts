import { expect, test } from "@playwright/test";

import { admin, expectNoA11yViolations, signIn } from "./support";

const db = admin();
let before: string | null = null;

test.beforeAll(async () => {
  before = (await db.from("app_settings").select("invite_code").single()).data!.invite_code;
  await db.from("app_settings").update({ invite_code: "BETA27" }).eq("id", true);
});
test.afterAll(async () => {
  await db.from("app_settings").update({ invite_code: before }).eq("id", true);
});

test("joining the private beta needs the invite code", async ({ page }) => {
  await signIn(page, 37);
  await expect(page).toHaveURL(/\/onboarding\/basics$/);
  await expectNoA11yViolations(page);
  const code = page.getByLabel("Invite code");
  await code.fill("WRONG1");
  await page.getByLabel("First name").fill("Wanjiru");
  await page.getByLabel("Day").fill("4");
  await page.getByLabel("Month").selectOption("3");
  await page.getByLabel("Year").fill("1995");
  await page.getByRole("group", { name: "I am" }).getByText("Woman", { exact: true }).click();
  await page.getByRole("group", { name: "Show me" }).getByText("Men", { exact: true }).click();
  await page.getByRole("group", { name: "Looking for" }).getByText("A relationship").click();
  await page.getByLabel("County").selectOption({ label: "Nairobi" });
  await page.getByLabel("Area").selectOption({ label: "Westlands" });
  await page.getByRole("checkbox", { name: /I agree that Nginyo can use my gender/ }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Yes, continue" }).click();
  await expect(page.getByText("That invite code isn't right.")).toBeVisible();

  await code.fill("beta27");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Yes, continue" }).click();
  await expect(page).toHaveURL(/\/onboarding\/photos$/);
});
