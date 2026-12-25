import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/nginyo/auth-shell";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { requireMemberOn } from "@/lib/auth/member";
import { MAX_PHOTOS, MIN_PHOTOS } from "@/lib/onboarding/steps";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { StepHeader } from "../step-header";
import { PhotoManager, type OwnPhoto } from "./photo-manager";

async function PhotosLoader() {
  const member = await requireMemberOn("/onboarding/photos");
  const supabase = await createSupabaseServerClient();
  // Read through row-level security: a member only ever gets their own rows.
  const { data, error } = await supabase
    .from("photos")
    .select("id, storage_path, position, status")
    .eq("user_id", member.id)
    .neq("status", "rejected")
    .order("position");
  if (error) throw new Error("Could not load photos");

  // Files sit in a private bucket; short-lived signed links for the owner only.
  let photos: OwnPhoto[] = [];
  if (data.length > 0) {
    const admin = createSupabaseAdminClient();
    const { data: signed, error: signError } = await admin.storage.from("photos").createSignedUrls(
      data.map((p) => p.storage_path),
      10 * 60,
    );
    if (signError) throw new Error("Could not sign photo links");
    photos = data.map((p, i) => ({
      id: p.id,
      position: p.position,
      pending: p.status === "pending",
      url: signed[i]?.signedUrl ?? "",
    }));
  }

  return <PhotoManager photos={photos} min={MIN_PHOTOS} max={MAX_PHOTOS} />;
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
