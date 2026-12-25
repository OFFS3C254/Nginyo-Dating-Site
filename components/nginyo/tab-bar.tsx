"use client";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Heart, Layers, MessageCircle, UserRound } from "lucide-react";

import { cn } from "@/lib/utils";

const TABS = [
  { href: "/discover", key: "discover", Icon: Layers },
  { href: "/likes", key: "likes", Icon: Heart },
  { href: "/chats", key: "chats", Icon: MessageCircle },
  { href: "/profile", key: "profile", Icon: UserRound },
] as const;

/**
 * 64 px bottom tab bar (docs/05). The current page is read inside Suspense,
 * so pages with dynamic URLs can still prerender; the fallback is the same
 * bar with no tab marked.
 */
export function TabBar({ chatsDot }: { chatsDot?: ReactNode }) {
  return (
    <Suspense fallback={<Bar pathname={null} chatsDot={chatsDot} />}>
      <CurrentBar chatsDot={chatsDot} />
    </Suspense>
  );
}

function CurrentBar({ chatsDot }: { chatsDot?: ReactNode }) {
  return <Bar pathname={usePathname()} chatsDot={chatsDot} />;
}

function Bar({ pathname, chatsDot }: { pathname: string | null; chatsDot?: ReactNode }) {
  const t = useTranslations("Tabs");
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid h-16 max-w-[480px] grid-cols-4">
        {TABS.map(({ href, key, Icon }) => {
          const active =
            pathname !== null &&
            (pathname === href ||
              pathname.startsWith(`${href}/`) ||
              (key === "profile" && /^\/(settings|premium)(\/|$)/.test(pathname)));
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 rounded-control text-small font-semibold",
                  active ? "text-jacaranda" : "text-ink-muted hover:text-ink",
                )}
              >
                <span className="relative">
                  <Icon aria-hidden="true" className="size-6" strokeWidth={active ? 2.4 : 2} />
                  {/* Not while Chats is open: the new ones are on screen */}
                  {key === "chats" && !active ? chatsDot : null}
                </span>
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
