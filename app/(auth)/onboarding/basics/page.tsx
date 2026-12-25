import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { requireMemberOn } from "@/lib/auth/member";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { StepHeader } from "../step-header";
import { BasicsForm, type BasicsDefaults, type County } from "./basics-form";

async function BasicsLoader() {
  const member = await requireMemberOn("/onboarding/basics");
  const supabase = await createSupabaseServerClient();
  const [counties, towns, profile, privateDetails] = await Promise.all([
    supabase.from("counties").select("code, name").order("name"),
    supabase.from("towns").select("id, name, county_code").order("name"),
    supabase
      .from("profiles")
      .select("first_name, gender, gender_self_described, show_me, looking_for, town_id")
      .eq("id", member.id)
      .maybeSingle(),
    supabase.from("profile_private").select("date_of_birth").eq("user_id", member.id).maybeSingle(),
  ]);
  if (counties.error || towns.error) throw new Error("Could not load counties and towns");

  const list: County[] = (counties.data ?? []).map((c) => ({
    code: c.code,
    name: c.name,
    towns: (towns.data ?? [])
      .filter((t) => t.county_code === c.code)
      .map((t) => ({ id: t.id, name: t.name })),
  }));

  const p = profile.data;
  const defaults: BasicsDefaults = p
    ? {
        firstName: p.first_name,
        gender: p.gender,
        genderSelfDescribed: p.gender_self_described ?? "",
        showMe: p.show_me,
        lookingFor: p.looking_for,
        townId: p.town_id,
        countyCode: (towns.data ?? []).find((t) => t.id === p.town_id)?.county_code ?? null,
      }
    : null;

  return (
    <BasicsForm
      counties={list}
      defaults={defaults}
      storedDateOfBirth={privateDetails.data?.date_of_birth ?? null}
    />
  );
}

export default async function BasicsPage() {
  const t = await getTranslations("Basics");
  return (
    <AppShell actions={<LogOutButton />}>
      <StepHeader step={1} title={t("title")} intro={t("intro")} />
      <Suspense fallback={<div className="h-96" aria-busy="true" />}>
        <BasicsLoader />
      </Suspense>
    </AppShell>
  );
}
