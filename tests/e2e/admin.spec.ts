import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

import {
  admin,
  createLogin,
  expectNoA11yViolations,
  photo,
  seedLiveMember,
  signIn,
  testEmail,
} from "./support";

// A missing button fails in seconds, not at the end of the test
test.use({ actionTimeout: 15_000 });

const man = { gender: "man", showMe: ["woman"] };
const db = admin();
const must = <T>({ data, error }: { data: T; error: unknown }) => {
  if (error) throw error;
  return data!;
};

async function seedStaff(n: number, name: string, role: string) {
  const id = await createLogin(n);
  must(await db.from("staff").insert({ user_id: id, name, role }).select());
  return id;
}

/** What an authenticator app shows for a key (RFC 6238). */
function totp(key: string) {
  const bits = [...key.replace(/=+$/, "")]
    .map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0"))
    .join("");
  const secret = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", secret).update(step).digest();
  const at = hash[19] & 15;
  return String((hash.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

async function enterCode(page: Page, code: string) {
  await page.getByLabel("Digit 1 of 6").filter({ visible: true }).fill(code);
  await page.getByRole("button", { name: "Continue" }).click();
}

/** Logs in, sets up the authenticator and lands on the overview. Returns the key. */
async function staffSignIn(page: Page, n: number) {
  await signIn(page, n);
  await expect(page).toHaveURL(/\/admin\/code$/);
  await page.getByRole("button", { name: "Show my QR code" }).click();
  const key = (await page.getByTestId("authenticator-key").textContent())!.trim();
  await enterCode(page, totp(key));
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  return key;
}

/** Reports outlive accounts, so an earlier run's are still in the queue. */
const clearReports = async (name: string) =>
  must(
    await db.from("reports").delete().eq("reported_name", name).is("reported_id", null).select(),
  );

const logged = async (staffId: string, action: string) =>
  must(await db.from("audit_log").select("*").eq("staff_id", staffId).eq("action", action));

test("a moderator needs the second code, bans a member and sees no money", async ({ page }) => {
  test.setTimeout(150_000);
  const moderator = await seedStaff(31, "Mo Moderator", "moderator");
  await clearReports("Badru");
  const [bad, reporter] = await Promise.all([
    seedLiveMember(280, { firstName: "Badru", ...man, age: 91 }),
    seedLiveMember(281, { firstName: "Rehema", age: 91 }),
  ]);
  must(
    await db.rpc("report_member", {
      p_user_id: reporter,
      p_member_id: bad,
      p_reason: "selling",
      p_details: "Sent me a list of rates",
      p_block: false,
    }),
  );

  await signIn(page, 31);
  // Nothing opens before the authenticator code
  await page.goto("/admin/reports");
  await expect(page).toHaveURL(/\/admin\/code$/);
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Show my QR code" }).click();
  const key = (await page.getByTestId("authenticator-key").textContent())!.trim();
  await enterCode(page, totp(key) === "000000" ? "000001" : "000000");
  await expect(page.getByText("That code didn't match.")).toBeVisible();
  await enterCode(page, totp(key));
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  await expect(page.getByText("Paid today")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Payments" })).toHaveCount(0);
  await expectNoA11yViolations(page);

  await page.getByRole("link", { name: "Reports", exact: true }).click();
  const decision = page.getByRole("form", { name: "Decide on the report about Badru" });
  await expect(page.getByText("Sent me a list of rates")).toBeVisible();
  await decision.getByText("Ban", { exact: true }).click();
  await decision.getByRole("button", { name: "Save decision" }).click();
  await expect(decision.getByText("Write a short reason")).toBeVisible();
  await expectNoA11yViolations(page);
  await decision.getByLabel(/^Why\?/).fill("Offered rates in chat");
  await decision.getByRole("button", { name: "Save decision" }).click();
  await expect(page.getByText("Member banned.")).toBeVisible();
  await expect(decision).toHaveCount(0);
  const { data: profile } = await db.from("profiles").select("status").eq("id", bad).single();
  expect(profile!.status).toBe("banned");
  expect(await logged(moderator, "ban")).toMatchObject([
    { target_id: bad, reason: "Offered rates in chat", staff_name: "Mo Moderator" },
  ]);

  // The record: no whole email address, no payments, no way to undo a ban
  await page.goto(`/admin/members/${bad}`);
  await expect(page.getByText("e•••@example.com")).toBeVisible();
  await expect(page.getByText("Only an admin or the owner can undo a ban.")).toBeVisible();
  await expect(page.getByText("Payments and Premium")).toHaveCount(0);
  await expectNoA11yViolations(page);
  for (const path of ["payments", "plans", "rules", "team", "log"]) {
    await page.goto(`/admin/${path}`);
    await expect(page.getByText("The link may be old, or typed wrongly.")).toBeVisible();
  }

  // Next login: the code is asked for again, without a new QR code
  await page.goto("/admin");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/signup$/);
  await signIn(page, 31);
  await expect(page).toHaveURL(/\/admin\/code$/);
  await expect(page.getByRole("button", { name: "Show my QR code" })).toHaveCount(0);
  await enterCode(page, totp(key));
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
});

test("an admin changes a price, gives Premium and records a refund", async ({ page }) => {
  test.setTimeout(150_000);
  const staff = await seedStaff(32, "Adam Admin", "admin");
  const member = await seedLiveMember(282, { firstName: "Pendo", age: 92 });
  // Switched off, so other tests never see it among the plans for sale
  must(await db.from("plans").delete().eq("slug", "e2e-admin").select());
  const plan = must(
    await db
      .from("plans")
      .insert({
        slug: "e2e-admin",
        name: "Test fortnight",
        duration_days: 14,
        price_kes: 300,
        is_active: false,
        sort_order: 99,
      })
      .select()
      .single(),
  );
  const paid = must(
    await db
      .from("payments")
      .insert({
        user_id: member,
        plan_id: plan.id,
        plan_name: plan.name,
        duration_days: 14,
        amount_kes: 300,
        phone: "+254700000282",
        provider: "dev",
      })
      .select()
      .single(),
  );

  try {
    await staffSignIn(page, 32);
    await page.getByRole("link", { name: "Plans and prices" }).click();
    const form = page.getByRole("form", { name: "Edit Test fortnight" });
    await form.getByLabel("Price in KES").fill("0");
    await form.getByRole("button", { name: "Save plan" }).click();
    await expect(form.getByText("Some answers need another look.")).toBeVisible();
    await form.getByLabel("Price in KES").fill("320");
    await form.getByRole("button", { name: "Save plan" }).click();
    await expect(page.getByText("Plan saved.")).toBeVisible();
    await expect(form.getByLabel("Price in KES")).toHaveValue("320");
    await expectNoA11yViolations(page);
    const changed = await db.from("plans").select("price_kes").eq("id", plan.id).single();
    expect(changed.data!.price_kes).toBe(320);
    expect(await logged(staff, "change_plan")).toMatchObject([
      { detail: { before: { price_kes: 300 }, after: { price_kes: 320 } } },
    ]);

    // A payment PayHero gave no reference for, matched by its M-Pesa code
    await page.goto(`/admin/payments?q=0700000282`);
    await page.getByText("Match an M-Pesa code").click();
    const match = page.getByRole("form", { name: "Match the payment from Pendo" });
    await match.getByLabel("M-Pesa code").fill("e2eadm0001");
    await match.getByLabel(/^Why\?/).fill("Seen in the statement");
    await match.getByRole("button", { name: "Confirm as paid" }).click();
    await expect(page.getByText("Payment confirmed.")).toBeVisible();
    expect((await db.rpc("is_premium", { p_user_id: member })).data).toBe(true);

    await page.goto(`/admin/payments?q=E2EADM0001`);
    await expect(page.getByText("M-Pesa code E2EADM0001")).toBeVisible();
    await page.getByText("Record a refund", { exact: true }).click();
    const refund = page.getByRole("form", { name: "Record a refund to Pendo" });
    await refund.getByLabel("M-Pesa code of the refund").fill("E2EADM0002");
    await refund.getByLabel(/^Why\?/).fill("Paid by mistake");
    await expectNoA11yViolations(page);
    await refund.getByRole("button", { name: "Record refund" }).click();
    await expect(page.getByText("Refund recorded.")).toBeVisible();
    expect((await db.rpc("is_premium", { p_user_id: member })).data).toBe(false);

    await page.goto("/admin/members");
    await page.getByLabel("Find a member").fill(testEmail(282));
    await page.getByRole("button", { name: "Search" }).click();
    await expectNoA11yViolations(page);
    await page.getByRole("link", { name: "Pendo" }).click();
    const grant = page.getByRole("form", { name: "Give Premium" });
    await grant.getByLabel("Days of Premium to give").fill("5");
    await grant.getByLabel(/^Why\?/).fill("Sorry for the trouble");
    await grant.getByRole("button", { name: "Give Premium" }).click();
    await expect(page.getByText("Premium given.")).toBeVisible();
    expect((await db.rpc("is_premium", { p_user_id: member })).data).toBe(true);

    await page.goto("/admin/log");
    await expect(page.getByText("The link may be old, or typed wrongly.")).toBeVisible();
  } finally {
    await db.from("subscriptions").delete().eq("payment_id", paid.id);
    await db.from("payments").delete().eq("id", paid.id);
    await db.from("plans").delete().eq("id", plan.id);
  }
});

test("the owner decides about a possible minor, runs the team and reads the log", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await seedStaff(33, "Olive Owner", "owner");
  await clearReports("Zawadi");
  const [held, reporter, helper] = await Promise.all([
    seedLiveMember(283, { firstName: "Zawadi", ...man, age: 93 }),
    seedLiveMember(284, { firstName: "Subira", age: 93 }),
    seedLiveMember(285, { firstName: "Hamisi", ...man, age: 93 }),
  ]);
  await db.rpc("send_like", { p_from_id: held, p_to_id: reporter });
  await db.rpc("send_like", { p_from_id: reporter, p_to_id: held });
  must(
    await db.rpc("report_member", {
      p_user_id: reporter,
      p_member_id: held,
      p_reason: "under_18",
      p_details: "Talked about school",
      p_block: false,
    }),
  );
  const status = async () =>
    (await db.from("profiles").select("status").eq("id", held).single()).data!.status;
  expect(await status()).toBe("suspended");

  await staffSignIn(page, 33);
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  const decision = page.getByRole("form", { name: "Decide on the report about Zawadi" });
  await expect(decision.getByText("Warn", { exact: true })).toHaveCount(0);
  await decision.getByText("Dismiss", { exact: true }).click();
  await decision.getByLabel(/^Why\?/).fill("Teaches at a school");
  await decision.getByRole("button", { name: "Save decision" }).click();
  await expect(page.getByText("Dismissed.")).toBeVisible();
  expect(await status()).toBe("active");

  await page.getByRole("link", { name: "Team" }).click();
  const add = page.getByRole("form", { name: "Add or change someone" });
  await add.getByLabel("Name").fill("Hamisi Helper");
  await add.getByLabel("Their Google email address").fill(testEmail(285));
  await add.getByText("Moderator", { exact: true }).click();
  await expectNoA11yViolations(page);
  await add.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  const team = () => db.from("staff").select("role").eq("user_id", helper);
  expect((await team()).data).toEqual([{ role: "moderator" }]);
  await page.getByRole("button", { name: "Remove", exact: true }).first().waitFor();
  await page.getByRole("form", { name: "Remove Hamisi Helper" }).getByRole("button").click();
  await expect(page.getByText("They can't open these pages any more.")).toBeVisible();
  expect((await team()).data).toEqual([]);

  await page.getByRole("link", { name: "Audit log" }).click();
  await expect(page.getByRole("cell", { name: "Teaches at a school" }).first()).toBeVisible();
  await expectNoA11yViolations(page);

  // A photo the automatic check wasn't sure about, and a selfie
  const photoId = crypto.randomUUID();
  const path = `${helper}/${photoId}.webp`;
  const { buffer } = await photo("pending");
  const webp = await sharp(buffer).webp().toBuffer();
  must(await db.storage.from("photos").upload(path, webp, { contentType: "image/webp" }));
  await db.rpc("add_photo", { p_user_id: helper, p_photo_id: photoId, p_status: "pending" });
  must(
    await db
      .from("verifications")
      .insert({
        user_id: helper,
        provider: "staff",
        job_id: photoId,
        status: "review",
        pose: "thumb_up",
      })
      .select(),
  );
  await db.from("profiles").update({ is_verified: false }).eq("id", helper);
  const jpeg = (await photo("approved")).buffer;
  for (const name of ["face", "pose"]) {
    const saved = await db.storage
      .from("selfies")
      .upload(`${helper}/${photoId}/${name}.jpg`, jpeg, { contentType: "image/jpeg" });
    expect(saved.error).toBeNull();
  }
  await page.goto("/admin/photos");
  const remove = page.getByRole("form", { name: "Remove the photo from Hamisi" });
  await remove.getByLabel(/^Why\?/).fill("No person in it");
  await remove.getByRole("button", { name: "Remove photo" }).click();
  await expect(page.getByText("Photo removed.")).toBeVisible();
  expect((await db.from("photos").select("id").eq("id", photoId)).data).toEqual([]);
  const files = must(await db.storage.from("photos").list(helper));
  expect(files.map((file) => file.name)).not.toContain(`${photoId}.webp`);

  await page.goto("/admin/selfies");
  await expect(page.getByText("Says they are 93. We asked for a thumb up.")).toBeVisible();
  const shown = page.getByRole("img", { name: /^Selfie of Hamisi/ });
  await expect(shown).toHaveCount(2);
  await expect
    .poll(() => shown.first().evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expectNoA11yViolations(page);
  await page.getByRole("form", { name: "Approve Hamisi" }).getByRole("button").click();
  await expect(page.getByText("Member approved.")).toBeVisible();
  // Approved, so the selfie is gone at once
  const left = await db.storage.from("selfies").list(`${helper}/${photoId}`);
  expect(left.data).toEqual([]);
  const verified = await db.from("profiles").select("is_verified").eq("id", helper).single();
  expect(verified.data!.is_verified).toBe(true);

  for (const path of ["messages", "photos", "selfies", "rules"]) {
    await page.goto(`/admin/${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoA11yViolations(page);
  }
});

test("a member sees a warning once, and when a suspension ends", async ({ page, request }) => {
  test.setTimeout(120_000);
  const staff = await seedStaff(289, "Tess Tester", "moderator");
  const member = await seedLiveMember(24, { firstName: "Makena", age: 94 });
  const act = async (action: string, reason: string) => {
    const { error } = await db.rpc("staff_moderate", {
      p_staff_id: staff,
      p_member_id: member,
      p_action: action,
      p_category: "harassment",
      p_reason: reason,
    });
    if (error) throw error;
  };

  // Not staff: the dashboard looks like any page that doesn't exist
  await signIn(page, 24);
  await page.goto("/admin");
  await expect(page.getByText("The link may be old, or typed wrongly.")).toBeVisible();

  await act("warn", "Rude messages");
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "A warning from Nginyo" })).toBeVisible();
  await expect(page.getByText("Rude messages")).toHaveCount(0); // staff's own words stay private
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "OK, I understand" }).click();
  await expect(page.getByRole("heading", { name: "A warning from Nginyo" })).toHaveCount(0);

  await act("suspend", "Rude again");
  await page.goto("/discover");
  await expect(page).toHaveURL(/\/blocked$/);
  await expect(page.getByText(/You can use Nginyo again on/)).toBeVisible();
  await db
    .from("member_holds")
    .update({ until: new Date(Date.now() - 1000).toISOString() })
    .eq("user_id", member);
  const job = await request.get("/api/cron/premium", {
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  expect((await job.json()).suspensions.ended).toBeGreaterThanOrEqual(0);
  await page.goto("/discover");
  await expect(page).toHaveURL(/\/discover$/);
});
