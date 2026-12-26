import "server-only";
import { cache } from "react";

import { signPhotos } from "@/lib/photos/sign";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { MatchMomentData } from "./types";

const loadRows = cache(async (userId: string) => {
  const { data, error } = await createSupabaseAdminClient().rpc("member_matches", {
    p_user_id: userId,
  });
  if (error) throw new Error(`Could not load matches (${error.code})`);
  return data;
});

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

  const links = await signPhotos([row.photo_path, mine?.storage_path].flatMap((p) => p || []));
  return {
    matchId: row.match_id,
    firstName: row.first_name,
    theirPhoto: links.get(row.photo_path) || null,
    myPhoto: links.get(mine?.storage_path ?? null) || null,
  };
}

export type Liker = {
  id: string;
  firstName: string;
  age: number;
  town: string;
  isVerified: boolean;
  photo: string | null;
};

/** Premium: everyone who likes this member and is waiting for an answer. */
export async function loadLikers(userId: string): Promise<Liker[]> {
  const { data, error } = await createSupabaseAdminClient().rpc("people_who_like", {
    p_user_id: userId,
    p_limit: 200,
  });
  if (error) throw new Error(`Could not load likes (${error.code})`);
  const links = await signPhotos(data.flatMap((r) => r.photo_path || []));
  return data.map((r) => ({
    id: r.member_id,
    firstName: r.first_name,
    age: r.age,
    town: r.town,
    isVerified: r.is_verified,
    photo: links.get(r.photo_path) || null,
  }));
}

/** How many people like this member and haven't had an answer. */
export async function countWaitingLikes(userId: string): Promise<number> {
  const { data, error } = await createSupabaseAdminClient().rpc("waiting_likes_count", {
    p_user_id: userId,
  });
  if (error) throw new Error(`Could not count likes (${error.code})`);
  return data;
}
