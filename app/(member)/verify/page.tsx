import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { FormAlert } from "@/components/nginyo/form";
import { InstallCard } from "@/components/nginyo/install";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { VerifiedSeal } from "@/components/nginyo/verified-seal";
import { buttonVariants } from "@/components/ui/button";
import { nairobiToday, toIsoDate } from "@/lib/age";
import { requireLiveMember } from "@/lib/auth/member";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mainPhotoId, nextPose } from "@/lib/verification/service";
import { SelfieForm } from "./selfie-form";

const DAILY_TRIES = 3;

async function Outcome({ kind }: { kind: "passed" | "review" | "noPhoto" | "limit" }) {
  const t = await getTranslations("Selfie");
  return (
    <div className="flex flex-col gap-6">
      {kind === "passed" ? <VerifiedSeal label={t("passed.title")} className="size-16" /> : null}
      <PageHeading title={t(`${kind}.title`)} intro={t(`${kind}.body`)} />
      <Link href="/discover" className={buttonVariants()}>
        {t(kind === "limit" ? "passed.action" : `${kind}.action`)}
      </Link>
      {kind === "review" ? <InstallCard /> : null}
    </div>
  );
}

async function VerifyContent() {
  const member = await requireLiveMember();
  if (member.isVerified) return <Outcome kind="passed" />;

  const supabase = await createSupabaseServerClient();
  const startOfToday = `${toIsoDate(nairobiToday())}T00:00:00+03:00`;
  const [latest, today] = await Promise.all([
    supabase
      .from("verifications")
      .select("status")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("verifications")
      .select("id", { count: "exact", head: true })
      .gte("created_at", startOfToday),
  ]);
  const status = latest.data?.status;
  if (status === "passed") return <Outcome kind="passed" />;
  if (status === "review") return <Outcome kind="review" />;

  const triesLeft = DAILY_TRIES - (today.count ?? 0);
  if (triesLeft <= 0) return <Outcome kind="limit" />;

  const admin = createSupabaseAdminClient();
  if (!(await mainPhotoId(admin, member.id))) return <Outcome kind="noPhoto" />;

  const t = await getTranslations("Selfie");
  const retry = status === "refused" || status === "error";
  return (
    <>
      <PageHeading title={t("title")} intro={t("intro")} />
      {retry ? (
        <div className="mb-6 flex flex-col gap-2">
          <FormAlert>
            <strong className="block">{t(`${status}.title`)}</strong>
            {t(`${status}.body`)} {t("triesLeft", { count: triesLeft })}
          </FormAlert>
        </div>
      ) : (
        <p className="mb-6 text-ink-muted">{t("benefits")}</p>
      )}
      <SelfieForm pose={await nextPose(admin, member.id)} />
    </>
  );
}

export default async function VerifyPage() {
  return (
    <AppShell actions={<LogOutButton />}>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <VerifyContent />
      </Suspense>
    </AppShell>
  );
}
