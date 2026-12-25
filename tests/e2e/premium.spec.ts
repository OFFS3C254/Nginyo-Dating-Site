import { expect, test, type Page } from "@playwright/test";

import { admin, expectNoA11yViolations, seedLiveMember, signIn } from "./support";

// Payments use the local stand-in for PayHero (lib/payments/dev.ts), where
// the number that pays decides the outcome.
const CANCELS = "0700000901";
const SILENT = "0700000903";
const PAYS = "0712345678";

const man = { gender: "man", showMe: ["woman"] };

async function pay(page: Page, plan: string, phone: string) {
  await page.getByRole("radio", { name: new RegExp(plan) }).check();
  await page.getByLabel("M-Pesa number to pay from").fill(phone);
  await page.getByRole("button", { name: "Pay with M-Pesa" }).click();
  await expect(page).toHaveURL(/\/premium\/payment\/[0-9a-f-]+$/);
  return page.url().split("/").at(-1)!;
}

const payment = async (id: string) =>
  (await admin().from("payments").select("*").eq("id", id).single()).data;
const plansOf = async (id: string) =>
  (await admin().from("subscriptions").select("*").eq("user_id", id).order("ends_at")).data ?? [];

test("a cancelled payment gives nothing, a paid one unlocks Premium", async ({ page, request }) => {
  test.setTimeout(150_000);
  const age = 66;
  const id = await seedLiveMember(26, { firstName: "Imara", age });
  const [likes, passes] = await Promise.all([
    seedLiveMember(205, { firstName: "Baraka", ...man, age }),
    seedLiveMember(206, { firstName: "Tumo", ...man, age }),
  ]);
  await admin().rpc("send_like", { p_from_id: likes, p_to_id: id });
  await signIn(page, 26);

  // Free: a count, nobody's name
  await page.getByRole("link", { name: "Likes" }).click();
  await expect(page.getByRole("heading", { name: "1 person likes you" })).toBeVisible();
  await expect(page.getByText("Baraka").filter({ visible: true })).toHaveCount(0);
  await page.getByRole("link", { name: "See Premium" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Premium" })).toBeVisible();
  await expect(page.getByText("KES 150")).toBeVisible();
  await expectNoA11yViolations(page);

  // Missing answers are explained
  await page.getByLabel("M-Pesa number to pay from").fill("12345");
  await page.getByRole("radio", { name: /1 week/ }).check();
  await page.getByRole("button", { name: "Pay with M-Pesa" }).click();
  await expect(page.getByText("Enter a Kenyan mobile number")).toBeVisible();

  const cancelled = await pay(page, "1 week", CANCELS);
  await expect(page.getByRole("heading", { name: /^Check your phone/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The payment didn't go through" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText("You cancelled it on your phone.")).toBeVisible();
  await expectNoA11yViolations(page);
  expect(await payment(cancelled)).toMatchObject({ status: "failed", receipt: null });

  // Nobody can fake a confirmation: the server asks the provider itself
  const fake = await request.post("/api/payhero/callback", {
    data: {
      status: true,
      response: {
        ExternalReference: cancelled,
        ResultCode: 0,
        Status: "Success",
        MpesaReceiptNumber: "FAKE123456",
        Amount: 150,
      },
    },
  });
  expect(fake.status()).toBe(200);
  expect(await payment(cancelled)).toMatchObject({ status: "failed", receipt: null });
  expect(await plansOf(id)).toEqual([]);

  // Try again keeps the plan; this time it is paid
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(page.getByRole("radio", { name: /1 week/ })).toBeChecked();
  const paid = await pay(page, "1 week", PAYS);
  await expect(page.getByRole("heading", { name: "You have Premium" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/KES 150 paid\. M-Pesa code TEST/)).toBeVisible();
  await expectNoA11yViolations(page);
  expect(await payment(paid)).toMatchObject({ status: "paid", amount_kes: 150 });
  expect(await plansOf(id)).toHaveLength(1);

  // Undo the last pass, and Premium filters
  await page.getByRole("link", { name: "Go to Discover" }).click();
  await page.getByRole("button", { name: /^Pass on/ }).click();
  await page.getByRole("button", { name: /^Undo pass on/ }).click();
  await expect
    .poll(async () => (await admin().from("likes").select("to_id").eq("from_id", id)).data)
    .toEqual([]);
  await expect(page.getByRole("button", { name: /^Undo pass on/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  const filters = page.getByRole("dialog", { name: "Filters" });
  // Test members are older than the last age choice, so choose it by hand
  await filters.getByLabel("From").selectOption("65");
  await filters.getByLabel("To", { exact: true }).selectOption({ label: "65 and over" });
  await filters.getByLabel("Distance").selectOption({ label: "Within 10 km" });
  await filters.getByText("Friendship").click();
  await expectNoA11yViolations(page);
  await filters.getByRole("button", { name: "Show people" }).click();
  await expect(page.getByRole("heading", { name: "No one new nearby right now" })).toBeVisible();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await expect(filters.getByLabel("Distance")).toHaveValue("10");
  await filters.getByText("Friendship").click();
  await filters.getByRole("button", { name: "Show people" }).click();
  await expect(page.getByRole("article", { name: /Baraka|Tumo/ }).first()).toBeVisible();

  // The full list, and liking back
  await page.getByRole("link", { name: "Likes" }).click();
  await expect(page.getByRole("link", { name: /Baraka, 66/ })).toBeVisible();
  await expect(page.getByText("Tumo").filter({ visible: true })).toHaveCount(0);
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Like Baraka back" }).click();
  await expect(page.getByRole("dialog", { name: "It's a match" })).toBeVisible();
  expect(passes).toBeTruthy();
});

test("a late confirmation counts, renewing adds time, and Premium ends on time", async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const id = await seedLiveMember(28, { firstName: "Nuru", age: 67 });
  const db = admin();
  await signIn(page, 28);
  await page.goto("/premium");
  const late = await pay(page, "1 week", SILENT);
  await expect(page.getByRole("timer")).toBeVisible();
  await expectNoA11yViolations(page);

  // One request at a time
  await page.goto("/premium");
  await page.getByRole("radio", { name: /1 week/ }).check();
  await page.getByRole("button", { name: "Pay with M-Pesa" }).click();
  await expect(page.getByText("A payment request is already on your phone.")).toBeVisible();

  // The member has left the waiting screen when the money arrives
  await db
    .from("payments")
    .update({ provider_reference: `paid:0:${late}`, created_at: new Date(0).toISOString() })
    .eq("id", late);
  const confirm = () =>
    request.post("/api/payhero/callback", { data: { response: { ExternalReference: late } } });
  expect((await confirm()).status()).toBe(200);
  expect((await confirm()).status()).toBe(200); // sent twice, counted once
  expect(await plansOf(id)).toHaveLength(1);

  await page.reload();
  await expect(page.getByText(/^Your Premium runs until/)).toBeVisible();
  await pay(page, "1 month", PAYS);
  await expect(page.getByRole("heading", { name: "You have Premium" })).toBeVisible({
    timeout: 15_000,
  });
  const [first, second] = await plansOf(id);
  expect(second.starts_at).toBe(first.ends_at);

  // Time passes
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  await db
    .from("subscriptions")
    .update({ starts_at: ago(40), ends_at: ago(33) })
    .eq("id", first.id);
  await db
    .from("subscriptions")
    .update({ starts_at: ago(33), ends_at: ago(1) })
    .eq("id", second.id);
  await db.from("profiles").update({ is_verified: true }).eq("id", id); // one banner at a time
  await page.goto("/discover");
  await expect(page.getByText("Your Premium has ended.")).toBeVisible();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await expect(page.getByText(/^With Premium you can also filter/)).toBeVisible();
  await expect(page.getByLabel("Distance")).toHaveCount(0);

  // Another member's payment can't be looked at, and the job needs its secret
  await page.goto(`/premium/payment/${crypto.randomUUID()}`);
  await expect(page.getByRole("heading", { name: "We can't find this payment" })).toBeVisible();
  expect((await request.get("/api/cron/premium")).status()).toBe(401);
  const job = await request.get("/api/cron/premium", {
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  expect(job.status()).toBe(200);
});

test("someone who unmatched first can still be reported", async ({ page }) => {
  const age = 68;
  const db = admin();
  const [id, other] = await Promise.all([
    seedLiveMember(30, { firstName: "Asha", age }),
    seedLiveMember(207, { firstName: "Kito", ...man, age }),
  ]);
  await db.from("profiles").update({ is_verified: true }).in("id", [id, other]);
  await db.rpc("send_like", { p_from_id: id, p_to_id: other });
  const { data: matchId } = await db.rpc("send_like", { p_from_id: other, p_to_id: id });
  await db.rpc("send_message", {
    p_sender_id: other,
    p_match_id: matchId,
    p_client_id: crypto.randomUUID(),
    p_body: "Nitakupata",
  });
  await db.rpc("unmatch", { p_user_id: other, p_match_id: matchId });

  await signIn(page, 30);
  await page.goto(`/chats/${matchId}`);
  await expect(page.getByRole("heading", { name: "This chat is closed" })).toBeVisible();
  await page.getByRole("link", { name: "Report someone you matched with" }).click();
  await expect(page.getByText("Kito")).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Options for Kito" }).click();
  await page.getByRole("button", { name: "Report", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Report Kito" });
  await sheet.getByText("Threats or blackmail").click();
  await sheet.getByRole("button", { name: "Send report" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText(/^Reported\. Ended/)).toBeVisible();
  const { data } = await db.from("reports").select("reason, evidence").eq("reporter_id", id);
  expect(data).toMatchObject([
    { reason: "threats", evidence: [{ from: "reported", body: "Nitakupata" }] },
  ]);
});
