import "server-only";

import type { OwnPhoto } from "@/components/nginyo/photo-manager";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * The member's own photos (not rejected ones), in order, with 10-minute
 * signed links. Rows are read through row-level security; files sit in a
 * private bucket.
 */
export async function loadOwnPhotos(userId: string): Promise<OwnPhoto[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("photos")
    .select("id, storage_path, position, status")
    .eq("user_id", userId)
    .neq("status", "rejected")
    .order("position");
  if (error) throw new Error("Could not load photos");
  if (data.length === 0) return [];

  const admin = createSupabaseAdminClient();
  const { data: signed, error: signError } = await admin.storage.from("photos").createSignedUrls(
    data.map((p) => p.storage_path),
    10 * 60,
  );
  if (signError) throw new Error("Could not sign photo links");
  return data.map((p, i) => ({
    id: p.id,
    position: p.position,
    pending: p.status === "pending",
    url: signed[i]?.signedUrl ?? "",
  }));
}
