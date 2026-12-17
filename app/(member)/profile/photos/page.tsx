import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { PhotoManager } from "@/components/nginyo/photo-manager";
import { requireLiveMember } from "@/lib/auth/member";
import { MAX_PHOTOS, MIN_PHOTOS } from "@/lib/onboarding/steps";
import { loadOwnPhotos } from "@/lib/photos/own";

async function PhotosLoader() {
  const member = await requireLiveMember();
  const t = await getTranslations("Profile");
  const photos = await loadOwnPhotos(member.id);
  return (
    <PhotoManager
      photos={photos}
      min={MIN_PHOTOS}
      max={MAX_PHOTOS}
      done={{ href: "/profile", label: t("photosDone") }}
    />
  );
}

export default async function ProfilePhotosPage() {
  const t = await getTranslations("Photos");
  return (
    <AppShell tabs>
      <PageHeading title={t("editTitle")} intro={t("intro")} />
      <Suspense fallback={<div className="h-96" aria-busy="true" />}>
        <PhotosLoader />
      </Suspense>
    </AppShell>
  );
}
