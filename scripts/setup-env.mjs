// Fills in local settings: pnpm env:local
// Safe to run again: it only fills blanks, and never prints a value.
//   1st run, before `pnpm supabase start`: creates .env.local and makes secrets
//   2nd run, after it: adds the local Supabase URL and keys
// It also copies the SMS settings to supabase/functions/.env.
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { generateVAPIDKeys } from "web-push";

const FILE = ".env.local";
const read = (path) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");

let text = existsSync(FILE) ? read(FILE) : read(".env.example");
const filled = [];

const get = (key) => text.match(new RegExp(`^${key}=(.*)$`, "m"))?.[1].trim() ?? "";
function fill(key, value) {
  if (!value || get(key)) return;
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, "m");
  text = pattern.test(text) ? text.replace(pattern, () => line) : `${text.trimEnd()}\n${line}\n`;
  filled.push(key);
}

fill("SEND_SMS_HOOK_SECRET", `v1,whsec_${randomBytes(32).toString("base64")}`);
fill("PHONE_HASH_SECRET", randomBytes(32).toString("hex"));
fill("CRON_SECRET", randomBytes(32).toString("hex"));
// Push notifications: the two keys belong together
if (!get("VAPID_PUBLIC_KEY") && !get("VAPID_PRIVATE_KEY")) {
  const keys = generateVAPIDKeys();
  fill("VAPID_PUBLIC_KEY", keys.publicKey);
  fill("VAPID_PRIVATE_KEY", keys.privateKey);
}
fill("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
// Cloudflare's public "always passes" test keys
fill("TURNSTILE_SITE_KEY", "1x00000000000000000000AA");
fill("TURNSTILE_SECRET_KEY", "1x0000000000000000000000000000000AA");

// Local Supabase reads the Google keys under its own names, and won't start
// without a value. These two follow GOOGLE_CLIENT_*, so they are always set.
for (const [key, from] of [
  ["SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_ID"],
  ["SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET", "GOOGLE_CLIENT_SECRET"],
]) {
  text = text.replace(new RegExp(`^${key}=.*\\n?`, "m"), "");
  text = `${text.trimEnd()}\n${key}=${get(from) || "not-set"}\n`;
}

try {
  const status = execSync("pnpm --silent supabase status -o env", {
    stdio: ["ignore", "pipe", "ignore"],
  }).toString();
  const value = (key) => status.match(new RegExp(`^${key}="?([^"\\r\\n]*)`, "m"))?.[1];
  fill("NEXT_PUBLIC_SUPABASE_URL", value("API_URL"));
  fill("NEXT_PUBLIC_SUPABASE_ANON_KEY", value("ANON_KEY"));
  fill("SUPABASE_SERVICE_ROLE_KEY", value("SERVICE_ROLE_KEY"));
} catch {
  // Supabase isn't running yet.
}

writeFileSync(FILE, text);
writeFileSync(
  "supabase/functions/.env",
  ["SEND_SMS_HOOK_SECRET", "AT_USERNAME", "AT_API_KEY", "AT_SENDER_ID"]
    .map((key) => `${key}=${get(key)}\n`)
    .join(""),
);

console.log(filled.length ? `Filled in: ${filled.join(", ")}` : "Nothing to fill in.");
if (!get("SUPABASE_SERVICE_ROLE_KEY")) {
  console.log("Next: pnpm supabase start, then run pnpm env:local again.");
}
