import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { requireLiveMember } from "@/lib/auth/member";
import { loadOwnProfile } from "@/lib/profile/own";
import { loadCounties } from "@/lib/profile/places";
import { ProfileForm } from "./profile-form";

async function EditLoader() {
  const member = await requireLiveMember();
  const [{ row }, { counties, countyOf }] = await Promise.all([
    loadOwnProfile(member.id),
    loadCounties(),
  ]);
  return (
    <ProfileForm
      counties={counties}
      defaults={{
        firstName: row.first_name,
        bio: row.bio ?? "",
        gender: row.gender,
        genderSelfDescribed: row.gender_self_described ?? "",
        showMe: row.show_me,
        lookingFor: row.looking_for,
        townId: row.town_id,
        countyCode: countyOf(row.town_id),
      }}
    />
  );
}

export default async function EditProfilePage() {
  const t = await getTranslations("EditProfile");
  return (
    <AppShell tabs>
      <PageHeading title={t("title")} intro={t("intro")} />
      <Suspense fallback={<div className="h-96" aria-busy="true" />}>
        <EditLoader />
      </Suspense>
    </AppShell>
  );
}
