import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Ten-minute links to photos in the private bucket, by storage path. */
export async function signPhotos(paths: string[]): Promise<Map<string | null, string | null>> {
  if (paths.length === 0) return new Map();
  const { data, error } = await createSupabaseAdminClient()
    .storage.from("photos")
    .createSignedUrls(paths, 10 * 60);
  if (error) throw new Error("Could not sign photo links");
  return new Map(data.map((s) => [s.path, s.signedUrl]));
}
