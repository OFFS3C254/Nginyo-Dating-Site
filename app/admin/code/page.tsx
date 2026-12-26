import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AppShell, PageHeading } from "@/components/nginyo/auth-shell";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { getStaff } from "@/lib/admin/staff";
import { CodeForm } from "./code-form";

async function StaffCode() {
  const staff = await getStaff();
  if (!staff) notFound();
  if (staff.confirmed) redirect("/admin");
  const t = await getTranslations("Admin.code");
  return (
    <>
      <PageHeading
        title={t(staff.enrolled ? "title" : "setupTitle")}
        intro={t(staff.enrolled ? "intro" : "setupIntro")}
      />
      <CodeForm enrolled={staff.enrolled} />
    </>
  );
}

export default function StaffCodePage() {
  return (
    <AppShell actions={<LogOutButton />}>
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <StaffCode />
      </Suspense>
    </AppShell>
  );
}
