import { expect, test, type Page } from "@playwright/test";

import { expectNoA11yViolations, profileFor, seedLiveMember, signIn } from "./support";

// The local stand-in for Smile ID decides by test number (lib/verification/dev.ts):
// 05 refused, 06 needs review, anything else passes. The browser has a fake camera.

async function takeSelfie(page: Page, { consent = true } = {}) {
  await page.getByLabel("Surname").fill("Odhiambo");
  if (consent) await page.getByRole("checkbox", { name: /I agree that Smile ID/ }).check();
  await page.getByRole("button", { name: "Take my selfie" }).click();
  if (!consent) return;
  const take = page.getByRole("button", { name: "Take selfie" });
  await expect(take).toBeEnabled({ timeout: 15_000 }); // camera started
  await take.click();
}

test("a selfie that matches earns the Verified seal", async ({ page }) => {
  await seedLiveMember(8);
  await signIn(page, 8);
  await expect(page).toHaveURL(/\/discover$/);
  await page.getByRole("link", { name: "Verify now" }).click();

  await expect(page.getByRole("heading", { name: "Verify your selfie" })).toBeVisible();
  await expectNoA11yViolations(page);

  // Consent comes first
  await takeSelfie(page, { consent: false });
  await expect(page.getByText("Tick the box to agree, so we can check your selfie.")).toBeVisible();
  await page.getByRole("checkbox", { name: /I agree that Smile ID/ }).check();
  await page.getByRole("button", { name: "Take my selfie" }).click();
  await expect(page.getByRole("button", { name: "Take selfie" })).toBeEnabled({ timeout: 15_000 });
  await page.getByRole("button", { name: "Take selfie" }).click();

  await expect(page.getByRole("heading", { name: "You're verified" })).toBeVisible();
  await expect(page.getByRole("img", { name: "You're verified" })).toBeVisible();
  await expectNoA11yViolations(page);
  expect(await profileFor(8)).toMatchObject({ is_verified: true });

  await page.getByRole("link", { name: "Go to Discover" }).click();
  await expect(page.getByText("Verify your selfie to send messages.")).toHaveCount(0);
});

test("a selfie that doesn't match can be retried, and the member can still browse", async ({
  page,
}) => {
  await seedLiveMember(5);
  await signIn(page, 5);
  await page.goto("/verify");
  await takeSelfie(page);

  await expect(page.getByText("Your selfie didn't match")).toBeVisible();
  await expect(page.getByText("You can try 2 more times today.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Take my selfie" })).toBeVisible();
  await expectNoA11yViolations(page);
  expect(await profileFor(5)).toMatchObject({ is_verified: false });

  await page.getByRole("link", { name: "Not now" }).click();
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.getByText("Verify your selfie to send messages.")).toBeVisible();
});

test("an unsure selfie waits for a moderator", async ({ page }) => {
  await seedLiveMember(6);
  await signIn(page, 6);
  await page.goto("/verify");
  await takeSelfie(page);

  await expect(
    page.getByRole("heading", { name: "A person is checking your selfie" }),
  ).toBeVisible();
  expect(await profileFor(6)).toMatchObject({ is_verified: false });
  // Coming back shows the same, with no second check
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "A person is checking your selfie" }),
  ).toBeVisible();
});
