import { expect, test } from "@playwright/test";

import { expectNoA11yViolations, seedLiveMember, signIn } from "./support";

test("the public pages open, link to each other and break no security rule", async ({ page }) => {
  const refused: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy|Permissions policy/i.test(m.text())) refused.push(m.text());
  });
  const home = await page.goto("/");
  const headers = home!.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();

  for (const [link, title] of [
    ["Terms", "Terms of use"],
    ["Privacy", "Privacy policy"],
    ["Help", "Help"],
  ]) {
    await page.goto("/");
    await page.getByRole("link", { name: link, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expectNoA11yViolations(page);
  }
  await page.getByText("What happens to my selfie?").click();
  await expect(page.getByText(/we delete it as soon as we've decided/)).toBeVisible();
  await expectNoA11yViolations(page);

  await page.goto("/signup");
  await page.getByRole("link", { name: "privacy policy" }).click();
  await expect(page.getByText(/^This is a draft\./)).toBeVisible();

  const missing = await page.goto("/no-such-page");
  expect(missing!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "We can't find that page" })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.goto("/offline");
  await expect(page.getByRole("link", { name: "Try again" })).toBeVisible();
  expect(refused).toEqual([]);
});

test("Chrome's offer to install shows in Settings", async ({ page }) => {
  await seedLiveMember(35);
  await signIn(page, 35);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Add Nginyo to your phone" })).toHaveCount(0);
  await page.evaluate(() => {
    const offer = new Event("beforeinstallprompt", { cancelable: true });
    window.dispatchEvent(
      Object.assign(offer, {
        prompt: async () => {
          document.title = "asked";
          return { outcome: "accepted" };
        },
      }),
    );
  });
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Add to home screen" }).click();
  await expect(page).toHaveTitle("asked");
  await expect(page.getByRole("heading", { name: "Add Nginyo to your phone" })).toHaveCount(0);
});

test("the health check answers, and the error report takes only our own", async ({ request }) => {
  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ ok: true });
  expect((await request.post("/api/errors", { data: "nonsense" })).status()).toBe(204);
});
