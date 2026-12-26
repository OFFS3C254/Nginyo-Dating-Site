import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";

import {
  canOpen,
  LIVE,
  nextPath,
  type MemberPath,
  type MemberProgress,
} from "@/lib/onboarding/steps";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type Member = {
  id: string;
  phone: string; // E.164, for the member's own screens only
  firstName: string | null;
  isVerified: boolean;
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

  const loadProfile = () =>
    supabase
      .from("profiles")
      .select("status, first_name, is_verified, deleted_at")
      .eq("id", user.id)
      .maybeSingle();
  const [loaded, privateDetails, photos] = await Promise.all([
    loadProfile(),
    supabase.from("profile_private").select("user_id").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("photos")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .neq("status", "rejected"),
  ]);
  // A 7-day suspension ends when its time is up, not when the hourly job runs
  let profile = loaded;
  if (profile.data?.status === "suspended") {
    const lifted = await createSupabaseAdminClient().rpc("lift_due_suspensions", {
      p_user_id: user.id,
    });
    if (lifted.data) profile = await loadProfile();
  }
  if (profile.error || privateDetails.error || photos.error) {
    throw new Error("Could not load the member's progress");
  }

  const progress: MemberProgress = {
    hasPhone: Boolean(user.phone),
    status: profile.data?.status ?? null,
    deleted: Boolean(profile.data?.deleted_at),
    hasDateOfBirth: privateDetails.data !== null,
    usablePhotos: photos.count ?? 0,
  };
  return {
    id: user.id,
    phone: user.phone ? `+${user.phone.replace(/^\+/, "")}` : "",
    firstName: profile.data?.first_name ?? null,
    isVerified: profile.data?.is_verified ?? false,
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

/** Photos can be changed from onboarding step 2 on, and by live members. */
export async function requirePhotoEditor(): Promise<Member> {
  const member = await getMember();
  if (!member) redirect("/signup");
  if (member.path !== LIVE && !canOpen(member.path, "/onboarding/photos")) redirect(member.path);
  return member;
}

/** For the member app: finished onboarding, not blocked or deleted. */
export function requireLiveMember(): Promise<Member> {
  return requireMemberOn(LIVE);
}
