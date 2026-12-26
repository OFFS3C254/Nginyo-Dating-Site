import { expect, test, type Page } from "@playwright/test";

import { birthDate, expectNoA11yViolations, photo, profileFor, signIn } from "./support";

async function fillBasics(page: Page, dob: { day: string; month: string; year: string }) {
  await page.getByLabel("First name").fill("Wanjiru");
  await page.getByLabel("Day").fill(dob.day);
  await page.getByLabel("Month").selectOption(dob.month);
  await page.getByLabel("Year").fill(dob.year);
  await page.getByRole("group", { name: "I am" }).getByText("Woman", { exact: true }).click();
  await page.getByRole("group", { name: "Show me" }).getByText("Men", { exact: true }).click();
  await page.getByRole("group", { name: "Looking for" }).getByText("A relationship").click();
  await page.getByLabel("County").selectOption({ label: "Nairobi" });
  await page.getByLabel("Area").selectOption({ label: "Westlands" });
  await page.getByRole("checkbox", { name: /I agree that Nginyo can use my gender/ }).check();
  await page.getByRole("button", { name: "Continue" }).click();
}

test("an adult gets from Google to Discover", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/signup");
  await expectNoA11yViolations(page);

  await signIn(page, 1);
  await expect(page).toHaveURL(/\/onboarding\/basics$/);
  await expectNoA11yViolations(page);

  // Missing answers are explained in words.
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter your first name using letters only.")).toBeVisible();

  await fillBasics(page, { day: "4", month: "3", year: "1995" });
  await expect(page.getByText("You were born on 4 March 1995. Is that right?")).toBeVisible();
  await page.getByRole("button", { name: "Yes, continue" }).click();

  await expect(page).toHaveURL(/\/onboarding\/photos$/);
  await expect(page.getByText("Add 2 more photos to continue.")).toBeVisible();
  const fileInput = page.locator('input[type="file"]');

  await fileInput.setInputFiles(await photo("explicit"));
  await expect(page.getByText("Nudity and sexual photos aren't allowed on Nginyo.")).toBeVisible();

  await fileInput.setInputFiles(await photo("approved"));
  await expect(page.getByRole("img", { name: "Your photo 1" })).toBeVisible();
  await fileInput.setInputFiles(await photo("pending"));
  await expect(page.getByRole("img", { name: "Your photo 2" })).toBeVisible();
  await expect(page.getByText("Waiting for a check")).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/onboarding\/rules$/);
  await page.getByRole("button", { name: "Agree and continue" }).click();
  await expect(page.getByText("Tick the box to agree to the rules.")).toBeVisible();
  await page.getByRole("checkbox", { name: /I agree to follow the community rules/ }).check();
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Agree and continue" }).click();

  // Next comes the selfie check, which can wait.
  await expect(page).toHaveURL(/\/verify$/);
  await expect(page.getByRole("heading", { name: "Take your selfie" })).toBeVisible();
  await page.getByRole("link", { name: "Not now" }).click();
  await expect(page).toHaveURL(/\/discover$/);
  // Nobody to see until staff approve them
  await expect(page.getByRole("heading", { name: "One step left: your selfie" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Like / })).toHaveCount(0);
  await expectNoA11yViolations(page);

  const profile = await profileFor(1);
  expect(profile).toMatchObject({ status: "active", first_name: "Wanjiru", is_verified: false });
  expect(profile).not.toHaveProperty("date_of_birth");

  // Logging out closes member pages; logging back in lands on Discover.
  await page.getByRole("link", { name: "Profile" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/discover");
  await expect(page).toHaveURL(/\/signup$/);
  await signIn(page, 1);
  await expect(page).toHaveURL(/\/discover$/);
});

test("an under-18 date of birth is blocked and leaves no account", async ({ page }) => {
  await signIn(page, 2);
  await expect(page).toHaveURL(/\/onboarding\/basics$/);

  await fillBasics(page, birthDate(18, 1)); // turns 18 tomorrow
  await page.getByRole("button", { name: "Yes, continue" }).click();

  await expect(page).toHaveURL(/\/blocked\?reason=age$/);
  await expect(page.getByRole("heading", { name: "Nginyo is only for adults" })).toBeVisible();
  await expectNoA11yViolations(page);
  expect(await profileFor(2)).toBeNull();

  // The same Google account can't start again until the person turns 18.
  await signIn(page, 2);
  await expect(page).toHaveURL(/\/blocked\?reason=age$/);
  expect(await profileFor(2)).toBeNull();
});

test("someone who turns 18 today can join", async ({ page }) => {
  await signIn(page, 3);
  await fillBasics(page, birthDate(18));
  await page.getByRole("button", { name: "Yes, continue" }).click();
  await expect(page).toHaveURL(/\/onboarding\/photos$/);
});

test("answers given while the page is still loading are kept", async ({ page }) => {
  // A slow phone: the page shows, its scripts arrive later
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await held;
    await route.continue();
  });
  await signIn(page, 6, "commit");
  await page.getByLabel("First name").fill("Wanjiru");
  await page.getByLabel("County").selectOption({ label: "Nairobi" });
  await page.getByText("Let me describe it").click();
  const submit = page.getByRole("button", { name: "Continue" });
  await expect(submit).toBeDisabled(); // or the browser would put the answers in the address
  release();
  await expect(submit).toBeEnabled();
  await expect(page.getByLabel("First name")).toHaveValue("Wanjiru");
  await expect(page.getByLabel("Describe your gender")).toBeVisible();
  await page.getByLabel("Area").selectOption({ label: "Westlands" });
});

test("the button goes to Google, and coming back without a login is explained", async ({
  page,
}) => {
  // Nothing reaches Google: caught at our own auth server, or just before Google
  let asked: URL | undefined;
  await page.route(/\/auth\/v1\/authorize|^https:\/\/accounts\.google\.com/, async (route) => {
    asked = new URL(route.request().url());
    await route.fulfill({ contentType: "text/html", body: "<title>Google</title>" });
  });
  await page.goto("/signup");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveTitle("Google");
  expect(asked!.searchParams.get("provider")).toBe("google");
  expect(asked!.searchParams.get("redirect_to")).toMatch(/\/auth\/callback$/);
  expect(asked!.searchParams.get("code_challenge")).toBeTruthy();

  await page.goto("/auth/callback?error=access_denied");
  await expect(page).toHaveURL(/\/signup\?google=cancelled$/);
  await expect(page.getByText("Google sign-in was cancelled.")).toBeVisible();
  await expectNoA11yViolations(page);
  // A code from somebody else's browser logs nobody in
  await page.goto("/auth/callback?code=00000000-0000-0000-0000-000000000000");
  await expect(page).toHaveURL(/\/signup\?google=failed$/);
  await page.goto("/auth/test?token=made-up");
  await expect(page).toHaveURL(/\/signup\?google=failed$/);
});

test("member pages need a login", async ({ page }) => {
  for (const path of ["/discover", "/onboarding/basics", "/onboarding/photos"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/signup$/);
  }
});

test("the community rules are public", async ({ page }) => {
  await page.goto("/rules");
  await expect(page.getByRole("heading", { level: 1, name: "Community rules" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nothing is for sale" })).toBeVisible();
  await expectNoA11yViolations(page);
});
