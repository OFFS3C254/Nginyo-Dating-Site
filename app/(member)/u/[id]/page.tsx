import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { AppShell } from "@/components/nginyo/auth-shell";
import { EmptyState } from "@/components/nginyo/empty-state";
import { ProfileView } from "@/components/nginyo/profile-view";
import { SafetyMenu } from "@/components/nginyo/safety-menu";
import { buttonVariants } from "@/components/ui/button";
import { requireLiveMember } from "@/lib/auth/member";
import { openChatWith } from "@/lib/chats";
import { rateLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Another member's profile. Members only, never indexed. What can be seen
 * is decided in the database by member_profile(): active, not deleted, only
 * approved photos, an age rather than a date of birth.
 */
async function MemberProfile({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireLiveMember();
  const t = await getTranslations("ProfileView");
  const { id } = await params;
  if (id === viewer.id) redirect("/profile");

  const unavailable = (
    <>
      <EmptyState title={t("unavailableTitle")} body={t("unavailableBody")} />
      <Link href="/discover" className={buttonVariants({ className: "mt-6" })}>
        {t("back")}
      </Link>
    </>
  );
  if (!z.uuid().safeParse(id).success) return unavailable;

  // Stops anyone walking through profiles by ID.
  const limit = await rateLimit(`profile-view:user:${viewer.id}`, 300, 60 * 60);
  if (!limit.ok) return unavailable;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .rpc("member_profile", { p_viewer_id: viewer.id, p_member_id: id })
    .maybeSingle();
  if (error) throw new Error("Could not load the profile");
  if (!data) return unavailable;

  const signed = data.photo_paths.length
    ? await admin.storage.from("photos").createSignedUrls(data.photo_paths, 10 * 60)
    : { data: [], error: null };
  if (signed.error) throw new Error("Could not sign photo links");

  const chatId = await openChatWith(viewer.id, id);

  return (
    <>
      <ProfileView
        profile={{
          firstName: data.first_name,
          age: data.age,
          isVerified: data.is_verified,
          gender: data.gender,
          genderSelfDescribed: data.gender_self_described,
          lookingFor: data.looking_for,
          bio: data.bio,
          town: data.town,
          county: data.county,
          distanceKm: data.distance_km,
          photos: signed.data.flatMap((s) => (s.signedUrl ? [{ url: s.signedUrl }] : [])),
        }}
      />
      <div className="mt-8 flex flex-col gap-3">
        {chatId ? (
          <Link href={`/chats/${chatId}`} className={buttonVariants()}>
            {t("message", { name: data.first_name })}
          </Link>
        ) : null}
        <SafetyMenu variant="button" memberId={id} name={data.first_name} leaveTo="/discover" />
      </div>
    </>
  );
}

export default async function MemberProfilePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AppShell tabs>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <MemberProfile params={params} />
      </Suspense>
    </AppShell>
  );
}
