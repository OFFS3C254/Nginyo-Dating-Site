import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";

import { canOpen, nextPath, type MemberPath, type MemberProgress } from "@/lib/onboarding/steps";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type Member = {
  id: string;
  phone: string; // E.164, for the member's own screens only
  progress: MemberProgress;
  path: MemberPath;
};

/**
 * The signed-in member, checked with the Auth server on every request (so a
 * deleted or banned login stops working at once), or null.
 */
export const getMember = cache(async (): Promise<Member | null> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [profile, privateDetails, photos] = await Promise.all([
    supabase.from("profiles").select("status").eq("id", user.id).maybeSingle(),
    supabase.from("profile_private").select("user_id").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("photos")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .neq("status", "rejected"),
  ]);
  if (profile.error || privateDetails.error || photos.error) {
    throw new Error("Could not load the member's progress");
  }

  const progress: MemberProgress = {
    status: profile.data?.status ?? null,
    hasDateOfBirth: privateDetails.data !== null,
    usablePhotos: photos.count ?? 0,
  };
  return {
    id: user.id,
    phone: user.phone ? `+${user.phone.replace(/^\+/, "")}` : "",
    progress,
    path: nextPath(progress),
  };
});

/**
 * For pages and actions: the member, if they may be on `page`. Anyone else is
 * sent where they belong.
 */
export async function requireMemberOn(page: MemberPath): Promise<Member> {
  const member = await getMember();
  if (!member) redirect("/signup");
  if (!canOpen(member.path, page)) redirect(member.path);
  return member;
}
