import { admin, resetTestLogins } from "./support";

/**
 * Every run starts from clean test logins, with sign-up open to everyone. A
 * code set by hand is put back at the end.
 */
export default async function globalSetup() {
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  await resetTestLogins([...range(1, 37), ...range(200, 299)]);
  const settings = admin().from("app_settings");
  process.env.INVITE_BEFORE =
    (await settings.select("invite_code").single()).data?.invite_code ?? "";
  await admin().from("app_settings").update({ invite_code: null }).eq("id", true);
}
