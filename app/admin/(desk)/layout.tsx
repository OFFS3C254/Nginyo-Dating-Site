import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AdminNav } from "@/components/nginyo/admin/nav";
import { Blossom } from "@/components/nginyo/brand-mark";
import { LogOutButton } from "@/components/nginyo/log-out-button";
import { requireStaff } from "@/lib/admin/staff";

async function Who() {
  const staff = await requireStaff();
  const t = await getTranslations("Admin");
  return (
    <span className="truncate text-small text-ink-muted">
      {t("who", { name: staff.name, role: t(`roles.${staff.role}`) })}
    </span>
  );
}

async function Nav() {
  const staff = await requireStaff();
  return <AdminNav role={staff.role} />;
}

/** Full width (docs/05): links beside the page on a computer, above it on a phone. */
export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("Admin");
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col px-4 pb-12">
      <header className="flex min-h-14 items-center justify-between gap-3">
        <span className="flex shrink-0 items-center gap-2 font-display text-h3 font-bold text-jacaranda">
          <Blossom className="size-7" petal="var(--jacaranda)" centre="var(--jacaranda-mist)" />
          {t("brand")}
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <Suspense fallback={null}>
            <Who />
          </Suspense>
          <LogOutButton />
        </span>
      </header>
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-8">
        <Suspense fallback={<div className="h-11" aria-busy="true" />}>
          <Nav />
        </Suspense>
        <main className="flex min-w-0 flex-col gap-6">{children}</main>
      </div>
    </div>
  );
}
