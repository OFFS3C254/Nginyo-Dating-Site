import { expect, test } from "@playwright/test";

import { birthDate, fillBasics, photo, profileFor, seedLiveMember, signIn } from "./support";
import { seedStaff, staffSignIn } from "./staff";

test.use({ actionTimeout: 15_000 });

/** The launch criterion in docs/03: every step, by hand, with nothing seeded for the new member. */
test("a new member goes from Google to a first chat, through a staff check", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  const age = 78;
  await seedLiveMember(214, { firstName: "Otieno", gender: "man", showMe: ["woman"], age });
  await seedStaff(34, "Test Checker", "moderator");

  // Joins
  await signIn(page, 36);
  await fillBasics(page, birthDate(age), "Nafula");
  await page.getByRole("button", { name: "Yes, continue" }).click();
  const files = page.locator('input[type="file"]');
  for (const n of [1, 2]) {
    await files.setInputFiles(await photo("approved"));
    await expect(page.getByRole("img", { name: `Your photo ${n}` })).toBeVisible();
  }
  await page.getByRole("link", { name: "Continue" }).click();
  await page.getByRole("checkbox", { name: /I agree to follow the community rules/ }).check();
  await page.getByRole("button", { name: "Agree and continue" }).click();

  // Sends a selfie, and waits
  await page.getByRole("checkbox", { name: /I agree that Nginyo's team/ }).check();
  await page.getByRole("button", { name: "Take my selfie" }).click();
  await page.getByRole("button", { name: "Take picture" }).click();
  await expect(page.getByText(/^Picture 2 of 2/)).toBeVisible();
  await page.getByRole("button", { name: "Take picture" }).click();
  await expect(page.getByRole("heading", { name: "We're checking your selfie" })).toBeVisible();
  await page.goto("/discover");
  await expect(page.getByRole("button", { name: /^Like / })).toHaveCount(0);
  expect(await profileFor(36)).toMatchObject({ is_verified: false });

  // Staff approve
  const office = await browser.newContext();
  const desk = await office.newPage();
  await staffSignIn(desk, 34);
  await desk.goto("/admin/selfies");
  await desk.getByRole("form", { name: "Approve Nafula" }).getByRole("button").click();
  await expect(desk.getByText("Member approved.")).toBeVisible();
  await office.close();

  // Meets someone, and writes
  await page.goto("/discover");
  await expect(page.getByRole("heading", { name: "You're approved" })).toBeVisible();
  await page.getByRole("button", { name: "OK, I understand" }).click();
  // Made-up members from pnpm seed:members may be there too, all younger
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  const filters = page.getByRole("dialog", { name: "Filters" });
  await filters.getByLabel("From").selectOption("65");
  await filters.getByLabel("To", { exact: true }).selectOption({ label: "65 and over" });
  await filters.getByRole("button", { name: "Show people" }).click();
  await page.getByRole("button", { name: "Like Otieno" }).click();
  await expect(page.getByRole("heading", { name: "No one new nearby right now" })).toBeVisible();

  const other = await browser.newContext();
  const page2 = await other.newPage();
  await signIn(page2, 214);
  await page2.getByRole("button", { name: "Like Nafula" }).click();
  await page2
    .getByRole("dialog", { name: "It's a match" })
    .getByRole("link", { name: "Send a message" })
    .click();
  await page2.getByRole("textbox").fill("Habari Nafula");
  await page2.getByRole("button", { name: "Send" }).click();

  await page.goto("/chats");
  await page.getByRole("link", { name: /Otieno/ }).click();
  await expect(page.getByText("Habari Nafula")).toBeVisible();
  await page.getByRole("textbox").fill("Mzuri sana");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page2.getByText("Mzuri sana")).toBeVisible();
  await other.close();
});
