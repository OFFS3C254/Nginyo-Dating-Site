import { expect, test } from "@playwright/test";

import { admin, expectNoA11yViolations, seedLiveMember, signIn } from "./support";

test("a member edits their profile, and the bio rules hold", async ({ page }) => {
  await seedLiveMember(11, { firstName: "Njeri" });
  await signIn(page, 11);
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { level: 1, name: /^Njeri, \d+$/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Profile", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expectNoA11yViolations(page);

  await page.getByRole("link", { name: "Edit profile" }).click();
  await expect(page.getByRole("heading", { name: "Edit profile" })).toBeVisible();
  await expectNoA11yViolations(page);

  const bio = page.getByLabel("About you");
  const save = page.getByRole("button", { name: "Save changes" });

  await bio.fill("Text me on WhatsApp 0712 345 678");
  await save.click();
  await expect(
    page.getByText("Keep phone numbers, links and social media handles out"),
  ).toBeVisible();

  await bio.fill("Good company, my rates are fair");
  await save.click();
  await expect(page.getByText("Nothing is for sale on Nginyo.")).toBeVisible();
  // The form keeps what was typed
  await expect(bio).toHaveValue("Good company, my rates are fair");

  await bio.fill("Chai, long walks in Karura and live music.");
  await page.getByText("Friendship", { exact: true }).click();
  await page.getByLabel("County").selectOption({ label: "Mombasa" });
  await page.getByLabel("Area").selectOption({ label: "Nyali" });
  await save.click();

  await expect(page).toHaveURL(/\/profile\?saved=1$/);
  await expect(page.getByText("Your profile is saved.")).toBeVisible();
  await expect(page.getByText("Chai, long walks in Karura and live music.")).toBeVisible();
  await expect(page.getByText("Nyali, Mombasa")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Friendship" })).toBeVisible();
});

test("a member sees another member's public profile, and nothing once they pause", async ({
  page,
}) => {
  const viewerId = await seedLiveMember(12, { firstName: "Kamau", town: "Karen" });
  const otherId = await seedLiveMember(13, { firstName: "Wambui", town: "Westlands" });
  await signIn(page, 12);

  await page.goto(`/u/${otherId}`);
  await expect(page.getByRole("heading", { level: 1, name: /^Wambui, \d+$/ })).toBeVisible();
  await expect(page.getByText(/Westlands, Nairobi · About \d+ km away/)).toBeVisible();
  await expect(page.getByRole("img", { name: /Wambui, photo/ })).toHaveCount(2);
  // Never a date of birth or phone number
  await expect(page.getByText("1996")).toHaveCount(0);
  await expect(page.getByText(/2547/)).toHaveCount(0);
  await expectNoA11yViolations(page);

  // Their own ID goes to their own profile
  await page.goto(`/u/${viewerId}`);
  await expect(page).toHaveURL(/\/profile$/);

  // A paused member disappears
  const { error } = await admin().rpc("set_paused", { p_user_id: otherId, p_paused: true });
  expect(error).toBeNull();
  await page.goto(`/u/${otherId}`);
  await expect(page.getByRole("heading", { name: "This profile isn't available" })).toBeVisible();

  await page.goto("/u/not-a-real-id");
  await expect(page.getByRole("heading", { name: "This profile isn't available" })).toBeVisible();
});

test("other members' profiles need a login", async ({ page }) => {
  await page.goto("/u/00000000-0000-0000-0000-000000000000");
  await expect(page).toHaveURL(/\/signup$/);
});

test("the Verified seal explains itself", async ({ page }) => {
  const id = await seedLiveMember(9, { firstName: "Wambui" });
  await admin().from("profiles").update({ is_verified: true }).eq("id", id);
  await signIn(page, 9);
  await page.goto("/profile");
  const seal = page.getByRole("button", { name: "Verified" });
  await seal.click();
  const sheet = page.getByRole("dialog", { name: "What Verified means" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Close" })).toBeFocused();
  await expectNoA11yViolations(page);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(seal).toBeFocused();
});
