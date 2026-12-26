import "server-only";

import { loginHashes } from "@/lib/auth/blocks";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { deleteAllSelfies } from "@/lib/verification/service";

const FOREVER = "9999-12-31";

/**
 * Erases accounts deleted more than 30 days ago (docs/04): photo files,
 * then the login, which removes every row that belongs to it. The Google
 * account of a suspended or banned member is kept as keyed hashes, so it can't
 * join again. Payment records stay, without the member,
 * as the law requires.
 */
export async function eraseDueAccounts(limit = 50): Promise<{ erased: number; failed: number }> {
  const admin = createSupabaseAdminClient();
  const { data: due, error } = await admin.rpc("accounts_to_erase", { p_limit: limit });
  if (error) throw new Error(`Listing accounts to erase failed (${error.code})`);

  let erased = 0;
  let failed = 0;
  for (const account of due) {
    try {
      const { data: files, error: listError } = await admin.storage
        .from("photos")
        .list(account.user_id, { limit: 100 });
      if (listError) throw listError;
      if (files.length > 0) {
        const { error: removeError } = await admin.storage
          .from("photos")
          .remove(files.map((f) => `${account.user_id}/${f.name}`));
        if (removeError) throw removeError;
      }

      await deleteAllSelfies(admin, account.user_id);

      if (account.keep_blocked) {
        const { data: login, error: loginError } = await admin.auth.admin.getUserById(
          account.user_id,
        );
        if (loginError) throw loginError;
        const { error: blockError } = await admin.from("signup_blocks").upsert(
          loginHashes(login.user).map((login_hash) => ({
            login_hash,
            blocked_until: FOREVER,
            reason: "banned",
          })),
        );
        if (blockError) throw blockError;
      }

      const { error: deleteError } = await admin.auth.admin.deleteUser(account.user_id);
      if (deleteError) throw deleteError;
      erased++;
    } catch (cause) {
      failed++;
      console.error("Erasing an account failed:", (cause as Error).message);
    }
  }
  return { erased, failed };
}

/** Logins unused for a week that never became a member: only an email we don't need. */
export async function eraseUnfinishedLogins(): Promise<{ erased: number; failed: number }> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("unused_logins", { p_limit: 100 });
  if (error) throw new Error(`Listing unfinished logins failed (${error.code})`);
  let failed = 0;
  for (const { user_id } of data) {
    const removed = await admin.auth.admin.deleteUser(user_id);
    if (removed.error) {
      failed++;
      console.error("Erasing an unfinished login failed:", removed.error.code);
    }
  }
  return { erased: data.length - failed, failed };
}
