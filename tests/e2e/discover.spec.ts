import { expect, test, type Page } from "@playwright/test";

import { admin, expectNoA11yViolations, seedLiveMember, signIn, testNumber } from "./support";

// Each test uses its own age, and its members only want to meet that age, so
// tests running at the same time (and seeded members) never see each other.

const card = (page: Page, name: string) => page.getByRole("article", { name: new RegExp(name) });

async function swipe(page: Page, name: string, by: number) {
  const box = (await card(page, name).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + by / 2, y, { steps: 5 });
  await page.mouse.move(x + by, y, { steps: 5 });
  await page.mouse.up();
}

async function likesFrom(id: string) {
  const { data } = await admin().from("likes").select("to_id, is_pass").eq("from_id", id);
  return data ?? [];
}

test("two members like each other and both see the match screen", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const age = 71;
  await seedLiveMember(19, { firstName: "Zawadi", age });
  await seedLiveMember(20, { firstName: "Baraka", gender: "man", showMe: ["woman"], age });
  const other = await browser.newContext();
  const page2 = await other.newPage();
  await Promise.all([signIn(page, 19), signIn(page2, 20)]);

  // Zawadi goes first: no match yet, and nothing tells Baraka who it was.
  await expect(card(page, "Baraka, 71")).toBeVisible();
  await expect(page.getByText("Westlands, Nairobi · Nearby")).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Like Baraka" }).click();
  await expect(page.getByRole("heading", { name: "No one new nearby right now" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page2.getByRole("link", { name: "Likes" }).click();
  await expect(page2.getByRole("heading", { name: "1 person likes you" })).toBeVisible();
  await expect(page2.getByText("Zawadi").filter({ visible: true })).toHaveCount(0);
  await expectNoA11yViolations(page2);

  // Baraka likes back by swiping: a match, straight away.
  await page2.getByRole("link", { name: "Go to Discover" }).click();
  await expect(card(page2, "Zawadi, 71")).toBeVisible();
  await swipe(page2, "Zawadi", 200);
  const moment2 = page2.getByRole("dialog", { name: "It's a match" });
  await expect(moment2).toBeVisible();
  await expect(moment2.getByText("You and Zawadi like each other.")).toBeVisible();
  await expect(moment2.getByRole("img", { name: "Photo of Zawadi" })).toBeVisible();
  await expect(moment2.getByRole("img", { name: "Your photo" })).toBeVisible();

  // Zawadi sees the same screen on her next visit, once.
  await page.reload();
  const moment = page.getByRole("dialog", { name: "It's a match" });
  await expect(moment.getByText("You and Baraka like each other.")).toBeVisible();
  await page.waitForTimeout(2_000); // the petals have fallen
  await expectNoA11yViolations(page);
  await moment.getByRole("button", { name: "Keep looking" }).click();
  await expect(moment).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { name: "No one new nearby right now" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // The match opens the chat, which opens the profile.
  await moment2.getByRole("link", { name: "Send a message" }).click();
  await expect(page2).toHaveURL(/\/chats\/[0-9a-f-]+$/);
  await expect(page2.getByRole("dialog")).toHaveCount(0);
  await expectNoA11yViolations(page2);
  await page2.getByRole("link", { name: /Zawadi/ }).click();
  await expect(page2.getByRole("heading", { level: 1, name: "Zawadi, 71" })).toBeVisible();
  await other.close();
});

test("passing, swiping back and looking through photos", async ({ page }) => {
  const age = 72;
  const id = await seedLiveMember(10, { firstName: "Neema", age });
  const near = await seedLiveMember(210, {
    firstName: "Juma",
    gender: "man",
    showMe: ["woman"],
    photos: 3,
    age,
  });
  const far = await seedLiveMember(211, {
    firstName: "Salim",
    town: "Karen",
    gender: "man",
    showMe: ["woman"],
    age,
  });
  await admin().from("profiles").update({ is_verified: true }).eq("id", near);
  await signIn(page, 10);

  // Photos change with the edges of the card, also from the keyboard
  await expect(card(page, "Juma, 72")).toBeVisible();
  const previous = page.getByRole("button", { name: "Previous photo" });
  const next = page.getByRole("button", { name: "Next photo" });
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(page.getByRole("img", { name: "Juma, photo 2" })).toBeVisible();
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("img", { name: "Juma, photo 3" })).toBeVisible();
  await expect(next).toBeDisabled();

  // The seal explains itself without moving the card
  await page.getByRole("button", { name: "Verified" }).click();
  await expect(page.getByRole("dialog", { name: "What Verified means" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Verified" })).toBeFocused();

  // A short drag springs back and decides nothing
  await swipe(page, "Juma", 60);
  await page.waitForTimeout(600);
  await expect(card(page, "Juma, 72")).toBeVisible();
  expect(await likesFrom(id)).toEqual([]);

  // Swiping left passes; the button works from the keyboard
  await swipe(page, "Juma", -200);
  await expect(card(page, "Salim, 72")).toBeVisible();
  await expect(page.getByText(/Karen, Nairobi · About \d+ km away/)).toBeVisible();
  await page.getByRole("button", { name: "Pass on Salim" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "No one new nearby right now" })).toBeVisible();
  await expect.poll(() => likesFrom(id)).toHaveLength(2);
  expect(await likesFrom(id)).toEqual(
    expect.arrayContaining([
      { to_id: near, is_pass: true },
      { to_id: far, is_pass: true },
    ]),
  );

  // Passes last 30 days
  await page.reload();
  await expect(page.getByRole("heading", { name: "No one new nearby right now" })).toBeVisible();
  await admin()
    .from("likes")
    .update({ created_at: new Date(Date.now() - 31 * 86_400_000).toISOString() })
    .eq("from_id", id)
    .eq("to_id", near);
  await page.reload();
  await expect(card(page, "Juma, 72")).toBeVisible();
});

test("the daily like limit stops at the number in the database", async ({ page }) => {
  const age = 73;
  const db = admin();
  const id = await seedLiveMember(4, { firstName: "Subira", age });
  await seedLiveMember(212, { firstName: "Mutua", gender: "man", showMe: ["woman"], age });

  // Use up today's likes on members who only need to exist
  const { data: settings } = await db.from("app_settings").select("free_daily_likes").single();
  const limit = settings!.free_daily_likes as number;
  const { data: town } = await db.from("towns").select("id").limit(1).single();
  const fill = async (n: number) => {
    const phone = testNumber(n).replace(/^0/, "254");
    const { data, error } = await db.auth.admin.createUser({ phone, phone_confirm: true });
    if (error) throw error;
    const basics = await db.rpc("save_basics", {
      p_user_id: data.user.id,
      p_first_name: "Rehema",
      p_date_of_birth: "1990-01-01",
      p_gender: "woman",
      p_gender_self_described: null,
      p_show_me: ["man"],
      p_looking_for: ["friendship"],
      p_town_id: town!.id,
      p_consent_version: "test",
    });
    if (basics.error) throw basics.error;
    return data.user.id;
  };
  const others: string[] = [];
  for (let n = 220; n < 220 + limit; n += 5) {
    const batch = Array.from({ length: Math.min(5, 220 + limit - n) }, (_, i) => fill(n + i));
    others.push(...(await Promise.all(batch)));
  }
  const used = await db.from("likes").insert(others.map((to) => ({ from_id: id, to_id: to })));
  expect(used.error).toBeNull();

  await signIn(page, 4);
  await page.getByRole("button", { name: "Like Mutua" }).click();
  const sheet = page.getByRole("dialog", { name: "No likes left today" });
  await expect(sheet.getByText(`You've used today's ${limit} likes.`)).toBeVisible();
  await expect(sheet.getByText(/reset at midnight, Nairobi time/)).toBeVisible();
  await expectNoA11yViolations(page);
  await sheet.getByRole("button", { name: "Keep looking" }).click();

  // The card is back, nothing was saved, and passing still works
  await expect(card(page, "Mutua, 73")).toBeVisible();
  expect(await likesFrom(id)).toHaveLength(limit);
  await page.getByRole("button", { name: "Pass on Mutua" }).click();
  await expect(page.getByRole("heading", { name: "No one new nearby right now" })).toBeVisible();
});

test("filters change who is in the deck, and are kept", async ({ page }) => {
  const age = 74;
  await seedLiveMember(7, { firstName: "Makena", age });
  await seedLiveMember(213, {
    firstName: "Hassan",
    town: "Nyali",
    gender: "man",
    showMe: ["woman"],
    age,
  });
  await signIn(page, 7);
  await expect(page.getByRole("heading", { name: "No one new nearby right now" })).toBeVisible();

  await page.getByRole("button", { name: "Change filters" }).click();
  const sheet = page.getByRole("dialog", { name: "Filters" });
  await expect(sheet).toBeVisible();
  await expectNoA11yViolations(page);

  // An upside-down age range is explained, and the choices stay
  await sheet.getByLabel("From").selectOption("40");
  await sheet.getByLabel("To", { exact: true }).selectOption("30");
  await sheet.getByRole("button", { name: "Show people" }).click();
  await expect(sheet.getByText("The first age can't be higher than the second.")).toBeVisible();
  await expect(sheet.getByLabel("From")).toHaveValue("40");

  await sheet.getByLabel("From").selectOption("65"); // above every seeded member
  await sheet.getByLabel("To", { exact: true }).selectOption({ label: "65 and over" });
  await sheet.getByLabel("County").selectOption({ label: "Mombasa" });
  await sheet.getByRole("button", { name: "Show people" }).click();
  await expect(sheet).toBeHidden();
  await expect(card(page, "Hassan, 74")).toBeVisible();

  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await expect(sheet.getByLabel("County")).toHaveValue("1");
  await sheet.getByText("Verified members only").click();
  await sheet.getByRole("button", { name: "Show people" }).click();
  await expect(page.getByRole("heading", { name: "No one new nearby right now" })).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await expect(sheet.getByRole("checkbox", { name: "Verified members only" })).toBeChecked();
});
