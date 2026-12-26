// Prints a link that logs you in as a made-up person, without Google:
//   pnpm login:test 1        person 1; use other numbers for more people
//   pnpm login:test made-up-03@example.com   a member from pnpm seed:members
// Open each person in their own browser or private window. Local only.
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error: console.error });

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail("Start Supabase and run pnpm env:local first.");
if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
  fail("Test logins are for the local database only.");
}
const who = process.argv[2] ?? "";
if (!/^[1-9]\d{0,2}$/.test(who) && !who.endsWith("@example.com")) {
  fail("Use it like this: pnpm login:test 1");
}
const email = who.includes("@") ? who : `test-${who}@example.com`;
const db = createClient(url, key, { auth: { persistSession: false } });
const made = await db.auth.admin.createUser({
  email,
  email_confirm: true,
  app_metadata: { provider: "google", providers: ["google"] },
});
if (made.error && made.error.code !== "email_exists") fail(made.error.message);
const link = await db.auth.admin.generateLink({ type: "magiclink", email });
if (link.error) fail(link.error.message);
console.log(`Logs in as ${email}, once, while pnpm dev is running:`);
console.log(`http://localhost:3000/auth/test?token=${link.data.properties.hashed_token}`);
