import "server-only";
import { cache } from "react";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { MatchListItem, MatchMomentData } from "./types";

const LINK_SECONDS = 10 * 60;

const loadRows = cache(async (userId: string) => {
  const { data, error } = await createSupabaseAdminClient().rpc("member_matches", {
    p_user_id: userId,
  });
  if (error) throw new Error(`Could not load matches (${error.code})`);
  return data;
});

async function sign(paths: string[]): Promise<Map<string | null, string | null>> {
  if (paths.length === 0) return new Map();
  const { data, error } = await createSupabaseAdminClient()
    .storage.from("photos")
    .createSignedUrls(paths, LINK_SECONDS);
  if (error) throw new Error("Could not sign photo links");
  return new Map(data.map((s) => [s.path, s.signedUrl]));
}

export async function loadMatches(userId: string): Promise<MatchListItem[]> {
  const rows = await loadRows(userId);
  const links = await sign(rows.flatMap((r) => r.photo_path || []));
  return rows.map((r) => ({
    matchId: r.match_id,
    memberId: r.member_id,
    firstName: r.first_name,
    isVerified: r.is_verified,
    photo: links.get(r.photo_path) || null,
    isNew: r.is_new,
  }));
}

export async function hasNewMatch(userId: string): Promise<boolean> {
  return (await loadRows(userId)).some((r) => r.is_new);
}

/** The match just made, or (without an ID) the newest one not seen yet. */
export async function loadMatchMoment(
  userId: string,
  matchId?: string,
): Promise<MatchMomentData | null> {
  const row = (await loadRows(userId)).find((r) => (matchId ? r.match_id === matchId : r.is_new));
  if (!row) return null;

  const { data: mine, error } = await createSupabaseAdminClient()
    .from("photos")
    .select("storage_path")
    .eq("user_id", userId)
    .eq("status", "approved")
    .order("position")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not load photos");

  const links = await sign([row.photo_path, mine?.storage_path].flatMap((p) => p || []));
  return {
    matchId: row.match_id,
    firstName: row.first_name,
    theirPhoto: links.get(row.photo_path) || null,
    myPhoto: links.get(mine?.storage_path ?? null) || null,
  };
}

/** How many people like this member and haven't had an answer. */
export async function countWaitingLikes(userId: string): Promise<number> {
  const { data, error } = await createSupabaseAdminClient().rpc("waiting_likes_count", {
    p_user_id: userId,
  });
  if (error) throw new Error(`Could not count likes (${error.code})`);
  return data;
}
