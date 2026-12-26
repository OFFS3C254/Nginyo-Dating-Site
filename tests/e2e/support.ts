import { createHmac } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import sharp from "sharp";

loadEnvConfig(process.cwd());

/** Local test numbers with the fixed code 123456 (supabase/config.jsonc). */
export const TEST_CODE = "123456";
export const testNumber = (n: number) => `0700${String(n).padStart(6, "0")}`;
/** 1 to 37 can log in (31 to 33 are for staff, 34 to 37 for Google); 200 to 299 are for members who only need to exist (220 on: the like limit; 280 on: staff tests). */
const e164 = (n: number) => `+254700${String(n).padStart(6, "0")}`;

export function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}

/** Deletes the test logins, their photos and any under-18 block on the numbers. */
export async function resetTestNumbers(numbers: number[]) {
  const db = admin();
  const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const phones = new Set(numbers.map((n) => e164(n).slice(1)));
  for (const user of data.users) {
    if (!user.phone || !phones.has(user.phone)) continue;
    const { data: files } = await db.storage.from("photos").list(user.id);
    if (files?.length) {
      await db.storage.from("photos").remove(files.map((f) => `${user.id}/${f.name}`));
    }
    await db.auth.admin.deleteUser(user.id);
  }
  const hashes = numbers.map((n) =>
    createHmac("sha256", process.env.PHONE_HASH_SECRET!).update(e164(n)).digest("hex"),
  );
  // In parts: the list goes in the URL, which has a length limit
  for (let i = 0; i < hashes.length; i += 50) {
    const { error: blockError } = await db
      .from("signup_blocks")
      .delete()
      .in("phone_hash", hashes.slice(i, i + 50));
    if (blockError) throw blockError;
  }
}

export async function profileFor(n: number) {
  const db = admin();
  const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.phone === e164(n).slice(1));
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

export async function signIn(page: Page, n: number) {
  await page.goto("/signup");
  await page.getByLabel("Phone number").fill(testNumber(n));
  const send = page.getByRole("button", { name: "Send code" });
  await expect(send).toBeEnabled({ timeout: 20_000 }); // bot check finished
  await send.click();
  await expect(page).toHaveURL(/\/signup\/verify$/);
  // Part-typed first, then the whole code arrives (as SMS autofill does).
  await page.getByLabel("Digit 1 of 6").fill("1");
  await page.getByLabel("Digit 1 of 6").fill(TEST_CODE);
  await page.getByRole("button", { name: "Continue" }).click();
  // Logged in once the code screen is left behind
  await page.waitForURL((url) => !url.pathname.startsWith("/signup"));
}

/**
 * Stand-in for coming back from Google: a login with an email and no phone
 * number. Google's own login page can't be used in automated tests.
 */
export async function arriveFromGoogle(page: Page, email: string) {
  const db = admin();
  const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
  const old = users.users.find((u) => u.email === email);
  if (old) await db.auth.admin.deleteUser(old.id);
  const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const link = await db.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw link.error;

  const jar = new Map<string, string>();
  const browser = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: (all) => all.forEach(({ name, value }) => jar.set(name, value)),
      },
    },
  );
  const login = await browser.auth.verifyOtp({
    token_hash: link.data.properties.hashed_token,
    type: "magiclink",
  });
  if (login.error) throw login.error;
  await expect.poll(() => jar.size).toBeGreaterThan(0);
  await page
    .context()
    .addCookies(
      [...jar]
        .filter(([, value]) => value)
        .map(([name, value]) => ({ name, value, url: "http://localhost:3000" })),
    );
  return data.user.id;
}

export async function expectNoA11yViolations(page: Page) {
  await expect(page).toHaveTitle(/Nginyo/); // arrives just after a navigation
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude("iframe") // Cloudflare's bot check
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
  }: {
    firstName?: string;
    town?: string;
    photos?: number;
    gender?: string;
    showMe?: string[];
    /** Also the only age they want to meet, so parallel tests never meet each other. */
    age?: number;
  } = {},
) {
  const db = admin();
  const { data: created, error } = await db.auth.admin.createUser({
    phone: e164(n).slice(1),
    phone_confirm: true,
  });
  if (error) throw error;
  const id = created.user.id;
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
