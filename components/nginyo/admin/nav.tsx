"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import type { StaffRole } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

const LINKS = [
  { key: "overview", href: "/admin", roles: "all" },
  { key: "reports", href: "/admin/reports", roles: "all" },
  { key: "messages", href: "/admin/messages", roles: "all" },
  { key: "photos", href: "/admin/photos", roles: "all" },
  { key: "selfies", href: "/admin/selfies", roles: "all" },
  { key: "members", href: "/admin/members", roles: "all" },
  { key: "payments", href: "/admin/payments", roles: "admin" },
  { key: "plans", href: "/admin/plans", roles: "admin" },
  { key: "rules", href: "/admin/rules", roles: "admin" },
  { key: "team", href: "/admin/team", roles: "owner" },
  { key: "log", href: "/admin/log", roles: "owner" },
] as const;

/** Only what this role can open. Each page checks the role itself too. */
export function AdminNav({ role }: { role: StaffRole }) {
  const t = useTranslations("Admin.nav");
  const pathname = usePathname();
  const links = LINKS.filter(
    (l) => l.roles === "all" || role === "owner" || (l.roles === "admin" && role === "admin"),
  );
  return (
    <nav aria-label={t("label")}>
      <ul className="flex flex-wrap gap-x-1 lg:flex-col">
        {links.map(({ key, href }) => {
          const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-control px-3 font-semibold",
                  active
                    ? "bg-jacaranda-mist text-jacaranda"
                    : "text-ink-muted hover:bg-jacaranda-mist hover:text-ink",
                )}
              >
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
