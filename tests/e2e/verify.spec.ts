import { expect, test, type Page } from "@playwright/test";

import { admin, expectNoA11yViolations, profileFor, seedLiveMember, signIn } from "./support";

test.use({ actionTimeout: 15_000 });
const db = admin();

/** The browser has a fake camera. */
async function takeSelfie(page: Page) {
  await page.getByRole("checkbox", { name: /I agree that Nginyo's team/ }).check();
  await page.getByRole("button", { name: "Take my selfie" }).click();
  const take = page.getByRole("button", { name: "Take picture" });
  await expect(page.getByText(/^Picture 1 of 2/)).toBeVisible();
  await take.click();
  await expect(page.getByText(/^Picture 2 of 2/)).toBeVisible();
  await expectNoA11yViolations(page);
  await take.click();
}

const latestCheck = async (userId: string) =>
  (await db
    .from("verifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .single())!.data!;
const images = async (userId: string, jobId: string) =>
  (await db.storage.from("selfies").list(`${userId}/${jobId}`)).data!.map((f) => f.name);

test("a selfie waits for staff, and nobody meets the member until then", async ({ page }) => {
  const id = await seedLiveMember(8, { approved: false });
  await signIn(page, 8);
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.getByRole("heading", { name: "One step left: your selfie" })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole("link", { name: "Take my selfie" }).click();
  await expect(page.getByRole("heading", { name: "Take your selfie" })).toBeVisible();
  await expectNoA11yViolations(page);

  // Consent comes first
  await page.getByRole("button", { name: "Take my selfie" }).click();
  await expect(page.getByText("Tick the box to agree, so we can check your selfie.")).toBeVisible();
  await takeSelfie(page);
  await expect(page.getByRole("heading", { name: "We're checking your selfie" })).toBeVisible();
  await expectNoA11yViolations(page);
  expect(await profileFor(8)).toMatchObject({ is_verified: false });
  const check = await latestCheck(id);
  expect(check).toMatchObject({ provider: "staff", status: "review", images_deleted_at: null });
  expect(check.pose).toBeTruthy();
  expect((await images(id, check.job_id)).sort()).toEqual(["face.jpg", "pose.jpg"]);

  await page.goto("/discover");
  await expect(page.getByRole("heading", { name: "We're checking your selfie" })).toBeVisible();
  await page.goto("/premium");
  await expect(page.getByText("You can get Premium once our team has approved")).toBeVisible();
});

test("a refused selfie can be sent again, and its images are deleted", async ({
  page,
  request,
}) => {
  const id = await seedLiveMember(5, { approved: false });
  await signIn(page, 5);
  await page.goto("/verify");
  await takeSelfie(page);
  await expect(page.getByRole("heading", { name: "We're checking your selfie" })).toBeVisible();
  const check = await latestCheck(id);

  // Decided, but the images were left behind: the hourly job removes them
  await db.rpc("record_verification_result", {
    p_provider: "staff",
    p_job_id: check.job_id,
    p_status: "refused",
    p_reason: null,
  });
  const run = await request.get("/api/cron/premium", {
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  expect(run.status()).toBe(200);
  expect(await images(id, check.job_id)).toEqual([]);
  expect((await latestCheck(id)).images_deleted_at).toBeTruthy();

  await page.goto("/verify");
  await expect(page.getByText("Your selfie wasn't approved")).toBeVisible();
  await expect(page.getByText("You can try 2 more times today.")).toBeVisible();
  await expectNoA11yViolations(page);
  expect(await profileFor(5)).toMatchObject({ is_verified: false });
});
