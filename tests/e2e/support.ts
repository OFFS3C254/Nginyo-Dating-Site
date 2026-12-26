import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import sharp from "sharp";

import { keyedHash } from "../../lib/hash";

loadEnvConfig(process.cwd());

/**
 * Made-up people by number. 1 to 37 log in (31 to 33 are staff); 200 to 299
 * only need to exist (220 on: the like limit; 280 on: staff tests).
 */
export const testEmail = (n: number) => `e2e-${n}@example.com`;
/** What the Auth server records for someone who came from Google. */
const FROM_GOOGLE = {
  email_confirm: true,
  app_metadata: { provider: "google", providers: ["google"] },
};
export const emailHash = (n: number) =>
  keyedHash(`email:${testEmail(n)}`, process.env.HASH_SECRET!);

export function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}

/** Makes a login, as Google would. */
export async function createLogin(n: number) {
  const { data, error } = await admin().auth.admin.createUser({
    email: testEmail(n),
    ...FROM_GOOGLE,
  });
  if (error) throw error;
  return data.user.id;
}

/** Deletes the test logins, their images and any block on them. */
export async function resetTestLogins(numbers: number[]) {
  const db = admin();
  const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const emails = new Set(numbers.map(testEmail));
  for (const user of data.users) {
    if (!user.email || !emails.has(user.email)) continue;
    const { data: files } = await db.storage.from("photos").list(user.id);
    if (files?.length) {
      await db.storage.from("photos").remove(files.map((f) => `${user.id}/${f.name}`));
    }
    const { data: checks } = await db.from("verifications").select("job_id").eq("user_id", user.id);
    if (checks?.length) {
      await db.storage
        .from("selfies")
        .remove(
          checks.flatMap((c) => ["face", "pose"].map((f) => `${user.id}/${c.job_id}/${f}.jpg`)),
        );
    }
    await db.auth.admin.deleteUser(user.id);
  }
  const hashes = numbers.map(emailHash);
  // In parts: the list goes in the URL, which has a length limit
  for (let i = 0; i < hashes.length; i += 50) {
    const { error: blockError } = await db
      .from("signup_blocks")
      .delete()
      .in("login_hash", hashes.slice(i, i + 50));
    if (blockError) throw blockError;
  }
}

export async function profileFor(n: number) {
  const db = admin();
  const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.email === testEmail(n));
  if (!user) return null;
  const { data: profile } = await db.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return profile;
}

/** A plain photo. The local photo stand-in decides by colour (lib/moderation). */
export async function photo(kind: "approved" | "explicit" | "pending") {
  const background = {
    approved: { r: 150, g: 120, b: 100 },
    explicit: { r: 230, g: 20, b: 20 },
    pending: { r: 20, g: 230, b: 20 },
  }[kind];
  const buffer = await sharp({ create: { width: 600, height: 800, channels: 3, background } })
    .jpeg()
    .toBuffer();
  return { name: `${kind}.jpg`, mimeType: "image/jpeg", buffer };
}

/**
 * Stands in for coming back from Google, whose own login page can't be used
 * in automated tests. Makes the login if there isn't one yet.
 */
export async function signIn(page: Page, n: number, waitUntil: "load" | "commit" = "load") {
  const db = admin();
  const made = await db.auth.admin.createUser({ email: testEmail(n), ...FROM_GOOGLE });
  if (made.error && made.error.code !== "email_exists") throw made.error;
  const link = await db.auth.admin.generateLink({ type: "magiclink", email: testEmail(n) });
  if (link.error) throw link.error;
  await page.goto(`/auth/test?token=${link.data.properties.hashed_token}`, { waitUntil });
}

export async function expectNoA11yViolations(page: Page) {
  await expect(page).toHaveTitle(/Nginyo/); // arrives just after a navigation
  // Colours halfway through a fade would be measured as poor contrast
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished),
    ),
  );
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
  ).toEqual([]);
}

/** A date of birth `years` years and `days` days before today in Nairobi. */
export function birthDate(years: number, days = 0) {
  const today = new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Nairobi" }));
  const date = new Date(today.getFullYear() - years, today.getMonth(), today.getDate() + days);
  return {
    day: String(date.getDate()),
    month: String(date.getMonth() + 1),
    year: String(date.getFullYear()),
  };
}

/**
 * A member who has finished onboarding (2 approved photos), made straight in
 * the database so tests can start from Discover. Sign in with signIn().
 */
export async function seedLiveMember(
  n: number,
  {
    firstName = "Akinyi",
    town = "Westlands",
    photos = 2,
    gender = "woman",
    showMe = ["man"],
    age,
    approved = true,
  }: {
    firstName?: string;
    town?: string;
    photos?: number;
    gender?: string;
    showMe?: string[];
    /** Also the only age they want to meet, so parallel tests never meet each other. */
    age?: number;
    /** Whether staff have approved their selfie. */
    approved?: boolean;
  } = {},
) {
  const db = admin();
  const id = await createLogin(n);
  const { data: townRow } = await db.from("towns").select("id").eq("name", town).limit(1).single();
  const check = (r: { error: unknown }) => {
    if (r.error) throw r.error;
  };
  check(
    await db.rpc("save_basics", {
      p_user_id: id,
      p_first_name: firstName,
      p_date_of_birth: age ? `${new Date().getFullYear() - age}-01-01` : "1996-05-20",
      p_gender: gender,
      p_gender_self_described: null,
      p_show_me: showMe,
      p_looking_for: ["relationship"],
      p_town_id: townRow!.id,
      p_consent_version: "test",
    }),
  );
  for (let i = 0; i < photos; i++) {
    const photoId = crypto.randomUUID();
    const webp = await sharp({
      create: {
        width: 600,
        height: 800,
        channels: 3,
        background: { r: 150, g: 120 + i * 10, b: 100 },
      },
    })
      .webp()
      .toBuffer();
    check(
      await db.storage
        .from("photos")
        .upload(`${id}/${photoId}.webp`, webp, { contentType: "image/webp" }),
    );
    check(await db.rpc("add_photo", { p_user_id: id, p_photo_id: photoId, p_status: "approved" }));
  }
  check(await db.rpc("finish_onboarding", { p_user_id: id, p_rules_version: "test" }));
  if (approved) check(await db.from("profiles").update({ is_verified: true }).eq("id", id));
  if (age) {
    check(
      await db.rpc("save_filters", {
        p_user_id: id,
        p_show_me: showMe,
        p_min_age: age,
        p_max_age: age,
        p_all_counties: false,
        p_county_code: null,
        p_verified_only: false,
      }),
    );
  }
  return id;
}

/** Answers everything on "About you" as a woman in Westlands, and continues. */
export async function fillBasics(
  page: Page,
  dob: { day: string; month: string; year: string },
  name = "Wanjiru",
) {
  await page.getByLabel("First name").fill(name);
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
