import { expect, test, type Page } from "@playwright/test";

import {
  admin,
  expectNoA11yViolations,
  profileFor,
  seedLiveMember,
  signIn,
  TEST_CODE,
} from "./support";

async function openSettings(page: Page) {
  await page.getByRole("link", { name: "Profile" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
}

/** What member `viewerId` would see of `memberId` (null: hidden). */
async function seenBy(viewerId: string, memberId: string) {
  const { data } = await admin()
    .rpc("member_profile", { p_viewer_id: viewerId, p_member_id: memberId })
    .maybeSingle();
  return data as { distance_km: number | null } | null;
}

test("pausing hides a member, and hiding distance shows only the area", async ({ page }) => {
  const id = await seedLiveMember(14, { town: "Kilimani" });
  const viewer = await seedLiveMember(15, { town: "Karen" });
  await signIn(page, 14);
  await openSettings(page);
  await expectNoA11yViolations(page);

  const hide = page.getByRole("switch", { name: "Hide my distance" });
  await expect(hide).toHaveAttribute("aria-checked", "false");
  expect((await seenBy(viewer, id))?.distance_km).toEqual(expect.any(Number));
  await hide.click();
  await expect(hide).toHaveAttribute("aria-checked", "true");
  expect(await seenBy(viewer, id)).toMatchObject({ distance_km: null });

  const pause = page.getByRole("switch", { name: "Pause my account" });
  await pause.click();
  await expect(pause).toHaveAttribute("aria-checked", "true");
  expect(await seenBy(viewer, id)).toBeNull();

  await page.getByRole("link", { name: "Discover" }).click();
  await expect(page.getByText("Your account is paused, so others can't see you.")).toBeVisible();
  await page.getByRole("link", { name: "Unpause" }).click();
  await page.getByRole("switch", { name: "Pause my account" }).click();
  await expect(page.getByRole("switch", { name: "Pause my account" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  expect(await seenBy(viewer, id)).not.toBeNull();
});

test("deleting an account hides it at once, and it can be restored within 30 days", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const id = await seedLiveMember(16);
  const viewer = await seedLiveMember(17);
  await signIn(page, 16);
  await openSettings(page);
  await page.getByRole("link", { name: "Delete my account" }).click();
  await expect(page.getByRole("heading", { name: "Delete your account" })).toBeVisible();
  await expectNoA11yViolations(page);

  // Supabase sends one code per number every 30 seconds.
  await page.waitForTimeout(31_000);
  const send = page.getByRole("button", { name: "Send me a code" });
  await expect(send).toBeEnabled({ timeout: 20_000 });
  await send.click();
  await expect(
    page.getByRole("status").filter({ hasText: "We sent a 6-digit code to +254 700 000 016." }),
  ).toBeVisible();
  await page.getByRole("textbox", { name: "Digit 1 of 6" }).fill("000000");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText("That code isn't right.")).toBeVisible();
  await page.getByRole("textbox", { name: "Digit 1 of 6" }).fill(TEST_CODE);
  await page.getByRole("button", { name: "Delete my account" }).click();

  await expect(page).toHaveURL(/\/blocked\?reason=deleted$/);
  await expect(page.getByRole("heading", { name: "Your account is deleted" })).toBeVisible();
  expect(await seenBy(viewer, id)).toBeNull();
  await page.goto("/discover");
  await expect(page).toHaveURL(/\/signup$/);

  // Logging back in offers to restore it
  await page.waitForTimeout(31_000);
  await signIn(page, 16);
  await expect(page).toHaveURL(/\/restore$/);
  await expect(page.getByRole("heading", { name: "Your account is being deleted" })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/restore$/);
  await page.getByRole("button", { name: "Restore my account" }).click();
  await expect(page).toHaveURL(/\/discover$/);
  expect(await seenBy(viewer, id)).not.toBeNull();
});

test("accounts are erased 30 days after deletion, and a banned number stays blocked", async ({
  page,
  request,
}) => {
  const id = await seedLiveMember(18);
  const db = admin();
  await db.rpc("request_account_deletion", { p_user_id: id });
  await db
    .from("profiles")
    .update({ status: "banned", deleted_at: new Date(Date.now() - 31 * 86_400_000).toISOString() })
    .eq("id", id);

  const refused = await request.get("/api/cron/erase-accounts");
  expect(refused.status()).toBe(401);

  const run = await request.get("/api/cron/erase-accounts", {
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  expect(run.status()).toBe(200);
  expect((await run.json()).erased).toBeGreaterThanOrEqual(1);
  expect(await profileFor(18)).toBeNull();
  const { data: files } = await db.storage.from("photos").list(id);
  expect(files).toEqual([]);

  // The number can't make a new account
  await signIn(page, 18);
  await expect(page).toHaveURL(/\/blocked$/);
  await expect(page.getByText("This number can't be used on Nginyo right now.")).toBeVisible();
});
