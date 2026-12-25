import "server-only";

import type { ProfileViewData } from "@/components/nginyo/profile-view";
import { ageOn, nairobiToday, parseCalendarDate } from "@/lib/age";
import { loadOwnPhotos } from "@/lib/photos/own";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** The member's own profile, read through row-level security. */
export async function loadOwnProfile(userId: string) {
  const supabase = await createSupabaseServerClient();
  const [profile, privateDetails, photos] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "first_name, gender, gender_self_described, show_me, looking_for, bio, town_id, is_verified, hide_distance, status, towns (name, counties (name))",
      )
      .eq("id", userId)
      .single(),
    supabase.from("profile_private").select("date_of_birth").eq("user_id", userId).single(),
    loadOwnPhotos(userId),
  ]);
  if (profile.error || privateDetails.error) throw new Error("Could not load the profile");
  const p = profile.data;
  const view: ProfileViewData = {
    firstName: p.first_name,
    age: ageOn(parseCalendarDate(privateDetails.data.date_of_birth)!, nairobiToday()),
    isVerified: p.is_verified,
    gender: p.gender,
    genderSelfDescribed: p.gender_self_described,
    lookingFor: p.looking_for,
    bio: p.bio,
    town: p.towns.name,
    county: p.towns.counties.name,
    photos: photos.map((photo) => ({ url: photo.url, pending: photo.pending })),
  };
  return { row: p, view, photos };
}
