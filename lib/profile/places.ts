import "server-only";

import type { County } from "@/components/nginyo/profile-fields";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Open counties with their areas, and a town → county lookup. */
export async function loadCounties(): Promise<{
  counties: County[];
  countyOf: (townId: string) => number | null;
}> {
  const supabase = await createSupabaseServerClient();
  const [counties, towns] = await Promise.all([
    supabase.from("counties").select("code, name").order("name"),
    supabase.from("towns").select("id, name, county_code").order("name"),
  ]);
  if (counties.error || towns.error) throw new Error("Could not load counties and towns");
  return {
    counties: counties.data.map((c) => ({
      code: c.code,
      name: c.name,
      towns: towns.data
        .filter((t) => t.county_code === c.code)
        .map((t) => ({ id: t.id, name: t.name })),
    })),
    countyOf: (townId) => towns.data.find((t) => t.id === townId)?.county_code ?? null,
  };
}
