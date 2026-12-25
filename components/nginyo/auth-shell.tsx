import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { getMember } from "@/lib/auth/member";
import { hasNewMatch } from "@/lib/matches";
import { Blossom } from "./brand-mark";
import { TabBar } from "./tab-bar";

/** Flame dot on the Chats tab while there is a match the member hasn't seen. */
async function ChatsDot() {
  const member = await getMember();
  if (!member || !(await hasNewMatch(member.id))) return null;
  const t = await getTranslations("Tabs");
  return (
    <span className="absolute -top-0.5 -right-1 size-2.5 rounded-full bg-flame">
      <span className="sr-only">{t("newMatch")}</span>
    </span>
  );
}

/** Header and 480 px column for sign-up, onboarding and the member app. */
export async function AppShell({
  children,
  actions,
  tabs = false,
}: {
  children: ReactNode;
  actions?: ReactNode;
  /** The member app's bottom tab bar (Discover, Likes, Chats, Profile). */
  tabs?: boolean;
}) {
  const t = await getTranslations("AuthHeader");
  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col">
      <header className="flex h-14 items-center justify-between gap-2 px-4">
        <Link
          href="/"
          aria-label={t("home")}
          className="flex min-h-11 items-center gap-2 rounded-control font-display text-h3 font-bold text-jacaranda"
        >
          <Blossom className="size-7" petal="var(--jacaranda)" centre="var(--jacaranda-mist)" />
          {t("brand")}
        </Link>
        {actions}
      </header>
      <main className={`flex flex-1 flex-col px-4 pt-4 ${tabs ? "pb-28" : "pb-12"}`}>
        {children}
      </main>
      {tabs ? (
        <TabBar
          chatsDot={
            <Suspense fallback={null}>
              <ChatsDot />
            </Suspense>
          }
        />
      ) : null}
    </div>
  );
}

export function PageHeading({
  title,
  intro,
  eyebrow,
}: {
  title: string;
  intro?: string;
  eyebrow?: string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-2">
      {eyebrow ? <p className="text-small font-semibold text-ink-muted">{eyebrow}</p> : null}
      <h1 className="font-display text-h1 font-bold">{title}</h1>
      {intro ? <p className="text-ink-muted">{intro}</p> : null}
    </div>
  );
}
