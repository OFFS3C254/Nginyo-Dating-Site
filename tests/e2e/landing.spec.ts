import { expect, test } from "@playwright/test";

import messages from "../../messages/en.json" with { type: "json" };

test.use({ viewport: { width: 360, height: 800 } });

test("the landing page shows the headline and the join button at 360 px", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: messages.Hero.headline })).toBeVisible();

  const join = page.getByRole("link", { name: messages.Hero.join });
  await expect(join).toBeVisible();
  await expect(join).toHaveAttribute("href", "/signup");

  // Nothing scrolls sideways on a 360 px phone.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the join button shows a 2 px focus ring from the keyboard", async ({ page }) => {
  await page.goto("/");
  const join = page.getByRole("link", { name: messages.Hero.join });

  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    if (await join.evaluate((el) => el === document.activeElement)) break;
  }

  await expect(join).toBeFocused();
  await expect(join).toHaveCSS("outline-style", "solid");
  await expect(join).toHaveCSS("outline-width", "2px");
});

test("plans on the page come from the database", async ({ page }) => {
  await page.goto("/");
  const plans = page.getByRole("region", { name: messages.Plans.title });

  // Free plus at least one Premium plan; prices are admin-set, so not asserted.
  await expect(plans.getByText(messages.Plans.freeName, { exact: true })).toBeVisible();
  await expect(plans.getByText(/^KES \d+ a day$/).first()).toBeVisible();
  await expect(plans.getByText(messages.Plans.unavailable)).toHaveCount(0);
});
