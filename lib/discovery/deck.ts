import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { DECK_LINK_SECONDS, DECK_SIZE, type DeckCard } from "./types";

/**
 * The next cards for a member. Who can be shown, and what of them, is
 * decided in the database (public.discovery_deck). `exclude` leaves out cards
 * the browser already holds.
 */
export async function loadDeck(userId: string, exclude: string[] = []): Promise<DeckCard[]> {
  const admin = createSupabaseAdminClient();
  const touched = await admin.rpc("touch_member", { p_user_id: userId });
  if (touched.error) console.error("Noting activity failed:", touched.error.code);

  const { data, error } = await admin.rpc("discovery_deck", {
    p_viewer_id: userId,
    p_limit: DECK_SIZE,
    p_exclude: exclude,
  });
  if (error) throw new Error(`Could not load the deck (${error.code})`);
  if (data.length === 0) return [];

  const { data: signed, error: signError } = await admin.storage.from("photos").createSignedUrls(
    data.flatMap((row) => row.photo_paths),
    DECK_LINK_SECONDS,
  );
  if (signError) throw new Error("Could not sign photo links");
  const links = new Map(signed.map((s) => [s.path, s.signedUrl]));

  return data.map((row) => ({
    id: row.id,
    firstName: row.first_name,
    age: row.age,
    town: row.town,
    county: row.county,
    distanceKm: row.distance_km,
    isVerified: row.is_verified,
    photos: row.photo_paths.flatMap((path) => links.get(path) || []),
  }));
}
