import "server-only";

import { phoneHash } from "@/lib/phone";
import { requireEnv } from "@/lib/server-env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const FOREVER = "9999-12-31";

/**
 * Erases accounts deleted more than 30 days ago (docs/04): photo files,
 * then the login, which removes every row that belongs to it. The number of
 * a suspended or banned member is kept as a keyed hash, so they can't come
 * back under a new account. Payment records stay, without the member,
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

      if (account.keep_phone_blocked) {
        const { data: user } = await admin.auth.admin.getUserById(account.user_id);
        if (user.user?.phone) {
          const hash = phoneHash(
            `+${user.user.phone.replace(/^\+/, "")}`,
            requireEnv("PHONE_HASH_SECRET"),
          );
          const { error: blockError } = await admin
            .from("signup_blocks")
            .upsert({ phone_hash: hash, blocked_until: FOREVER, reason: "banned" });
          if (blockError) throw blockError;
        }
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

/** Google logins a day old with no phone number: only an email we don't need. */
export async function eraseUnfinishedLogins(): Promise<{ erased: number; failed: number }> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("logins_without_phone", { p_limit: 100 });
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
