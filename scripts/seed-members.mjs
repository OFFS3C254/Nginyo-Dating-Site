// Fills the local database with made-up members, so Discover has people in it:
//   pnpm seed:members              30 members in Nairobi, Mombasa and Kisumu
//   pnpm seed:members you@gmail.com   ...who all like that member where they can,
//                                  so liking them back shows the match screen
// Local only: it refuses to touch any other database. Safe to run again; it
// replaces the members it made before (made-up-NN@example.com).
import { randomUUID } from "node:crypto";
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error: console.error });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Start Supabase and run pnpm env:local first.");
  process.exit(1);
}
if (
  process.env.NODE_ENV === "production" ||
  !["localhost", "127.0.0.1"].includes(new URL(url).hostname)
) {
  console.error("Made-up members are for the local database only.");
  process.exit(1);
}
const likedEmail = process.argv[2]?.trim().toLowerCase();

const db = createClient(url, key, { auth: { persistSession: false } });
const must = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};
// Seeded members get in even while Nginyo is invite-only
const { invite_code: inviteCode } = must(
  await db.from("app_settings").select("invite_code").single(),
);
/** Runs a few at a time, so a small computer keeps up. */
async function inBatches(items, run, size = 5) {
  for (let i = 0; i < items.length; i += size) {
    await Promise.all(items.slice(i, i + size).map(run));
  }
}

// The second kind is from before Google-only logins
const SEEDED = /^made-up-\d\d@example\.com$|^2547000001\d\d$/;
const { users } = must(await db.auth.admin.listUsers({ perPage: 1000 }));
await inBatches(
  users.filter((u) => SEEDED.test(u.email || u.phone || "")),
  async (user) => {
    const files = must(await db.storage.from("photos").list(user.id));
    if (files.length) {
      must(await db.storage.from("photos").remove(files.map((f) => `${user.id}/${f.name}`)));
    }
    must(await db.auth.admin.deleteUser(user.id));
  },
);

const WOMEN =
  "Wanjiru Achieng Fatuma Njeri Akinyi Amina Wambui Atieno Zawadi Mumbi Chebet Halima Nyambura Adhiambo".split(
    " ",
  );
const MEN =
  "Kamau Otieno Hassan Mwangi Odhiambo Juma Kiprop Ochieng Baraka Njoroge Omondi Salim Mutua Kibet".split(
    " ",
  );
const BIOS = [
  "Chai, long walks in Karura and live music.",
  "Weekend cook, weekday engineer. Tell me your favourite nyama choma spot.",
  "Gospel choir, gardening and bad puns.",
  "Runner. I'm up before the sun and proud of it.",
  null,
  "New to the city and looking for good company and better coffee.",
];
const AREAS = [
  ["Westlands", 47],
  ["Kilimani", 47],
  ["Karen", 47],
  ["Roysambu", 47],
  ["South B", 47],
  ["Embakasi", 47],
  ["Nyali", 1],
  ["Bamburi", 1],
  ["Kondele", 42],
  ["Milimani", 42],
];
// Drawn silhouettes in the app's own purples: clearly not real people
const LOOKS = [
  ["#EDE7F6", "#5B3E96"],
  ["#5B3E96", "#EDE7F6"],
  ["#E2DCEC", "#6E6480"],
  ["#B9A3E3", "#2A2140"],
];

const towns = must(await db.from("towns").select("id, name, county_code"));
const members = [
  ...WOMEN.map((name) => ({ name, gender: "woman", showMe: ["man"] })),
  ...MEN.map((name) => ({ name, gender: "man", showMe: ["woman"] })),
  { name: "Robin", gender: "non_binary", showMe: ["woman", "man", "non_binary"] },
  { name: "Sasha", gender: "self_described", described: "Genderfluid", showMe: ["non_binary"] },
];

const drawing = (n, k) => {
  const [back, front] = LOOKS[(n + k) % LOOKS.length];
  return sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
      <rect width="600" height="800" fill="${back}"/>
      <g fill="${front}"><circle cx="${300 + (k - 1) * 40}" cy="330" r="${120 + (n % 3) * 10}"/>
      <path d="M80 800c15-180 100-265 220-265s205 85 220 265z"/></g></svg>`),
  )
    .webp()
    .toBuffer();
};

const ids = [];
await inBatches(
  members.map((m, n) => ({ ...m, n })),
  async ({ name, gender, described, showMe, n }) => {
    const { user } = must(
      await db.auth.admin.createUser({
        email: `made-up-${String(n).padStart(2, "0")}@example.com`,
        email_confirm: true,
        app_metadata: { provider: "google", providers: ["google"] },
      }),
    );
    const [town, county] = AREAS[n % AREAS.length];
    const year = new Date().getFullYear() - 21 - ((n * 7) % 24);
    must(
      await db.rpc("save_basics", {
        p_invite_code: inviteCode,
        p_user_id: user.id,
        p_first_name: name,
        p_date_of_birth: `${year}-01-01`,
        p_gender: gender,
        p_gender_self_described: described ?? null,
        p_show_me: showMe,
        p_looking_for: [["relationship"], ["friendship"], ["casual_dating", "friendship"]][n % 3],
        p_town_id: towns.find((t) => t.name === town && t.county_code === county).id,
        p_consent_version: "seed",
      }),
    );
    for (let k = 0; k < 2 + (n % 3); k++) {
      const id = randomUUID();
      must(
        await db.storage
          .from("photos")
          .upload(`${user.id}/${id}.webp`, await drawing(n, k), { contentType: "image/webp" }),
      );
      must(await db.rpc("add_photo", { p_user_id: user.id, p_photo_id: id, p_status: "approved" }));
    }
    must(await db.rpc("finish_onboarding", { p_user_id: user.id, p_rules_version: "seed" }));
    must(
      await db
        .from("profiles")
        .update({
          bio: BIOS[n % BIOS.length],
          is_verified: true, // staff approved, or nobody would see them
          last_active_at: new Date(Date.now() - (n % 12) * 86_400_000).toISOString(),
        })
        .eq("id", user.id),
    );
    ids.push(user.id);
  },
);
console.log(`Added ${ids.length} made-up members.`);

if (likedEmail) {
  const target = users.find((u) => u.email === likedEmail);
  if (!target) {
    console.error("No member has that address yet. Sign up with it first, then run this again.");
    process.exit(1);
  }
  let likes = 0;
  await inBatches(ids, async (id) => {
    const { error } = await db.rpc("send_like", { p_from_id: id, p_to_id: target.id });
    if (!error) likes += 1;
    else if (error.code !== "NG016") throw new Error(error.message); // NG016: not a fit
  });
  console.log(`${likes} of them like that member.`);
}
