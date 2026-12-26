// Makes the first owner of the staff dashboard:
//   pnpm staff:owner 0712345678 "Full Name"
// Run it once per environment. It uses NEXT_PUBLIC_SUPABASE_URL and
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

const local = (process.argv[2] ?? "").replace(/[\s\-+]/g, "").replace(/^(254|0)/, "");
const name = (process.argv[3] ?? "").trim();
if (!/^[17]\d{8}$/.test(local) || name.length < 2 || name.length > 60) {
  fail('Use it like this: pnpm staff:owner 0712345678 "Full Name"');
}

const db = createClient(url, key, { auth: { persistSession: false } });
const must = ({ data, error }) => (error ? fail(error.message) : data);

if (must(await db.from("staff").select("user_id").eq("role", "owner").limit(1)).length) {
  fail("There is already an owner. They can add people at /admin/team.");
}
const phone = `254${local}`;
let userId = must(await db.rpc("login_by_phone", { p_phone: phone }));
userId ??= must(await db.auth.admin.createUser({ phone, phone_confirm: true })).user.id;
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
  `Done. On ${new URL(url).hostname}, log in at /signup with that number, then open /admin.`,
);
