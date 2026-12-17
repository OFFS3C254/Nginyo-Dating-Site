import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { requireMemberOn } from "@/lib/auth/member";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { RestoreForm } from "./restore-form";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const ERASE_AFTER_DAYS = 30;

async function RestoreContent() {
  const member = await requireMemberOn("/restore");
  const t = await getTranslations("Restore");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("profiles")
    .select("deleted_at")
    .eq("id", member.id)
    .single();
  const eraseOn = new Date(Date.parse(data!.deleted_at!) + ERASE_AFTER_DAYS * 86_400_000);
  const date = new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  }).format(eraseOn);
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title={t("title")} intro={t("body", { date })} />
      <RestoreForm />
      <LogOutButton variant="secondary" />
    </div>
  );
}

export default async function RestorePage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <RestoreContent />
      </Suspense>
    </AppShell>
  );
}
