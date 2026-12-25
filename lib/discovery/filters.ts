import "server-only";
import { cache } from "react";

import { loadPremium } from "@/lib/premium";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MAX_AGE, MIN_AGE, type FiltersData } from "@/lib/validation/filters";

/** The member's filters (defaults if never saved), read through row-level security. */
export const loadFilters = cache(async (userId: string): Promise<FiltersData> => {
  const supabase = await createSupabaseServerClient();
  const [profile, filters, counties, premium] = await Promise.all([
    supabase
      .from("profiles")
      .select("show_me, towns (counties (code, name))")
      .eq("id", userId)
      .single(),
    supabase.from("discovery_filters").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("counties").select("code, name").order("name"),
    loadPremium(userId),
  ]);
  if (profile.error || filters.error || counties.error) throw new Error("Could not load filters");

  const own = profile.data.towns.counties;
  const f = filters.data;
  const county = f?.all_counties ? "all" : f?.county_code ? String(f.county_code) : "mine";
  return {
    values: {
      showMe: profile.data.show_me,
      minAge: f?.min_age ?? MIN_AGE,
      maxAge: f?.max_age ?? MAX_AGE,
      county,
      verifiedOnly: f?.verified_only ?? false,
      maxDistanceKm: f?.max_distance_km ?? null,
      lookingFor: f?.looking_for ?? [],
      activeRecently: f?.active_recently ?? false,
    },
    premium: premium.active,
    ownCounty: own.name,
    otherCounties: counties.data
      .filter((c) => c.code !== own.code || county === String(c.code))
      .map((c) => ({ code: String(c.code), name: c.name })),
  };
});
