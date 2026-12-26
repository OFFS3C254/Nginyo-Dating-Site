import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Check } from "lucide-react";

import { formatStamp } from "@/lib/admin/format";
import { cn } from "@/lib/utils";

/** Around each page's content, so moving between pages is instant. */
export function Loading({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="h-96" aria-busy="true" />}>{children}</Suspense>;
}

export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-control border border-line bg-surface p-4">
      {title ? <h2 className="font-display text-h3 font-semibold">{title}</h2> : null}
      {children}
    </section>
  );
}

const DOTS = {
  good: "bg-acacia",
  bad: "bg-flame",
  waiting: "bg-marigold",
  off: "bg-ink-muted",
} as const;

/** A coloured dot plus a word (docs/05, admin table). */
export function Status({ tone, children }: { tone: keyof typeof DOTS; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", DOTS[tone])} />
      {children}
    </span>
  );
}

export const MEMBER_TONE = {
  onboarding: "off",
  active: "good",
  paused: "off",
  suspended: "waiting",
  banned: "bad",
} as const;

export function Stamp({ at }: { at: string }) {
  return (
    <time dateTime={at} className="whitespace-nowrap tabular-nums">
      {formatStamp(at)}
    </time>
  );
}

/** Opening a record is logged, so it is never loaded ahead of a click. */
export function MemberLink({ id, children }: { id: string | null; children: ReactNode }) {
  if (!id) return <span className="font-semibold">{children}</span>;
  return (
    <Link
      href={`/admin/members/${id}`}
      prefetch={false}
      className="inline-flex min-h-11 items-center font-semibold text-jacaranda underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  );
}

/** Scrolls sideways inside its own box on phones, also with the keyboard. */
export function Table({
  label,
  head,
  children,
}: {
  label: string;
  head: string[];
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="max-h-[75vh] overflow-auto rounded-table border border-line bg-surface"
    >
      <table className="w-full text-left text-small tabular-nums">
        <thead className="sticky top-0 bg-jacaranda-mist">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-semibold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line [&_td]:px-3 [&_td]:py-2 [&_td]:align-top">
          {children}
        </tbody>
      </table>
    </div>
  );
}

const DONE = [
  "dismiss",
  "warn",
  "suspend",
  "ban",
  "lift",
  "remove_bio",
  "approve_photo",
  "remove_photo",
  "verify",
  "refuse_selfie",
  "grant_premium",
  "refund",
  "match_payment",
  "check_payment",
  "change_plan",
  "change_settings",
  "ban_term",
  "allow_term",
  "save_staff",
  "remove_staff",
  "reset_authenticator",
] as const;

/** "Member banned." after an action, from ?done= in the address. */
export async function Done({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { done } = await searchParams;
  const key = DONE.find((d) => d === done);
  const t = await getTranslations("Admin.done");
  return (
    <div role="status">
      {key ? (
        <p className="flex items-center gap-2 rounded-control border border-line bg-surface p-3 font-semibold">
          <Check aria-hidden="true" className="size-5 shrink-0" />
          {t(key)}
        </p>
      ) : null}
    </div>
  );
}

export function Nothing({ children }: { children: ReactNode }) {
  return <p className="text-ink-muted">{children}</p>;
}
