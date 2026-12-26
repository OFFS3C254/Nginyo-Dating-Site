import { admin, resetTestLogins } from "./support";

/** No test staff stay behind: a leftover owner would block `pnpm staff:owner`. */
export default async function globalTeardown() {
  await resetTestLogins([31, 32, 33, 34, 289]);
  const invite_code = process.env.INVITE_BEFORE || null;
  await admin().from("app_settings").update({ invite_code }).eq("id", true);
}
