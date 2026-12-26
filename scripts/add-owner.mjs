// Makes the first owner of the staff dashboard:
//   pnpm staff:owner name@gmail.com "Full Name"
// They must have logged in with Google once. Run it once per environment. It uses NEXT_PUBLIC_SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY from .env.local, and refuses once there is an
// owner: after that, owners add people at /admin/team.
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error: console.error });

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail("Start Supabase and run pnpm env:local first.");

const email = (process.argv[2] ?? "").trim();
const name = (process.argv[3] ?? "").trim();
if (!/^[^@\s]+@[^@\s]+$/.test(email) || name.length < 2 || name.length > 60) {
  fail('Use it like this: pnpm staff:owner name@gmail.com "Full Name"');
}

const db = createClient(url, key, { auth: { persistSession: false } });
const must = ({ data, error }) => (error ? fail(error.message) : data);

if (must(await db.from("staff").select("user_id").eq("role", "owner").limit(1)).length) {
  fail("There is already an owner. They can add people at /admin/team.");
}
const userId = must(await db.rpc("login_by_email", { p_email: email }));
if (!userId)
  fail("Nobody has logged in with that address yet. Log in with Google at /signup first.");
must(await db.from("staff").upsert({ user_id: userId, name, role: "owner" }).select());
must(
  await db
    .from("audit_log")
    .insert({
      staff_id: userId,
      staff_name: name,
      action: "first_owner",
      target_kind: "staff",
      target_id: userId,
    })
    .select("id"),
);
console.log(
  `Done. On ${new URL(url).hostname}, log in with that Google account, then open /admin.`,
);
