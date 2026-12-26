import { expect, test, type Page } from "@playwright/test";

import {
  birthDate,
  expectNoA11yViolations,
  photo,
  profileFor,
  signIn,
  testNumber,
} from "./support";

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

test("an adult gets from phone number to Discover", async ({ page }) => {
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
  await expect(page.getByRole("heading", { name: "Verify your selfie" })).toBeVisible();
  await page.getByRole("link", { name: "Not now" }).click();
  await expect(page).toHaveURL(/\/discover$/);
  // Empty, or the first card if the local database has seeded members
  await expect(
    page
      .getByRole("heading", { name: "No one new nearby right now" })
      .or(page.getByRole("button", { name: /^Like / })),
  ).toBeVisible();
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
  // Supabase sends one code per number every 30 seconds.
  await page.waitForTimeout(31_000);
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

  // The same number can't start again until the person turns 18.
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

test("a wrong code is refused with a written reason", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Phone number").fill(testNumber(24));
  await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled({ timeout: 20_000 });
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Digit 1 of 6").fill("000000");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("That code didn't match. Check the SMS and try again."),
  ).toBeVisible();
  await expect(page.getByLabel("Digit 1 of 6")).toHaveAttribute("aria-invalid", "true");
  await expectNoA11yViolations(page);
});

test("a number that isn't Kenyan is refused before any SMS", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Phone number").fill("0212345678");
  await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled({ timeout: 20_000 });
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByText("Enter a Kenyan mobile number, like 0712 345 678.")).toBeVisible();
  await expect(page.getByLabel("Phone number")).toHaveValue("0212345678");
});

test("a number typed while the page is still loading is kept", async ({ page }) => {
  // Holds every script back, as on a slow connection
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/signup", { waitUntil: "commit" });
  await page.getByLabel("Phone number").fill("712 345 678");
  release();
  await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled({ timeout: 20_000 });
  await expect(page.getByLabel("Phone number")).toHaveValue("712 345 678");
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
