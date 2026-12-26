import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { requireMemberOn } from "@/lib/auth/member";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { StepHeader } from "../step-header";
import { loadCounties } from "@/lib/profile/places";
import { BasicsForm, type BasicsDefaults } from "./basics-form";

async function BasicsLoader() {
  const member = await requireMemberOn("/onboarding/basics");
  const supabase = await createSupabaseServerClient();
  const [{ counties, countyOf }, profile, privateDetails, settings] = await Promise.all([
    loadCounties(),
    supabase
      .from("profiles")
      .select("first_name, gender, gender_self_described, show_me, looking_for, town_id")
      .eq("id", member.id)
      .maybeSingle(),
    supabase.from("profile_private").select("date_of_birth").eq("user_id", member.id).maybeSingle(),
    createSupabaseAdminClient().from("app_settings").select("invite_code").single(),
  ]);
  const p = profile.data;
  const defaults: BasicsDefaults = p
    ? {
        firstName: p.first_name,
        gender: p.gender,
        genderSelfDescribed: p.gender_self_described ?? "",
        showMe: p.show_me,
        lookingFor: p.looking_for,
        townId: p.town_id,
        countyCode: countyOf(p.town_id),
      }
    : null;

  return (
    <BasicsForm
      counties={counties}
      defaults={defaults}
      needsInvite={!p && Boolean(settings.data?.invite_code)}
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
