import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { requireMemberOn } from "@/lib/auth/member";
import { MAX_PHOTOS, MIN_PHOTOS } from "@/lib/onboarding/steps";
import { loadOwnPhotos } from "@/lib/photos/own";
import { StepHeader } from "../step-header";
import { PhotoManager } from "@/components/nginyo/photo-manager";

async function PhotosLoader() {
  const member = await requireMemberOn("/onboarding/photos");
  const photos = await loadOwnPhotos(member.id);
  const t = await getTranslations("Photos");
  return (
    <PhotoManager
      photos={photos}
      min={MIN_PHOTOS}
      max={MAX_PHOTOS}
      done={{ href: "/onboarding/rules", label: t("submit") }}
    />
  );
}

export default async function PhotosPage() {
  const t = await getTranslations("Photos");
  return (
    <AppShell actions={<LogOutButton />}>
      <StepHeader step={2} title={t("title")} intro={t("intro")} backHref="/onboarding/basics" />
      <Suspense fallback={<div className="h-96" aria-busy="true" />}>
        <PhotosLoader />
      </Suspense>
    </AppShell>
  );
}
